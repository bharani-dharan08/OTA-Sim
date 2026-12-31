/**
 * OTASim Engine - Drone Cyber-Physical Exploitation Simulator
 * @license Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  auth,
  testConnection,
  signInWithGoogle,
  saveGameSession,
  submitLeaderboardScore,
  fetchLeaderboard,
} from './firebase/config';
import { DroneScene3D } from './components/DroneScene3D';
import { TitleScreen } from './components/TitleScreen';
import { TelemetryHUD } from './components/TelemetryHUD';
import { HackerTerminal } from './components/HackerTerminal';
import { StatusModals } from './components/StatusModals';
import { sound } from './audio/sound';
import {
  EngineState,
  createInitialState,
  evaluateTerminalCommand,
  calculateScore,
} from './game/engine';

export default function App() {
  const [gameState, setGameState] = useState<'title' | 'playing' | 'paused' | 'gameover'>('title');
  const [engineState, setEngineState] = useState<EngineState>(createInitialState());
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [user, setUser] = useState<User | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [cameraView, setCameraView] = useState<'tactical' | 'macro_chip' | 'top_down'>('tactical');
  const [isProcessing, setIsProcessing] = useState(false);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [hasSubmittedScore, setHasSubmittedScore] = useState(false);
  const [isSubmittingScore, setIsSubmittingScore] = useState(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Sync document.body.dataset.state with current state
  useEffect(() => {
    document.body.dataset.state = gameState;
  }, [gameState]);

  // Auth & Firestore boot connection check
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    fetchLeaderboard(10).then((lb) => setLeaderboard(lb)).catch(() => {});
    return () => unsub();
  }, []);

  // Check ?autostart=1
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      handleStartGame();
    }
  }, []);

  // Timer loop when playing
  useEffect(() => {
    if (gameState === 'playing') {
      timerRef.current = setInterval(() => {
        setTimeElapsed((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gameState]);

  // Handle Keyboard Shortcuts (Enter/Space on title, Esc/P for pause, M for mute)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing inside an input element
      const targetTag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      const isInput = targetTag === 'input' || targetTag === 'textarea';

      if (e.key === 'm' || e.key === 'M') {
        if (!isInput) {
          e.preventDefault();
          const muted = sound.toggleMute();
          setIsMuted(muted);
        }
      }

      if (gameState === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          if (!isInput) {
            e.preventDefault();
            handleStartGame();
          }
        }
      } else if (gameState === 'playing') {
        if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
          if (!isInput || e.key === 'Escape') {
            e.preventDefault();
            sound.playKeyClick();
            setGameState('paused');
          }
        }
      } else if (gameState === 'paused') {
        if (e.key === 'Escape' || e.key === 'p' || e.key === 'P' || e.key === 'Enter') {
          e.preventDefault();
          sound.playKeyClick();
          setGameState('playing');
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [gameState]);

  const handleStartGame = () => {
    setEngineState(createInitialState());
    setTimeElapsed(0);
    setHasSubmittedScore(false);
    setGameState('playing');
    sound.playExploitPulse();
  };

  const handleRestart = () => {
    handleStartGame();
  };

  const handleResume = () => {
    setGameState('playing');
  };

  const handleExitToTitle = () => {
    setGameState('title');
  };

  const handleToggleMute = () => {
    const muted = sound.toggleMute();
    setIsMuted(muted);
  };

  // Execute terminal exploit command
  const handleExecuteCommand = async (command: string) => {
    setIsProcessing(true);
    sound.playKeyClick();

    try {
      let nextState: EngineState;

      // Try server low-latency Gemini 3.1 Flash-Lite evaluation endpoint
      try {
        const resp = await fetch('/api/firmware/evaluate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ input: command, state: engineState }),
        });

        if (resp.ok) {
          nextState = await resp.json();
        } else {
          nextState = evaluateTerminalCommand(command, engineState);
        }
      } catch {
        nextState = evaluateTerminalCommand(command, engineState);
      }

      // Play audio feedback
      if (nextState.current_phase > engineState.current_phase) {
        if (nextState.current_phase === 6) {
          sound.playTouchdownFanfare();
        } else {
          sound.playPhaseSuccess();
        }
      } else if (nextState.alert_level > engineState.alert_level) {
        sound.playWarning();
      } else {
        sound.playExploitPulse();
      }

      setEngineState(nextState);

      // Check Victory or Game Over
      if (nextState.current_phase === 6) {
        // Ultimate Victory: All 5 phases cleared!
        const finalScore = calculateScore(5, nextState.alert_level, timeElapsed);
        if (user) {
          saveGameSession(user.uid, {
            status: 'won',
            currentPhase: 6,
            alertLevel: nextState.alert_level,
            score: finalScore,
            timeElapsedSeconds: timeElapsed,
            lastTerminalLog: nextState.terminal_output,
          }).catch(console.error);
        }
        setTimeout(() => setGameState('gameover'), 800);
      } else if (nextState.current_phase === -1 || nextState.alert_level >= 100) {
        // Lockdown Defeat
        if (user) {
          saveGameSession(user.uid, {
            status: 'lockdown',
            currentPhase: nextState.current_phase,
            alertLevel: nextState.alert_level,
            score: calculateScore(Math.max(0, engineState.current_phase - 1), 100, timeElapsed),
            timeElapsedSeconds: timeElapsed,
            lastTerminalLog: nextState.terminal_output,
          }).catch(console.error);
        }
        setTimeout(() => setGameState('gameover'), 600);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  // Optical Feed & Liveness Spoofing handler
  const handleExecuteOpticalSpoof = async (imageBase64?: string, gestureTelemetry?: string) => {
    setIsProcessing(true);
    sound.playKeyClick();

    try {
      let nextState: EngineState;
      try {
        const resp = await fetch('/api/firmware/optical-evaluate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64,
            gestureTelemetry,
            state: engineState,
          }),
        });

        if (resp.ok) {
          nextState = await resp.json();
        } else {
          nextState = evaluateTerminalCommand(gestureTelemetry || 'peace sign', engineState);
        }
      } catch {
        nextState = evaluateTerminalCommand(gestureTelemetry || 'peace sign', engineState);
      }

      if (nextState.camera_status === 'OPTICAL_OVERRIDE' || nextState.current_phase === 5) {
        sound.playPhaseSuccess();
      } else if (nextState.camera_status === 'TARGET_LOCKED' || nextState.alert_level > engineState.alert_level) {
        sound.playWarning();
      } else {
        sound.playExploitPulse();
      }

      setEngineState(nextState);

      if (nextState.current_phase === 6) {
        const finalScore = calculateScore(5, nextState.alert_level, timeElapsed);
        if (user) {
          saveGameSession(user.uid, {
            status: 'won',
            currentPhase: 6,
            alertLevel: nextState.alert_level,
            score: finalScore,
            timeElapsedSeconds: timeElapsed,
            lastTerminalLog: nextState.terminal_output,
          }).catch(console.error);
        }
        setTimeout(() => setGameState('gameover'), 900);
      } else if (nextState.current_phase === -1 || nextState.alert_level >= 100) {
        if (user) {
          saveGameSession(user.uid, {
            status: 'lockdown',
            currentPhase: nextState.current_phase,
            alertLevel: nextState.alert_level,
            score: calculateScore(Math.max(0, engineState.current_phase - 1), 100, timeElapsed),
            timeElapsedSeconds: timeElapsed,
            lastTerminalLog: nextState.terminal_output,
          }).catch(console.error);
        }
        setTimeout(() => setGameState('gameover'), 600);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  // High-Thinking Deep Reverse Engineering Request
  const handleRequestDeepAnalysis = async (customQuery?: string) => {
    try {
      const resp = await fetch('/api/firmware/deep-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phase: engineState.current_phase,
          codeSnippet: engineState.code_snippet,
          query: customQuery,
        }),
      });
      const data = await resp.json();
      return data.analysis || 'Analysis complete.';
    } catch {
      return 'Deep analysis engine connection offline.';
    }
  };

  // Tactical Hint Generator
  const handleRequestHint = async () => {
    try {
      const resp = await fetch('/api/firmware/hint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phase: engineState.current_phase,
          alertLevel: engineState.alert_level,
          lastError: engineState.terminal_output.slice(-200),
        }),
      });
      const data = await resp.json();
      return data.hint || engineState.hint_available;
    } catch {
      return engineState.hint_available;
    }
  };

  // Submit high score to Firebase Leaderboard
  const handleSubmitScore = async () => {
    if (!user || hasSubmittedScore || isSubmittingScore) return;
    setIsSubmittingScore(true);
    const scoreVal = calculateScore(5, engineState.alert_level, timeElapsed);
    const callsign = user.displayName
      ? user.displayName.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'Agent_X'
      : 'Agent_' + user.uid.slice(0, 5);

    try {
      await submitLeaderboardScore({
        userId: user.uid,
        callsign,
        score: scoreVal,
        phasesCleared: 5,
        alertLevel: engineState.alert_level,
        timeTakenSeconds: timeElapsed,
      });
      setHasSubmittedScore(true);
      fetchLeaderboard(10).then((lb) => setLeaderboard(lb)).catch(() => {});
    } catch (err) {
      console.error('Failed to submit score:', err);
    } finally {
      setIsSubmittingScore(false);
    }
  };

  const currentScore = calculateScore(
    engineState.current_phase === 6 ? 5 : Math.max(0, engineState.current_phase - 1),
    engineState.alert_level,
    timeElapsed
  );

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 text-white font-mono">
      {/* 1. Persistent 3D Three.js Viewport (Isolated Ref Container) */}
      <div className="absolute inset-0 z-0">
        <DroneScene3D
          currentPhase={engineState.current_phase}
          alertLevel={engineState.alert_level}
          pidRoll={engineState.telemetry.pid_roll}
          pidPitch={engineState.telemetry.pid_pitch}
          altitudeM={engineState.telemetry.altitude_m}
          cameraView={cameraView}
          cameraStatus={engineState.camera_status}
        />
      </div>

      {/* 2. Title Screen State */}
      {gameState === 'title' && (
        <TitleScreen
          onStart={handleStartGame}
          user={user}
          onSignIn={signInWithGoogle}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* 3. Playing HUD State */}
      {(gameState === 'playing' || gameState === 'paused') && (
        <>
          <TelemetryHUD
            phase={engineState.current_phase}
            alertLevel={engineState.alert_level}
            pidRoll={engineState.telemetry.pid_roll}
            pidPitch={engineState.telemetry.pid_pitch}
            tdoaStatus={engineState.telemetry.tdoa_sensor_status}
            altitudeM={engineState.telemetry.altitude_m}
            batteryV={engineState.telemetry.battery_v}
            wifiRssi={engineState.telemetry.wifi_rssi_dbm}
            timeElapsed={timeElapsed}
            isMuted={isMuted}
            onToggleMute={handleToggleMute}
            onPause={() => setGameState('paused')}
            cameraView={cameraView}
            onSetCameraView={setCameraView}
            cameraStatus={engineState.camera_status}
          />

          <HackerTerminal
            engineState={engineState}
            onExecuteCommand={handleExecuteCommand}
            onExecuteOpticalSpoof={handleExecuteOpticalSpoof}
            isProcessing={isProcessing}
            onRequestDeepAnalysis={handleRequestDeepAnalysis}
            onRequestHint={handleRequestHint}
            leaderboardData={leaderboard}
          />
        </>
      )}

      {/* 4. Status Modals (Paused, Victory, Lockdown Game Over) */}
      {(gameState === 'paused' || gameState === 'gameover') && (
        <StatusModals
          state={gameState === 'paused' ? 'paused' : 'gameover'}
          isVictory={engineState.current_phase === 6}
          score={currentScore}
          timeElapsed={timeElapsed}
          alertLevel={engineState.alert_level}
          phasesCleared={engineState.current_phase === 6 ? 5 : Math.max(0, engineState.current_phase - 1)}
          lastTerminalLog={engineState.terminal_output}
          kmsDecryptedPayload={engineState.kms_decrypted_payload}
          onResume={handleResume}
          onRestart={handleRestart}
          onExitTitle={handleExitToTitle}
          onSubmitScore={user ? handleSubmitScore : signInWithGoogle}
          isSubmittingScore={isSubmittingScore}
          hasSubmittedScore={hasSubmittedScore}
        />
      )}
    </div>
  );
}
