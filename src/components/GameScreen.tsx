import React, { useEffect, useRef, useState } from 'react';
import { Game } from '../game/Game';
import { GamePhase, type AudioSettings, type GameStateSnapshot } from '../game/GameState';
import { DocumentModal } from './DocumentModal';
import { EndingScreen } from './EndingScreen';
import { GameHUD } from './GameHUD';
import { MainMenu } from './MainMenu';
import { PauseOverlay } from './PauseOverlay';

export const GameScreen: React.FC = () => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Game | null>(null);
  const [snapshot, setSnapshot] = useState<GameStateSnapshot | null>(null);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const game = new Game(container);
    gameRef.current = game;
    const unsubscribe = game.subscribe((next) => {
      setSnapshot(next);
    });

    return () => {
      unsubscribe();
      game.dispose();
      gameRef.current = null;
    };
  }, []);

  const handleStart = () => gameRef.current?.startGame(true);
  const handlePause = () => gameRef.current?.pauseGame();
  const handleResume = () => gameRef.current?.resumeGame(true);
  const handleRestart = () => gameRef.current?.restartGame(true);
  const handleMainMenu = () => gameRef.current?.returnToMainMenu();
  const handleToggleMute = () => gameRef.current?.toggleMute();
  const handleAudioChange = (partial: Partial<AudioSettings>) =>
    gameRef.current?.updateAudioSettings(partial);
  const handleCloseDocument = () => gameRef.current?.closeDocument(true);

  const phase = snapshot?.phase ?? GamePhase.MAIN_MENU;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#080a09]">
      {/* Dedicated isolated WebGL mount container (never torn down by React HUD updates) */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {phase === GamePhase.MAIN_MENU && <MainMenu onStart={handleStart} />}

      {snapshot &&
        (phase === GamePhase.PLAYING || phase === GamePhase.JUMPSCARE) && (
          <GameHUD
            state={snapshot}
            onPause={handlePause}
            onToggleMute={handleToggleMute}
          />
        )}

      {snapshot?.activeDocument && (
        <DocumentModal
          document={snapshot.activeDocument}
          onClose={handleCloseDocument}
        />
      )}

      {snapshot && phase === GamePhase.PAUSED && (
        <PauseOverlay
          audio={snapshot.audio}
          onResume={handleResume}
          onRestart={handleRestart}
          onMainMenu={handleMainMenu}
          onAudioChange={handleAudioChange}
        />
      )}

      {snapshot &&
        (phase === GamePhase.ESCAPING || phase === GamePhase.GAME_COMPLETED) && (
          <EndingScreen
            escaping={phase === GamePhase.ESCAPING}
            escapeProgress={snapshot.escapeProgress}
            summary={snapshot.runSummary}
            onRestart={handleRestart}
            onMainMenu={handleMainMenu}
          />
        )}
    </div>
  );
};
