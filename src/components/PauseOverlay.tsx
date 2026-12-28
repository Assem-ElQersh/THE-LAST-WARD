import React from 'react';
import type { AudioSettings } from '../game/GameState';

interface PauseOverlayProps {
  audio: AudioSettings;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
  onAudioChange: (partial: Partial<AudioSettings>) => void;
}

export const PauseOverlay: React.FC<PauseOverlayProps> = ({
  audio,
  onResume,
  onRestart,
  onMainMenu,
  onAudioChange,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#060908]/80 pointer-events-auto p-6"
    >
      <div className="w-full max-w-md bg-[#0e1412] border border-[#303e37] p-7">
        <div className="font-mono-hud text-[11px] tracking-[0.2em] text-[#88988f]">
          PAUSED
        </div>
        <h2
          id="pause-title"
          className="mt-1 font-display text-4xl font-bold tracking-[0.08em] text-[#e5ece8]"
        >
          THE LAST WARD
        </h2>

        <div className="my-5 h-px bg-[#26312b]" />

        {/* Audio controls */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono-hud text-xs tracking-wider text-[#b6c4bc]">
              AUDIO OUTPUT
            </span>
            <button
              type="button"
              onClick={() => onAudioChange({ muted: !audio.muted })}
              className="px-3 py-1 font-mono-hud text-xs border transition-colors cursor-pointer whitespace-nowrap"
              style={{
                borderColor: audio.muted ? '#a83232' : '#3a4c43',
                backgroundColor: audio.muted ? '#2a1314' : '#16201c',
                color: audio.muted ? '#f0b8b5' : '#dce6e0',
              }}
            >
              {audio.muted ? 'MUTED' : 'ACTIVE'}
            </button>
          </div>

          <label className="block">
            <div className="flex justify-between font-mono-hud text-xs text-[#9eaea5] mb-1.5">
              <span>Master Volume</span>
              <span>{Math.round(audio.masterVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={audio.masterVolume}
              onChange={(e) =>
                onAudioChange({ masterVolume: parseFloat(e.target.value), muted: false })
              }
              className="w-full ward-slider"
            />
          </label>

          <label className="block">
            <div className="flex justify-between font-mono-hud text-xs text-[#9eaea5] mb-1.5">
              <span>Ambient Volume</span>
              <span>{Math.round(audio.ambientVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={audio.ambientVolume}
              onChange={(e) =>
                onAudioChange({ ambientVolume: parseFloat(e.target.value) })
              }
              className="w-full ward-slider"
            />
          </label>
        </div>

        <div className="my-6 h-px bg-[#26312b]" />

        {/* Controls quick reference */}
        <div className="grid grid-cols-2 gap-y-1.5 text-xs font-mono-hud text-[#93a39a] mb-6">
          <span>WASD · Move</span>
          <span>Shift · Sprint</span>
          <span>E · Interact</span>
          <span>F · Flashlight</span>
          <span>M · Mute</span>
          <span>Esc / P · Pause</span>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onResume();
            }}
            className="w-full py-2.5 px-5 bg-[#9e2424] hover:bg-[#b82d2d] text-[#f4f7f5] font-display text-lg tracking-[0.14em] font-semibold border border-[#c94747]/60 transition-colors cursor-pointer"
          >
            RESUME
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="py-2.5 px-4 bg-[#151d19] hover:bg-[#1e2924] text-[#d6e0da] font-mono-hud text-xs tracking-wider border border-[#2f3e36] transition-colors cursor-pointer"
            >
              RESTART
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onMainMenu();
              }}
              className="py-2.5 px-4 bg-[#151d19] hover:bg-[#1e2924] text-[#d6e0da] font-mono-hud text-xs tracking-wider border border-[#2f3e36] transition-colors cursor-pointer"
            >
              MAIN MENU
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
