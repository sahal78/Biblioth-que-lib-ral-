import { motion } from 'framer-motion';
import type { Book, CoverPattern } from '../data/books';

export interface CoverPalette {
  id: string;
  name: string;
  spineColor: string;
  spineTextColor: string;
  accentColor: string;
}

export interface CoverPatternOption {
  id: CoverPattern;
  label: string;
  description: string;
}

export const COVER_PALETTES: CoverPalette[] = [
  {
    id: 'obsidienne-or',
    name: 'Obsidienne & Or',
    spineColor: '#171513',
    spineTextColor: '#F5F0E6',
    accentColor: '#C9A96E',
  },
  {
    id: 'bordeaux-ambre',
    name: 'Bordeaux & Ambre',
    spineColor: '#4A1219',
    spineTextColor: '#F6EADF',
    accentColor: '#E09F4B',
  },
  {
    id: 'marine-champagne',
    name: 'Marine & Champagne',
    spineColor: '#102138',
    spineTextColor: '#F1EFE9',
    accentColor: '#D8B97A',
  },
  {
    id: 'emeraude-ivoire',
    name: 'Émeraude & Ivoire',
    spineColor: '#102C26',
    spineTextColor: '#F2EFE6',
    accentColor: '#D4B475',
  },
  {
    id: 'terracotta-sable',
    name: 'Terre & Sable',
    spineColor: '#3A1F18',
    spineTextColor: '#F5EDE4',
    accentColor: '#DF9B6D',
  },
  {
    id: 'indigo-cuivre',
    name: 'Indigo & Cuivre',
    spineColor: '#1A1836',
    spineTextColor: '#F3F0EB',
    accentColor: '#CF8E67',
  },
  {
    id: 'ardoise-argent',
    name: 'Ardoise & Argent',
    spineColor: '#1E242B',
    spineTextColor: '#F1F3F5',
    accentColor: '#B8C4D0',
  },
  {
    id: 'prune-or-rose',
    name: 'Prune & Or rose',
    spineColor: '#2D1628',
    spineTextColor: '#F6EEF2',
    accentColor: '#DFA59B',
  },
];

export const COVER_PATTERNS: CoverPatternOption[] = [
  {
    id: 'orbital',
    label: 'Orbite',
    description: 'Anneaux célestes concentriques en rotation lente.',
  },
  {
    id: 'monolith',
    label: 'Monolithe',
    description: 'Colonnes architecturales et faisceaux de lumière.',
  },
  {
    id: 'waves',
    label: 'Ondes',
    description: 'Courbes harmoniques fluides en lévitation.',
  },
  {
    id: 'grid',
    label: 'Grille',
    description: 'Trame géométrique cinétique de précision.',
  },
  {
    id: 'diamond',
    label: 'Prisme',
    description: 'Losanges facettés aux reflets symétriques.',
  },
  {
    id: 'arch',
    label: 'Arche',
    description: 'Voûtes éditoriales classiques en perspective.',
  },
];

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

const ALL_PATTERNS: CoverPattern[] = [
  'orbital',
  'monolith',
  'waves',
  'grid',
  'diamond',
  'arch',
];

function resolvePattern(book: Book): CoverPattern {
  if (book.coverPattern && ALL_PATTERNS.includes(book.coverPattern)) {
    return book.coverPattern;
  }
  return ALL_PATTERNS[hashString(book.id || book.title) % ALL_PATTERNS.length];
}

