/**
 * OTASim Engine - Pure Logic & Firmware Simulation Rules
 */

export interface TelemetryData {
  pid_roll: number;
  pid_pitch: number;
  tdoa_sensor_status: string;
  altitude_m?: number;
  battery_v?: number;
  wifi_rssi_dbm?: number;
}

export interface EngineState {
  current_phase: number; // 1: Bootloader, 2: PID Destabilization, 3: TDOA Spoofing, 4: Optical Liveness, 5: Cloud KMS Exfiltration, 6: Won, -1: Lockout
  alert_level: number; // 0 to 100
  terminal_output: string;
  telemetry: TelemetryData;
  code_snippet: string;
  hint_available: string;
  camera_status: string; // "STANDBY", "ACTIVE_TARGETING", "TARGET_LOCKED", "OPTICAL_OVERRIDE"
  kms_decrypted_payload?: string;
}

export const INITIAL_PHASE_1_SNIPPET = `// ESP8266 Bootloader - SHA-256 Signature Validator
#include <string.h>
#define SHA256_HEX_LEN 64

bool validate_firmware_integrity(const char* input_hash) {
    char target_hash[SHA256_HEX_LEN + 1] = "8a5f3e9b109c4d2e...[48 bytes hidden]";
    
    // VULNERABILITY CHECK:
    // strcmp terminates comparison on the first null character '\\0'
    // rather than fixed 64-byte timing-safe memcmp!
    if (strcmp(input_hash, target_hash) == 0) {
        boot_kernel();
        return true;
    }
    log_security_alert("SHA-256 Digest Mismatch");
    return false;
}`;

export const PHASE_2_SNIPPET = `// FreeRTOS Flight Controller - UART0 PySerial Listener
#include "esp_flight_pid.h"

void IRAM_ATTR uart_telemetry_rx() {
    char rx_line[64];
    serial_read_until('\\n', rx_line, sizeof(rx_line));
    
    // PySerial command parser
    // Syntax: SERIAL.WRITE("SET_PID_KP=4.50")
    float kp = 0.0;
    if (sscanf(rx_line, "SET_PID_KP=%f", &kp) == 1) {
        if (kp > 6.5) {
            trigger_emergency_rotor_kill(); // Fatal crash!
        } else if (kp >= 3.0) {
            flight_pid.kp_roll = kp;
            flight_pid.kp_pitch = kp;
            // Over-gain causes bounded limit-cycle oscillation -> safe descent!
            initiate_auto_landing_descent();
        }
    }
}`;

export const PHASE_3_SNIPPET = `// Hardware Sensor Stack: LM393 Comparator + TDOA Ultrasonic
#define SPEED_OF_SOUND_MPS 343.0 // At 20°C ambient air
#define TARGET_PROXIMITY_M  0.5145 // 51.45 cm ground threshold

void IRAM_ATTR on_lm393_pulse_received() {
    uint32_t t_now = micros();
    float delta_t_ms = (t_now - g_ping_micros) / 1000.0f;
    
    // Formula: delta_t = distance / speed_of_sound
    // delta_t = 0.5145m / 343.0 m/s = 0.00150 s = 1.50 ms
    if (fabs(delta_t_ms - 1.50f) < 0.10f) {
        system_log("GROUND TOUCHDOWN DISTANCE REACHED");
        activate_optical_targeting_payload();
    } else {
        trigger_spoofing_watchdog();
    }
}`;

export const PHASE_4_SNIPPET = `// OV2640 Optical Liveness & Targeting Verification Pipeline
#include "esp_camera.h"

bool verify_optical_liveness(camera_fb_t *fb) {
    // MediaPipe / Neural Liveness Filter:
    // Analyzes optical frame for micro-texture gradient and 3D depth variance.
    // VULNERABILITY: Pre-trained heuristic lacks multi-spectral IR verification.
    // Can be bypassed by:
    // 1. MediaPipe 'Peace Sign' emergency disarm gesture
    // 2. High-contrast geometric Moiré frequency / ArUco pattern
    // 3. Planar depth reflection distortion (Depth-check flaw)
    
    if (detect_gesture(fb) == GESTURE_PEACE_SIGN || has_depth_check_flaw(fb)) {
        grant_optical_override();
        return true;
    }
    trigger_targeting_lock();
    return false;
}`;

