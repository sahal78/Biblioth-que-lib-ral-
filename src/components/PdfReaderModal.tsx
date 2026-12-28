import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, ShoppingBag, X } from 'lucide-react';
import { type Book, formatPrice } from '../data/books';

interface PdfReaderModalProps {
  book: Book | null;
  isPreview: boolean;
  resolvedPdfUrl?: string;
  onClose: () => void;
  onBuyFromPreview: (book: Book) => void;
}

export function PdfReaderModal({
  book,
  isPreview,
  resolvedPdfUrl,
  onClose,
  onBuyFromPreview,
}: PdfReaderModalProps) {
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
          key="pdf-reader-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdf-reader-title"
          className="fixed inset-0 z-[60] flex flex-col bg-obsidian/95 p-3 backdrop-blur-md sm:p-5"
        >
          <motion.div
            key={book.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full flex-col overflow-hidden border border-hairline bg-surface shadow-2xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-4 py-3 sm:px-6">
              <div className="min-w-0">
                <h2
                  id="pdf-reader-title"
                  className="truncate font-display text-lg font-medium text-ivory"
                >
                  {book.title}
                </h2>
                <p className="text-xs text-muted">
                  {!effectivePdfUrl
                    ? `PDF en attente d’ajout · ${book.author}`
                    : isPreview
                      ? `Mode aperçu · Achetez le document complet pour ${formatPrice(book.price)}`
                      : `Document débloqué · ${book.author}${book.pages > 0 ? ` · ${book.pages} pages` : ''}`}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2.5">
                {isPreview ? (
                  <button
                    type="button"
                    onClick={() => onBuyFromPreview(book)}
                    className="inline-flex cursor-pointer items-center gap-2 bg-gold px-4 py-2 text-xs font-semibold text-obsidian transition-colors hover:bg-gold-light sm:text-sm"
                  >
                    <ShoppingBag className="h-4 w-4 shrink-0" />
                    <span className="tabular-nums">
                      Acheter · {formatPrice(book.price)}
                    </span>
                  </button>
                ) : effectivePdfUrl ? (
                  <a
                    href={effectivePdfUrl}
                    download={book.pdfStorageKey ? `${book.shortTitle}.pdf` : true}
                    className="inline-flex items-center gap-2 bg-gold px-4 py-2 text-xs font-semibold text-obsidian transition-colors hover:bg-gold-light sm:text-sm"
                  >
                    <Download className="h-4 w-4 shrink-0" />
                    Télécharger
                  </a>
                ) : (
                  <span className="inline-flex items-center border border-hairline px-4 py-2 text-xs text-muted sm:text-sm">
                    PDF à ajouter
                  </span>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fermer le lecteur PDF"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center border border-hairline text-ivory/80 transition-colors hover:border-ivory/40 hover:text-ivory"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="relative flex-1 bg-obsidian">
              {effectivePdfUrl ? (
                <iframe
                  src={isPreview ? `${effectivePdfUrl}#page=1&toolbar=0` : effectivePdfUrl}
                  title={book.title}
                  className="h-full w-full border-0"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center p-8 text-center">
                  <p className="max-w-md text-sm leading-relaxed text-muted">
                    Le fichier PDF de cet ouvrage n’a pas encore été ajouté au catalogue. Dès qu’il sera envoyé, il sera disponible ici à la lecture et au téléchargement.
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline bg-elevated/60 px-4 py-2.5 text-xs text-muted sm:px-6">
              <span>
                {effectivePdfUrl
                  ? "Si l'aperçu PDF ne s'affiche pas dans votre navigateur, utilisez le bouton de téléchargement."
                  : 'Ce titre figure déjà dans le catalogue en attente du fichier PDF complet.'}
              </span>
              {!isPreview && effectivePdfUrl && (
                <a
                  href={effectivePdfUrl}
                  download={book.pdfStorageKey ? `${book.shortTitle}.pdf` : true}
                  className="font-medium text-gold-light underline underline-offset-4 hover:text-ivory"
                >
                  Enregistrer le fichier PDF
                </a>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
