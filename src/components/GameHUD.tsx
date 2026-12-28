import React from 'react';
import { GamePhase, type GameStateSnapshot } from '../game/GameState';
import { InteractionPrompt } from './InteractionPrompt';

interface GameHUDProps {
  state: GameStateSnapshot;
  onPause: () => void;
  onToggleMute: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({ state, onPause, onToggleMute }) => {
  const isScare = state.phase === GamePhase.JUMPSCARE;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Subtle atmospheric vignette (flashes crimson lightly during scare) */}
      <div
        className={`fixed inset-0 pointer-events-none transition-opacity duration-200 ${
          isScare ? 'ward-scare-vignette opacity-100' : 'ward-vignette opacity-100'
        }`}
      />

      {/* Central reticle & [E] interaction prompt */}
      {state.activeDocument === null && (
        <InteractionPrompt prompt={state.interactionPrompt} />
      )}

      {/* Top-Left: Room location & current objective (unboxed, clean hierarchy) */}
      <div className="fixed top-5 left-6 max-w-md">
        <div
          className="font-mono-hud text-[11px] tracking-[0.18em] text-[#98a89f] uppercase"
          style={{ textShadow: '0 1px 6px rgba(0,0,0,0.9)' }}
        >
          {state.currentRoom}
        </div>
        <div className="mt-1 flex items-center gap-2.5">
          <span className="inline-block w-3 h-px bg-[#c43434] shrink-0" aria-hidden="true" />
          <p
            className="text-sm font-medium text-[#e4ebe7] leading-snug"
            style={{ textShadow: '0 1px 8px rgba(0,0,0,0.95)' }}
          >
            {state.objective}
          </p>
        </div>
      </div>

      {/* Top-Center: Ephemeral notification banner */}
      {state.notification && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-6 left-1/2 -translate-x-1/2 px-4 py-2 bg-[#0b100e]/92 border text-xs font-mono-hud tracking-wide whitespace-nowrap"
          style={{
            borderColor:
              state.notification.tone === 'warning'
                ? '#a83232'
                : state.notification.tone === 'success'
                  ? '#387d5b'
                  : '#3c4d45',
            color:
              state.notification.tone === 'warning'
                ? '#f2c2be'
                : state.notification.tone === 'success'
                  ? '#c6f0d8'
                  : '#dce5e0',
          }}
        >
          {state.notification.text}
        </div>
      )}

      {/* Top-Right: Compact clickable Mute & Pause utility buttons */}
      <div className="fixed top-5 right-6 flex items-center gap-2 pointer-events-auto">
        <button
          type="button"
          tabIndex={-1}
          aria-label={state.audio.muted ? 'Unmute audio' : 'Mute audio'}
          title="Mute / Unmute (M)"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className="w-10 h-10 flex items-center justify-center bg-[#0c110f]/85 hover:bg-[#16201c] border border-[#2f3c36] text-[#d5dfda] transition-colors cursor-pointer"
        >
          {state.audio.muted ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M11 5L6 9H3V15H6L11 19V5Z"
                stroke="#dc4c4c"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M16 9L21 15M21 9L16 15"
                stroke="#dc4c4c"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M11 5L6 9H3V15H6L11 19V5Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M15.5 8.5C16.8 9.8 16.8 14.2 15.5 15.5"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <path
                d="M18.5 6C21.2 8.8 21.2 15.2 18.5 18"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          )}
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Pause game"
          title="Pause (Esc)"
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          className="w-10 h-10 flex items-center justify-center bg-[#0c110f]/85 hover:bg-[#16201c] border border-[#2f3c36] text-[#d5dfda] transition-colors cursor-pointer"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="6" y="5" width="4" height="14" fill="currentColor" />
            <rect x="14" y="5" width="4" height="14" fill="currentColor" />
          </svg>
        </button>
      </div>

      {/* Bottom-Left: Minimal world-matched Equipment & Inventory Readout */}
      <div className="fixed bottom-5 left-6 flex items-center gap-6 px-4 py-2.5 bg-[#0b100e]/82 border border-[#28332e]">
        {/* Flashlight status */}
        <div className="flex items-center gap-2.5">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M4 9H13L17 6V18L13 15H4V9Z"
              fill={state.flashlightOn ? '#d9caa6' : '#2c3430'}
              stroke={state.flashlightOn ? '#f5ebd1' : '#58665f'}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            {state.flashlightOn && (
              <path
                d="M19.5 8.5L22 7.5M19.5 12H22.5M19.5 15.5L22 16.5"
                stroke="#f0dfb6"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            )}
          </svg>
          <div className="leading-tight">
            <div className="font-mono-hud text-[10px] tracking-[0.14em] text-[#83948b]">
              FLASHLIGHT [F]
            </div>
            <div
              className="font-mono-hud text-xs font-medium"
              style={{ color: state.flashlightOn ? '#efe4c4' : '#7b8a82' }}
            >
              {state.flashlightOn ? 'ON' : 'OFF'}
            </div>
          </div>
        </div>

        <div className="w-px h-7 bg-[#28332e]" aria-hidden="true" />

        {/* Security Keycard inventory slot */}
        <div className="flex items-center gap-2.5">
          <svg width="24" height="18" viewBox="0 0 24 18" fill="none" aria-hidden="true">
            <rect
              x="1"
              y="1"
              width="22"
              height="16"
              fill={state.hasKeycard ? '#d4e0d8' : '#171d1a'}
              stroke={state.hasKeycard ? '#66c490' : '#4a5750'}
              strokeWidth="1.4"
            />
            <rect
              x="1"
              y="1"
              width="22"
              height="4.5"
              fill={state.hasKeycard ? '#9c2428' : '#2a332e'}
            />
            <rect
              x="3.5"
              y="12"
              width="17"
              height="2"
              fill={state.hasKeycard ? '#1d2421' : '#2f3833'}
            />
          </svg>
          <div className="leading-tight">
            <div className="font-mono-hud text-[10px] tracking-[0.14em] text-[#83948b]">
              INVENTORY
            </div>
            <div
              className="font-mono-hud text-xs font-medium"
              style={{ color: state.hasKeycard ? '#8de0b0' : '#7b8a82' }}
            >
              {state.hasKeycard ? 'SECURITY KEYCARD' : 'NO KEYCARD'}
            </div>
          </div>
        </div>

        {state.electricalRestored && (
          <>
            <div className="w-px h-7 bg-[#28332e]" aria-hidden="true" />
            <div className="leading-tight">
              <div className="font-mono-hud text-[10px] tracking-[0.14em] text-[#83948b]">
                POWER
              </div>
              <div className="font-mono-hud text-xs font-medium text-[#9ed9bc]">
                AUX ONLINE
              </div>
            </div>
          </>
        )}
      </div>

      {/* Bottom-Center: Pointer lock re-acquire reminder (only if unlocked during play) */}
      {!state.pointerLocked && state.activeDocument === null && (
        <div className="fixed bottom-5 right-6 px-3.5 py-2 bg-[#0b100e]/85 border border-[#303d37] font-mono-hud text-[11px] text-[#a7b5ad]">
          Click view for mouse look · Arrow keys turn
        </div>
      )}
    </div>
  );
};
