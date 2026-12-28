import React from 'react';
import type { RunSummary } from '../game/GameState';

interface EndingScreenProps {
  escaping: boolean;
  escapeProgress: number;
  summary: RunSummary | null;
  onRestart: () => void;
  onMainMenu: () => void;
}

function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const EndingScreen: React.FC<EndingScreenProps> = ({
  escaping,
  escapeProgress,
  summary,
  onRestart,
  onMainMenu,
}) => {
  if (escaping) {
    return (
      <div
        className="fixed inset-0 z-30 pointer-events-none flex items-center justify-center"
        style={{
          backgroundColor: `rgba(210, 228, 221, ${Math.min(1, escapeProgress * 1.15)})`,
        }}
      >
        <p
          className="font-display text-3xl tracking-[0.22em] text-[#111916] font-semibold"
          style={{ opacity: Math.min(1, escapeProgress * 1.6) }}
        >
          ESCAPING THE WARD...
        </p>
      </div>
    );
  }

  return (
    <main
      role="dialog"
      aria-modal="true"
      aria-labelledby="ending-title"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#090d0c]/95 pointer-events-auto p-6"
    >
      <div className="w-full max-w-lg bg-[#0f1614] border border-[#34453d] p-8">
        <div className="font-mono-hud text-xs tracking-[0.22em] text-[#66c490]">
          GAME COMPLETED
        </div>
        <h1
          id="ending-title"
          className="mt-2 font-display text-5xl font-bold tracking-[0.06em] text-[#e7efea]"
        >
          YOU ESCAPED WARD 4B
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[#adbcb3]">
          Cold night air rushes through the stairwell doors as the security lock seals behind you.
          Whatever lingered inside the corridor stays in the dark.
        </p>

        {summary && (
          <div className="mt-6 grid grid-cols-3 gap-4 border-y border-[#26322c] py-4">
            <div>
              <div className="font-mono-hud text-[10px] tracking-[0.16em] text-[#809188]">
                CLEAR TIME
              </div>
              <div className="mt-1 font-mono-hud text-xl font-medium text-[#e7efea]">
                {formatTime(summary.clearTimeSeconds)}
              </div>
            </div>
            <div>
              <div className="font-mono-hud text-[10px] tracking-[0.16em] text-[#809188]">
                DOCUMENTS
              </div>
              <div className="mt-1 font-mono-hud text-xl font-medium text-[#e7efea]">
                {summary.documentsRead}/{summary.totalDocuments}
              </div>
            </div>
            <div>
              <div className="font-mono-hud text-[10px] tracking-[0.16em] text-[#809188]">
                AUX POWER
              </div>
              <div className="mt-1 font-mono-hud text-xl font-medium text-[#e7efea]">
                {summary.electricalRestored ? 'RESTORED' : 'OFFLINE'}
              </div>
            </div>
          </div>
        )}

        <div className="mt-7 flex items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="flex-1 py-3 px-6 bg-[#9e2424] hover:bg-[#b82d2d] text-[#f4f7f5] font-display text-xl tracking-[0.14em] font-semibold border border-[#c94747]/60 transition-colors cursor-pointer"
          >
            PLAY AGAIN
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onMainMenu();
            }}
            className="py-3 px-5 bg-[#161f1b] hover:bg-[#1f2b26] text-[#d6e0da] font-mono-hud text-xs tracking-wider border border-[#2f3e36] transition-colors cursor-pointer"
          >
            MAIN MENU
          </button>
        </div>
      </div>
    </main>
  );
};
