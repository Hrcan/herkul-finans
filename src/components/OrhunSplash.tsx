import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, RefreshCw, Volume2, VolumeX } from 'lucide-react';
import { HerkulLogo } from './HerkulLogo';

interface OrhunSplashProps {
  onEnter: () => void;
}

interface TurkIntroTheme {
  id: string;
  eraBadge: string;
  heading: string;
  quote: string;
  source: string;
  image: string;
  imagePosition: string;
  accentFrom: string;
  accentTo: string;
}

const TURK_INTRO_THEMES: TurkIntroTheme[] = [
  {
    id: 'orhun',
    eraBadge: 'M.S. 732 • ORHUN ANITI',
    heading: 'Ey Türk!',
    quote:
      '“Üstte mavi gök çökmedikçe, altta yağız yer delinmedikçe, senin ilini ve töreni kim bozabilir?”',
    source: 'Orhun Abideleri • Bilge Kağan & Kül Tigin Yazıtı',
    image: './intro/orhun-abidesi.jpg',
    imagePosition: 'object-center',
    accentFrom: 'from-amber-400',
    accentTo: 'to-sky-400',
  },
  {
    id: 'altay',
    eraBadge: 'KÖK TÜRK ÇAĞI • ALTAYLAR',
    heading: 'Bilge Kağan',
    quote:
      '“Türk milleti için gece uyumadım, gündüz oturmadım. Az milleti çok kıldım, yoksul milleti bay kıldım.”',
    source: 'Orhun Abideleri • Kül Tigin Doğu Yüzü',
    image: './intro/altay-otag.jpg',
    imagePosition: 'object-bottom',
    accentFrom: 'from-sky-400',
    accentTo: 'to-emerald-400',
  },
  {
    id: 'selcuklu',
    eraBadge: 'ANADOLU SELÇUKLU • 13. YY',
    heading: 'Yunus Emre',
    quote:
      '“İlim ilim bilmektir, ilim kendin bilmektir; sen kendini bilmezsin, ya nice okumaktır.”',
    source: 'Anadolu Türk İrfanı • Selçuklu Taş Sanatı',
    image: './intro/selcuklu-portal.jpg',
    imagePosition: 'object-center',
    accentFrom: 'from-amber-400',
    accentTo: 'to-teal-400',
  },
  {
    id: 'turkistan',
    eraBadge: 'KARAHANLI • M.S. 1069',
    heading: 'Kutadgu Bilig',
    quote:
      '“Akıl bir meşaledir; karanlık yolu aydınlatır. İnsanı yücelten bilgi, adalet ve erdemdir.”',
    source: 'Yusuf Has Hacib • Türk Medeniyeti & İpek Yolu',
    image: './intro/turkistan-cini.jpg',
    imagePosition: 'object-center',
    accentFrom: 'from-cyan-400',
    accentTo: 'to-amber-400',
  },
  {
    id: 'cumhuriyet',
    eraBadge: 'TÜRKİYE CUMHURİYETİ • 1923',
    heading: 'Mustafa Kemal Atatürk',
    quote: '“Hayatta en hakiki mürşit ilimdir, fendir. Türk öğün, çalış, güven.”',
    source: 'Anıtkabir • Ankara',
    image: './intro/anitkabir.jpg',
    imagePosition: 'object-center',
    accentFrom: 'from-amber-400',
    accentTo: 'to-emerald-400',
  },
  {
    id: 'uyan-oguz',
    eraBadge: 'OĞUZ KAĞAN & ORHUN MİRASI',
    heading: 'Uyan Oğuz!',
    quote:
      '“Türk, Oğuz beğleri, budun, işitin! Kendi özüne dön, birliğini koru; güneş tuğun, gök çadırın olsun.”',
    source: 'Oğuz Kağan Destanı & Orhun Yazıtları',
    image: './intro/uyan-oguz.jpg',
    imagePosition: 'object-center',
    accentFrom: 'from-amber-400',
    accentTo: 'to-orange-400',
  },
];

