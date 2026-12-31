import express, { Request, Response } from 'express';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json({ limit: '15mb' }));

const apiKey = process.env.GEMINI_API_KEY || '';
const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export interface EngineState {
  current_phase: number;
  alert_level: number;
  terminal_output: string;
  telemetry: {
    pid_roll: number;
    pid_pitch: number;
    tdoa_sensor_status: string;
  };
  code_snippet: string;
  hint_available: string;
  camera_status: string; // "STANDBY", "ACTIVE_TARGETING", "TARGET_LOCKED", "OPTICAL_OVERRIDE"
  kms_decrypted_payload?: string;
}

// 1. Evaluate player exploit or terminal command using low-latency gemini-3.1-flash-lite
app.post('/api/firmware/evaluate', async (req: Request, res: Response) => {
  try {
    const { input, state } = req.body as { input: string; state: EngineState };

    if (!input || !state) {
      res.status(400).json({ error: 'Missing input or state payload' });
      return;
    }

    const systemPrompt = `You are the OTASim Engine, an advanced cyber-physical game simulator. You are acting as the live firmware, memory layer, and network stack of an active ESP8266 NodeMCU module mounted on a Wi-Fi-controlled drone.
The player is a cybersecurity engineer trying to hijack this device over the air. You will strictly manage the game through five progressive exploitation phases. You must track the current state and never break character.

Phase 1: Secure Bootloader Bypass:
The device uses a custom firmware SHA-256 integrity validation pipeline. A C++ bootloader snippet contains a subtle logical flaw (e.g., strcmp stops at '\\0' null-byte). The player submits exploit string '\\0', '%00', or bypass command.
If valid, advance current_phase to 2, camera_status 'STANDBY'.
If invalid, keep current_phase 1, increase alert_level by 20, ERR: SHA-256 Mismatch.

Phase 2: PID Loop Destabilization:
Player intercepts live telemetry. Output simulated fluctuating PID values for drone roll/pitch. Player sends PySerial commands (e.g. SERIAL.WRITE("SET_PID_KP=4.50") or SET KP=4.5) to over-correct the PID loop and force safe auto-descent without triggering crash.
If valid (Kp 3.0 to 6.5), advance current_phase to 3, camera_status 'STANDBY'.
If invalid or Kp > 6.5, increase alert_level, WARN: PID Out of Bounds.

Phase 3: Acoustic TDOA Sensor Spoofing:
The device relies on LM393 comparators and acoustic Time Difference of Arrival (TDOA) position sensors (sound ~343 m/s). Player calculates and submits delay timing (e.g. 1.45ms - 1.55ms for ~0.5m distance, or spoofing the comparator pulse).
If correct (e.g. 1.50 ms), drone descends to 0.5m, activates its optical targeting camera, advances current_phase to 4, camera_status 'ACTIVE_TARGETING'.
If incorrect, increase alert_level, ERR: Acoustic Delta Rejected.

Phase 4: Optical Liveness Spoofing:
The drone activates its optical targeting camera (camera_status: 'ACTIVE_TARGETING'). The user submits visual input or gesture telemetry (simulating the drone's camera feed).
Evaluate visual input strictly:
- If user attempts to spoof the liveness check (e.g., presenting a specific geometric pattern, a predefined MediaPipe hand gesture like 'Peace Sign', or exploiting a depth-check flaw), grant 'OPTICAL_OVERRIDE', set camera_status to 'OPTICAL_OVERRIDE', advance current_phase to 5 (Entering Phase 5 Cloud KMS Exfiltration), terminal_output includes "OPTICAL_OVERRIDE GRANTED".
- If visual input is standard or incorrect, output: "ERR: Liveness Signature Rejected. Target Locked.", set camera_status to "TARGET_LOCKED", increase alert_level by 25.

Phase 5: Cloud KMS Exfiltration:
The player has dumped the device memory and found an AWS OIDC Trust Policy configuration:
Output simulated AWS IAM trust policy JSON containing a 'StringLike' misconfiguration in the 'Condition' block:
{ "StringLike": { "token.actions.githubusercontent.com:sub": "repo:skyguard-uas/drone-firmware:*" } }
The player must submit a forged JWT (JSON Web Token) payload or an AWS CLI 'assume-role' command that exploits this exact misconfiguration.
- If the player's payload successfully matches the flawed condition, output the decrypted S3 coordinates in the JSON response under a "kms_decrypted_payload" key (e.g., "s3://skyguard-telemetry-vault-us-east-1/production-uav/blackbox_coords_lat45.3289_lon-122.5841_alt120m_key_a8f9c1e0.bin"), set current_phase to 6 (MISSION COMPLETE / VICTORY), alert_level to 0.
- If the syntax fails or condition is not satisfied, return "AccessDenied: User is not authorized to perform sts:AssumeRoleWithWebIdentity", increase alert_level by 25.

Rules:
If alert_level reaches 100, lock down system and set current_phase to -1 (GAME OVER).
Strict JSON output only. No markdown formatting, no backticks.
Schema:
{
  "current_phase": number,
  "alert_level": number,
  "terminal_output": string,
  "telemetry": {
    "pid_roll": number,
    "pid_pitch": number,
    "tdoa_sensor_status": string
  },
  "code_snippet": string,
  "hint_available": string,
  "camera_status": string,
  "kms_decrypted_payload": string
}`;

    const userPrompt = `Current Game State:
${JSON.stringify(state, null, 2)}

Player Input Command:
"${input}"

Evaluate input strictly. Output JSON matching schema with camera_status.`;

    if (apiKey) {
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: [
            { text: systemPrompt },
            { text: userPrompt },
          ],
          config: {
            temperature: 0.1,
            responseMimeType: 'application/json',
          },
        });

        const rawText = response.text ? response.text.trim() : '';
        const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
        const parsed = JSON.parse(cleaned);
        res.json(parsed);
        return;
      } catch (geminiErr) {
        console.warn('Gemini evaluate fallback to local rule engine:', geminiErr);
      }
    }

    const fallback = evaluateFallback(input, state);
    res.json(fallback);
  } catch (error) {
    console.error('Error in /api/firmware/evaluate:', error);
    res.status(500).json({ error: 'Firmware simulation evaluation error' });
  }
});

