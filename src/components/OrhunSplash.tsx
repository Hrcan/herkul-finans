import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { HerkulLogo } from './HerkulLogo';

interface OrhunSplashProps {
  onEnter: () => void;
}

export const OrhunSplash: React.FC<OrhunSplashProps> = ({ onEnter }) => {
  const [exiting, setExiting] = useState(false);

  const handleEnter = () => {
    if (exiting) return;
    setExiting(true);
    window.setTimeout(() => {
      onEnter();
    }, 280);
  };

  return (
    <div
      className={`fixed inset-0 z-50 overflow-hidden bg-[#050A14] text-white transition-opacity duration-300 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Full-bleed atmospheric background in portrait; subtle blurred backdrop in landscape */}
      <img
        src="./orhun-abidesi.jpg"
        alt="Orhun Abideleri Taş Yazıtı"
        className="absolute inset-0 h-full w-full object-cover object-center sm:opacity-35 sm:blur-md scale-105 select-none pointer-events-none"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#050A14]/65 via-[#050A14]/30 to-[#050A14] sm:bg-[#050A14]/75 pointer-events-none" />

      {/* Main Responsive Layout: Full-bleed poster in Portrait, 2-Column Museum Split in Landscape/Tablet */}
      <div className="relative z-10 flex h-full w-full flex-col sm:flex-row sm:items-center sm:justify-center sm:gap-8 sm:px-8 sm:py-5 safe-top safe-bottom">
        {/* Top Crest (Portrait only) */}
        <div className="sm:hidden flex items-center justify-between px-5 pt-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-[#070E1D]/70 px-3 py-1.5 backdrop-blur-md">
            <HerkulLogo className="h-5 w-5 rounded-md" />
            <span className="text-[11px] font-extrabold tracking-wide text-amber-200">
              HERKÜL FİNANS • HÜRCAN
            </span>
          </div>
          <span className="rounded-full border border-sky-400/25 bg-[#070E1D]/65 px-2.5 py-1 text-[11px] font-bold tracking-widest text-sky-200/90 backdrop-blur-md">
            𐱅𐰇𐰼𐰰
          </span>
        </div>

        {/* Framed Monument Card (Landscape / Tablet Left Column) */}
        <div className="hidden sm:flex sm:h-[84dvh] sm:max-h-[540px] sm:w-[40%] sm:max-w-[340px] shrink-0 items-center justify-center">
          <div className="relative h-full w-full overflow-hidden rounded-3xl border border-amber-400/30 shadow-2xl shadow-black/70">
            <img
              src="./orhun-abidesi.jpg"
              alt="Orhun Abideleri"
              className="h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#050A14]/70 via-transparent to-transparent" />
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
              <span className="rounded-full bg-black/55 border border-amber-400/30 px-2.5 py-1 text-[10px] font-bold tracking-wider text-amber-200 backdrop-blur-md">
                ORHUN ANITI • M.S. 732
              </span>
              <span className="text-xs font-bold tracking-widest text-amber-300/90">𐱅𐰇𐰼𐰰</span>
            </div>
          </div>
        </div>

        {/* Spacer in Portrait so the carved stone monolith & tortoise pedestal shine clearly */}
        <div className="flex-1 sm:hidden" />

        {/* Inscription & Enter Action Card */}
        <div className="w-full px-5 pb-7 sm:px-0 sm:pb-0 sm:max-w-lg">
          <div className="rounded-3xl border border-amber-400/25 bg-[#070D1C]/82 backdrop-blur-xl p-5 sm:p-6 shadow-2xl shadow-black/60">
            {/* Desktop/Landscape crest */}
            <div className="hidden sm:flex items-center justify-between gap-2 mb-3">
              <div className="inline-flex items-center gap-2">
                <HerkulLogo className="h-6 w-6 rounded-lg shadow-sm" />
                <span className="text-xs font-extrabold tracking-wider text-amber-200 uppercase">
                  Herkül Finans • Hürcan Özel Sürüm
                </span>
              </div>
              <span className="text-xs font-bold tracking-widest text-sky-300/90">𐱅𐰇𐰼𐰰</span>
            </div>

            {/* Subtle golden ornamental bar */}
            <div className="flex items-center gap-2.5 mb-2.5">
              <span className="h-px flex-1 bg-gradient-to-r from-transparent via-amber-400/50 to-amber-400/80" />
              <span className="text-xs sm:text-sm font-extrabold uppercase tracking-[0.22em] text-amber-300">
                Ey Türk!
              </span>
              <span className="h-px flex-1 bg-gradient-to-l from-transparent via-amber-400/50 to-amber-400/80" />
            </div>

            <blockquote className="text-center text-base sm:text-lg font-bold leading-relaxed text-slate-100 tracking-tight">
              “Üstte mavi gök çökmedikçe, altta yağız yer delinmedikçe, senin ilini ve töreni kim
              bozabilir?”
            </blockquote>

            <p className="mt-3 text-center text-[11px] font-semibold tracking-wide text-sky-200/80">
              Orhun Abideleri • Bilge Kağan &amp; Kül Tigin Yazıtı
            </p>

            <button
              type="button"
              onClick={handleEnter}
              className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-emerald-400 px-5 py-3.5 text-sm font-extrabold text-slate-950 shadow-xl shadow-amber-500/20 hover:brightness-110 active:scale-[0.98] transition-all"
            >
              <span>Uygulamaya Gir</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