const LAST_IDX_KEY = 'herkul_hurcan_last_intro_idx';
const MUTED_KEY = 'herkul_hurcan_intro_muted';

function pickRandomThemeIndex(): number {
  const total = TURK_INTRO_THEMES.length;
  let last = -1;
  try {
    const raw = localStorage.getItem(LAST_IDX_KEY);
    if (raw !== null) last = parseInt(raw, 10);
  } catch {
    // ignore storage errors
  }
  const candidates: number[] = [];
  for (let i = 0; i < total; i++) {
    if (i !== last) candidates.push(i);
  }
  const chosen = candidates[Math.floor(Math.random() * candidates.length)] ?? 0;
  try {
    localStorage.setItem(LAST_IDX_KEY, String(chosen));
  } catch {
    // ignore
  }
  return chosen;
}

export const OrhunSplash: React.FC<OrhunSplashProps> = ({ onEnter }) => {
  const [themeIndex, setThemeIndex] = useState<number>(() => pickRandomThemeIndex());
  const [exiting, setExiting] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(MUTED_KEY) === '1';
    } catch {
      return false;
    }
  });

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const theme = TURK_INTRO_THEMES[themeIndex];

  useEffect(() => {
    const audio = new Audio('./intro/turk-intro.mp3');
    audio.loop = true;
    audio.volume = 0.55;
    audio.muted = muted;
    audioRef.current = audio;

    if (!muted) {
      audio.play().catch(() => {
        // Fallback: if WebView blocks autoplay until first gesture, start on first touch
        const unlock = () => {
          if (audioRef.current && !audioRef.current.muted) {
            audioRef.current.play().catch(() => {});
          }
          window.removeEventListener('pointerdown', unlock);
        };
        window.addEventListener('pointerdown', unlock, { once: true });
      });
    }

    return () => {
      audio.pause();
      audio.src = '';
      audioRef.current = null;
    };
  }, []);

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(MUTED_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      if (audioRef.current) {
        audioRef.current.muted = next;
        if (!next) {
          audioRef.current.play().catch(() => {});
        }
      }
      return next;
    });
  };

  const nextTheme = () => {
    setThemeIndex((prev) => {
      const next = (prev + 1) % TURK_INTRO_THEMES.length;
      try {
        localStorage.setItem(LAST_IDX_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleEnter = () => {
    if (exiting) return;
    setExiting(true);

    // Smoothly fade out audio before entering the app
    const audio = audioRef.current;
    if (audio && !audio.paused) {
      const startVol = audio.volume;
      let step = 0;
      const timer = window.setInterval(() => {
        step += 1;
        if (step >= 6) {
          window.clearInterval(timer);
          audio.pause();
        } else {
          audio.volume = Math.max(0, startVol * (1 - step / 6));
        }
      }, 40);
    }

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
      {/* Subtle blurred ambient aura derived from the active monument */}
      <img
        src={theme.image}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover object-center opacity-25 blur-2xl scale-110 select-none pointer-events-none transition-all duration-500"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#050A14]/75 via-[#060C1A]/65 to-[#050A14]/95 pointer-events-none" />

      {/* Clean Non-Overlapping Layout:
          - Portrait: Top Bar + Unobstructed Framed Monument Showcase + Quote & Button BELOW
          - Landscape/Tablet: Framed Monument Left + Quote & Button Right */}
      <div className="relative z-10 flex h-full w-full flex-col safe-top safe-bottom px-4 py-3 sm:px-7 sm:py-4 gap-3">
        {/* Top Crest & Controls */}
        <header className="flex items-center justify-between gap-2 shrink-0">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-[#070E1D]/75 px-3 py-1.5 backdrop-blur-md min-w-0">
            <HerkulLogo className="h-5 w-5 shrink-0 rounded-md" />
            <span className="text-[11px] font-extrabold tracking-wide text-amber-200 truncate">
              HERKÜL FİNANS • HÜRCAN
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Müziği aç' : 'Müziği kapat'}
              title={muted ? 'Müziği aç' : 'Müziği kapat'}
              className={`rounded-full border p-2 backdrop-blur-md transition-colors ${
                muted
                  ? 'border-white/15 bg-[#070E1D]/75 text-slate-400'
                  : 'border-amber-400/35 bg-amber-500/15 text-amber-200'
              }`}
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={nextTheme}
              aria-label="Başka Türk teması göster"
              title="Başka Türk teması göster"
              className="rounded-full border border-white/15 bg-[#070E1D]/75 p-2 text-slate-200 hover:border-amber-400/40 backdrop-blur-md transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>

            <span className="rounded-full border border-sky-400/25 bg-[#070E1D]/75 px-2.5 py-1.5 text-[11px] font-bold tracking-widest text-sky-200/95 backdrop-blur-md">
              𐱅𐰇𐰼𐰰
            </span>
          </div>
        </header>

        {/* Main Content Area: Vertical Stack in Portrait, 2-Column Split in Landscape/Tablet */}
        <div className="flex-1 min-h-0 flex flex-col sm:flex-row sm:items-center sm:justify-center gap-3 sm:gap-6">
          {/* Unobstructed Monument / Heritage Frame — NOTHING overlaps the image! */}
          <div className="relative flex-1 min-h-0 w-full sm:h-full sm:max-h-[540px] sm:flex-none sm:w-[44%] sm:max-w-[380px] overflow-hidden rounded-3xl border border-amber-400/30 bg-[#070D1C] shadow-2xl shadow-black/75">
            <img
              key={theme.id}
              src={theme.image}
              alt={theme.source}
              className={`h-full w-full object-cover ${theme.imagePosition} transition-all duration-500`}
            />
            {/* Minimal top-left era label only — bottom & center stay 100% open */}
            <div className="absolute top-3 left-3">
              <span className="inline-block rounded-full bg-black/55 border border-amber-400/30 px-2.5 py-1 text-[10px] font-bold tracking-wider text-amber-200 backdrop-blur-md">
                {theme.eraBadge}
              </span>
            </div>
            {/* Subtle page indicator dots at top-right */}
            <div className="absolute top-3.5 right-3 flex items-center gap-1 rounded-full bg-black/45 px-2 py-1 backdrop-blur-md">
              {TURK_INTRO_THEMES.map((t, idx) => (
                <span
                  key={t.id}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === themeIndex ? 'w-3.5 bg-amber-400' : 'w-1.5 bg-white/35'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Quote & Enter Action Card — cleanly BELOW image in portrait, RIGHT in landscape */}
          <div className="shrink-0 w-full sm:flex-1 sm:max-w-lg">
            <div className="rounded-3xl border border-amber-400/25 bg-[#070D1C]/88 backdrop-blur-xl px-5 py-4 sm:p-6 shadow-2xl shadow-black/60">
              <div className="flex items-center gap-2.5 mb-2">
                <span className="h-px flex-1 bg-gradient-to-r from-transparent via-amber-400/45 to-amber-400/80" />
                <span className="text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.2em] text-amber-300 text-center">
                  {theme.heading}
                </span>
                <span className="h-px flex-1 bg-gradient-to-l from-transparent via-amber-400/45 to-amber-400/80" />
              </div>

              <blockquote className="text-center text-[15px] sm:text-lg font-bold leading-snug sm:leading-relaxed text-slate-100 tracking-tight">
                {theme.quote}
              </blockquote>

              <p className="mt-2.5 text-center text-[11px] font-semibold tracking-wide text-sky-200/80">
                {theme.source}
              </p>

              <button
                type="button"
                onClick={handleEnter}
                className={`mt-4 w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r ${theme.accentFrom} ${theme.accentTo} px-5 py-3 text-sm font-extrabold text-slate-950 shadow-xl shadow-amber-500/20 hover:brightness-110 active:scale-[0.98] transition-all`}
              >
                <span>Uygulamaya Gir</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
