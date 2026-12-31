import React from 'react';
import { Terminal, ShieldAlert, Cpu, Radio, Play, Volume2, VolumeX, LogIn } from 'lucide-react';
import { sound } from '../audio/sound';

interface TitleScreenProps {
  onStart: () => void;
  user: any;
  onSignIn: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStart,
  user,
  onSignIn,
  isMuted,
  onToggleMute,
}) => {
  return (
    <div
      className="absolute inset-0 z-30 flex flex-col justify-between p-6 sm:p-12 bg-gradient-to-b from-slate-950/80 via-slate-950/40 to-slate-950/90 pointer-events-auto select-none"
      data-testid="title-screen"
    >
      {/* Top Bar with Status & Auth */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-cyan-950/80 border border-cyan-500/40 flex items-center justify-center text-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.25)]">
            <Radio className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="text-xs uppercase tracking-widest text-cyan-400 font-mono font-semibold">
              Cyber-Physical Testbed // v2.4
            </div>
            <div className="text-sm font-mono text-slate-300">
              TARGET: ESP8266 NodeMCU UAV Node
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => {
              onToggleMute();
              sound.playKeyClick();
            }}
            className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-700/60 text-slate-300 hover:text-cyan-400 hover:border-cyan-500/50 transition cursor-pointer"
            aria-label={isMuted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>

          {user ? (
            <div className="flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-cyan-950/50 border border-cyan-600/40 text-cyan-300 text-xs font-mono">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              <span>{user.displayName || 'Operator'}</span>
            </div>
          ) : (
            <button
              onClick={() => {
                onSignIn();
                sound.playKeyClick();
              }}
              className="flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-600 text-slate-200 text-xs font-mono transition cursor-pointer"
            >
              <LogIn className="w-4 h-4 text-cyan-400" />
              <span>Connect Operator ID</span>
            </button>
          )}
        </div>
      </div>

      {/* Hero Title Lockup */}
      <div className="max-w-2xl my-auto">
        {/* Bespoke inline SVG Emblem */}
        <div className="flex items-center space-x-4 mb-4">
          <svg className="w-16 h-16 text-cyan-400" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
            <polygon points="32,4 60,18 60,46 32,60 4,46 4,18" stroke="currentColor" strokeWidth="2.5" fill="rgba(6,182,212,0.08)" />
            <circle cx="32" cy="32" r="14" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3" />
            <line x1="32" y1="12" x2="32" y2="24" stroke="currentColor" strokeWidth="2" />
            <line x1="32" y1="40" x2="32" y2="52" stroke="currentColor" strokeWidth="2" />
            <line x1="12" y1="32" x2="24" y2="32" stroke="currentColor" strokeWidth="2" />
            <line x1="40" y1="32" x2="52" y2="32" stroke="currentColor" strokeWidth="2" />
            <circle cx="32" cy="32" r="4" fill="#38bdf8" />
          </svg>
          <div>
            <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white font-mono">
              OTA<span className="text-cyan-400">Sim</span>
            </h1>
            <p className="text-cyan-300/80 text-sm sm:text-base font-mono tracking-wider uppercase">
              Drone Cyber-Physical Exploitation Engine
            </p>
          </div>
        </div>

        <p className="text-slate-300 text-sm sm:text-base leading-relaxed mb-8 font-mono bg-slate-900/60 p-4 rounded-xl border border-slate-800">
          An airborne surveillance drone powered by an ESP8266 NodeMCU microcontroller is patrolling the airspace.
          As an adversarial cybersecurity engineer, intercept the RF telemetry link and execute a 3-stage hardware hijack:
          <span className="block mt-2 text-cyan-400/90">
            1. OTA Bootloader Hash Bypass &rarr; 2. PySerial PID Flight Destabilization &rarr; 3. Acoustic TDOA Sensor Spoofing.
          </span>
        </p>

        {/* Start Button & Mission Parameters */}
        <div className="flex flex-wrap items-center gap-4">
          <button
            data-start="true"
            onClick={() => {
              sound.playKeyClick();
              onStart();
            }}
            className="flex items-center space-x-3 px-8 py-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold font-mono text-base tracking-wider uppercase transition shadow-[0_0_25px_rgba(6,182,212,0.4)] hover:shadow-[0_0_35px_rgba(6,182,212,0.6)] cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Engage Hijack Sequence</span>
          </button>

          <div className="flex items-center space-x-4 text-xs font-mono text-slate-400">
            <span className="flex items-center space-x-1.5">
              <Cpu className="w-4 h-4 text-cyan-400" />
              <span>Xtensa LX106</span>
            </span>
            <span className="flex items-center space-x-1.5">
              <Terminal className="w-4 h-4 text-amber-400" />
              <span>FreeRTOS Shell</span>
            </span>
            <span className="flex items-center space-x-1.5">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              <span>Alert Failsafe: 100%</span>
            </span>
          </div>
        </div>
      </div>

      {/* Flat Control Hints in Bottom Margin */}
      <div className="pt-4 border-t border-slate-800/60 flex flex-wrap items-center justify-between text-xs font-mono text-slate-400">
        <div>Enter or Space: Start Mission &bull; Esc / P: Pause &bull; M: Mute Audio</div>
        <div className="text-cyan-500/70">Google Cloud / Firebase &bull; Gemini 3.1 Flash-Lite &bull; Three.js PBR</div>
      </div>
    </div>
  );
};