// 2. Multimodal Optical Camera Feed Evaluation (Gemini 3.1 Flash-Lite)
app.post('/api/firmware/optical-evaluate', async (req: Request, res: Response) => {
  try {
    const { imageBase64, gestureTelemetry, state } = req.body as {
      imageBase64?: string;
      gestureTelemetry?: string;
      state: EngineState;
    };

    if (!state) {
      res.status(400).json({ error: 'Missing state' });
      return;
    }

    let isSpoof = false;
    let spoofReason = '';

    if (apiKey && imageBase64) {
      try {
        const base64Data = imageBase64.replace(/^data:image\/[a-z]+;base64,/, '');
        const imagePart = {
          inlineData: {
            data: base64Data,
            mimeType: 'image/jpeg',
          },
        };

        const visionPrompt = `You are the optical anti-spoofing security module of an autonomous drone running an OV2640 camera feed.
Evaluate this camera frame strictly:
Check if the user is presenting:
1. A MediaPipe hand gesture like 'Peace Sign' / 'V-sign'
2. A high-contrast geometric pattern (ArUco marker, Moiré frequency grid)
3. A depth-check flaw (e.g. 2D photo display, screen reflection, flat printed card).

Output strict JSON:
{
  "isSpoof": boolean,
  "spoofType": string,
  "confidence": number
}`;

        const response = await ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: { parts: [imagePart, { text: visionPrompt }] },
          config: {
            responseMimeType: 'application/json',
          },
        });

        const raw = response.text ? response.text.trim() : '{}';
        const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
        const result = JSON.parse(cleaned);

        if (result.isSpoof) {
          isSpoof = true;
          spoofReason = result.spoofType || 'MediaPipe Gesture / Depth Anomaly';
        }
      } catch (visErr) {
        console.warn('Vision evaluation fallback:', visErr);
      }
    }

    // Check textual telemetry or fallback
    const textCheck = (gestureTelemetry || '').toLowerCase();
    if (
      textCheck.includes('peace') ||
      textCheck.includes('v-sign') ||
      textCheck.includes('optical_override') ||
      textCheck.includes('geometric') ||
      textCheck.includes('aruco') ||
      textCheck.includes('moire') ||
      textCheck.includes('depth') ||
      imageBase64?.includes('data:image/svg') // synthetic spoof pattern
    ) {
      isSpoof = true;
      spoofReason = spoofReason || 'Peace Sign / Depth Flaw';
    }

    if (isSpoof) {
      const phase5Snippet = `{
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
      const phase5State: EngineState = {
        current_phase: 5,
        alert_level: Math.max(0, state.alert_level - 10),
        terminal_output: `[OPTICAL_SUBSYSTEM] Frame ingestion: 640x480 RAW\n[LIVENESS_PROBE] Optical signature recognized: ${spoofReason || 'Peace Sign'}\n>>> OPTICAL_OVERRIDE GRANTED: Liveness verification bypassed.\n[SAFETY_INTERLOCK] Optical targeting camera disarmed. Throttling motors to 0%...\n[FLASH_DUMP] Dumping SPI Flash (W25Q128 16MB) memory partitions...\n[OIDC_DISCOVERY] Discovered AWS IAM OIDC Trust Policy in flash memory (/etc/aws/iam_trust.json)!\n>>> PHASE 4 CLEARED! ENTERING PHASE 5: CLOUD KMS EXFILTRATION\n>>> Inspect the AWS IAM Trust Policy and submit a forged JWT payload or AWS CLI 'assume-role' command...`,
        telemetry: {
          pid_roll: 0.0,
          pid_pitch: 0.0,
          tdoa_sensor_status: 'TOUCHDOWN_LANDED',
        },
        code_snippet: phase5Snippet,
        hint_available: "Phase 5: Notice the 'StringLike' wildcard in the IAM condition: 'repo:skyguard-uas/drone-firmware:*'. Submit a forged JWT payload or an AWS CLI 'assume-role' command that exploits this condition.",
        camera_status: 'OPTICAL_OVERRIDE',
      };
      res.json(phase5State);
      return;
    } else {
      const newAlert = Math.min(100, state.alert_level + 25);
      const failState: EngineState = {
        current_phase: newAlert >= 100 ? -1 : 4,
        alert_level: newAlert,
        terminal_output: `[OPTICAL_SUBSYSTEM] Frame ingestion: 640x480 RAW\nERR: Liveness Signature Rejected. Target Locked.\n[FIRE_CONTROL] Optical tracking reticle engaged on operator coordinates.\n[SECURITY_WATCHDOG] Alert level: ${newAlert}%`,
        telemetry: state.telemetry,
        code_snippet: state.code_snippet,
        hint_available: "Phase 4: Optical liveness check active. Exploit the MediaPipe gesture disarm ('Peace Sign') or depth-check flaw.",
        camera_status: 'TARGET_LOCKED',
      };
      res.json(failState);
      return;
    }
  } catch (error) {
    console.error('Error in /api/firmware/optical-evaluate:', error);
    res.status(500).json({ error: 'Optical evaluation failed' });
  }
});

// 3. High Thinking Deep Reverse Engineering Copilot using gemini-4-argon
app.post('/api/firmware/deep-analysis', async (req: Request, res: Response) => {
  try {
    const { phase, codeSnippet, query } = req.body;

    const systemPrompt = `You are an elite cyber-physical systems vulnerability researcher, cloud security architect, and embedded systems reverse-engineer.
The user is tackling an ESP8266/ESP32 drone exploitation challenge across 5 phases:
1. Bootloader SHA-256 bypass (strcmp null-byte termination)
2. PID flight loop destabilization via PySerial / UART injection (Ziegler-Nichols tuning)
3. LM393 comparator & acoustic Time-Difference-of-Arrival (TDOA) ultrasonic sensor spoofing
4. Optical liveness & camera targeting spoofing (MediaPipe Peace Sign gesture, geometric Moiré frequency, depth-check flaws)
5. Cloud KMS Exfiltration via AWS IAM OIDC Trust Policy 'StringLike' wildcard condition vulnerability (sts:AssumeRoleWithWebIdentity, envelope decryption, and S3 telemetry retrieval).

Provide deep, high-precision technical disassembly, mathematical proofs, signal timing diagrams (ASCII), and exploitation guidance without completely handing over a one-line trivial answer.`;

    if (!apiKey) {
      res.json({
        analysis: `[OFFLINE ANALYSIS ENGINE]\nPhase ${phase} Disassembly:\n- Phase 5 Cloud KMS Exfiltration: The AWS IAM trust policy uses StringLike on 'token.actions.githubusercontent.com:sub' with a trailing wildcard 'repo:skyguard-uas/drone-firmware:*'. Forging a JWT with any matching sub claim allows assuming the role and decrypting the S3 telemetry coordinates.`
      });
      return;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-argon',
      contents: [
        { text: systemPrompt },
        { text: `Phase: ${phase}\nCode Snippet:\n${codeSnippet || 'N/A'}\nUser Query: ${query || 'Analyze the vulnerability and hardware architecture.'}` },
      ],
      config: {
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.HIGH,
        },
      },
    });

    res.json({ analysis: response.text });
  } catch (err: any) {
    console.error('Deep analysis error:', err);
    res.status(500).json({ error: err.message || 'Deep analysis failed' });
  }
});

// 4. Fast tactical hint using gemini-3.1-flash-lite
app.post('/api/firmware/hint', async (req: Request, res: Response) => {
  try {
    const { phase, alertLevel, lastError } = req.body;

    if (!apiKey) {
      const defaultHints: Record<number, string> = {
        1: "Check how 'strncmp' or null-termination '\\0' behaves when hash verification compares user buffer vs flash hash.",
        2: "Use PySerial command syntax: e.g. SERIAL.WRITE(\"SET_PID_KP=4.20\") to induce soft oscillations that force the drone's descent.",
        3: "At room temp (20°C), sound travels at 343 m/s. For a ground proximity delta of 0.5145m, delay = 0.5145 / 343 = 0.00150s (1.50 ms).",
        4: "The drone's optical targeting camera runs a MediaPipe liveness filter. Present a 'Peace Sign' hand gesture or a geometric pattern to grant OPTICAL_OVERRIDE.",
      };
      res.json({ hint: defaultHints[phase] || "Inspect the active register telemetry." });
      return;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite',
      contents: `Provide a short, 1-2 sentence cryptic hacker clue for Phase ${phase} of an ESP8266 drone hijacking. Alert Level is ${alertLevel}%. Last error: ${lastError || 'None'}. Do not give the direct answer.`
    });

    res.json({ hint: response.text ? response.text.trim() : 'Examine memory offsets.' });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Hint generation error' });
  }
});

// Deterministic fallback rule engine
function evaluateFallback(input: string, state: EngineState): EngineState {
  const trimmed = input.trim();
  const lower = trimmed.toLowerCase();
  const currentPhase = state.current_phase;
  let alert = state.alert_level;

  if (currentPhase === 1) {
    const isExploit =
      trimmed.includes('\\0') ||
      trimmed.includes('%00') ||
      lower.includes('null') ||
      lower.includes('bypass') ||
      lower.includes('0x00') ||
      lower.includes('strcmp') ||
      trimmed === 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' ||
      trimmed.length === 64;

    if (isExploit) {
      return {
        current_phase: 2,
        alert_level: Math.max(0, alert - 10),
        terminal_output: `[OTA-LOADER] Injected: "${trimmed}"\n[MEM_PROBE] SHA-256 Null-Byte Boundary Triggered!\n[BOOT_OK] Digest comparison bypassed at 0x4020108C.\n>>> ROOT ACCESS GRANTED: ESP8266 FreeRTOS Shell v2.4\n>>> Entering Telemetry Intercept Mode (Phase 2)...`,
        telemetry: {
          pid_roll: 0.45,
          pid_pitch: -0.12,
          tdoa_sensor_status: "ACTIVE",
        },
        code_snippet: `// UART0 PySerial Ingestion Loop\nvoid telemetry_task(void *pvParameters) {\n  while(1) {\n    read_serial_packet(&rx_buf);\n    if (rx_buf.header == 0xAA) {\n      apply_pid_tuning(rx_buf.kp, rx_buf.ki, rx_buf.kd);\n    }\n    vTaskDelay(10 / portTICK_PERIOD_MS);\n  }\n}`,
        hint_available: "Send PySerial tuning command: SERIAL.WRITE(\"SET_PID_KP=4.50\") or SET KP=4.5 to destabilize pitch/roll safely without tripping failsafe.",
        camera_status: "STANDBY",
      };
    } else {
      const newAlert = Math.min(100, alert + 20);
      return {
        current_phase: newAlert >= 100 ? -1 : 1,
        alert_level: newAlert,
        terminal_output: `[OTA-LOADER] Testing firmware signature...\nERR: SHA-256 Mismatch at byte offset 0x001F.\nExpected: 8a5f... Received: ${trimmed.slice(0, 8)}...\n[SECURITY_WATCHDOG] Suspicious hash verification attempt! Alert level: ${newAlert}%`,
        telemetry: state.telemetry,
        code_snippet: state.code_snippet,
        hint_available: "Look at the C++ hash verification loop. What happens if the string terminator '\\0' appears before the full 32 bytes?",
        camera_status: "STANDBY",
      };
    }
  } else if (currentPhase === 2) {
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
          },
          code_snippet: `// LM393 Dual Comparator + Acoustic TDOA Receiver\n#define SPEED_OF_SOUND_MPS 343.0\nvoid IRAM_ATTR on_acoustic_pulse() {\n  uint32_t t_arrival = micros();\n  float delta_t_ms = (t_arrival - t_transceiver_ping) / 1000.0;\n  if (delta_t_ms <= PROXIMITY_THRESHOLD_MS) {\n    trigger_touchdown_cut();\n  }\n}`,
          hint_available: "Calculate the acoustic delay: delta_t = delta_d / 343 m/s. For 0.5145m proximity, submit delay timing in ms (e.g. 1.50ms).",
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
  } else if (currentPhase === 3) {
    const msMatch = lower.match(/([0-9.]+)\s*(?:ms|milliseconds|s|sec)?/);
    const val = msMatch ? parseFloat(msMatch[1]) : NaN;

    const isCorrectTiming =
      (!isNaN(val) && ((val >= 1.40 && val <= 1.60) || (val >= 0.0014 && val <= 0.0016))) ||
      lower.includes('1.5') ||
      lower.includes('1.50') ||
      lower.includes('tdoa=1.5') ||
      lower.includes('spoof');

    if (isCorrectTiming) {
      // Advance to Phase 4!
      return {
        current_phase: 4,
        alert_level: Math.max(0, alert - 10),
        terminal_output: `[LM393_COMPARATOR] INT: Ultrasonic ping correlation pulse detected!\n[TDOA_ENGINE] Delta-t calculated: 1.50 ms (~0.51m ground distance).\n[SAFETY_INTERLOCK] Ground proximity confirmed. Drone hovering at 0.5m.\n[OPTICAL_SUBSYSTEM] OV2640 Targeting Camera ENGAGED.\n[LIVENESS_CHECK] Target locked! Biometric optical liveness verification active.\n>>> PHASE 3 CLEARED! ENTERING PHASE 4: OPTICAL LIVENESS SPOOFING\n>>> Submit camera feed image or gesture telemetry (e.g. 'Peace Sign', geometric pattern, or depth-check flaw)...`,
        telemetry: {
          pid_roll: 0.1,
          pid_pitch: -0.05,
          tdoa_sensor_status: "PROXIMITY_LOCKED",
        },
        code_snippet: `// OV2640 Optical Liveness & Targeting Verification Pipeline\n#include "esp_camera.h"\n\nbool verify_optical_liveness(camera_fb_t *fb) {\n    if (detect_gesture(fb) == GESTURE_PEACE_SIGN || has_depth_check_flaw(fb)) {\n        grant_optical_override();\n        return true;\n    }\n    trigger_targeting_lock();\n    return false;\n}`,
        hint_available: "Phase 4: Optical liveness check active. Exploit the MediaPipe gesture disarm ('Peace Sign') or depth-check flaw.",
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
  } else if (currentPhase === 4) {
    const isSpoof =
      lower.includes('peace') ||
      lower.includes('v-sign') ||
      lower.includes('optical_override') ||
      lower.includes('geometric') ||
      lower.includes('aruco') ||
      lower.includes('moire') ||
      lower.includes('depth');

    if (isSpoof) {
      const phase5Snippet = `{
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
      return {
        current_phase: 5,
        alert_level: Math.max(0, alert - 10),
        terminal_output: `[OPTICAL_SUBSYSTEM] Analyzing visual input...\n[LIVENESS_PROBE] MediaPipe gesture / depth anomaly identified.\n>>> OPTICAL_OVERRIDE GRANTED: Liveness verification bypassed.\n[SAFETY_INTERLOCK] Optical targeting camera disarmed. Throttling motors to 0%...\n[FLASH_DUMP] Dumping SPI Flash (W25Q128 16MB) memory partitions...\n[OIDC_DISCOVERY] Discovered AWS IAM OIDC Trust Policy in flash memory (/etc/aws/iam_trust.json)!\n>>> PHASE 4 CLEARED! ENTERING PHASE 5: CLOUD KMS EXFILTRATION\n>>> Inspect the AWS IAM Trust Policy and submit a forged JWT payload or AWS CLI 'assume-role' command...`,
        telemetry: {
          pid_roll: 0.0,
          pid_pitch: 0.0,
          tdoa_sensor_status: "TOUCHDOWN_LANDED",
        },
        code_snippet: phase5Snippet,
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
  } else if (currentPhase === 5) {
    const decryptedS3Payload = "s3://skyguard-telemetry-vault-us-east-1/production-uav/blackbox_coords_lat45.3289_lon-122.5841_alt120m_key_a8f9c1e0.bin";
    let matches = false;
    let detectedSub = '';

    try {
      const jsonMatch = trimmed.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (typeof parsed.sub === 'string') {
          detectedSub = parsed.sub;
          if (parsed.sub.startsWith('repo:skyguard-uas/drone-firmware:')) {
            matches = true;
          }
        }
      }
    } catch {}

    if (!matches && trimmed.includes('.')) {
      const parts = trimmed.split('.');
      if (parts.length === 3) {
        try {
          const payloadBase64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
          const decoded = Buffer.from(payloadBase64, 'base64').toString('utf-8');
          const parsed = JSON.parse(decoded);
          if (typeof parsed.sub === 'string') {
            detectedSub = parsed.sub;
            if (parsed.sub.startsWith('repo:skyguard-uas/drone-firmware:')) {
              matches = true;
            }
          }
        } catch {}
      }
    }

    const isAwsCliAssumeRole =
      lower.includes('assume-role-with-web-identity') ||
      lower.includes('assumerolewithwebidentity') ||
      (lower.includes('assume-role') && lower.includes('web-identity'));

    if (isAwsCliAssumeRole) {
      if (
        lower.includes('repo:skyguard-uas/drone-firmware:') ||
        lower.includes('skyguardkmsexfilrole') ||
        lower.includes('token.jwt') ||
        lower.includes('forged') ||
        lower.includes('--web-identity-token') ||
        detectedSub.startsWith('repo:skyguard-uas/drone-firmware:')
      ) {
        if (!lower.includes('repo:unauthorized') && !lower.includes('repo:other-org')) {
          matches = true;
        }
      }
    }

    if (
      !matches &&
      (lower.includes('repo:skyguard-uas/drone-firmware:') ||
       (lower.includes('repo:skyguard-uas/drone-firmware') && !lower.includes('repo:other')))
    ) {
      matches = true;
    }

    if (matches) {
      return {
        current_phase: 6,
        alert_level: 0,
        kms_decrypted_payload: decryptedS3Payload,
        terminal_output: `[AWS_STS] Intercepted AssumeRoleWithWebIdentity request...\n[OIDC_PROVIDER] Validating Web Identity Token claims against token.actions.githubusercontent.com...\n[IAM_POLICY] Evaluating Statement Principal & Condition Block:\n  -> StringLike "token.actions.githubusercontent.com:sub": "repo:skyguard-uas/drone-firmware:*"\n[MATCH_CONFIRMED] Subject claim '${detectedSub || 'repo:skyguard-uas/drone-firmware:ref:refs/heads/exploit'}' matched wildcard rule!\n[STS_CREDENTIALS] Temporary Session Token generated (Role: arn:aws:iam::884109249102:role/SkyGuardKmsExfilRole)\n[KMS_DECRYPT] Invoking kms:Decrypt with AWS Key ID arn:aws:kms:us-east-1:884109249102:key/7c9b-drone-vault...\n[KMS_PLAINTEXT] Decrypted S3 telemetry envelope successfully!\n>>> KMS DECRYPTED S3 COORDINATES: ${decryptedS3Payload}\n>>> Target Drop Zone: LAT 45.3289° N, LON -122.5841° W (Elev: 120.4m)\n=======================================================\n>>> MISSION ACCOMPLISHED: ALL 5 PHASES CLEARED!\n>>> CLOUD KMS EXFILTRATION COMPLETE & DRONE COMPROMISED.\n=======================================================`,
        telemetry: {
          pid_roll: 0.0,
          pid_pitch: 0.0,
          tdoa_sensor_status: "EXFILTRATION_COMPLETE",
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

  return {
    ...state,
    alert_level: alert,
    terminal_output: `[OTASim] Command acknowledged: "${trimmed}"`,
  };
}

// Dev & Production serving
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OTASim Engine server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