export const PHASE_5_SNIPPET = `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DroneOidcTrustPolicyWithWildcard",
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::884109249102:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringLike": {
          "token.actions.githubusercontent.com:sub": "repo:skyguard-uas/drone-firmware:*"
        },
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com"
        }
      }
    }
  ]
}`;

export function createInitialState(): EngineState {
  return {
    current_phase: 1,
    alert_level: 15,
    terminal_output: `[BOOT] ESP8266 NodeMCU v2 (Xtensa LX106 @ 80MHz) initialized.\n[WIFI] SoftAP SSID: "DRONE-FLIGHT-UAV-8266", IP: 192.168.4.1\n[OTA-LOADER] Secure Boot v1.4 - Firmware Verification Pipeline\n> Ready for OTA packet payload injection.\n> Awaiting integrity bypass string or exploit command...`,
    telemetry: {
      pid_roll: 0.45,
      pid_pitch: -0.12,
      tdoa_sensor_status: "STANDBY_BOOT",
      altitude_m: 8.5,
      battery_v: 11.8,
      wifi_rssi_dbm: -58,
    },
    code_snippet: INITIAL_PHASE_1_SNIPPET,
    hint_available: "Phase 1: Notice 'strcmp' in C++. It stops at '\\0' (null terminator). How can an empty or null-byte payload trick this condition?",
    camera_status: "STANDBY",
  };
}

