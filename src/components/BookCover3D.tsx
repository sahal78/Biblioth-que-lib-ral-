import { useState, type CSSProperties, type PointerEvent } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
} from 'framer-motion';
import type { Book } from '../data/books';
import { BookCoverArtwork } from './BookCoverArtwork';

interface BookCover3DProps {
  book: Book;
  variant?: 'hero' | 'card' | 'modal';
  angle?: 'front' | 'three-quarter' | 'spine';
  interactive?: boolean;
  className?: string;
  resolvedCoverUrl?: string;
}

const ANGLE_PRESETS = {
  front: { rotateX: 2, rotateY: -6 },
  'three-quarter': { rotateX: 6, rotateY: -26 },
  spine: { rotateX: 3, rotateY: 58 },
} as const;

const SIZE_CLASSES = {
  hero: 'w-[216px] sm:w-[248px] md:w-[268px] aspect-[2/3]',
  card: 'w-[156px] sm:w-[172px] aspect-[2/3]',
  modal: 'w-[196px] sm:w-[228px] aspect-[2/3]',
} as const;

export function BookCover3D({
  book,
  variant = 'card',
  angle = 'three-quarter',
  interactive = true,
  className = '',
  resolvedCoverUrl,
}: BookCover3DProps) {
  const [isHovered, setIsHovered] = useState(false);

  const depth =
    variant === 'card'
      ? Math.max(18, Math.round(book.spineDepth * 0.72))
      : book.spineDepth;

  const baseAngle = ANGLE_PRESETS[angle];

  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);

  const smoothMouseX = useSpring(mouseX, { stiffness: 190, damping: 24, mass: 0.5 });
  const smoothMouseY = useSpring(mouseY, { stiffness: 190, damping: 24, mass: 0.5 });

  const tiltY = useTransform(smoothMouseX, [0, 1], [-16, 16]);
  const tiltX = useTransform(smoothMouseY, [0, 1], [12, -12]);

  const sheenX = useTransform(smoothMouseX, [0, 1], [15, 85]);
  const sheenY = useTransform(smoothMouseY, [0, 1], [10, 85]);
  const sheenGradient = useMotionTemplate`radial-gradient(circle at ${sheenX}% ${sheenY}%, rgba(255, 248, 232, 0.34) 0%, rgba(255, 248, 232, 0.08) 34%, transparent 68%)`;

  const shadowShiftX = useTransform(smoothMouseX, [0, 1], [14, -14]);
  const shadowOpacity = isHovered ? 0.62 : 0.44;

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    mouseX.set(x);
    mouseY.set(y);
  };

  const handlePointerLeave = () => {
    setIsHovered(false);
    mouseX.set(0.5);
    mouseY.set(0.5);
  };

  const bookStyle = {
    '--book-depth': `${depth}px`,
  } as CSSProperties & Record<string, string | number>;

  const targetRotateX = isHovered && interactive ? baseAngle.rotateX * 0.35 : baseAngle.rotateX;
  const targetRotateY = isHovered && interactive ? baseAngle.rotateY * 0.45 : baseAngle.rotateY;

  const volume = (
    <motion.div
      animate={{
        rotateX: targetRotateX,
        rotateY: targetRotateY,
        scale: isHovered && interactive && variant !== 'hero' ? 1.03 : 1,
      }}
      transition={{ type: 'spring', stiffness: 150, damping: 20, mass: 0.7 }}
      style={{ transformStyle: 'preserve-3d' }}
    >
      <motion.div
        className={`book-3d ${SIZE_CLASSES[variant]}`}
        style={{
          ...bookStyle,
          rotateX: interactive ? tiltX : 0,
          rotateY: interactive ? tiltY : 0,
        }}
      >
        {/* Front Cover */}
        <div
          className="book-face book-face-front select-none overflow-hidden"
          style={{ backgroundColor: book.spineColor }}
        >
          <BookCoverArtwork
            book={book}
            resolvedCoverUrl={resolvedCoverUrl}
            loading={variant === 'hero' ? 'eager' : 'lazy'}
            draggable={false}
          />

          {/* Binding Crease */}
          <div className="book-crease absolute inset-0 pointer-events-none" />

          {/* Pointer-Driven Specular Sheen */}
          {interactive && (
            <motion.div
              className="absolute inset-0 pointer-events-none mix-blend-soft-light"
              style={{
                background: sheenGradient,
                opacity: isHovered ? 1 : variant === 'hero' ? 0.55 : 0.25,
              }}
            />
          )}

          {/* Subtle Diagonal Rim Light */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(125deg, rgba(255,255,255,0.12) 0%, transparent 28%, transparent 78%, rgba(0,0,0,0.28) 100%)',
            }}
          />
        </div>

        {/* Back Cover */}
        <div
          className="book-face book-face-back flex flex-col justify-between p-4"
          style={{
            backgroundColor: book.spineColor,
            color: book.spineTextColor,
          }}
        >
          <div
            className="w-8 h-[1px] opacity-60"
            style={{ backgroundColor: book.accentColor }}
          />
          <div className="space-y-2 opacity-80">
            <p className="font-display text-xs tracking-wide">{book.shortTitle}</p>
            <p className="text-[10px] leading-relaxed opacity-70 line-clamp-4">
              {book.tagline}
            </p>
          </div>
          <div className="flex items-center justify-between text-[9px] tracking-[0.18em] uppercase opacity-55">
            <span>Kinétik Éditions</span>
            {book.pages > 0 ? <span className="tabular-nums">{book.pages} p.</span> : <span>PDF</span>}
          </div>
        </div>

        {/* Spine */}
        <div
          className="book-face-spine flex flex-col items-center justify-between py-3 overflow-hidden"
          style={{
            backgroundColor: book.spineColor,
            color: book.spineTextColor,
            boxShadow: 'inset -3px 0 6px rgba(0,0,0,0.35), inset 2px 0 4px rgba(255,255,255,0.08)',
          }}
        >
          <span
            className="w-full h-[2px] opacity-85 shrink-0"
            style={{ backgroundColor: book.accentColor }}
          />
          <div
            className="flex-1 flex items-center justify-center overflow-hidden px-0.5"
            style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
          >
            <span className="text-[9px] sm:text-[10px] font-medium tracking-[0.14em] uppercase whitespace-nowrap truncate max-h-[82%] opacity-90">
              {book.shortTitle}
            </span>
          </div>
          <span
            className="w-full h-[2px] opacity-85 shrink-0"
            style={{ backgroundColor: book.accentColor }}
          />
        </div>

        {/* Page Edges */}
        <div className="book-face-pages" />
        <div className="book-face-top" />
        <div className="book-face-bottom" />
      </motion.div>
    </motion.div>
  );

  return (
    <div
      className={`relative flex flex-col items-center justify-center select-none ${
        interactive ? 'cursor-pointer' : ''
      } ${className}`}
      onPointerMove={handlePointerMove}
      onPointerEnter={() => interactive && setIsHovered(true)}
      onPointerLeave={handlePointerLeave}
    >
      <div className="book-scene">
        {variant === 'hero' ? (
          <motion.div
            animate={{ y: [0, -7, 0] }}
            transition={{ duration: 5.8, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformStyle: 'preserve-3d' }}
          >
            {volume}
          </motion.div>
        ) : (
          volume
        )}
      </div>

      {/* Realistic Ground Shadow */}
      <motion.div
        className={`book-ground-shadow pointer-events-none ${
          variant === 'hero'
            ? 'mt-9 w-[78%] h-7'
            : variant === 'modal'
            ? 'mt-7 w-[76%] h-6'
            : 'mt-5 w-[78%] h-5'
        }`}
        animate={{
          opacity: shadowOpacity,
          scaleX: isHovered && interactive ? 0.94 : 1,
        }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        style={{ x: interactive ? shadowShiftX : 0 }}
      />
    </div>
  );
}
