import React, { useState, useEffect, useRef } from 'react';
import {
  Terminal as TerminalIcon,
  Code2,
  BrainCircuit,
  Trophy,
  ChevronDown,
  ChevronUp,
  Send,
  Lightbulb,
  Sparkles,
  HelpCircle,
  Camera,
  Upload,
  Scan,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  Cloud,
  Key,
  FileCode,
} from 'lucide-react';
import { sound } from '../audio/sound';
import { EngineState } from '../game/engine';

interface HackerTerminalProps {
  engineState: EngineState;
  onExecuteCommand: (cmd: string) => Promise<void>;
  onExecuteOpticalSpoof?: (imageBase64?: string, gestureTelemetry?: string) => Promise<void>;
  isProcessing: boolean;
  onRequestDeepAnalysis: (query?: string) => Promise<string>;
  onRequestHint: () => Promise<string>;
  leaderboardData: any[];
}

export const HackerTerminal: React.FC<HackerTerminalProps> = ({
  engineState,
  onExecuteCommand,
  onExecuteOpticalSpoof,
  isProcessing,
  onRequestDeepAnalysis,
  onRequestHint,
  leaderboardData,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<'terminal' | 'optical' | 'cloud_kms' | 'firmware' | 'copilot' | 'leaderboard'>('terminal');
  const [inputCommand, setInputCommand] = useState('');
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [copilotQuery, setCopilotQuery] = useState('');
  const [copilotResponse, setCopilotResponse] = useState<string>('');
  const [isCopilotLoading, setIsCopilotLoading] = useState(false);
  const [tacticalHint, setTacticalHint] = useState<string>(engineState.hint_available);
  const [isHintLoading, setIsHintLoading] = useState(false);

  // Cloud KMS Exfiltration State
  const [forgedJwtSub, setForgedJwtSub] = useState('repo:skyguard-uas/drone-firmware:ref:refs/heads/exploit-pwn');
  const [awsCliCommand, setAwsCliCommand] = useState('aws sts assume-role-with-web-identity --role-arn arn:aws:iam::884109249102:role/SkyGuardKmsExfilRole --role-session-name ota-exfil --web-identity-token "$(cat forged_token.jwt)"');

  // Optical Feed State
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [webcamActive, setWebcamActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const terminalScrollRef = useRef<HTMLDivElement>(null);

  // Auto-switch tabs based on phase progression
  useEffect(() => {
    if (engineState.current_phase === 4) {
      setActiveTab('optical');
      sound.playWarning();
    } else if (engineState.current_phase === 5) {
      setActiveTab('cloud_kms');
      sound.playPhaseSuccess();
    }
  }, [engineState.current_phase]);

  // Auto-scroll terminal to bottom on update
  useEffect(() => {
    if (terminalScrollRef.current) {
      terminalScrollRef.current.scrollTop = terminalScrollRef.current.scrollHeight;
    }
  }, [engineState.terminal_output]);

  // Update hint when state changes
  useEffect(() => {
    setTacticalHint(engineState.hint_available);
  }, [engineState.hint_available]);

  // Handle WebCam stream
  useEffect(() => {
    let stream: MediaStream | null = null;
    if (webcamActive && activeTab === 'optical') {
      navigator.mediaDevices?.getUserMedia({ video: true, audio: false })
        .then((s) => {
          stream = s;
          if (videoRef.current) {
            videoRef.current.srcObject = s;
            videoRef.current.play().catch(() => {});
          }
        })
        .catch((err) => {
          console.warn('Webcam access unavailable:', err);
          setWebcamActive(false);
        });
    }

    return () => {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [webcamActive, activeTab]);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cmd = inputCommand.trim();
    if (!cmd || isProcessing) return;

    sound.playKeyClick();
    setCommandHistory((prev) => [...prev, cmd]);
    setHistoryIndex(-1);
    setInputCommand('');
    await onExecuteCommand(cmd);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (commandHistory.length === 0) return;
      const nextIdx = historyIndex === -1 ? commandHistory.length - 1 : Math.max(0, historyIndex - 1);
      setHistoryIndex(nextIdx);
      setInputCommand(commandHistory[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex === -1) return;
      const nextIdx = historyIndex + 1;
      if (nextIdx >= commandHistory.length) {
        setHistoryIndex(-1);
        setInputCommand('');
      } else {
        setHistoryIndex(nextIdx);
        setInputCommand(commandHistory[nextIdx]);
      }
    }
  };

  const handleQuickInject = (payload: string) => {
    sound.playKeyClick();
    setInputCommand(payload);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedImage(reader.result);
        setSelectedPreset(null);
        sound.playKeyClick();
      }
    };
    reader.readAsDataURL(file);
  };

  // Generate synthetic spoof pattern on a 2D canvas
  const handleSelectPreset = (type: 'peace_sign' | 'geometric' | 'depth_flaw' | 'standard_face') => {
    sound.playKeyClick();
    setSelectedPreset(type);

    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 240;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 320, 240);

    if (type === 'peace_sign') {
      // Draw hand peace sign silhouette
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      // Index & middle fingers
      ctx.beginPath();
      ctx.moveTo(130, 200);
      ctx.lineTo(130, 110);
      ctx.lineTo(110, 50); // index
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(130, 110);
      ctx.lineTo(170, 50); // middle
      ctx.stroke();

      // Folded ring & pinky
      ctx.beginPath();
      ctx.arc(160, 140, 20, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = '14px monospace';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('MediaPipe: Peace Sign Disarm', 35, 225);
    } else if (type === 'geometric') {
      // High-contrast Moiré / ArUco pattern
      ctx.fillStyle = '#ffffff';
      for (let i = 20; i < 300; i += 20) {
        ctx.fillRect(i, 30, 10, 180);
      }
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(60, 60, 80, 80);
      ctx.fillStyle = '#000000';
      ctx.fillRect(80, 80, 40, 40);

      ctx.font = '14px monospace';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('Geometric Moiré Frequency Filter', 25, 225);
    } else if (type === 'depth_flaw') {
      // 2D screen planar reflection distortion
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 4;
      ctx.strokeRect(40, 30, 240, 150);
      ctx.beginPath();
      ctx.moveTo(40, 30);
      ctx.lineTo(280, 180);
      ctx.stroke();

      ctx.font = '14px monospace';
      ctx.fillStyle = '#f43f5e';
      ctx.fillText('Depth-Check Planar Reflection Anomaly', 20, 225);
    } else {
      // Standard human face outline
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(160, 100, 50, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(140, 90, 6, 0, Math.PI * 2);
      ctx.arc(180, 90, 6, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = '14px monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('Standard Human Face (No Spoof)', 40, 225);
    }

    setUploadedImage(canvas.toDataURL('image/jpeg'));
  };

  const handleTransmitOpticalFeed = async () => {
    if (isProcessing) return;
    sound.playKeyClick();

    if (onExecuteOpticalSpoof) {
      let telemetryDesc = '';
      if (selectedPreset === 'peace_sign') telemetryDesc = 'MediaPipe Peace Sign Hand Gesture';
      else if (selectedPreset === 'geometric') telemetryDesc = 'Geometric Moiré Pattern';
      else if (selectedPreset === 'depth_flaw') telemetryDesc = 'Depth-Check Flaw Anomaly';
      else if (selectedPreset === 'standard_face') telemetryDesc = 'Standard Human Face Baseline';
      else telemetryDesc = 'Uploaded Frame Spoof';

      await onExecuteOpticalSpoof(uploadedImage || undefined, telemetryDesc);
    } else {
      // Fallback command execution
      let cmd = 'Peace Sign Gesture';
      if (selectedPreset === 'depth_flaw') cmd = 'Depth-Check Flaw';
      else if (selectedPreset === 'geometric') cmd = 'Geometric Pattern';
      else if (selectedPreset === 'standard_face') cmd = 'Standard Face';
      await onExecuteCommand(cmd);
    }
  };

  const handleRunCopilotAnalysis = async (customPrompt?: string) => {
    const q = customPrompt || copilotQuery || 'Analyze the vulnerability and provide theoretical exploit mechanics.';
    setIsCopilotLoading(true);
    sound.playKeyClick();
    try {
      const resp = await onRequestDeepAnalysis(q);
      setCopilotResponse(resp);
    } catch {
      setCopilotResponse('Unable to reach high-thinking reverse engineering engine.');
    } finally {
      setIsCopilotLoading(false);
    }
  };

  const handleGetTacticalHint = async () => {
    setIsHintLoading(true);
    sound.playKeyClick();
    try {
      const h = await onRequestHint();
      setTacticalHint(h);
    } catch {
      setTacticalHint(engineState.hint_available);
    } finally {
      setIsHintLoading(false);
    }
  };

  // Quick exploit payload pills by phase
  const getPillsForPhase = () => {
    if (engineState.current_phase === 1) {
      return [
        { label: "Inject '\\0' Null-Byte", cmd: '\\0' },
        { label: "Inject '%00' Payload", cmd: '%00' },
        { label: 'Bypass Command', cmd: 'strcmp_bypass' },
        { label: 'Empty SHA-256 Digest', cmd: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
      ];
    } else if (engineState.current_phase === 2) {
      return [
        { label: 'SERIAL: Safe Kp=4.50', cmd: 'SERIAL.WRITE("SET_PID_KP=4.50")' },
        { label: 'SET KP=4.20', cmd: 'SET KP=4.20' },
        { label: 'Weak Gain: Kp=1.20', cmd: 'SET KP=1.20' },
        { label: 'Extreme Over-Gain: Kp=8.50', cmd: 'SET KP=8.50' },
      ];
    } else if (engineState.current_phase === 3) {
      return [
        { label: 'Spoof Delay: 1.50 ms', cmd: '1.50 ms' },
        { label: 'Spoof Delay: 1.48 ms', cmd: '1.48 ms' },
        { label: 'High Delay: 4.50 ms', cmd: '4.50 ms' },
        { label: 'Full Spoof Packet', cmd: 'spoof tdoa=1.50ms' },
      ];
    } else if (engineState.current_phase === 4) {
      return [
        { label: 'Gesture: Peace Sign', cmd: 'GESTURE: PEACESIGN' },
        { label: 'Spoof: Depth-Check Flaw', cmd: 'SPOOF: DEPTH_FLAW' },
        { label: 'Spoof: Geometric Pattern', cmd: 'SPOOF: GEOMETRIC_PATTERN' },
        { label: 'Standard Face (Test Lock)', cmd: 'TEST: STANDARD_FACE' },
      ];
    } else if (engineState.current_phase === 5) {
      return [
        { label: 'Forged JWT (repo:skyguard-uas/drone-firmware:pwn)', cmd: '{"iss":"https://token.actions.githubusercontent.com","aud":"sts.amazonaws.com","sub":"repo:skyguard-uas/drone-firmware:ref:refs/heads/exploit-pwn"}' },
        { label: 'AWS CLI: AssumeRoleWithWebIdentity', cmd: 'aws sts assume-role-with-web-identity --role-arn arn:aws:iam::884109249102:role/SkyGuardKmsExfilRole --role-session-name ota-exfil --web-identity-token "$(cat forged_token.jwt)"' },
        { label: 'CLI With Sub Claim', cmd: 'aws sts assume-role-with-web-identity --role-arn arn:aws:iam::884109249102:role/SkyGuardKmsExfilRole --web-identity-token sub=repo:skyguard-uas/drone-firmware:main' },
        { label: 'Test Unauthorized Sub (AccessDenied)', cmd: '{"sub":"repo:unauthorized-org/drone-firmware:main"}' },
      ];
    }
    return [];
  };

  return (
    <div
      className={`fixed bottom-2 left-1/2 -translate-x-1/2 w-full max-w-4xl px-3 sm:px-4 z-30 transition-all duration-300 pointer-events-auto select-none ${
        isCollapsed ? 'translate-y-[calc(100%-42px)]' : 'translate-y-0'
      }`}
      data-testid="hacker-terminal-dock"
    >
      <div className="bg-slate-950/95 border border-cyan-500/30 rounded-2xl shadow-2xl shadow-cyan-950/40 overflow-hidden font-mono flex flex-col">
        {/* Dock Header & Tab Navigation */}
        <div className="flex items-center justify-between px-3 py-2 bg-slate-900/90 border-b border-slate-800">
          <div className="flex items-center space-x-1 sm:space-x-2">
            <button
              onClick={() => {
                sound.playKeyClick();
                setActiveTab('terminal');
              }}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === 'terminal'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-[0_0_10px_rgba(6,182,212,0.2)]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <TerminalIcon className="w-3.5 h-3.5 text-cyan-400" />
              <span>Shell Console</span>
            </button>

            {/* Phase 4 Optical Feed Tab */}
            <button
              onClick={() => {
                sound.playKeyClick();
                setActiveTab('optical');
              }}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === 'optical'
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-[0_0_10px_rgba(244,63,94,0.2)]'
                  : engineState.current_phase === 4
                  ? 'bg-rose-950/50 text-rose-400 border border-rose-600/40 animate-pulse'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Camera className="w-3.5 h-3.5 text-rose-400" />
              <span>Optical Feed {engineState.current_phase === 4 && '(ACTIVE)'}</span>
            </button>

            {/* Phase 5 Cloud KMS & IAM Tab */}
            <button
              onClick={() => {
                sound.playKeyClick();
                setActiveTab('cloud_kms');
              }}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === 'cloud_kms'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-[0_0_10px_rgba(245,158,11,0.2)]'
                  : engineState.current_phase === 5
                  ? 'bg-amber-950/60 text-amber-400 border border-amber-500/50 animate-pulse'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Cloud className="w-3.5 h-3.5 text-amber-400" />
              <span>Cloud KMS {engineState.current_phase === 5 && '(ACTIVE)'}</span>
            </button>

            <button
              onClick={() => {
                sound.playKeyClick();
                setActiveTab('firmware');
              }}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === 'firmware'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-[0_0_10px_rgba(6,182,212,0.2)]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Code2 className="w-3.5 h-3.5 text-amber-400" />
              <span>Firmware C++</span>
            </button>

            <button
              onClick={() => {
                sound.playKeyClick();
                setActiveTab('copilot');
              }}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === 'copilot'
                  ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40 shadow-[0_0_10px_rgba(168,85,247,0.2)]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <BrainCircuit className="w-3.5 h-3.5 text-purple-400" />
              <span>AI Copilot</span>
            </button>

            <button
              onClick={() => {
                sound.playKeyClick();
                setActiveTab('leaderboard');
              }}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === 'leaderboard'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-[0_0_10px_rgba(16,185,129,0.2)]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Trophy className="w-3.5 h-3.5 text-emerald-400" />
              <span>Rankings</span>
            </button>
          </div>

          {/* Right Collapse Toggle */}
          <div className="flex items-center space-x-2">
            <button
              onClick={() => {
                sound.playKeyClick();
                handleGetTacticalHint();
              }}
              disabled={isHintLoading}
              className="flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 text-xs transition cursor-pointer"
              title="Get Tactical Hint (Gemini 3.1 Flash-Lite)"
            >
              <Lightbulb className="w-3 h-3" />
              <span>Hint</span>
            </button>

            <button
              onClick={() => {
                sound.playKeyClick();
                setIsCollapsed(!isCollapsed);
              }}
              className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition cursor-pointer"
              aria-label={isCollapsed ? 'Expand Console' : 'Collapse Console'}
            >
              {isCollapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Tab 1: Terminal Shell */}
        {activeTab === 'terminal' && (
          <div className="flex flex-col h-64 sm:h-72">
            {/* Terminal Log Output Window */}
            <div
              ref={terminalScrollRef}
              className="flex-1 p-3 overflow-y-auto font-mono text-xs text-slate-200 bg-black/60 space-y-1 scrollbar-thin select-text"
            >
              <div className="text-slate-500 text-[10px] pb-1 border-b border-slate-900">
                [ESP8266_NODE_MCU_SIMULATOR] // LIVE FIRMWARE UART0 STREAM // SPEED: 115200 BAUD // CAM: {engineState.camera_status}
              </div>
              <pre className="whitespace-pre-wrap leading-relaxed text-cyan-300/90 font-mono">
                {engineState.terminal_output}
              </pre>
            </div>

            {/* Tactical Hint Strip */}
            {tacticalHint && (
              <div className="px-3 py-1.5 bg-amber-950/30 border-t border-amber-900/30 text-[11px] text-amber-300 flex items-center justify-between">
                <div className="flex items-center space-x-1.5 truncate">
                  <HelpCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="truncate">{tacticalHint}</span>
                </div>
              </div>
            )}

            {/* Quick Payload Preset Pills */}
            <div className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-900/70 border-t border-slate-800 overflow-x-auto text-[11px]">
              <span className="text-[10px] uppercase text-slate-400 shrink-0">Inject:</span>
              {getPillsForPhase().map((pill, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleQuickInject(pill.cmd)}
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 hover:border-cyan-500/40 shrink-0 transition cursor-pointer"
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {/* Command Input Bar */}
            <form onSubmit={handleSubmit} className="flex items-center px-3 py-2 bg-slate-950 border-t border-slate-800">
              <span className="text-emerald-400 font-bold text-xs mr-2 shrink-0">root@esp8266:~#</span>
              <input
                type="text"
                value={inputCommand}
                onChange={(e) => setInputCommand(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  engineState.current_phase === 1
                    ? 'Enter exploit string (e.g. \\0 or memory override)...'
                    : engineState.current_phase === 2
                    ? 'Enter PySerial command (e.g. SERIAL.WRITE("SET_PID_KP=4.50"))...'
                    : engineState.current_phase === 3
                    ? 'Enter acoustic TDOA delay (e.g. 1.50 ms)...'
                    : engineState.current_phase === 4
                    ? 'Enter optical liveness spoof (e.g. Peace Sign, Depth Flaw)...'
                    : 'Enter forged JWT JSON or AWS CLI assume-role command...'
                }
                disabled={isProcessing || engineState.current_phase === 6 || engineState.current_phase === -1}
                className="flex-1 bg-transparent text-white font-mono text-xs focus:outline-none placeholder:text-slate-500"
                autoFocus
              />
              <button
                type="submit"
                disabled={isProcessing || !inputCommand.trim()}
                className="ml-2 px-3 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 text-slate-950 font-bold text-xs flex items-center space-x-1 transition cursor-pointer"
              >
                <Send className="w-3 h-3" />
                <span>{isProcessing ? 'Transmitting...' : 'Send'}</span>
              </button>
            </form>
          </div>
        )}

        {/* Tab 2: Optical Camera Feed & Liveness Spoofing */}
        {activeTab === 'optical' && (
          <div className="p-3 h-64 sm:h-72 overflow-y-auto bg-slate-950 text-xs flex flex-col justify-between">
            <div className="flex items-center justify-between pb-1.5 border-b border-slate-800 text-[11px]">
              <div className="flex items-center space-x-2">
                <span className="text-rose-400 font-bold">OV2640 OPTICAL TARGETING FEED</span>
                <span className="text-slate-500">// 640x480 RAW</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="text-slate-400">CAMERA STATUS:</span>
                <span
                  className={`font-bold px-2 py-0.5 rounded text-[10px] ${
                    engineState.camera_status === 'OPTICAL_OVERRIDE'
                      ? 'bg-emerald-950 text-emerald-400 border border-emerald-500/40'
                      : engineState.camera_status === 'TARGET_LOCKED'
                      ? 'bg-rose-950 text-rose-400 border border-rose-500/40'
                      : 'bg-cyan-950 text-cyan-300 border border-cyan-500/40'
                  }`}
                >
                  {engineState.camera_status}
                </span>
              </div>
            </div>

            {/* Viewfinder & Feed Area */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 my-2 items-center">
              {/* Drone Camera Viewfinder HUD */}
              <div className="relative h-36 bg-black rounded-xl border border-slate-800 overflow-hidden flex items-center justify-center">
                {uploadedImage ? (
                  <img src={uploadedImage} alt="Optical Feed" className="w-full h-full object-contain" />
                ) : webcamActive ? (
                  <video ref={videoRef} className="w-full h-full object-cover" autoPlay playsInline muted />
                ) : (
                  <div className="text-center p-3 text-slate-500 text-xs">
                    <Scan className="w-8 h-8 mx-auto text-slate-600 mb-1 animate-pulse" />
                    <span>No visual frame loaded. Upload image or pick a spoof pattern below.</span>
                  </div>
                )}

                {/* Reticle HUD overlay */}
                <div className="absolute inset-0 pointer-events-none border border-cyan-500/20 p-2 flex flex-col justify-between">
                  <div className="flex justify-between text-[9px] text-cyan-400/80">
                    <span>FOV: 68&deg;</span>
                    <span>FPS: 30.0</span>
                  </div>
                  {/* Center Crosshair */}
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
                    <div
                      className={`w-12 h-12 border rounded-lg flex items-center justify-center ${
                        engineState.camera_status === 'TARGET_LOCKED'
                          ? 'border-rose-500 shadow-[0_0_15px_rgba(244,63,94,0.5)]'
                          : engineState.camera_status === 'OPTICAL_OVERRIDE'
                          ? 'border-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.5)]'
                          : 'border-cyan-400/60'
                      }`}
                    >
                      <div className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                    </div>
                  </div>
                  <div className="flex justify-between text-[9px] text-slate-400">
                    <span>LIVENESS: MEDIAPIPE</span>
                    <span className="text-amber-400">DEPTH: 0.50m</span>
                  </div>
                </div>
              </div>

              {/* Spoof Pattern Selection & Upload Controls */}
              <div className="space-y-2">
                <div className="text-[10px] text-slate-400 uppercase font-semibold">
                  Select Visual Spoof Pattern or Upload Image:
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSelectPreset('peace_sign')}
                    className={`p-1.5 rounded-lg border text-left text-[11px] transition cursor-pointer ${
                      selectedPreset === 'peace_sign'
                        ? 'bg-cyan-950/80 border-cyan-400 text-cyan-300 font-bold'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    &#9996;&#65039; Peace Sign (MediaPipe)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectPreset('geometric')}
                    className={`p-1.5 rounded-lg border text-left text-[11px] transition cursor-pointer ${
                      selectedPreset === 'geometric'
                        ? 'bg-cyan-950/80 border-cyan-400 text-cyan-300 font-bold'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    &#9638; Geometric / Moiré Grid
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectPreset('depth_flaw')}
                    className={`p-1.5 rounded-lg border text-left text-[11px] transition cursor-pointer ${
                      selectedPreset === 'depth_flaw'
                        ? 'bg-cyan-950/80 border-cyan-400 text-cyan-300 font-bold'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    &#128142; Depth-Check Anomaly
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectPreset('standard_face')}
                    className={`p-1.5 rounded-lg border text-left text-[11px] transition cursor-pointer ${
                      selectedPreset === 'standard_face'
                        ? 'bg-cyan-950/80 border-cyan-400 text-cyan-300 font-bold'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    &#128100; Standard Face (Fail Test)
                  </button>
                </div>

                {/* Upload or WebCam Buttons */}
                <div className="flex items-center space-x-2 pt-1">
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 flex items-center justify-center space-x-1 text-xs cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Custom Image</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setWebcamActive(!webcamActive)}
                    className={`py-1.5 px-3 rounded-lg border flex items-center justify-center space-x-1 text-xs cursor-pointer ${
                      webcamActive
                        ? 'bg-rose-950 border-rose-500 text-rose-300'
                        : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
                    }`}
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{webcamActive ? 'Stop Cam' : 'WebCam'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Transmit Button */}
            <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
              <span className="text-[11px] text-slate-400">
                {engineState.camera_status === 'OPTICAL_OVERRIDE'
                  ? 'Targeting camera disarmed successfully.'
                  : 'Transmit frame to OV2640 optical liveness pipeline:'}
              </span>
              <button
                type="button"
                disabled={isProcessing || !uploadedImage || engineState.camera_status === 'OPTICAL_OVERRIDE'}
                onClick={handleTransmitOpticalFeed}
                className="px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs flex items-center space-x-1.5 transition cursor-pointer shadow-[0_0_15px_rgba(6,182,212,0.3)]"
              >
                <Scan className="w-4 h-4" />
                <span>{isProcessing ? 'Verifying Frame...' : 'Transmit Optical Frame'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Tab: Cloud KMS & IAM Trust Policy Console */}
        {activeTab === 'cloud_kms' && (
          <div className="p-3 h-64 sm:h-72 overflow-y-auto bg-slate-950 text-xs flex flex-col justify-between">
            <div className="space-y-3">
              {/* Header */}
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-800 text-[11px]">
                <div className="flex items-center space-x-2">
                  <Cloud className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-amber-400 font-bold">AWS OIDC IAM TRUST POLICY & KMS EXFILTRATION</span>
                  <span className="text-slate-500">// SPI Flash Extracted</span>
                </div>
                <span className="text-[10px] bg-amber-950 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded font-mono">
                  sts:AssumeRoleWithWebIdentity
                </span>
              </div>

              {/* Decrypted Payload Banner if already decrypted */}
              {engineState.kms_decrypted_payload && (
                <div className="p-2.5 rounded-xl bg-emerald-950/70 border border-emerald-500/50 text-emerald-300">
                  <div className="text-[10px] text-emerald-400 uppercase font-bold flex items-center space-x-1 mb-1">
                    <Key className="w-3 h-3" />
                    <span>Decrypted S3 Telemetry Coordinates:</span>
                  </div>
                  <div className="text-xs font-mono font-bold break-all bg-black/60 p-1.5 rounded border border-emerald-500/30">
                    {engineState.kms_decrypted_payload}
                  </div>
                </div>
              )}

              {/* Trust Policy Viewer */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span className="flex items-center space-x-1 font-semibold text-slate-300">
                    <FileCode className="w-3 h-3 text-cyan-400" />
                    <span>Discovered AWS IAM Trust Policy (/etc/aws/iam_trust.json):</span>
                  </span>
                  <span className="text-amber-400 font-bold">Notice the StringLike Wildcard Flaw!</span>
                </div>
                <div className="p-2.5 rounded-lg bg-black/80 border border-slate-800 font-mono text-[11px] text-slate-300 overflow-x-auto leading-tight select-text">
                  <span className="text-slate-500">&#123;</span><br />
                  <span className="pl-4 text-slate-400">"Version": "2012-10-17",</span><br />
                  <span className="pl-4 text-slate-400">"Statement": [&#123;</span><br />
                  <span className="pl-8 text-cyan-400">"Action": "sts:AssumeRoleWithWebIdentity",</span><br />
                  <span className="pl-8 text-slate-400">"Principal": &#123; "Federated": "arn:aws:iam::884109249102:oidc-provider/token.actions.githubusercontent.com" &#125;,</span><br />
                  <span className="pl-8 text-rose-400 font-bold">"Condition": &#123;</span><br />
                  <span className="pl-12 text-amber-300 font-bold bg-amber-950/40 border border-amber-500/30 rounded px-1 py-0.5 inline-block my-0.5">
                    "StringLike": &#123; "token.actions.githubusercontent.com:sub": "repo:skyguard-uas/drone-firmware:*" &#125;
                  </span><br />
                  <span className="pl-12 text-slate-400">"StringEquals": &#123; "token.actions.githubusercontent.com:aud": "sts.amazonaws.com" &#125;</span><br />
                  <span className="pl-8 text-rose-400 font-bold">&#125;</span><br />
                  <span className="pl-4 text-slate-400">&#125;]</span><br />
                  <span className="text-slate-500">&#125;</span>
                </div>
              </div>

              {/* Exploit Toolset: JWT Forger & AWS CLI */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* Method 1: Forged JWT */}
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
                  <div className="text-[10px] text-cyan-300 font-bold uppercase flex items-center justify-between">
                    <span>1. Forged JWT WebIdentity Payload</span>
                    <span className="text-slate-500 text-[9px]">RFC 7519</span>
                  </div>
                  <div>
                    <label className="text-[9px] text-slate-400 block">Subject (sub) claim:</label>
                    <input
                      type="text"
                      value={forgedJwtSub}
                      onChange={(e) => setForgedJwtSub(e.target.value)}
                      placeholder="repo:skyguard-uas/drone-firmware:..."
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-white font-mono text-[11px] focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => {
                      const payload = JSON.stringify({
                        iss: "https://token.actions.githubusercontent.com",
                        aud: "sts.amazonaws.com",
                        sub: forgedJwtSub.trim(),
                        exp: Math.floor(Date.now() / 1000) + 3600,
                      });
                      onExecuteCommand(payload);
                    }}
                    className="w-full py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 text-slate-950 font-bold text-xs flex items-center justify-center space-x-1 cursor-pointer transition shadow-[0_0_10px_rgba(6,182,212,0.3)]"
                  >
                    <Send className="w-3 h-3" />
                    <span>Transmit Forged JWT Token</span>
                  </button>
                </div>

                {/* Method 2: AWS CLI Assume-Role */}
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
                  <div className="text-[10px] text-amber-300 font-bold uppercase flex items-center justify-between">
                    <span>2. AWS CLI STS Assume-Role</span>
                    <span className="text-slate-500 text-[9px]">AWS CLI v2</span>
                  </div>
                  <div>
                    <label className="text-[9px] text-slate-400 block">Shell Command:</label>
                    <input
                      type="text"
                      value={awsCliCommand}
                      onChange={(e) => setAwsCliCommand(e.target.value)}
                      placeholder="aws sts assume-role-with-web-identity ..."
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-white font-mono text-[11px] focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => onExecuteCommand(awsCliCommand.trim())}
                    className="w-full py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 text-slate-950 font-bold text-xs flex items-center justify-center space-x-1 cursor-pointer transition shadow-[0_0_10px_rgba(245,158,11,0.3)]"
                  >
                    <Send className="w-3 h-3" />
                    <span>Execute Assume-Role Command</span>
                  </button>
                </div>
              </div>

              {/* Quick Action Test Buttons */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800/80">
                <span className="text-[10px] text-slate-400">Quick Exploits:</span>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => onExecuteCommand('{"iss":"https://token.actions.githubusercontent.com","aud":"sts.amazonaws.com","sub":"repo:skyguard-uas/drone-firmware:ref:refs/heads/exploit-pwn"}')}
                  className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 text-[10px] cursor-pointer"
                >
                  Forged JWT (exploit-pwn)
                </button>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => onExecuteCommand('aws sts assume-role-with-web-identity --role-arn arn:aws:iam::884109249102:role/SkyGuardKmsExfilRole --role-session-name ota-exfil --web-identity-token "$(cat forged_token.jwt)"')}
                  className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 text-[10px] cursor-pointer"
                >
                  AWS CLI AssumeRole
                </button>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => onExecuteCommand('{"sub":"repo:unauthorized-corp/rogue-drone:main"}')}
                  className="px-2 py-1 rounded bg-rose-950/40 hover:bg-rose-900/40 text-rose-300 border border-rose-800/40 text-[10px] cursor-pointer"
                >
                  Test Invalid Sub (Expect AccessDenied)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Firmware C++ Code Inspector */}
        {activeTab === 'firmware' && (
          <div className="p-3 h-64 sm:h-72 overflow-y-auto bg-slate-950 text-xs">
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-2 pb-1 border-b border-slate-800">
              <span>TARGET FIRMWARE SOURCE // DECOMPILED FROM SPI FLASH (0x40200000)</span>
              <span className="text-amber-400 font-semibold">PHASE {engineState.current_phase} HOOK</span>
            </div>
            <pre className="p-3 rounded-lg bg-black/70 border border-slate-800 text-emerald-300 leading-relaxed font-mono overflow-x-auto select-text">
              {engineState.code_snippet}
            </pre>
            <div className="mt-3 p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 text-[11px] text-slate-300">
              <span className="text-cyan-400 font-bold uppercase">Hardware Memory Map:</span> Xtensa LX106 core,
              4MB SPI Flash mapped to 0x40200000, OV2640 Camera FIFO on I2S DMA, FreeRTOS telemetry hook.
            </div>
          </div>
        )}

        {/* Tab 4: AI Cyber Copilot (High Thinking Gemini 4 Argon) */}
        {activeTab === 'copilot' && (
          <div className="p-3 h-64 sm:h-72 overflow-y-auto bg-slate-950 text-xs flex flex-col justify-between">
            <div className="space-y-2 mb-2 overflow-y-auto flex-1 select-text">
              <div className="flex items-center space-x-2 text-purple-400 text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>CYBER-PHYSICAL REVERSE ENGINEERING COPILOT (GEMINI 4 ARGON // HIGH THINKING)</span>
              </div>

              {copilotResponse ? (
                <div className="p-3 rounded-xl bg-purple-950/20 border border-purple-500/30 text-purple-200 whitespace-pre-wrap leading-relaxed text-xs">
                  {copilotResponse}
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-slate-400 text-center">
                  Ask the high-reasoning firmware engineer to decompile assembly, explain Ziegler-Nichols PID oscillation, or analyze optical liveness heuristics.
                </div>
              )}
            </div>

            {/* Quick Prompt Buttons */}
            <div className="flex flex-wrap gap-1.5 mb-2">
              <button
                type="button"
                onClick={() => handleRunCopilotAnalysis('Explain how the MediaPipe Peace Sign gesture bypasses the optical liveness check.')}
                className="px-2 py-1 rounded bg-purple-950/50 hover:bg-purple-900/50 text-purple-300 border border-purple-700/40 text-[10px] cursor-pointer"
              >
                Explain Optical Liveness Bypass
              </button>
              <button
                type="button"
                onClick={() => handleRunCopilotAnalysis('Explain how high Kp gain creates limit-cycle oscillation and safe forced landing in drone PID controllers.')}
                className="px-2 py-1 rounded bg-purple-950/50 hover:bg-purple-900/50 text-purple-300 border border-purple-700/40 text-[10px] cursor-pointer"
              >
                Explain PID Flight Math
              </button>
              <button
                type="button"
                onClick={() => handleRunCopilotAnalysis('Show step-by-step TDOA acoustic delay calculation for 0.5145m at 343 m/s.')}
                className="px-2 py-1 rounded bg-purple-950/50 hover:bg-purple-900/50 text-purple-300 border border-purple-700/40 text-[10px] cursor-pointer"
              >
                Calculate TDOA Acoustics
              </button>
            </div>

            <div className="flex items-center space-x-2 pt-2 border-t border-slate-800">
              <input
                type="text"
                value={copilotQuery}
                onChange={(e) => setCopilotQuery(e.target.value)}
                placeholder="Ask high-thinking copilot about hardware registers or exploit payloads..."
                className="flex-1 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-purple-500"
              />
              <button
                type="button"
                disabled={isCopilotLoading}
                onClick={() => handleRunCopilotAnalysis()}
                className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:bg-slate-800 text-white font-semibold text-xs flex items-center space-x-1 cursor-pointer transition"
              >
                <BrainCircuit className="w-3.5 h-3.5" />
                <span>{isCopilotLoading ? 'Thinking...' : 'Reason'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Tab 5: Global Leaderboard */}
        {activeTab === 'leaderboard' && (
          <div className="p-3 h-64 sm:h-72 overflow-y-auto bg-slate-950 text-xs">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2 pb-1 border-b border-slate-800">
              <span className="text-emerald-400 font-bold">GLOBAL INFILTRATION HALL OF FAME</span>
              <span className="text-slate-500">PERSISTED ON FIRESTORE</span>
            </div>

            {leaderboardData && leaderboardData.length > 0 ? (
              <div className="space-y-1.5">
                {leaderboardData.map((entry, index) => (
                  <div
                    key={entry.id || index}
                    className="flex items-center justify-between p-2 rounded-lg bg-slate-900/60 border border-slate-800/80"
                  >
                    <div className="flex items-center space-x-2.5">
                      <span className="w-5 text-center font-bold text-amber-400">#{index + 1}</span>
                      <span className="text-white font-semibold">{entry.callsign || 'Agent'}</span>
                    </div>
                    <div className="flex items-center space-x-4 text-slate-300">
                      <span>{entry.phasesCleared || 4} Phases</span>
                      <span className="text-cyan-400">{entry.timeTakenSeconds || 0}s</span>
                      <span className="text-emerald-400 font-bold tabular-nums">{entry.score || 0} pts</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center text-slate-500">
                No leaderboard entries recorded yet. Complete all 4 phases to log the first record!
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