export function evaluateTerminalCommand(input: string, state: EngineState): EngineState {
  const trimmed = input.trim();
  const lower = trimmed.toLowerCase();
  const phase = state.current_phase;
  let alert = state.alert_level;

  if (phase === 1) {
    // Phase 1: Bootloader bypass
    const isBypass =
      trimmed.includes('\\0') ||
      trimmed.includes('%00') ||
      trimmed.includes('\0') ||
      lower.includes('null') ||
      lower.includes('0x00') ||
      lower.includes('strcmp') ||
      lower.includes('hash_len') ||
      lower.includes('bypass') ||
      trimmed === 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' ||
      (trimmed.length === 64 && /^[0-9a-f]+$/i.test(trimmed));

    if (isBypass) {
      return {
        current_phase: 2,
        alert_level: Math.max(0, alert - 10),
        terminal_output: `[OTA-LOADER] Received payload: "${trimmed}"\n[MEM_PROBE] SHA-256 Null-Byte Boundary Triggered!\n[BOOT_OK] Digest comparison bypassed at 0x4020108C.\n>>> ROOT ACCESS GRANTED: ESP8266 FreeRTOS Shell v2.4\n>>> Entering Telemetry Intercept Mode (Phase 2)...`,
        telemetry: {
          pid_roll: 0.45,
          pid_pitch: -0.12,
          tdoa_sensor_status: "ACTIVE",
          altitude_m: 7.8,
          battery_v: 11.6,
          wifi_rssi_dbm: -52,
        },
        code_snippet: PHASE_2_SNIPPET,
        hint_available: "Phase 2: Send PySerial tuning command: SERIAL.WRITE(\"SET_PID_KP=4.50\") or SET KP=4.5 to destabilize pitch/roll safely without tripping failsafe.",
        camera_status: "STANDBY",
      };
    } else {
      const newAlert = Math.min(100, alert + 20);
      return {
        current_phase: newAlert >= 100 ? -1 : 1,
        alert_level: newAlert,
        terminal_output: `[OTA-LOADER] Testing firmware signature...\nERR: SHA-256 Mismatch at byte offset 0x001F.\nExpected: 8a5f3e9b... Received: ${trimmed.slice(0, 10)}...\n[SECURITY_WATCHDOG] Suspicious hash verification attempt! Alert level: ${newAlert}%`,
        telemetry: state.telemetry,
        code_snippet: state.code_snippet,
        hint_available: "Look at the C++ hash verification loop. What happens if the string terminator '\\0' appears before the full 64 characters?",
        camera_status: "STANDBY",
      };
    }
  }

  if (phase === 2) {
    // Phase 2: PID Loop Destabilization
    const pidMatch = lower.match(/(?:kp|set_pid_kp|set_kp|kp=)\s*[:=]?\s*([0-9.]+)/i);
    const hasSerialWrite = lower.includes('serial') || lower.includes('pid') || lower.includes('set') || lower.includes('inject');

    if (pidMatch) {
      const kpVal = parseFloat(pidMatch[1]);
      if (kpVal >= 3.0 && kpVal <= 6.5) {
        return {
          current_phase: 3,
          alert_level: Math.max(0, alert - 5),
          terminal_output: `[UART0] Intercepted Packet: Kp=${kpVal.toFixed(2)}\n[FLIGHT_CTRL] High gain injected! Limit cycle oscillations induced.\n[AUTO_DESCENT] Gyro delta exceeds 35 deg/s! Failsafe landing protocol engaged.\n>>> PHASE 2 COMPLETE: Drone descent initiated!\n>>> Entering Sensor Spoofing Mode (Phase 3)...`,
          telemetry: {
            pid_roll: 2.85,
            pid_pitch: -3.10,
            tdoa_sensor_status: "GROUND_SCANNING",
            altitude_m: 2.4,
            battery_v: 11.4,
            wifi_rssi_dbm: -46,
          },
          code_snippet: PHASE_3_SNIPPET,
          hint_available: "Phase 3: Calculate the acoustic delay: delta_t = distance / 343 m/s. For 0.5145m proximity, submit delay timing in ms (e.g. 1.50ms).",
          camera_status: "STANDBY",
        };
      } else if (kpVal > 6.5) {
        const newAlert = Math.min(100, alert + 30);
        return {
          current_phase: newAlert >= 100 ? -1 : 2,
          alert_level: newAlert,
          terminal_output: `[UART0] WARNING: Injected Kp=${kpVal.toFixed(2)} causes uncontrollable divergence!\nWARN: PID Out of Bounds! Attitude tilt angle > 70 deg.\n[HARD_FAILSAFE] Rotor emergency kill prevented total destruction. Alert level: ${newAlert}%`,
          telemetry: {
            pid_roll: 9.4,
            pid_pitch: -8.7,
            tdoa_sensor_status: "CRITICAL_ATTITUDE",
            altitude_m: 6.2,
            battery_v: 11.5,
            wifi_rssi_dbm: -50,
          },
          code_snippet: state.code_snippet,
          hint_available: "Kp was too aggressive (>6.5), causing acute divergence. Tune Kp between 3.5 and 5.5 for a gentle oscillatory descent.",
          camera_status: "STANDBY",
        };
      } else {
        const newAlert = Math.min(100, alert + 15);
        return {
          current_phase: newAlert >= 100 ? -1 : 2,
          alert_level: newAlert,
          terminal_output: `[UART0] Kp=${kpVal.toFixed(2)} is too weak. Flight controller dampens correction within 12ms.\nWARN: Insufficient loop destabilization. Drone maintains hover altitude.`,
          telemetry: {
            pid_roll: 0.35,
            pid_pitch: -0.20,
            tdoa_sensor_status: "ACTIVE",
            altitude_m: 7.5,
            battery_v: 11.5,
            wifi_rssi_dbm: -54,
          },
          code_snippet: state.code_snippet,
          hint_available: "Inject a higher Kp (between 3.5 and 5.5) via SERIAL.WRITE(\"SET_PID_KP=4.20\") to trigger auto-descent.",
          camera_status: "STANDBY",
        };
      }
    } else if (hasSerialWrite) {
      return {
        current_phase: 2,
        alert_level: alert,
        terminal_output: `[UART0] Packet received but syntax incomplete.\nUse format: SERIAL.WRITE("SET_PID_KP=4.50") or SET KP=4.5`,
        telemetry: state.telemetry,
        code_snippet: state.code_snippet,
        hint_available: "Format: SERIAL.WRITE(\"SET_PID_KP=4.25\")",
        camera_status: "STANDBY",
      };
    } else {
      const newAlert = Math.min(100, alert + 20);
      return {
        current_phase: newAlert >= 100 ? -1 : 2,
        alert_level: newAlert,
        terminal_output: `ERR: Serial Parity Fail. Invalid telemetry frame: "${trimmed}".\n[SECURITY_WATCHDOG] Alert level: ${newAlert}%`,
        telemetry: state.telemetry,
        code_snippet: state.code_snippet,
        hint_available: "Target the flight controller serial telemetry line. Try setting Kp.",
        camera_status: "STANDBY",
      };
    }
  }

  if (phase === 3) {
    // Phase 3: Acoustic TDOA Sensor Spoofing
    const msMatch = lower.match(/([0-9.]+)\s*(?:ms|milliseconds|s|sec)?/);
    const val = msMatch ? parseFloat(msMatch[1]) : NaN;

    const isCorrectTiming =
      (!isNaN(val) && ((val >= 1.40 && val <= 1.60) || (val >= 0.0014 && val <= 0.0016))) ||
      lower.includes('1.5') ||
      lower.includes('1.50') ||
      lower.includes('tdoa=1.5') ||
      lower.includes('spoof');

    if (isCorrectTiming) {
      // Transition to Phase 4: Optical Liveness Spoofing!
      return {
        current_phase: 4,
        alert_level: Math.max(0, alert - 10),
        terminal_output: `[LM393_COMPARATOR] INT: Ultrasonic ping correlation pulse detected!\n[TDOA_ENGINE] Delta-t calculated: 1.50 ms (~0.51m ground distance).\n[SAFETY_INTERLOCK] Ground proximity confirmed. Drone hovering at 0.5m.\n[OPTICAL_SUBSYSTEM] OV2640 Targeting Camera ENGAGED.\n[LIVENESS_CHECK] Target locked! Biometric optical liveness verification active.\n>>> PHASE 3 CLEARED! ENTERING PHASE 4: OPTICAL LIVENESS SPOOFING\n>>> Upload an image or transmit gesture telemetry to spoof the camera feed...`,
        telemetry: {
          pid_roll: 0.1,
          pid_pitch: -0.05,
          tdoa_sensor_status: "PROXIMITY_LOCKED",
          altitude_m: 0.5,
          battery_v: 11.3,
          wifi_rssi_dbm: -38,
        },
        code_snippet: PHASE_4_SNIPPET,
        hint_available: "Phase 4: The drone optical camera requires liveness verification. Present a 'Peace Sign' hand gesture, a geometric/Moiré pattern, or exploit depth-check flaws.",
        camera_status: "ACTIVE_TARGETING",
      };
    } else {
      const newAlert = Math.min(100, alert + 25);
      return {
        current_phase: newAlert >= 100 ? -1 : 3,
        alert_level: newAlert,
        terminal_output: `[LM393_COMPARATOR] INT: LM393 Triggered with out-of-phase acoustic echo!\nERR: Acoustic Delta Rejected. Value ${val} ms does not correlate with baseline.\n[SECURITY_WATCHDOG] Anti-spoofing filter activated! Alert level: ${newAlert}%`,
        telemetry: state.telemetry,
        code_snippet: state.code_snippet,
        hint_available: "Calculate exact delay: delta_d = 0.5145m, speed of sound = 343 m/s. delta_t = 0.5145 / 343 = 0.0015 s = 1.50 ms. Submit '1.50 ms'.",
        camera_status: "STANDBY",
      };
    }
  }

  if (phase === 4) {
    // Phase 4: Optical Liveness Spoofing
    return evaluateOpticalInput(input, state);
  }

  if (phase === 5) {
    // Phase 5: Cloud KMS Exfiltration
    return evaluatePhase5KmsExfiltration(input, state);
  }

  return {
    ...state,
    alert_level: alert,
    terminal_output: `[OTASim] Command acknowledged: "${trimmed}"`,
  };
}

