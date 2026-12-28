import React from 'react';

interface MainMenuProps {
  onStart: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({ onStart }) => {
  return (
    <main
      aria-label="Main Menu"
      className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-auto"
      style={{
        background:
          'linear-gradient(90deg, rgba(6,9,8,0.92) 0%, rgba(7,10,9,0.72) 42%, rgba(7,10,9,0.18) 100%)',
      }}
    >
      {/* Top safe margin spacer */}
      <div className="px-8 pt-8 md:px-14 md:pt-12">
        <p className="font-mono-hud text-xs tracking-[0.22em] text-[#8d9c93]">
          ST. JUDE MEMORIAL · WING 4B · NIGHT SHIFT
        </p>
      </div>

      {/* Left-third negative-space title lockup & Start CTA */}
      <section className="px-8 md:px-14 max-w-xl">
        {/* Custom inline SVG hospital ward plaque emblem */}
        <div className="mb-5">
          <svg
            width="64"
            height="42"
            viewBox="0 0 64 42"
            fill="none"
            aria-hidden="true"
            className="block"
          >
            <rect
              x="1"
              y="1"
              width="62"
              height="40"
              fill="#101614"
              stroke="#4a5b52"
              strokeWidth="1.5"
            />
            <rect x="6" y="6" width="52" height="30" stroke="#26312c" strokeWidth="1" />
            {/* Medical cross cut into crimson plate */}
            <path d="M29 12H35V18H41V24H35V30H29V24H23V18H29V12Z" fill="#b82c2c" />
            <circle cx="9" cy="9" r="1.5" fill="#5e7066" />
            <circle cx="55" cy="9" r="1.5" fill="#5e7066" />
            <circle cx="9" cy="33" r="1.5" fill="#5e7066" />
            <circle cx="55" cy="33" r="1.5" fill="#5e7066" />
          </svg>
        </div>

        <h1
          className="font-display text-6xl md:text-7xl font-bold tracking-[0.06em] text-[#e5ece8] leading-[0.94] text-balance"
          style={{ textShadow: '0 2px 18px rgba(0,0,0,0.85)' }}
        >
          THE LAST WARD
        </h1>

        <div className="mt-4 mb-5 h-px w-24 bg-[#a82929]" aria-hidden="true" />

        <p className="text-[15px] leading-relaxed text-[#b5c2ba] max-w-md">
          You wake inside an abandoned hospital wing with no memory of how you arrived.
          The emergency lights are failing, and something is waiting down the hall.
          Locate the security keycard, unlock the restricted corridor, and escape.
        </p>

        <div className="mt-8 flex items-center gap-4">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="px-7 py-3 bg-[#9e2424] hover:bg-[#b82d2d] active:bg-[#821d1d] text-[#f4f7f5] font-display text-xl tracking-[0.14em] font-semibold border border-[#c94747]/60 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e5ece8]"
          >
            START GAME
          </button>
        </div>
      </section>

      {/* Single flat borderless inline control strip in bottom safe margin */}
      <footer className="px-8 pb-7 md:px-14 md:pb-9">
        <p className="font-mono-hud text-xs text-[#91a198] tracking-wide">
          WASD Move · Shift Sprint · Mouse Look · E Interact · F Flashlight · M Mute · Esc Pause
        </p>
      </footer>
    </main>
  );
};
