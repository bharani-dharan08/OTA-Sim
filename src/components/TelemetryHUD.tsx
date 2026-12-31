import React from 'react';
import { ShieldAlert, Radio, Compass, BatteryCharging, Wifi, Pause, Volume2, VolumeX, Eye } from 'lucide-react';
import { sound } from '../audio/sound';

interface TelemetryHUDProps {
  phase: number;
  alertLevel: number;
  pidRoll: number;
  pidPitch: number;
  tdoaStatus: string;
  altitudeM?: number;
  batteryV?: number;
  wifiRssi?: number;
  timeElapsed: number;
  isMuted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  cameraView: 'tactical' | 'macro_chip' | 'top_down';
  onSetCameraView: (view: 'tactical' | 'macro_chip' | 'top_down') => void;
  cameraStatus?: string;
}

export const TelemetryHUD: React.FC<TelemetryHUDProps> = ({
  phase,
  alertLevel,
  pidRoll,
  pidPitch,
  tdoaStatus,
  altitudeM = 7.5,
  batteryV = 11.8,
  wifiRssi = -55,
  timeElapsed,
  isMuted,
  onToggleMute,
  onPause,
  cameraView,
  onSetCameraView,
  cameraStatus = 'STANDBY',
}) => {
  const getPhaseName = (p: number) => {
    switch (p) {
      case 1:
        return 'PHASE 1: SECURE BOOTLOADER BYPASS';
      case 2:
        return 'PHASE 2: PID LOOP DESTABILIZATION';
      case 3:
        return 'PHASE 3: ACOUSTIC TDOA SENSOR SPOOFING';
      case 4:
        return 'PHASE 4: OPTICAL LIVENESS SPOOFING';
      case 5:
        return 'PHASE 5: CLOUD KMS EXFILTRATION';
      case 6:
        return 'STAGE COMPLETE: ALL 5 PHASES CLEARED';
      default:
        return 'SYSTEM LOCKDOWN';
    }
  };

  return (
    <div className="absolute inset-0 pointer-events-none p-4 sm:p-6 flex flex-col justify-between select-none z-20">
      {/* Top Perimeter Cluster */}
      <div className="flex items-start justify-between gap-4">
        {/* Phase & Mission Badge */}
        <div className="pointer-events-auto bg-slate-950/85 border border-cyan-500/30 rounded-xl p-3 shadow-lg font-mono">
          <div className="flex items-center space-x-2 text-xs text-cyan-400 font-semibold mb-1">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            <span>ESP8266 RF TELEMETRY // 192.168.4.1</span>
            {phase >= 4 && (
              <span
                className={`ml-2 px-1.5 py-0.5 rounded text-[10px] uppercase font-bold ${
                  cameraStatus === 'OPTICAL_OVERRIDE'
                    ? 'bg-emerald-950 text-emerald-400 border border-emerald-500/40'
                    : cameraStatus === 'TARGET_LOCKED'
                    ? 'bg-rose-950 text-rose-400 border border-rose-500/40 animate-pulse'
                    : 'bg-cyan-950 text-cyan-300 border border-cyan-500/40'
                }`}
              >
                CAM: {cameraStatus}
              </span>
            )}
          </div>
          <div className="text-sm font-bold text-white tracking-wide">
            {getPhaseName(phase)}
          </div>
          <div className="flex items-center space-x-2 mt-2">
            {[1, 2, 3, 4, 5].map((step) => (
              <div
                key={step}
                className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                  phase > step
                    ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]'
                    : phase === step
                    ? 'bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.6)]'
                    : 'bg-slate-800'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Right Controls: Alert Meter, Camera Views, Audio, Pause */}
        <div className="flex items-center space-x-2.5">
          {/* Alert Level Gauge */}
          <div className="pointer-events-auto bg-slate-950/85 border border-slate-800 rounded-xl px-3.5 py-2 font-mono flex items-center space-x-3 shadow-lg">
            <ShieldAlert
              className={`w-4 h-4 ${
                alertLevel > 70
                  ? 'text-rose-400 animate-bounce'
                  : alertLevel > 40
                  ? 'text-amber-400'
                  : 'text-cyan-400'
              }`}
            />
            <div>
              <div className="text-[10px] text-slate-400 uppercase tracking-wider">Alert Level</div>
              <div className="flex items-center space-x-2">
                <div className="w-20 bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      alertLevel > 70 ? 'bg-rose-500' : alertLevel > 40 ? 'bg-amber-400' : 'bg-cyan-400'
                    }`}
                    style={{ width: `${alertLevel}%` }}
                  />
                </div>
                <span className="text-xs font-bold text-white tabular-nums">{alertLevel}%</span>
              </div>
            </div>
          </div>

          {/* Camera View Switcher */}
          <div className="hidden md:flex pointer-events-auto bg-slate-950/85 border border-slate-800 rounded-xl p-1 font-mono items-center space-x-1 shadow-lg">
            <button
              onClick={() => {
                sound.playKeyClick();
                onSetCameraView('tactical');
              }}
              className={`px-2 py-1 rounded-lg text-xs transition cursor-pointer ${
                cameraView === 'tactical'
                  ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Tactical Orbit View"
            >
              Tactical
            </button>
            <button
              onClick={() => {
                sound.playKeyClick();
                onSetCameraView('macro_chip');
              }}
              className={`px-2 py-1 rounded-lg text-xs transition cursor-pointer ${
                cameraView === 'macro_chip'
                  ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="ESP8266 Chip View"
            >
              NodeMCU
            </button>
            <button
              onClick={() => {
                sound.playKeyClick();
                onSetCameraView('top_down');
              }}
              className={`px-2 py-1 rounded-lg text-xs transition cursor-pointer ${
                cameraView === 'top_down'
                  ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Top-Down Arena"
            >
              Top-Down
            </button>
          </div>

          {/* Audio Mute Button */}
          <button
            onClick={() => {
              onToggleMute();
              sound.playKeyClick();
            }}
            className="pointer-events-auto p-2.5 rounded-xl bg-slate-950/85 border border-slate-800 text-slate-300 hover:text-cyan-400 transition cursor-pointer"
            aria-label={isMuted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {/* Pause Button */}
          <button
            onClick={() => {
              sound.playKeyClick();
              onPause();
            }}
            className="pointer-events-auto p-2.5 rounded-xl bg-slate-950/85 border border-slate-800 text-slate-300 hover:text-amber-400 transition cursor-pointer"
            aria-label="Pause Simulation"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Floating In-World Telemetry Ribbon (Right Flank) */}
      <div className="hidden sm:block self-end pointer-events-auto bg-slate-950/85 border border-slate-800/80 rounded-xl p-3 font-mono text-xs shadow-xl space-y-2 w-48 mb-2">
        <div className="text-[10px] text-cyan-400/90 font-bold uppercase tracking-wider flex items-center justify-between border-b border-slate-800 pb-1">
          <span>Flight Telemetry</span>
          <span className="text-slate-400 tabular-nums">{timeElapsed}s</span>
        </div>

        <div className="flex items-center justify-between text-slate-300">
          <span className="text-slate-400 flex items-center space-x-1">
            <Compass className="w-3 h-3 text-cyan-400" />
            <span>Roll:</span>
          </span>
          <span className="font-bold text-white tabular-nums">{pidRoll >= 0 ? `+${pidRoll.toFixed(2)}` : pidRoll.toFixed(2)}&deg;</span>
        </div>

        <div className="flex items-center justify-between text-slate-300">
          <span className="text-slate-400 flex items-center space-x-1">
            <Compass className="w-3 h-3 text-cyan-400" />
            <span>Pitch:</span>
          </span>
          <span className="font-bold text-white tabular-nums">{pidPitch >= 0 ? `+${pidPitch.toFixed(2)}` : pidPitch.toFixed(2)}&deg;</span>
        </div>

        <div className="flex items-center justify-between text-slate-300">
          <span className="text-slate-400 flex items-center space-x-1">
            <Eye className="w-3 h-3 text-amber-400" />
            <span>Altitude:</span>
          </span>
          <span className="font-bold text-white tabular-nums">{altitudeM.toFixed(1)} m</span>
        </div>

        <div className="flex items-center justify-between text-slate-300">
          <span className="text-slate-400 flex items-center space-x-1">
            <BatteryCharging className="w-3 h-3 text-emerald-400" />
            <span>Battery:</span>
          </span>
          <span className="font-bold text-white tabular-nums">{batteryV.toFixed(1)} V</span>
        </div>

        <div className="flex items-center justify-between text-slate-300">
          <span className="text-slate-400 flex items-center space-x-1">
            <Wifi className="w-3 h-3 text-cyan-400" />
            <span>Wi-Fi RSSI:</span>
          </span>
          <span className="font-bold text-white tabular-nums">{wifiRssi} dBm</span>
        </div>

        <div className="pt-1 border-t border-slate-800 text-[10px] text-slate-400 flex items-center justify-between">
          <span>TDOA Sensor:</span>
          <span
            className={`font-semibold ${
              tdoaStatus === 'TOUCHDOWN_LANDED'
                ? 'text-emerald-400'
                : tdoaStatus === 'CRITICAL_ATTITUDE'
                ? 'text-rose-400'
                : 'text-cyan-400'
            }`}
          >
            {tdoaStatus}
          </span>
        </div>
      </div>
    </div>
  );
};