function PatternArtwork({
  pattern,
  accent,
  text,
}: {
  pattern: CoverPattern;
  accent: string;
  text: string;
}) {
  switch (pattern) {
    case 'orbital':
      return (
        <svg
          viewBox="0 0 200 300"
          className="h-full w-full"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <motion.g
            style={{ originX: '100px', originY: '142px' }}
            animate={{ rotate: 360 }}
            transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
          >
            <circle cx="100" cy="142" r="78" fill="none" stroke={accent} strokeWidth="0.6" strokeOpacity="0.3" />
            <circle cx="100" cy="142" r="62" fill="none" stroke={accent} strokeWidth="0.9" strokeOpacity="0.5" strokeDasharray="3 5" />
            <circle cx="162" cy="142" r="2.8" fill={accent} fillOpacity="0.85" />
          </motion.g>
          <motion.g
            style={{ originX: '100px', originY: '142px' }}
            animate={{ rotate: -360 }}
            transition={{ duration: 34, repeat: Infinity, ease: 'linear' }}
          >
            <ellipse cx="100" cy="142" rx="84" ry="34" transform="rotate(-24 100 142)" fill="none" stroke={text} strokeWidth="0.6" strokeOpacity="0.22" />
            <circle cx="100" cy="142" r="44" fill="none" stroke={accent} strokeWidth="0.7" strokeOpacity="0.45" />
            <circle cx="56" cy="142" r="2.2" fill={text} fillOpacity="0.75" />
          </motion.g>
          <circle cx="100" cy="142" r="18" fill={accent} fillOpacity="0.14" stroke={accent} strokeWidth="0.8" strokeOpacity="0.6" />
          <circle cx="100" cy="142" r="3" fill={accent} fillOpacity="0.9" />
        </svg>
      );

    case 'monolith':
      return (
        <svg
          viewBox="0 0 200 300"
          className="h-full w-full"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          {[0, 1, 2, 3, 4].map((idx) => {
            const x = 34 + idx * 28;
            const height = 96 + (idx === 2 ? 54 : idx === 1 || idx === 3 ? 28 : 0);
            const y = 216 - height;
            return (
              <motion.rect
                key={idx}
                x={x}
                y={y}
                width="20"
                height={height}
                fill={idx === 2 ? accent : text}
                fillOpacity={idx === 2 ? 0.22 : 0.08 + idx * 0.02}
                stroke={accent}
                strokeWidth={idx === 2 ? '1' : '0.5'}
                strokeOpacity={idx === 2 ? 0.72 : 0.28}
                animate={{ y: [0, idx === 2 ? -8 : -4, 0] }}
                transition={{
                  duration: 6 + idx * 0.9,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
              />
            );
          })}
          <line x1="20" y1="216" x2="180" y2="216" stroke={accent} strokeWidth="0.8" strokeOpacity="0.5" />
          <motion.circle
            cx="100"
            cy="52"
            r="14"
            fill={accent}
            fillOpacity="0.22"
            stroke={accent}
            strokeWidth="0.8"
            strokeOpacity="0.7"
            animate={{ scale: [1, 1.12, 1], opacity: [0.75, 1, 0.75] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
            style={{ originX: '100px', originY: '52px' }}
          />
        </svg>
      );

    case 'waves':
      return (
        <svg
          viewBox="0 0 200 300"
          className="h-full w-full"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const baseY = 92 + i * 20;
            return (
              <motion.path
                key={i}
                d={`M -20 ${baseY} Q 50 ${baseY - 26}, 100 ${baseY} T 220 ${baseY}`}
                fill="none"
                stroke={i % 2 === 0 ? accent : text}
                strokeWidth={i === 2 ? '1.2' : '0.75'}
                strokeOpacity={i === 2 ? 0.8 : 0.26 + (i % 3) * 0.1}
                animate={{
                  d: [
                    `M -20 ${baseY} Q 50 ${baseY - 24}, 100 ${baseY} T 220 ${baseY}`,
                    `M -20 ${baseY} Q 50 ${baseY + 22}, 100 ${baseY} T 220 ${baseY}`,
                    `M -20 ${baseY} Q 50 ${baseY - 24}, 100 ${baseY} T 220 ${baseY}`,
                  ],
                }}
                transition={{
                  duration: 7 + i * 0.6,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
              />
            );
          })}
          <circle cx="100" cy="142" r="5" fill={accent} fillOpacity="0.8" />
        </svg>
      );

    case 'grid':
      return (
        <svg
          viewBox="0 0 200 300"
          className="h-full w-full"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          {[0, 1, 2, 3, 4].map((col) => (
            <line
              key={`v-${col}`}
              x1={32 + col * 34}
              y1="44"
              x2={32 + col * 34}
              y2="236"
              stroke={accent}
              strokeWidth="0.5"
              strokeOpacity="0.22"
            />
          ))}
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <line
              key={`h-${row}`}
              x1="24"
              y1={56 + row * 32}
              x2="176"
              y2={56 + row * 32}
              stroke={text}
              strokeWidth="0.5"
              strokeOpacity="0.16"
            />
          ))}
          <motion.rect
            x="66"
            y="88"
            width="68"
            height="96"
            fill={accent}
            fillOpacity="0.16"
            stroke={accent}
            strokeWidth="1.1"
            strokeOpacity="0.8"
            animate={{ scale: [1, 1.04, 1], opacity: [0.78, 1, 0.78] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
            style={{ originX: '100px', originY: '136px' }}
          />
          <motion.rect
            x="83"
            y="104"
            width="34"
            height="64"
            fill="none"
            stroke={text}
            strokeWidth="0.7"
            strokeOpacity="0.5"
            animate={{ y: [0, 8, 0] }}
            transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
          />
        </svg>
      );

    case 'diamond':
      return (
        <svg
          viewBox="0 0 200 300"
          className="h-full w-full"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <motion.g
            style={{ originX: '100px', originY: '140px' }}
            animate={{ rotate: [0, 90, 180, 270, 360] }}
            transition={{ duration: 64, repeat: Infinity, ease: 'linear' }}
          >
            <rect
              x="54"
              y="94"
              width="92"
              height="92"
              fill="none"
              stroke={accent}
              strokeWidth="0.9"
              strokeOpacity="0.52"
              transform="rotate(45 100 140)"
            />
          </motion.g>
          <motion.g
            style={{ originX: '100px', originY: '140px' }}
            animate={{ scale: [1, 1.08, 1] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
          >
            <rect
              x="68"
              y="108"
              width="64"
              height="64"
              fill={accent}
              fillOpacity="0.18"
              stroke={text}
              strokeWidth="0.7"
              strokeOpacity="0.48"
              transform="rotate(45 100 140)"
            />
          </motion.g>
          <line x1="100" y1="36" x2="100" y2="244" stroke={accent} strokeWidth="0.5" strokeOpacity="0.32" />
          <line x1="28" y1="140" x2="172" y2="140" stroke={accent} strokeWidth="0.5" strokeOpacity="0.32" />
          <circle cx="100" cy="140" r="4" fill={accent} fillOpacity="0.9" />
        </svg>
      );

    case 'arch':
    default:
      return (
        <svg
          viewBox="0 0 200 300"
          className="h-full w-full"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          {[0, 1, 2, 3].map((i) => {
            const w = 136 - i * 24;
            const x = 100 - w / 2;
            const r = w / 2;
            const topY = 66 + i * 16;
            const bottomY = 228;
            return (
              <motion.path
                key={i}
                d={`M ${x} ${bottomY} L ${x} ${topY + r} A ${r} ${r} 0 0 1 ${x + w} ${topY + r} L ${x + w} ${bottomY}`}
                fill={i === 3 ? accent : 'none'}
                fillOpacity={i === 3 ? 0.16 : 0}
                stroke={i % 2 === 0 ? accent : text}
                strokeWidth={i === 0 ? '1' : '0.7'}
                strokeOpacity={i === 0 ? 0.6 : 0.34}
                animate={{ opacity: [0.65, 1, 0.65] }}
                transition={{
                  duration: 5 + i * 0.9,
                  repeat: Infinity,
                  ease: 'easeInOut',
                  delay: i * 0.35,
                }}
              />
            );
          })}
          <motion.circle
            cx="100"
            cy="152"
            r="10"
            fill={accent}
            fillOpacity="0.72"
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
          />
          <line x1="22" y1="228" x2="178" y2="228" stroke={accent} strokeWidth="0.9" strokeOpacity="0.6" />
        </svg>
      );
  }
}

interface GeneratedBookCoverProps {
  book: Book;
  compact?: boolean;
}

export function GeneratedBookCover({
  book,
  compact = false,
}: GeneratedBookCoverProps) {
  const bg = book.spineColor || '#171513';
  const text = book.spineTextColor || '#F5F0E6';
  const accent = book.accentColor || '#C9A96E';
  const pattern = resolvePattern(book);
  const displayTitle = book.shortTitle || book.title;
  const titleLength = displayTitle.length;

  const titleSizeClass = compact
    ? 'text-[6px] leading-[1.15]'
    : titleLength > 34
    ? 'text-[11px] sm:text-[12px] leading-[1.2]'
    : titleLength > 20
    ? 'text-[13px] sm:text-[14px] leading-[1.18]'
    : 'text-[16px] sm:text-[18px] leading-[1.14]';

  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden select-none"
      style={{
        backgroundColor: bg,
        color: text,
        backgroundImage: `radial-gradient(circle at 78% 18%, ${accent}38 0%, transparent 52%), radial-gradient(circle at 20% 84%, ${accent}22 0%, transparent 48%), linear-gradient(160deg, rgba(255,255,255,0.06) 0%, transparent 42%, rgba(0,0,0,0.42) 100%)`,
      }}
    >
      {/* Animated geometric artwork layer */}
      <div className="pointer-events-none absolute inset-0">
        <PatternArtwork pattern={pattern} accent={accent} text={text} />
      </div>

      {/* Subtle architectural frame */}
      {!compact && (
        <div
          className="pointer-events-none absolute inset-[8px] border"
          style={{ borderColor: `${accent}48` }}
        />
      )}

      {/* Animated diagonal light sweep */}
      <motion.div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(115deg, transparent 30%, rgba(255,248,232,0.14) 50%, transparent 70%)',
        }}
        animate={{ x: ['-110%', '135%'] }}
        transition={{
          duration: 7.5,
          repeat: Infinity,
          repeatDelay: 4,
          ease: 'easeInOut',
        }}
      />

      {/* Editorial typography layer */}
      {compact ? (
        <div className="relative z-10 flex h-full flex-col justify-between p-1.5">
          <div
            className="h-[1.5px] w-3"
            style={{ backgroundColor: accent }}
          />
          <div>
            <p className={`font-display font-medium tracking-tight line-clamp-3 ${titleSizeClass}`}>
              {displayTitle}
            </p>
          </div>
          <div className="h-[1px] w-full opacity-40" style={{ backgroundColor: accent }} />
        </div>
      ) : (
        <div className="relative z-10 flex h-full flex-col justify-between px-4 py-5">
          <div className="flex items-start justify-between gap-2">
            <span
              className="text-[7px] font-semibold uppercase tracking-[0.22em] opacity-85 line-clamp-1"
              style={{ color: accent }}
            >
              {book.category}
            </span>
            <span
              className="h-[1px] w-4 shrink-0 mt-1 opacity-75"
              style={{ backgroundColor: accent }}
            />
          </div>

          <div className="my-auto py-3">
            <p className={`font-display font-medium tracking-tight text-balance drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)] ${titleSizeClass}`}>
              {displayTitle}
            </p>
            <div
              className="mt-2.5 h-[1.5px] w-7"
              style={{ backgroundColor: accent }}
            />
          </div>

          <div className="space-y-1">
            <p className="text-[8.5px] font-medium uppercase tracking-[0.16em] opacity-90 line-clamp-1">
              {book.author}
            </p>
            <div className="flex items-center justify-between gap-2 pt-0.5 text-[7px] uppercase tracking-[0.18em] opacity-55">
              <span className="truncate">{book.publisher || 'Kinétik Éditions'}</span>
              {book.year && <span className="shrink-0 tabular-nums">{book.year}</span>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
