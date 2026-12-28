import React from 'react';
import type { DocumentNote } from '../game/GameState';

interface DocumentModalProps {
  document: DocumentNote;
  onClose: () => void;
}

export const DocumentModal: React.FC<DocumentModalProps> = ({ document, onClose }) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="doc-title"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#060908]/78 pointer-events-auto p-6"
    >
      <article className="w-full max-w-lg bg-[#d9d3c1] text-[#1c211e] border-2 border-[#464236] p-7 shadow-2xl">
        <div className="font-mono-hud text-[11px] tracking-[0.16em] text-[#6d2424] uppercase">
          {document.subtitle}
        </div>
        <h2
          id="doc-title"
          className="mt-1 font-display text-3xl font-bold tracking-wide text-[#171c19]"
        >
          {document.title}
        </h2>

        <div className="my-4 h-px bg-[#a39c87]" />

        <div className="space-y-3.5 text-[15px] leading-relaxed text-[#252b27]">
          {document.body.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>

        <div className="mt-7 flex items-center justify-between">
          <span className="font-mono-hud text-xs text-[#545951]">
            Press [E] or [Esc] to put down
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onClose();
            }}
            className="px-5 py-2 bg-[#1c231f] hover:bg-[#2a342e] text-[#e5ece8] font-mono-hud text-xs tracking-wider cursor-pointer transition-colors"
          >
            CLOSE DOCUMENT
          </button>
        </div>
      </article>
    </div>
  );
};
