import React from 'react';

interface InteractionPromptProps {
  prompt: string | null;
}

export const InteractionPrompt: React.FC<InteractionPromptProps> = ({ prompt }) => {
  const hasTarget = prompt !== null;

  return (
    <div
      className="fixed inset-0 pointer-events-none z-10"
      aria-live="polite"
      aria-atomic="true"
    >
      {/* Exact (50%, 50%) central reticle */}
      <div
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 transition-transform duration-150"
        style={{ transform: `translate(-50%, -50%) scale(${hasTarget ? 1.25 : 1})` }}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          {hasTarget ? (
            <>
              <circle cx="12" cy="12" r="5" stroke="#e8efe9" strokeWidth="1.5" />
              <circle cx="12" cy="12" r="1.6" fill="#dc3f3f" />
            </>
          ) : (
            <>
              <circle cx="12" cy="12" r="1.8" fill="rgba(229,236,232,0.82)" />
              <circle cx="12" cy="12" r="3.2" stroke="rgba(8,12,10,0.75)" strokeWidth="1" />
            </>
          )}
        </svg>
      </div>

      {/* Centered interaction prompt directly beneath reticle */}
      {prompt && (
        <div className="fixed left-1/2 top-[56%] -translate-x-1/2 px-4 py-2 bg-[#0b100e]/90 border border-[#3a4a42] text-[#e7eeea] font-mono-hud text-xs tracking-wide whitespace-nowrap">
          {prompt}
        </div>
      )}
    </div>
  );
};