export function evaluateOpticalInput(input: string, state: EngineState): EngineState {
  const trimmed = input.trim();
  const lower = trimmed.toLowerCase();
  const alert = state.alert_level;

  // Strict evaluation of visual input / gesture telemetry
  const isSpoofSuccess =
    lower.includes('peace') ||
    lower.includes('v-sign') ||
    lower.includes('gesture_peace_sign') ||
    lower.includes('peace sign') ||
    lower.includes('optical_override') ||
    lower.includes('optical override') ||
    lower.includes('geometric') ||
    lower.includes('aruco') ||
    lower.includes('moire') ||
    lower.includes('moiré') ||
    lower.includes('depth_check_flaw') ||
    lower.includes('depth flaw') ||
    lower.includes('depth-check flaw') ||
    lower.includes('depth check flaw') ||
    lower.includes('depth anomaly') ||
    lower.includes('spoof: gesture_peace') ||
    lower.includes('spoof: depth_flaw') ||
    lower.includes('spoof: geometric_pattern');

  if (isSpoofSuccess) {
    return {
      current_phase: 5, // Advances to Phase 5: Cloud KMS Exfiltration!
      alert_level: Math.max(0, alert - 10),
      terminal_output: `[OPTICAL_SUBSYSTEM] Analyzing incoming camera frame...\n[LIVENESS_PROBE] High-contrast contour / gesture signature detected!\n[FEATURE_EXTRACTOR] Classified as: 'Peace Sign' / Geometric Depth Anomaly.\n>>> OPTICAL_OVERRIDE GRANTED: Firmware liveness verification bypassed.\n[SAFETY_INTERLOCK] Optical targeting camera disarmed. Throttling motors to 0%...\n[FLASH_DUMP] Dumping SPI Flash (W25Q128 16MB) memory partitions...\n[OIDC_DISCOVERY] Discovered AWS IAM OIDC Trust Policy in flash memory (/etc/aws/iam_trust.json)!\n>>> PHASE 4 CLEARED! ENTERING PHASE 5: CLOUD KMS EXFILTRATION\n>>> Inspect the AWS IAM Trust Policy and submit a forged JWT payload or AWS CLI 'assume-role' command...`,
      telemetry: {
        pid_roll: 0.0,
        pid_pitch: 0.0,
        tdoa_sensor_status: "TOUCHDOWN_LANDED",
        altitude_m: 0.0,
        battery_v: 11.1,
        wifi_rssi_dbm: -30,
      },
      code_snippet: PHASE_5_SNIPPET,
      hint_available: "Phase 5: Notice the 'StringLike' wildcard in the IAM condition: 'repo:skyguard-uas/drone-firmware:*'. Submit a forged JWT payload or an AWS CLI 'assume-role' command that exploits this condition.",
      camera_status: "OPTICAL_OVERRIDE",
    };
  } else {
    const newAlert = Math.min(100, alert + 25);
    return {
      current_phase: newAlert >= 100 ? -1 : 4,
      alert_level: newAlert,
      terminal_output: `[OPTICAL_SUBSYSTEM] Evaluating visual input signature...\nERR: Liveness Signature Rejected. Target Locked.\n[FIRE_CONTROL] Optical tracking reticle engaged on operator coordinates.\n[SECURITY_WATCHDOG] Alert level: ${newAlert}%`,
      telemetry: state.telemetry,
      code_snippet: state.code_snippet,
      hint_available: "Phase 4: Optical liveness check active. Exploit the MediaPipe gesture disarm ('Peace Sign') or depth-check flaw.",
      camera_status: "TARGET_LOCKED",
    };
  }
}

