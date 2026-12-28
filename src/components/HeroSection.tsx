import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDownRight, BookOpen, ChevronLeft, ChevronRight, ShoppingBag } from 'lucide-react';
import { formatPrice, UNIT_PRICE, type Book } from '../data/books';
import { BookCover3D } from './BookCover3D';
import { BookCoverArtwork } from './BookCoverArtwork';

interface HeroSectionProps {
  books: Book[];
  purchasedIds: string[];
  mediaUrls?: Record<string, string>;
  onBuyBook: (book: Book) => void;
  onSelectBook: (book: Book) => void;
  onReadBook: (book: Book, isPreview: boolean) => void;
}

export function HeroSection({
  books,
  purchasedIds,
  mediaUrls = {},
  onBuyBook,
  onSelectBook,
  onReadBook,
}: HeroSectionProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const safeIndex = books.length > 0 ? activeIndex % books.length : 0;
  const activeBook = books[safeIndex];
  const isOwned = activeBook ? purchasedIds.includes(activeBook.id) : false;

  useEffect(() => {
    if (isPaused || books.length === 0) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % books.length);
    }, 6800);
    return () => window.clearInterval(timer);
  }, [books.length, isPaused]);

  const handlePrev = () => {
    if (books.length === 0) return;
    setActiveIndex((prev) => (prev - 1 + books.length) % books.length);
  };

  const handleNext = () => {
    if (books.length === 0) return;
    setActiveIndex((prev) => (prev + 1) % books.length);
  };

  if (!activeBook) return null;

  return (
    <section
      id="accueil"
      className="relative overflow-hidden border-b border-hairline"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Subtle Studio Background Gradient */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 65% 60% at 72% 45%, rgba(201,169,110,0.09) 0%, rgba(13,13,15,0) 70%)',
        }}
      />

      <div className="relative max-w-7xl mx-auto px-5 sm:px-8 pt-12 pb-16 lg:pt-16 lg:pb-20">
        <div className="grid lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* Left Column: Editorial Headline & CTAs */}
          <div className="lg:col-span-6 space-y-7">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-5"
            >
              <p className="text-xs tracking-[0.22em] uppercase text-gold">
                Librairie numérique · {books.length} ouvrages en volume 3D
              </p>

              <h1 className="font-display text-4xl sm:text-5xl xl:text-[3.5rem] leading-[1.06] tracking-tight text-ivory font-normal">
                Des lectures essentielles, mises en scène{' '}
                <span className="italic text-gold-light">en mouvement.</span>
              </h1>

              <p className="text-base sm:text-lg text-muted leading-relaxed max-w-xl">
                Trading, discipline mentale, psychologie et récits inspirants :
                chaque livre PDF est immédiatement accessible au tarif unique de{' '}
                <span className="text-ivory font-medium tabular-nums">
                  {formatPrice(UNIT_PRICE)}
                </span>
                .
              </p>
            </motion.div>

            {/* Primary Actions */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-wrap items-center gap-3.5"
            >
              <a
                href="#catalogue"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-sm bg-gold text-obsidian font-medium text-sm hover:bg-gold-light transition-colors whitespace-nowrap"
              >
                <span>Explorer le catalogue</span>
                <ArrowDownRight className="w-4 h-4" />
              </a>

              <button
                type="button"
                onClick={() => onSelectBook(activeBook)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-sm border border-hairline bg-surface/60 text-ivory text-sm hover:border-gold/50 hover:bg-elevated transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>Voir la fiche du livre</span>
              </button>
            </motion.div>

            {/* Key Figures (Inline Editorial Row — Zero Pills) */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.22 }}
              className="pt-4 border-t border-hairline/80 flex flex-wrap items-center gap-x-8 gap-y-3 text-sm"
            >
              <div>
                <p className="font-display text-xl text-ivory tabular-nums">
                  {formatPrice(UNIT_PRICE)}
                </p>
                <p className="text-xs text-muted">Tarif unique par livre</p>
              </div>
              <div className="h-8 w-px bg-hairline hidden sm:block" />
              <div>
                <p className="font-display text-xl text-ivory tabular-nums">
                  {books.length} PDF
                </p>
                <p className="text-xs text-muted">Ouvrages complets inclus</p>
              </div>
              <div className="h-8 w-px bg-hairline hidden sm:block" />
              <div>
                <p className="font-display text-xl text-ivory">Lecture immédiate</p>
                <p className="text-xs text-muted">Navigateur et téléchargement</p>
              </div>
            </motion.div>
          </div>

          {/* Right Column: Kinetic 3D Stage */}
          <div className="lg:col-span-6 flex flex-col items-center">
            <div className="relative w-full max-w-[520px] rounded-sm studio-spotlight border border-hairline/70 bg-surface/30 px-6 pt-10 pb-8 sm:pt-12 sm:pb-9">
              {/* Top Stage Controls */}
              <div className="flex items-center justify-between text-xs text-muted mb-4">
                <span className="tabular-nums tracking-[0.14em]">
                  {String(safeIndex + 1).padStart(2, '0')} /{' '}
                  {String(books.length).padStart(2, '0')}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handlePrev}
                    className="w-8 h-8 rounded-sm border border-hairline bg-obsidian/70 hover:border-gold/50 text-ivory flex items-center justify-center transition-colors cursor-pointer"
                    aria-label="Livre précédent"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="w-8 h-8 rounded-sm border border-hairline bg-obsidian/70 hover:border-gold/50 text-ivory flex items-center justify-center transition-colors cursor-pointer"
                    aria-label="Livre suivant"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 3D Book Display with AnimatePresence */}
              <div className="min-h-[360px] sm:min-h-[410px] flex items-center justify-center">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeBook.id}
                    initial={{ opacity: 0, y: 18, scale: 0.94, rotate: -1.5 }}
                    animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
                    exit={{ opacity: 0, y: -14, scale: 0.95, rotate: 1.5 }}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                    onClick={() => onSelectBook(activeBook)}
                  >
                    <BookCover3D
                      book={activeBook}
                      variant="hero"
                      angle="three-quarter"
                      resolvedCoverUrl={
                        activeBook.coverStorageKey
                          ? mediaUrls[activeBook.coverStorageKey]
                          : undefined
                      }
                    />
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Active Book Metadata & Direct Action */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={`${activeBook.id}-meta`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.3 }}
                  className="mt-4 pt-5 border-t border-hairline flex flex-col sm:flex-row sm:items-end justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs text-muted truncate">
                      {activeBook.category} · {activeBook.author}
                      {activeBook.pages > 0 && (
                        <>
                          {' · '}
                          <span className="tabular-nums">{activeBook.pages} p.</span>
                        </>
                      )}
                    </p>
                    <h2 className="font-display text-lg sm:text-xl text-ivory leading-snug truncate">
                      {activeBook.shortTitle}
                    </h2>
                  </div>

                  {isOwned ? (
                    <button
                      type="button"
                      onClick={() => onReadBook(activeBook, false)}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm border border-gold/60 bg-gold/12 text-gold-light hover:bg-gold/20 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4" />
                      <span>Lire le PDF</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onBuyBook(activeBook)}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm bg-gold text-obsidian hover:bg-gold-light text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span className="tabular-nums">
                        Acheter · {formatPrice(activeBook.price)}
                      </span>
                    </button>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Miniature Cover Switchers */}
            <div
              className="mt-5 flex items-center justify-center gap-2.5 sm:gap-3 flex-wrap"
              role="tablist"
              aria-label="Sélectionner un livre en vedette"
            >
              {books.map((book, idx) => {
                const isActive = idx === safeIndex;
                return (
                  <button
                    key={book.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={book.title}
                    onClick={() => setActiveIndex(idx)}
                    className={`relative w-9 sm:w-10 aspect-[2/3] rounded-[2px] overflow-hidden transition-all duration-300 cursor-pointer ${
                      isActive
                        ? 'ring-2 ring-gold ring-offset-2 ring-offset-obsidian scale-108 opacity-100'
                        : 'opacity-50 hover:opacity-85 hover:scale-104'
                    }`}
                  >
                    <BookCoverArtwork
                      book={book}
                      resolvedCoverUrl={
                        book.coverStorageKey
                          ? mediaUrls[book.coverStorageKey]
                          : undefined
                      }
                      compact
                      className="w-full h-full"
                      imgClassName={`w-full h-full object-cover ${book.coverClassName ?? ''}`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
