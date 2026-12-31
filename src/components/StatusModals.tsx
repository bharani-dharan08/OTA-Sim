import React from 'react';
import { Trophy, AlertTriangle, Pause, RotateCcw, Play, Home, CheckCircle2, Key } from 'lucide-react';
import { sound } from '../audio/sound';

interface StatusModalsProps {
  state: 'paused' | 'gameover';
  isVictory: boolean;
  score: number;
  timeElapsed: number;
  alertLevel: number;
  phasesCleared: number;
  lastTerminalLog?: string;
  kmsDecryptedPayload?: string;
  onResume: () => void;
  onRestart: () => void;
  onExitTitle: () => void;
  onSubmitScore?: () => void;
  isSubmittingScore?: boolean;
  hasSubmittedScore?: boolean;
}

export const StatusModals: React.FC<StatusModalsProps> = ({
  state,
  isVictory,
  score,
  timeElapsed,
  alertLevel,
  phasesCleared,
  lastTerminalLog,
  kmsDecryptedPayload,
  onResume,
  onRestart,
  onExitTitle,
  onSubmitScore,
  isSubmittingScore,
  hasSubmittedScore,
}) => {
  if (state === 'paused') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 pointer-events-auto p-4 select-none">
        <div className="w-full max-w-md p-6 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl text-center font-mono">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 mx-auto flex items-center justify-center mb-4">
            <Pause className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-1">SIMULATION PAUSED</h2>
          <p className="text-xs text-slate-400 mb-6">ESP8266 RF link & FreeRTOS tick frozen</p>

          <div className="grid grid-cols-2 gap-3 mb-6 bg-slate-950/60 p-3 rounded-xl border border-slate-800 text-left">
            <div>
              <div className="text-[10px] text-slate-500 uppercase">Phase Cleared</div>
              <div className="text-lg font-bold text-cyan-400 tabular-nums">{phasesCleared} / 5</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 uppercase">Current Alert</div>
              <div className="text-lg font-bold text-rose-400 tabular-nums">{alertLevel}%</div>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              onClick={() => {
                sound.playKeyClick();
                onResume();
              }}
              className="w-full py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold transition flex items-center justify-center space-x-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Resume Sequence</span>
            </button>
            <button
              onClick={() => {
                sound.playKeyClick();
                onRestart();
              }}
              className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition flex items-center justify-center space-x-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Restart Run</span>
            </button>
            <button
              onClick={() => {
                sound.playKeyClick();
                onExitTitle();
              }}
              className="w-full py-2.5 rounded-xl bg-transparent hover:bg-slate-800/60 text-slate-400 hover:text-slate-200 transition flex items-center justify-center space-x-2 cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Return to Title Screen</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (state === 'gameover') {
    if (isVictory) {
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 pointer-events-auto p-4 select-none">
          <div className="w-full max-w-lg p-6 sm:p-8 rounded-2xl bg-slate-900 border border-emerald-500/40 shadow-[0_0_50px_rgba(16,185,129,0.25)] text-center font-mono">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 mx-auto flex items-center justify-center mb-4 shadow-[0_0_20px_rgba(16,185,129,0.3)]">
              <Trophy className="w-8 h-8" />
            </div>

            <div className="text-xs uppercase tracking-widest text-emerald-400 font-semibold mb-1">
              MISSION ACCOMPLISHED // HARDWARE & CLOUD PWNED
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white mb-2">DRONE HIJACKED & CLOUD EXFILTRATED</h2>
            <p className="text-xs text-slate-300 max-w-md mx-auto mb-4">
              All 5 phases cleared! You bypassed SHA-256 bootloader security, destabilized PID flight telemetry, spoofed acoustic TDOA timing, overrode the optical targeting camera, and exploited the AWS IAM OIDC trust policy wildcard to recover decrypted S3 telemetry.
            </p>

            {/* KMS Decrypted Envelope Display */}
            {kmsDecryptedPayload && (
              <div className="mb-4 p-3.5 rounded-xl bg-slate-950 border border-emerald-500/40 text-left font-mono text-xs">
                <div className="text-[10px] text-emerald-400 uppercase tracking-widest font-bold mb-1.5 flex items-center space-x-1.5">
                  <Key className="w-3.5 h-3.5" />
                  <span>KMS Decrypted S3 Envelope</span>
                </div>
                <div className="text-[11px] text-emerald-300 break-all bg-emerald-950/50 p-2 rounded border border-emerald-500/30 mb-2 font-mono select-all">
                  {kmsDecryptedPayload}
                </div>
                <div className="text-[11px] text-slate-300 flex items-center justify-between">
                  <span>Recovered Drop Zone:</span>
                  <span className="text-cyan-300 font-bold">45.3289° N, 122.5841° W (Elev: 120.4m)</span>
                </div>
              </div>
            )}

            {/* Score & Telemetry Metrics */}
            <div className="grid grid-cols-3 gap-3 mb-6 bg-slate-950/80 p-4 rounded-xl border border-slate-800">
              <div>
                <div className="text-[10px] text-slate-500 uppercase">Infiltration Score</div>
                <div className="text-2xl font-black text-emerald-400 tabular-nums">{score}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500 uppercase">Time Taken</div>
                <div className="text-2xl font-black text-cyan-400 tabular-nums">{timeElapsed}s</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500 uppercase">Final Alert</div>
                <div className="text-2xl font-black text-slate-200 tabular-nums">{alertLevel}%</div>
              </div>
            </div>

            <div className="space-y-3">
              {onSubmitScore && (
                <button
                  disabled={isSubmittingScore || hasSubmittedScore}
                  onClick={() => {
                    sound.playKeyClick();
                    onSubmitScore();
                  }}
                  className={`w-full py-3 rounded-xl font-bold transition flex items-center justify-center space-x-2 ${
                    hasSubmittedScore
                      ? 'bg-emerald-950/50 text-emerald-400 border border-emerald-600/40'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.3)]'
                  } cursor-pointer`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {hasSubmittedScore
                      ? 'Recorded on Global Leaderboard!'
                      : isSubmittingScore
                      ? 'Transmitting Score...'
                      : 'Submit Infiltration Record'}
                  </span>
                </button>
              )}

              <button
                data-start="true"
                onClick={() => {
                  sound.playKeyClick();
                  onRestart();
                }}
                className="w-full py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold transition flex items-center justify-center space-x-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Hijack Next Target (Play Again)</span>
              </button>

              <button
                onClick={() => {
                  sound.playKeyClick();
                  onExitTitle();
                }}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition flex items-center justify-center space-x-2 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Return to Title Screen</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    // Lockdown Defeat
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 pointer-events-auto p-4 select-none">
        <div className="w-full max-w-lg p-6 sm:p-8 rounded-2xl bg-slate-900 border border-rose-500/40 shadow-[0_0_50px_rgba(244,63,94,0.25)] text-center font-mono">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-400 mx-auto flex items-center justify-center mb-4 shadow-[0_0_20px_rgba(244,63,94,0.3)]">
            <AlertTriangle className="w-8 h-8" />
          </div>

          <div className="text-xs uppercase tracking-widest text-rose-400 font-semibold mb-1">
            SECURITY WATCHDOG // SYSTEM LOCKDOWN
          </div>
          <h2 className="text-3xl font-black text-white mb-2">ALERT LEVEL REACHED 100%</h2>
          <p className="text-xs text-slate-300 max-w-sm mx-auto mb-4">
            The ESP8266 security coprocessor detected consecutive anomalous RF packets and triggered an emergency ROM hard-lock.
          </p>

          {lastTerminalLog && (
            <div className="mb-6 p-3 rounded-lg bg-black/60 border border-rose-900/60 text-left text-xs text-rose-300/90 font-mono overflow-x-auto max-h-24">
              {lastTerminalLog}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 mb-6 bg-slate-950/80 p-3 rounded-xl border border-slate-800">
            <div>
              <div className="text-[10px] text-slate-500 uppercase">Phases Cleared</div>
              <div className="text-xl font-bold text-amber-400 tabular-nums">{phasesCleared} / 5</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 uppercase">Flight Time</div>
              <div className="text-xl font-bold text-slate-300 tabular-nums">{timeElapsed}s</div>
            </div>
          </div>

          <div className="space-y-3">
            <button
              data-start="true"
              onClick={() => {
                sound.playKeyClick();
                onRestart();
              }}
              className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold transition flex items-center justify-center space-x-2 cursor-pointer shadow-[0_0_20px_rgba(244,63,94,0.4)]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Retry Exploitation Sequence</span>
            </button>

            <button
              onClick={() => {
                sound.playKeyClick();
                onExitTitle();
              }}
              className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition flex items-center justify-center space-x-2 cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Return to Title Screen</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
