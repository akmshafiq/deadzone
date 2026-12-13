/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameOverScreen } from './components/GameOverScreen';
import { HUD } from './components/HUD';
import { InstructionsModal } from './components/InstructionsModal';
import { MainMenu } from './components/MainMenu';
import { PauseMenu } from './components/PauseMenu';
import { SettingsModal } from './components/SettingsModal';
import { GameEngine } from './game/GameEngine';
import {
  createInitialHUDState,
  loadBestScore,
  loadSettings,
  saveSettings,
} from './game/GameState';
import { GameSettings, HUDState, MatchSummary } from './game/types';

export default function App() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [hud, setHud] = useState<HUDState>(() => createInitialHUDState(loadBestScore()));
  const [summary, setSummary] = useState<MatchSummary | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new GameEngine(mount, loadSettings(), {
      onHUDUpdate: (nextHud) => setHud(nextHud),
      onGameOver: (matchSummary) => setSummary(matchSummary),
      onContextLost: (lost) => setContextLost(lost),
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.updateSettings(next);
  }, []);

  const handleToggleMute = useCallback(() => {
    setSettings((prev) => {
      const next = { ...prev, muted: !prev.muted };
      saveSettings(next);
      engineRef.current?.updateSettings(next);
      return next;
    });
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    engineRef.current?.playMenuClick();
    if (!document.fullscreenElement) {
      const target = rootRef.current || document.documentElement;
      if (target.requestFullscreen) {
        void target.requestFullscreen().catch(() => {});
      }
    } else if (document.exitFullscreen) {
      void document.exitFullscreen().catch(() => {});
    }
  }, []);

  const handleStartGame = useCallback(() => {
    setShowSettings(false);
    setShowInstructions(false);
    setSummary(null);
    engineRef.current?.playMenuClick();
    engineRef.current?.startNewGame();
  }, []);

  const handleResume = useCallback(() => {
    setShowSettings(false);
    setShowInstructions(false);
    engineRef.current?.playMenuClick();
    engineRef.current?.resumeGame();
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.playMenuClick();
    engineRef.current?.pauseGame();
  }, []);

  const handleMainMenu = useCallback(() => {
    setShowSettings(false);
    setShowInstructions(false);
    setSummary(null);
    engineRef.current?.playMenuClick();
    engineRef.current?.returnToMenu();
  }, []);

  return (
    <div ref={rootRef} className="relative w-screen h-screen overflow-hidden bg-zinc-950">
      {/* Dedicated WebGL Mount Container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* In-Game HUD */}
      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <HUD
          hud={hud}
          muted={settings.muted}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onLockPointer={() => engineRef.current?.lockPointerFromCanvas()}
        />
      )}

      {/* Main Menu */}
      {hud.phase === 'menu' && (
        <MainMenu
          bestScore={hud.bestScore}
          muted={settings.muted}
          isFullscreen={isFullscreen}
          onPlay={handleStartGame}
          onOpenSettings={() => {
            engineRef.current?.playMenuClick();
            setShowSettings(true);
          }}
          onOpenInstructions={() => {
            engineRef.current?.playMenuClick();
            setShowInstructions(true);
          }}
          onToggleMute={handleToggleMute}
          onToggleFullscreen={handleToggleFullscreen}
          onHover={() => engineRef.current?.playMenuHover()}
        />
      )}

      {/* Pause Menu */}
      {hud.phase === 'paused' && !showSettings && !showInstructions && (
        <PauseMenu
          wave={hud.wave}
          score={hud.score}
          kills={hud.kills}
          isFullscreen={isFullscreen}
          onResume={handleResume}
          onRestart={handleStartGame}
          onOpenSettings={() => {
            engineRef.current?.playMenuClick();
            setShowSettings(true);
          }}
          onOpenInstructions={() => {
            engineRef.current?.playMenuClick();
            setShowInstructions(true);
          }}
          onToggleFullscreen={handleToggleFullscreen}
          onMainMenu={handleMainMenu}
        />
      )}

      {/* Game Over Screen */}
      {hud.phase === 'gameover' && summary && (
        <GameOverScreen
          summary={summary}
          onRestart={handleStartGame}
          onMainMenu={handleMainMenu}
        />
      )}

      {/* Settings Modal */}
      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => {
            engineRef.current?.playMenuClick();
            setShowSettings(false);
          }}
        />
      )}

      {/* Instructions Modal */}
      {showInstructions && (
        <InstructionsModal
          onClose={() => {
            engineRef.current?.playMenuClick();
            setShowInstructions(false);
          }}
        />
      )}

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/95 p-6">
          <div className="max-w-sm bg-zinc-900 border border-zinc-700 rounded-lg p-6 text-center">
            <h3 className="text-lg font-bold text-zinc-100 mb-2">Graphics Context Interrupted</h3>
            <p className="text-xs text-zinc-400">
              WebGL context was temporarily suspended by the browser. Waiting for automatic
              restoration...
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