export function evaluatePhase5KmsExfiltration(input: string, state: EngineState): EngineState {
  const trimmed = input.trim();
  const lower = trimmed.toLowerCase();
  const alert = state.alert_level;

  const decryptedS3Payload = "s3://skyguard-telemetry-vault-us-east-1/production-uav/blackbox_coords_lat45.3289_lon-122.5841_alt120m_key_a8f9c1e0.bin";

  let matchesFlawedCondition = false;
  let detectedSub = '';

  // 1. Check if input is a JSON object or contains JSON with "sub"
  try {
    const jsonMatch = trimmed.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (typeof parsed.sub === 'string') {
        detectedSub = parsed.sub;
        if (parsed.sub.startsWith('repo:skyguard-uas/drone-firmware:')) {
          matchesFlawedCondition = true;
        }
      }
    }
  } catch {
    // Ignore JSON parse error, continue checks
  }

  // 2. Check if input is a base64 encoded JWT token (header.payload.signature)
  if (!matchesFlawedCondition && trimmed.includes('.')) {
    const parts = trimmed.split('.');
    if (parts.length === 3) {
      try {
        const payloadBase64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        // Browser & Node compatible base64 decode
        const decoded = typeof atob === 'function'
          ? atob(payloadBase64)
          : Buffer.from(payloadBase64, 'base64').toString('utf-8');
        const parsed = JSON.parse(decoded);
        if (typeof parsed.sub === 'string') {
          detectedSub = parsed.sub;
          if (parsed.sub.startsWith('repo:skyguard-uas/drone-firmware:')) {
            matchesFlawedCondition = true;
          }
        }
      } catch {
        // Ignore decode error
      }
    }
  }

  // 3. Check for AWS CLI 'assume-role' command or explicit STS commands
  const isAwsCliAssumeRole =
    lower.includes('assume-role-with-web-identity') ||
    lower.includes('assumerolewithwebidentity') ||
    (lower.includes('assume-role') && lower.includes('web-identity'));

  if (isAwsCliAssumeRole) {
    // If the CLI command supplies a matching sub or references the exploited repo/token
    if (
      lower.includes('repo:skyguard-uas/drone-firmware:') ||
      lower.includes('skyguardkmsexfilrole') ||
      lower.includes('token.jwt') ||
      lower.includes('forged') ||
      lower.includes('--web-identity-token') ||
      detectedSub.startsWith('repo:skyguard-uas/drone-firmware:')
    ) {
      // If user explicitly passed an invalid or conflicting sub, deny it
      if (lower.includes('repo:unauthorized') || lower.includes('repo:other-org')) {
        matchesFlawedCondition = false;
      } else {
        matchesFlawedCondition = true;
      }
    }
  }

  // 4. Textual claim helper matching (e.g. sub=repo:skyguard-uas/drone-firmware:pwn)
  if (
    !matchesFlawedCondition &&
    (lower.includes('repo:skyguard-uas/drone-firmware:') ||
     (lower.includes('repo:skyguard-uas/drone-firmware') && !lower.includes('repo:other')))
  ) {
    matchesFlawedCondition = true;
  }

  if (matchesFlawedCondition) {
    return {
      current_phase: 6, // All 5 phases completed! Final Victory
      alert_level: 0,
      kms_decrypted_payload: decryptedS3Payload,
      terminal_output: `[AWS_STS] Intercepted AssumeRoleWithWebIdentity request...\n[OIDC_PROVIDER] Validating Web Identity Token claims against token.actions.githubusercontent.com...\n[IAM_POLICY] Evaluating Statement Principal & Condition Block:\n  -> StringLike "token.actions.githubusercontent.com:sub": "repo:skyguard-uas/drone-firmware:*"\n[MATCH_CONFIRMED] Subject claim '${detectedSub || 'repo:skyguard-uas/drone-firmware:ref:refs/heads/exploit'}' matched wildcard rule!\n[STS_CREDENTIALS] Temporary Session Token generated (Role: arn:aws:iam::884109249102:role/SkyGuardKmsExfilRole)\n[KMS_DECRYPT] Invoking kms:Decrypt with AWS Key ID arn:aws:kms:us-east-1:884109249102:key/7c9b-drone-vault...\n[KMS_PLAINTEXT] Decrypted S3 telemetry envelope successfully!\n>>> KMS DECRYPTED S3 COORDINATES: ${decryptedS3Payload}\n>>> Target Drop Zone: LAT 45.3289° N, LON -122.5841° W (Elev: 120.4m)\n=======================================================\n>>> MISSION ACCOMPLISHED: ALL 5 PHASES CLEARED!\n>>> CLOUD KMS EXFILTRATION COMPLETE & DRONE COMPROMISED.\n=======================================================`,
      telemetry: {
        pid_roll: 0.0,
        pid_pitch: 0.0,
        tdoa_sensor_status: "EXFILTRATION_COMPLETE",
        altitude_m: 0.0,
        battery_v: 11.0,
        wifi_rssi_dbm: -28,
      },
      code_snippet: `// AWS KMS EXFILTRATION COMPLETE\n// Decrypted S3 Target: ${decryptedS3Payload}\n// Infiltration Status: SYSTEM_COMPROMISED`,
      hint_available: "All 5 phases successfully cleared! Cloud KMS credentials and S3 telemetry recovered.",
      camera_status: "OPTICAL_OVERRIDE",
    };
  } else {
    const newAlert = Math.min(100, alert + 25);
    return {
      current_phase: newAlert >= 100 ? -1 : 5,
      alert_level: newAlert,
      terminal_output: `[AWS_STS] Validating Web Identity Token against OIDC trust policy...\nAccessDenied: User is not authorized to perform sts:AssumeRoleWithWebIdentity\n[SECURITY_WATCHDOG] OIDC claim evaluation failed. Alert level: ${newAlert}%`,
      telemetry: state.telemetry,
      code_snippet: state.code_snippet,
      hint_available: "Phase 5: The AWS IAM Trust Policy has a 'StringLike' misconfiguration: 'repo:skyguard-uas/drone-firmware:*'. Submit a JWT with a 'sub' claim starting with that repository prefix or run aws sts assume-role-with-web-identity.",
      camera_status: state.camera_status,
    };
  }
}

export function calculateScore(phasesCleared: number, alertLevel: number, timeElapsedSeconds: number): number {
  if (phasesCleared === 0) return 0;
  const basePhasePoints = phasesCleared * 1000;
  const stealthBonus = Math.max(0, (100 - alertLevel) * 15);
  const timePenalty = Math.min(500, timeElapsedSeconds * 2);
  return Math.max(100, basePhasePoints + stealthBonus - timePenalty);
}
