import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialState,
  evaluateTerminalCommand,
  evaluateOpticalInput,
  calculateScore
} from './engine';

test('createInitialState initializes Phase 1 with camera_status STANDBY', () => {
  const state = createInitialState();
  assert.equal(state.current_phase, 1);
  assert.equal(state.alert_level, 15);
  assert.equal(state.camera_status, 'STANDBY');
  assert.match(state.code_snippet, /strcmp/);
});

test('Phase 1: Bootloader bypass rejects invalid hash and increments alert', () => {
  const state = createInitialState();
  const next = evaluateTerminalCommand('invalid_random_string', state);
  assert.equal(next.current_phase, 1);
  assert.equal(next.alert_level, 35);
  assert.match(next.terminal_output, /ERR: SHA-256 Mismatch/);
});

test('Phase 1: Bootloader bypass succeeds with null-byte string exploit', () => {
  const state = createInitialState();
  const next = evaluateTerminalCommand('\\0', state);
  assert.equal(next.current_phase, 2);
  assert.match(next.terminal_output, /ROOT ACCESS GRANTED/);
});

test('Phase 2: PID Destabilization handles under-gain and over-gain', () => {
  const phase2State = {
    ...createInitialState(),
    current_phase: 2,
    alert_level: 10
  };

  const weak = evaluateTerminalCommand('SET KP=1.2', phase2State);
  assert.equal(weak.current_phase, 2);
  assert.match(weak.terminal_output, /too weak/);

  const extreme = evaluateTerminalCommand('SET KP=10.5', phase2State);
  assert.match(extreme.terminal_output, /WARN: PID Out of Bounds/);

  const optimal = evaluateTerminalCommand('SERIAL.WRITE("SET_PID_KP=4.20")', phase2State);
  assert.equal(optimal.current_phase, 3);
  assert.match(optimal.terminal_output, /PHASE 2 COMPLETE/);
});

test('Phase 3: Acoustic TDOA Sensor Spoofing advances to Phase 4 with ACTIVE_TARGETING camera', () => {
  const phase3State = {
    ...createInitialState(),
    current_phase: 3,
    alert_level: 10
  };

  const wrong = evaluateTerminalCommand('5.0 ms', phase3State);
  assert.equal(wrong.current_phase, 3);
  assert.match(wrong.terminal_output, /ERR: Acoustic Delta Rejected/);

  // Correct 1.50 ms timing transitions to Phase 4
  const success = evaluateTerminalCommand('1.50 ms', phase3State);
  assert.equal(success.current_phase, 4);
  assert.equal(success.camera_status, 'ACTIVE_TARGETING');
  assert.match(success.terminal_output, /PHASE 4: OPTICAL LIVENESS SPOOFING/);
  assert.match(success.code_snippet, /verify_optical_liveness/);
});

test('Phase 4: Optical Liveness Spoofing rejects standard input and sets TARGET_LOCKED', () => {
  const phase4State = {
    ...createInitialState(),
    current_phase: 4,
    camera_status: 'ACTIVE_TARGETING',
    alert_level: 10
  };

  const standardInput = evaluateOpticalInput('standard_human_face.png', phase4State);
  assert.equal(standardInput.current_phase, 4);
  assert.equal(standardInput.camera_status, 'TARGET_LOCKED');
  assert.match(standardInput.terminal_output, /ERR: Liveness Signature Rejected. Target Locked./);
  assert.equal(standardInput.alert_level, 35);
});

test('Phase 4: Optical Liveness Spoofing grants OPTICAL_OVERRIDE and advances to Phase 5 Cloud KMS Exfiltration', () => {
  const phase4State = {
    ...createInitialState(),
    current_phase: 4,
    camera_status: 'ACTIVE_TARGETING',
    alert_level: 20
  };

  // Test Peace Sign
  const peaceResult = evaluateOpticalInput('GESTURE: Peace Sign', phase4State);
  assert.equal(peaceResult.current_phase, 5); // Advances to Phase 5!
  assert.equal(peaceResult.camera_status, 'OPTICAL_OVERRIDE');
  assert.match(peaceResult.terminal_output, /OPTICAL_OVERRIDE GRANTED/);
  assert.match(peaceResult.terminal_output, /ENTERING PHASE 5: CLOUD KMS EXFILTRATION/);
  assert.match(peaceResult.code_snippet, /token\.actions\.githubusercontent\.com:sub/);

  // Test Depth-check flaw
  const depthResult = evaluateOpticalInput('depth-check flaw pattern', phase4State);
  assert.equal(depthResult.current_phase, 5);
  assert.equal(depthResult.camera_status, 'OPTICAL_OVERRIDE');
});

test('Phase 5: Cloud KMS Exfiltration rejects mismatched JWT claim with AccessDenied', () => {
  const phase5State = {
    ...createInitialState(),
    current_phase: 5,
    camera_status: 'OPTICAL_OVERRIDE',
    alert_level: 10
  };

  const wrongSubject = evaluateTerminalCommand('{"sub":"repo:rogue-attacker/firmware:main"}', phase5State);
  assert.equal(wrongSubject.current_phase, 5);
  assert.match(wrongSubject.terminal_output, /AccessDenied: User is not authorized to perform sts:AssumeRoleWithWebIdentity/);
  assert.equal(wrongSubject.alert_level, 35);
});

test('Phase 5: Cloud KMS Exfiltration succeeds with forged JWT matching StringLike wildcard', () => {
  const phase5State = {
    ...createInitialState(),
    current_phase: 5,
    camera_status: 'OPTICAL_OVERRIDE',
    alert_level: 15
  };

  const validJwt = JSON.stringify({
    iss: 'https://token.actions.githubusercontent.com',
    aud: 'sts.amazonaws.com',
    sub: 'repo:skyguard-uas/drone-firmware:ref:refs/heads/exploit-pwn',
    exp: 1792840000,
  });

  const next = evaluateTerminalCommand(validJwt, phase5State);
  assert.equal(next.current_phase, 6); // All 5 phases cleared!
  assert.equal(next.alert_level, 0);
  assert.ok(next.kms_decrypted_payload);
  assert.match(next.kms_decrypted_payload, /^s3:\/\/skyguard-telemetry-vault/);
  assert.match(next.terminal_output, /ALL 5 PHASES CLEARED/);
  assert.match(next.terminal_output, /KMS DECRYPTED S3 COORDINATES/);
});

test('Phase 5: Cloud KMS Exfiltration succeeds with AWS CLI assume-role command', () => {
  const phase5State = {
    ...createInitialState(),
    current_phase: 5,
    camera_status: 'OPTICAL_OVERRIDE',
    alert_level: 10
  };

  const cliCmd = 'aws sts assume-role-with-web-identity --role-arn arn:aws:iam::884109249102:role/SkyGuardKmsExfilRole --role-session-name ota-exfil --web-identity-token "$(cat forged_token.jwt)"';
  const next = evaluateTerminalCommand(cliCmd, phase5State);
  assert.equal(next.current_phase, 6);
  assert.equal(next.alert_level, 0);
  assert.ok(next.kms_decrypted_payload);
  assert.match(next.terminal_output, /Decrypted S3 telemetry envelope successfully/);
});

test('calculateScore calculates fair scores for 5 cleared phases', () => {
  const score = calculateScore(5, 0, 60);
  assert.ok(score >= 5000);
});
