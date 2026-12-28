import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  Check,
  Download,
  Eye,
  ShoppingBag,
  X,
} from 'lucide-react';
import { type Book, formatPrice } from '../data/books';
import { BookCover3D } from './BookCover3D';

type CoverAngle = 'front' | 'three-quarter' | 'spine';

interface BookModalProps {
  book: Book | null;
  isPurchased: boolean;
  inCart: boolean;
  resolvedCoverUrl?: string;
  resolvedPdfUrl?: string;
  onClose: () => void;
  onBuyNow: (book: Book) => void;
  onAddToCart: (book: Book) => void;
  onRead: (book: Book, isPreview: boolean) => void;
}

const ANGLE_OPTIONS: { id: CoverAngle; label: string }[] = [
  { id: 'front', label: 'Face' },
  { id: 'three-quarter', label: 'Volume 3D' },
  { id: 'spine', label: 'Tranche' },
];

export function BookModal({
  book,
  isPurchased,
  inCart,
  resolvedCoverUrl,
  resolvedPdfUrl,
  onClose,
  onBuyNow,
  onAddToCart,
  onRead,
}: BookModalProps) {
  const [angle, setAngle] = useState<CoverAngle>('three-quarter');

  useEffect(() => {
    setAngle('three-quarter');
  }, [book?.id]);

  useEffect(() => {
    if (!book) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [book, onClose]);

  const effectivePdfUrl = resolvedPdfUrl || book?.pdfUrl || '';

  return (
    <AnimatePresence>
      {book && (
        <motion.div
          key="book-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="book-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/85 p-4 backdrop-blur-md sm:p-6"
        >
          <motion.div
            key={book.id}
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative grid max-h-[90vh] w-full max-w-5xl grid-cols-1 overflow-y-auto border border-hairline bg-surface shadow-2xl lg:grid-cols-12"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer la fiche du livre"
              className="absolute right-4 top-4 z-20 flex h-10 w-10 cursor-pointer items-center justify-center border border-hairline bg-obsidian/70 text-ivory/80 backdrop-blur-sm transition-colors hover:border-ivory/40 hover:text-ivory"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative flex flex-col items-center justify-between border-b border-hairline bg-gradient-to-b from-elevated via-surface to-obsidian px-8 pb-8 pt-12 lg:col-span-5 lg:border-b-0 lg:border-r lg:pt-14">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background: `radial-gradient(circle at 50% 42%, ${book.accentColor}26 0%, transparent 65%)`,
                }}
              />

              <div className="relative z-10 flex min-h-[320px] items-center justify-center sm:min-h-[360px]">
                <BookCover3D
                  book={book}
                  variant="modal"
                  angle={angle}
                  interactive={true}
                  resolvedCoverUrl={resolvedCoverUrl}
                />
              </div>

              <div className="relative z-10 mt-6 flex flex-col items-center gap-3">
                <div
                  role="tablist"
                  aria-label="Angle d'affichage de la couverture"
                  className="flex border border-hairline bg-obsidian/70 p-1"
                >
                  {ANGLE_OPTIONS.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      role="tab"
                      aria-selected={angle === option.id}
                      onClick={() => setAngle(option.id)}
                      className={`cursor-pointer px-3 py-1.5 text-xs font-medium tracking-wide transition-colors ${
                        angle === option.id
                          ? 'bg-gold text-obsidian'
                          : 'text-muted hover:text-ivory'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] tracking-[0.08em] text-muted/80">
                  Survolez la couverture pour explorer le volume 3D
                </p>
              </div>
            </div>

            <div className="flex flex-col p-6 sm:p-8 lg:col-span-7 lg:p-10">
              <p className="pr-10 text-xs tracking-[0.06em] text-muted">
                <span>{book.category}</span>
                <span className="mx-1.5 text-ivory/25">·</span>
                <span>{book.author}</span>
                {book.publisher && (
                  <>
                    <span className="mx-1.5 text-ivory/25">·</span>
                    <span>{book.publisher}</span>
                  </>
                )}
                {book.year && (
                  <>
                    <span className="mx-1.5 text-ivory/25">·</span>
                    <span className="tabular-nums">{book.year}</span>
                  </>
                )}
                {book.pages > 0 && (
                  <>
                    <span className="mx-1.5 text-ivory/25">·</span>
                    <span className="tabular-nums">{book.pages} pages</span>
                  </>
                )}
              </p>

              <h2
                id="book-modal-title"
                className="mt-3 pr-8 font-display text-2xl font-medium leading-tight text-ivory sm:text-3xl"
              >
                {book.title}
              </h2>

              <p className="mt-2 text-sm font-medium text-gold-light">
                {book.subtitle}
              </p>

              <p className="mt-5 text-sm leading-relaxed text-ivory/85 sm:text-[15px]">
                {book.synopsis}
              </p>

              <div className={`mt-7 grid grid-cols-1 gap-6 border-t border-hairline pt-6 ${book.chapters.length > 0 ? 'sm:grid-cols-2' : ''}`}>
                <div>
                  <h3 className="text-xs uppercase tracking-[0.14em] text-muted">
                    Points clés
                  </h3>
                  <ul className="mt-3 space-y-2.5 text-sm text-ivory/85">
                    {book.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {book.chapters.length > 0 && (
                  <div>
                    <h3 className="text-xs uppercase tracking-[0.14em] text-muted">
                      Aperçu du sommaire
                    </h3>
                    <ol className="mt-3 space-y-2 text-sm text-muted">
                      {book.chapters.map((chapter, idx) => (
                        <li key={chapter} className="flex items-baseline gap-2.5">
                          <span className="text-xs text-gold/80 tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="text-ivory/80">{chapter}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>

              <div className="mt-8 border-t border-hairline pt-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="text-xs uppercase tracking-[0.14em] text-muted">
                      {effectivePdfUrl ? 'Format PDF numérique · Accès immédiat' : 'Couverture ajoutée · Fichier PDF en attente d’envoi'}
                    </p>
                    <p className="mt-1 font-display text-2xl font-medium text-ivory tabular-nums">
                      {formatPrice(book.price)}
                    </p>
                  </div>
                  {isPurchased && (
                    <span className="text-xs font-medium tracking-wide text-gold-light">
                      Document débloqué dans votre bibliothèque
                    </span>
                  )}
                </div>

                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                  {isPurchased ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onRead(book, false)}
                        className="flex flex-1 cursor-pointer items-center justify-center gap-2 bg-gold px-5 py-3 text-sm font-semibold text-obsidian transition-colors hover:bg-gold-light"
                      >
                        <BookOpen className="h-4 w-4 shrink-0" />
                        Lire le PDF
                      </button>
                      {effectivePdfUrl ? (
                        <a
                          href={effectivePdfUrl}
                          download={book.pdfStorageKey ? `${book.shortTitle}.pdf` : true}
                          className="flex flex-1 items-center justify-center gap-2 border border-hairline bg-elevated px-5 py-3 text-sm font-medium text-ivory transition-colors hover:border-ivory/40 hover:bg-surface"
                        >
                          <Download className="h-4 w-4 shrink-0" />
                          Télécharger
                        </a>
                      ) : (
                        <span className="flex flex-1 items-center justify-center border border-hairline bg-elevated/60 px-5 py-3 text-sm font-medium text-muted">
                          PDF bientôt disponible
                        </span>
                      )}
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onBuyNow(book)}
                        className="flex flex-1 cursor-pointer items-center justify-center gap-2 bg-gold px-5 py-3 text-sm font-semibold text-obsidian transition-colors hover:bg-gold-light"
                      >
                        <ShoppingBag className="h-4 w-4 shrink-0" />
                        <span className="tabular-nums">
                          Acheter maintenant · {formatPrice(book.price)}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onAddToCart(book)}
                        className={`flex cursor-pointer items-center justify-center gap-2 border px-5 py-3 text-sm font-medium transition-colors ${
                          inCart
                            ? 'border-gold/60 bg-gold/15 text-gold-light hover:bg-gold/25'
                            : 'border-hairline text-ivory hover:border-ivory/40'
                        }`}
                      >
                        {inCart ? (
                          <>
                            <Check className="h-4 w-4 shrink-0" />
                            Dans le panier
                          </>
                        ) : (
                          'Ajouter au panier'
                        )}
                      </button>
                      {effectivePdfUrl && (
                        <button
                          type="button"
                          onClick={() => onRead(book, true)}
                          className="flex cursor-pointer items-center justify-center gap-2 border border-hairline px-5 py-3 text-sm font-medium text-muted transition-colors hover:border-ivory/35 hover:text-ivory"
                        >
                          <Eye className="h-4 w-4 shrink-0" />
                          Lire un aperçu
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
