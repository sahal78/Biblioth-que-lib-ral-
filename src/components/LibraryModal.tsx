import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Download, Library, X } from 'lucide-react';
import { type Book } from '../data/books';
import { BookCoverArtwork } from './BookCoverArtwork';

interface LibraryModalProps {
  isOpen: boolean;
  purchasedBooks: Book[];
  mediaUrls?: Record<string, string>;
  onClose: () => void;
  onReadBook: (book: Book) => void;
}

export function LibraryModal({
  isOpen,
  purchasedBooks,
  mediaUrls = {},
  onClose,
  onReadBook,
}: LibraryModalProps) {
  useEffect(() => {
    if (!isOpen) return;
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
  }, [isOpen, onClose]);

  const handleBrowseCatalogue = () => {
    onClose();
    const target = document.getElementById('catalogue');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="library-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="library-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/85 p-4 backdrop-blur-md sm:p-6"
        >
          <motion.div
            key="library-panel"
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-3xl flex-col border border-hairline bg-surface shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-hairline px-6 py-5 sm:px-8">
              <div>
                <h2
                  id="library-modal-title"
                  className="font-display text-2xl font-medium text-ivory"
                >
                  Ma bibliothèque
                </h2>
                <p className="mt-0.5 text-xs text-muted tabular-nums">
                  {purchasedBooks.length === 0
                    ? 'Aucun ouvrage débloqué pour le moment'
                    : `${purchasedBooks.length} ${
                        purchasedBooks.length > 1
                          ? 'documents PDF disponibles'
                          : 'document PDF disponible'
                      }`}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer ma bibliothèque"
                className="flex h-9 w-9 cursor-pointer items-center justify-center border border-hairline text-ivory/80 transition-colors hover:border-ivory/40 hover:text-ivory"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-6 sm:px-8">
              {purchasedBooks.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-14 text-center">
                  <Library className="h-10 w-10 text-muted/60" />
                  <h3 className="mt-4 font-display text-xl text-ivory">
                    Votre bibliothèque est prête
                  </h3>
                  <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
                    Chaque livre acheté à 500 FCFA apparaît ici avec un accès immédiat à la lecture en ligne et au téléchargement PDF.
                  </p>
                  <button
                    type="button"
                    onClick={handleBrowseCatalogue}
                    className="mt-6 cursor-pointer bg-gold px-6 py-3 text-sm font-medium text-obsidian transition-colors hover:bg-gold-light"
                  >
                    Explorer le catalogue
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {purchasedBooks.map((book) => {
                    const resolvedCoverUrl = book.coverStorageKey
                      ? mediaUrls[book.coverStorageKey]
                      : undefined;
                    const effectivePdfUrl =
                      (book.pdfStorageKey ? mediaUrls[book.pdfStorageKey] : undefined) ||
                      book.pdfUrl;

                    return (
                      <div
                        key={book.id}
                        className="flex gap-4 border border-hairline bg-obsidian/50 p-4 transition-colors hover:border-ivory/25"
                      >
                        <div className="h-28 w-20 shrink-0 overflow-hidden border border-hairline">
                          <BookCoverArtwork
                            book={book}
                            resolvedCoverUrl={resolvedCoverUrl}
                            compact
                          />
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col">
                          <p className="text-[11px] text-muted">
                            {book.category}
                            {book.pages > 0 && (
                              <>
                                {' '}
                                · <span className="tabular-nums">{book.pages} p.</span>
                              </>
                            )}
                          </p>
                          <h3 className="mt-1 line-clamp-2 font-display text-base font-medium leading-snug text-ivory">
                            {book.shortTitle}
                          </h3>
                          <p className="mt-0.5 text-xs text-muted">
                            {book.author}
                          </p>

                          <div className="mt-auto flex items-center gap-2 pt-3">
                            {effectivePdfUrl ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onReadBook(book);
                                  }}
                                  className="inline-flex cursor-pointer items-center gap-1.5 bg-gold px-3 py-1.5 text-xs font-medium text-obsidian transition-colors hover:bg-gold-light"
                                >
                                  <BookOpen className="h-3.5 w-3.5" />
                                  Lire
                                </button>
                                <a
                                  href={effectivePdfUrl}
                                  download={
                                    book.pdfStorageKey ? `${book.shortTitle}.pdf` : true
                                  }
                                  className="inline-flex items-center gap-1.5 border border-hairline px-3 py-1.5 text-xs font-medium text-ivory/90 transition-colors hover:border-ivory/40 hover:text-ivory"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  Télécharger PDF
                                </a>
                              </>
                            ) : (
                              <span className="inline-flex items-center border border-hairline px-3 py-1.5 text-xs text-muted">
                                PDF à ajouter
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
