import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  BookOpen,
  Layers,
  Search,
  ShoppingBag,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import {
  BOOK_CATEGORIES,
  BOOKS,
  type Book,
  type BookCategory,
  UNIT_PRICE,
  formatPrice,
} from './data/books';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { BookCard } from './components/BookCard';
import { BookModal } from './components/BookModal';
import { CartDrawer } from './components/CartDrawer';
import { LibraryModal } from './components/LibraryModal';
import { PdfReaderModal } from './components/PdfReaderModal';
import { BookCoverArtwork } from './components/BookCoverArtwork';
import { AdminModal } from './components/AdminModal';
import {
  loadCatalog,
  saveCatalog,
  resetCatalogStorage,
  mergeCatalog,
  type CatalogOverrideState,
} from './utils/catalogStore';
import {
  deleteMediaBlob,
  clearAllMediaBlobs,
  useMediaUrls,
} from './utils/mediaStore';

const CART_STORAGE_KEY = 'kinetik_cart';
const LIBRARY_STORAGE_KEY = 'kinetik_library';

function loadStoredIds(key: string): string[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string');
  } catch {
    return [];
  }
}

export default function App() {
  const [cartIds, setCartIds] = useState<string[]>(() =>
    loadStoredIds(CART_STORAGE_KEY)
  );
  const [purchasedIds, setPurchasedIds] = useState<string[]>(() =>
    loadStoredIds(LIBRARY_STORAGE_KEY)
  );
  const [activeCategory, setActiveCategory] = useState<BookCategory>('Tous');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [readerState, setReaderState] = useState<{
    book: Book;
    isPreview: boolean;
  } | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [catalogState, setCatalogState] = useState<CatalogOverrideState>(() =>
    loadCatalog()
  );
  const [isAdminOpen, setIsAdminOpen] = useState(false);

  const books = useMemo(
    () => mergeCatalog(BOOKS, catalogState),
    [catalogState]
  );

  const allMediaKeys = useMemo(
    () =>
      books.flatMap((b) =>
        [b.coverStorageKey, b.pdfStorageKey].filter((k): k is string =>
          Boolean(k)
        )
      ),
    [books]
  );

  const mediaUrls = useMediaUrls(allMediaKeys);

  useEffect(() => {
    saveCatalog(catalogState);
  }, [catalogState]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartIds));
    } catch {
      // ignore storage quota errors
    }
  }, [cartIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        LIBRARY_STORAGE_KEY,
        JSON.stringify(purchasedIds)
      );
    } catch {
      // ignore storage quota errors
    }
  }, [purchasedIds]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  const cartBooks = useMemo(
    () =>
      cartIds
        .map((id) => books.find((b) => b.id === id))
        .filter((b): b is Book => Boolean(b)),
    [cartIds, books]
  );

  const purchasedBooks = useMemo(
    () =>
      purchasedIds
        .map((id) => books.find((b) => b.id === id))
        .filter((b): b is Book => Boolean(b)),
    [purchasedIds, books]
  );

  const unownedBooks = useMemo(
    () => books.filter((b) => !purchasedIds.includes(b.id)),
    [books, purchasedIds]
  );

  const collectionPrice = unownedBooks.length * UNIT_PRICE;

  const filteredBooks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return books.filter((book) => {
      const matchesCategory =
        activeCategory === 'Tous' || book.category === activeCategory;
      if (!matchesCategory) return false;
      if (!query) return true;
      return (
        book.title.toLowerCase().includes(query) ||
        book.author.toLowerCase().includes(query) ||
        book.category.toLowerCase().includes(query) ||
        book.tagline.toLowerCase().includes(query)
      );
    });
  }, [books, activeCategory, searchQuery]);

  const handleAddToCart = useCallback(
    (book: Book) => {
      if (purchasedIds.includes(book.id)) {
        showToast(`« ${book.shortTitle} » est déjà dans votre bibliothèque.`);
        return;
      }
      setCartIds((prev) => {
        if (prev.includes(book.id)) {
          showToast(`« ${book.shortTitle} » est déjà dans votre panier.`);
          return prev;
        }
        showToast(`« ${book.shortTitle} » ajouté au panier.`);
        return [...prev, book.id];
      });
    },
    [purchasedIds, showToast]
  );

  const handleBuyBook = useCallback(
    (book: Book) => {
      if (purchasedIds.includes(book.id)) {
        setReaderState({ book, isPreview: false });
        return;
      }
      setCartIds((prev) => (prev.includes(book.id) ? prev : [...prev, book.id]));
      setSelectedBook(null);
      setReaderState(null);
      setIsCartOpen(true);
    },
    [purchasedIds]
  );

  const handleRemoveFromCart = useCallback((bookId: string) => {
    setCartIds((prev) => prev.filter((id) => id !== bookId));
  }, []);

  const handleClearCart = useCallback(() => {
    setCartIds([]);
  }, []);

  const handleAddCollection = useCallback(() => {
    const missingIds = books
      .filter((b) => !purchasedIds.includes(b.id))
      .map((b) => b.id);
    if (missingIds.length === 0) {
      setIsCartOpen(false);
      setIsLibraryOpen(true);
      return;
    }
    setCartIds((prev) => Array.from(new Set([...prev, ...missingIds])));
    setIsCartOpen(true);
    showToast('Toute la collection a été ajoutée au panier.');
  }, [books, purchasedIds, showToast]);

  const handleCompleteOrder = useCallback(
    (bookIds: string[]) => {
      setPurchasedIds((prev) => Array.from(new Set([...prev, ...bookIds])));
      setCartIds((prev) => prev.filter((id) => !bookIds.includes(id)));
      showToast(
        bookIds.length > 1
          ? `${bookIds.length} documents débloqués dans votre bibliothèque.`
          : 'Document débloqué dans votre bibliothèque.'
      );
    },
    [showToast]
  );

  const handleReadBook = useCallback((book: Book, isPreview = false) => {
    setSelectedBook(null);
    setReaderState({ book, isPreview });
  }, []);

  const handleAddBook = useCallback(
    (newBook: Book) => {
      setCatalogState((prev) => ({
        ...prev,
        addedBooks: [newBook, ...prev.addedBooks],
        deletedIds: prev.deletedIds.filter((id) => id !== newBook.id),
      }));
      showToast(`« ${newBook.shortTitle} » a été ajouté au catalogue.`);
    },
    [showToast]
  );

  const handleUpdateBook = useCallback(
    (updatedBook: Book, obsoleteMediaKeys: string[] = []) => {
      setCatalogState((prev) => ({
        ...prev,
        addedBooks: prev.addedBooks.map((b) =>
          b.id === updatedBook.id ? updatedBook : b
        ),
        updatedBooks: {
          ...prev.updatedBooks,
          [updatedBook.id]: updatedBook,
        },
      }));
      setSelectedBook((prev) =>
        prev?.id === updatedBook.id ? updatedBook : prev
      );
      setReaderState((prev) =>
        prev?.book.id === updatedBook.id ? { ...prev, book: updatedBook } : prev
      );
      obsoleteMediaKeys.forEach((key) => {
        void deleteMediaBlob(key);
      });
      showToast(`« ${updatedBook.shortTitle} » a été mis à jour.`);
    },
    [showToast]
  );

  const handleDeleteBook = useCallback(
    (bookId: string) => {
      const target = books.find((b) => b.id === bookId);
      setCatalogState((prev) => {
        const isBaseBook = BOOKS.some((b) => b.id === bookId);
        const nextUpdated = { ...prev.updatedBooks };
        delete nextUpdated[bookId];
        return {
          addedBooks: prev.addedBooks.filter((b) => b.id !== bookId),
          updatedBooks: nextUpdated,
          deletedIds: isBaseBook
            ? Array.from(new Set([...prev.deletedIds, bookId]))
            : prev.deletedIds,
        };
      });
      setCartIds((prev) => prev.filter((id) => id !== bookId));
      setPurchasedIds((prev) => prev.filter((id) => id !== bookId));
      setSelectedBook((prev) => (prev?.id === bookId ? null : prev));
      setReaderState((prev) => (prev?.book.id === bookId ? null : prev));
      if (target?.coverStorageKey) {
        void deleteMediaBlob(target.coverStorageKey);
      }
      if (target?.pdfStorageKey) {
        void deleteMediaBlob(target.pdfStorageKey);
      }
      showToast(
        target
          ? `« ${target.shortTitle} » a été retiré du catalogue.`
          : 'Ouvrage retiré du catalogue.'
      );
    },
    [books, showToast]
  );

  const handleResetCatalog = useCallback(() => {
    resetCatalogStorage();
    void clearAllMediaBlobs();
    setCatalogState({ addedBooks: [], updatedBooks: {}, deletedIds: [] });
    setSelectedBook(null);
    setReaderState(null);
    showToast('Catalogue d’origine restauré (23 ouvrages).');
  }, [showToast]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="gallery-grain relative min-h-screen bg-obsidian text-ivory">
        <Header
          cartCount={cartBooks.length}
          libraryCount={purchasedBooks.length}
          onOpenCart={() => setIsCartOpen(true)}
          onOpenLibrary={() => setIsLibraryOpen(true)}
          onOpenAdmin={() => setIsAdminOpen(true)}
        />

        <main>
          <HeroSection
            books={books}
            mediaUrls={mediaUrls}
            purchasedIds={purchasedIds}
            onBuyBook={handleBuyBook}
            onSelectBook={setSelectedBook}
            onReadBook={(book) => handleReadBook(book, false)}
          />

          <section
            id="catalogue"
            className="mx-auto max-w-7xl scroll-mt-24 px-5 py-20 sm:px-8 lg:py-28"
          >
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col gap-6 border-b border-hairline pb-8 lg:flex-row lg:items-end lg:justify-between"
            >
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-gold">
                  Catalogue intégral
                </p>
                <h2 className="mt-2 font-display text-3xl font-medium tracking-tight text-ivory sm:text-4xl">
                  Les {books.length} ouvrages essentiels
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
                  Chaque titre est proposé au tarif unique de{' '}
                  <span className="font-medium text-ivory tabular-nums">
                    {formatPrice(UNIT_PRICE)}
                  </span>{' '}
                  en format PDF intégral, accessible dès la validation de commande.
                </p>
              </div>

              <div className="relative w-full lg:max-w-xs">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher un titre, un auteur..."
                  aria-label="Rechercher dans le catalogue"
                  className="w-full border border-hairline bg-surface py-2.5 pl-10 pr-9 text-sm text-ivory placeholder:text-muted/70 focus:border-gold focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Effacer la recherche"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer p-1 text-muted hover:text-ivory"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </motion.div>

            <div
              role="tablist"
              aria-label="Filtrer par catégorie"
              className="mt-8 flex flex-wrap items-center gap-2"
            >
              {BOOK_CATEGORIES.map((category) => {
                const isActive = activeCategory === category;
                const count =
                  category === 'Tous'
                    ? books.length
                    : books.filter((b) => b.category === category).length;
                return (
                  <button
                    key={category}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveCategory(category)}
                    className={`cursor-pointer border px-4 py-2 text-xs font-medium tracking-wide transition-colors sm:text-sm ${
                      isActive
                        ? 'border-gold bg-gold text-obsidian'
                        : 'border-hairline bg-surface/60 text-ivory/80 hover:border-ivory/35 hover:text-ivory'
                    }`}
                  >
                    <span>{category}</span>
                    <span
                      className={`ml-2 tabular-nums ${
                        isActive ? 'text-obsidian/70' : 'text-muted'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {filteredBooks.length === 0 ? (
              <div className="mt-12 border border-hairline bg-surface/40 px-6 py-16 text-center">
                <p className="font-display text-xl text-ivory">
                  Aucun ouvrage ne correspond à votre recherche.
                </p>
                <p className="mt-2 text-sm text-muted">
                  Essayez un autre mot-clé ou réinitialisez les filtres.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory('Tous');
                    setSearchQuery('');
                  }}
                  className="mt-6 cursor-pointer border border-gold/60 px-5 py-2.5 text-sm font-medium text-gold-light transition-colors hover:bg-gold hover:text-obsidian"
                >
                  Afficher les {books.length} ouvrages
                </button>
              </div>
            ) : (
              <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {filteredBooks.map((book, index) => (
                  <BookCard
                    key={book.id}
                    book={book}
                    index={index}
                    isPurchased={purchasedIds.includes(book.id)}
                    inCart={cartIds.includes(book.id)}
                    resolvedCoverUrl={
                      book.coverStorageKey
                        ? mediaUrls[book.coverStorageKey]
                        : undefined
                    }
                    resolvedPdfUrl={
                      book.pdfStorageKey
                        ? mediaUrls[book.pdfStorageKey]
                        : undefined
                    }
                    onSelect={setSelectedBook}
                    onBuy={handleBuyBook}
                    onRead={(b) => handleReadBook(b, false)}
                  />
                ))}
              </div>
            )}
          </section>

          <section
            id="collection"
            className="scroll-mt-24 border-y border-hairline bg-surface/50"
          >
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
              <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  className="lg:col-span-5"
                >
                  <p className="text-xs uppercase tracking-[0.18em] text-gold">
                    Collection complète
                  </p>
                  <h2 className="mt-2 font-display text-3xl font-medium leading-tight tracking-tight text-ivory sm:text-4xl">
                    Les {books.length} documents réunis en une seule commande
                  </h2>
                  <p className="mt-4 text-sm leading-relaxed text-muted sm:text-base">
                    Finance, discipline, psychologie et récit initiatique : composez votre bibliothèque numérique complète au tarif transparent de{' '}
                    <span className="font-medium text-ivory tabular-nums">
                      {formatPrice(UNIT_PRICE)}
                    </span>{' '}
                    par livre, soit{' '}
                    <span className="font-medium text-ivory tabular-nums">
                      {formatPrice(books.length * UNIT_PRICE)}
                    </span>{' '}
                    pour l'ensemble des {books.length} ouvrages.
                  </p>

                  <div className="mt-8 flex flex-wrap items-center gap-6 border-y border-hairline py-4 text-sm">
                    <div>
                      <p className="text-xs text-muted">Ouvrages inclus</p>
                      <p className="mt-0.5 font-display text-xl text-ivory tabular-nums">
                        {books.length} PDF
                      </p>
                    </div>
                    <div className="h-8 w-px bg-hairline" aria-hidden="true" />
                    <div>
                      <p className="text-xs text-muted">Prix unitaire</p>
                      <p className="mt-0.5 font-display text-xl text-ivory tabular-nums">
                        {formatPrice(UNIT_PRICE)}
                      </p>
                    </div>
                    <div className="h-8 w-px bg-hairline" aria-hidden="true" />
                    <div>
                      <p className="text-xs text-muted">
                        {unownedBooks.length === books.length
                          ? 'Total collection'
                          : 'Reste à débloquer'}
                      </p>
                      <p className="mt-0.5 font-display text-xl text-gold-light tabular-nums">
                        {unownedBooks.length === 0
                          ? 'Complète'
                          : formatPrice(collectionPrice)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-8">
                    {unownedBooks.length === 0 ? (
                      <button
                        type="button"
                        onClick={() => setIsLibraryOpen(true)}
                        className="inline-flex cursor-pointer items-center gap-2.5 bg-ivory px-6 py-3.5 text-sm font-semibold text-obsidian transition-colors hover:bg-gold-light"
                      >
                        <BookOpen className="h-4 w-4 shrink-0" />
                        Ouvrir ma bibliothèque
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleAddCollection}
                        className="inline-flex cursor-pointer items-center gap-2.5 bg-gold px-6 py-3.5 text-sm font-semibold text-obsidian transition-colors hover:bg-gold-light"
                      >
                        <ShoppingBag className="h-4 w-4 shrink-0" />
                        <span className="tabular-nums">
                          {unownedBooks.length === books.length
                            ? `Acheter la collection · ${formatPrice(collectionPrice)}`
                            : `Ajouter les ${unownedBooks.length} livres restants · ${formatPrice(collectionPrice)}`}
                        </span>
                      </button>
                    )}
                  </div>
                </motion.div>

                <div className="lg:col-span-7">
                  <div className="grid grid-cols-4 gap-3 sm:grid-cols-6 sm:gap-2.5 lg:grid-cols-8">
                    {books.map((book, idx) => {
                      const offset = Math.sin(idx * 0.7) * 6;
                      return (
                        <motion.button
                          key={book.id}
                          type="button"
                          onClick={() => setSelectedBook(book)}
                          initial={{ opacity: 0, y: 26 }}
                          whileInView={{ opacity: 1, y: offset }}
                          whileHover={{ y: -12, scale: 1.06, zIndex: 20 }}
                          viewport={{ once: true, amount: 0.2 }}
                          transition={{
                            duration: 0.5,
                            delay: Math.min(idx * 0.03, 0.4),
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          aria-label={`Voir ${book.title}`}
                          className="group relative aspect-[2/3] w-full cursor-pointer overflow-hidden border border-hairline bg-obsidian shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                        >
                          <div className="h-full w-full transition-transform duration-500 group-hover:scale-105">
                            <BookCoverArtwork
                              book={book}
                              resolvedCoverUrl={
                                book.coverStorageKey
                                  ? mediaUrls[book.coverStorageKey]
                                  : undefined
                              }
                              compact
                            />
                          </div>
                          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-obsidian/90 via-obsidian/40 to-transparent p-2 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                            <p className="line-clamp-2 text-left text-[10px] font-medium leading-tight text-ivory">
                              {book.shortTitle}
                            </p>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section
            id="a-propos"
            className="mx-auto max-w-7xl scroll-mt-24 px-5 py-20 sm:px-8 lg:py-28"
          >
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-2xl"
            >
              <p className="text-xs uppercase tracking-[0.18em] text-gold">
                À propos de Kinétik Éditions
              </p>
              <h2 className="mt-2 font-display text-3xl font-medium tracking-tight text-ivory sm:text-4xl">
                L'exigence du livre numérique, en mouvement
              </h2>
            </motion.div>

            <div className="mt-12 grid grid-cols-1 gap-8 border-t border-hairline pt-12 md:grid-cols-3">
              {[
                {
                  icon: Sparkles,
                  title: 'Motion design 3D',
                  text: 'Chaque couverture est mise en scène comme un véritable volume relié, réactif à l’inclinaison, avec tranche colorée et reflets spéculaires dynamiques.',
                },
                {
                  icon: Tag,
                  title: 'Tarif unique 500 FCFA',
                  text: `Aucune tarification variable ni frais cachés : l’ensemble des ${books.length} documents du catalogue est accessible au même prix clair de ${formatPrice(UNIT_PRICE)}.`,
                },
                {
                  icon: Layers,
                  title: 'Accès PDF immédiat',
                  text: 'Dès la confirmation de votre commande simulée, vos ouvrages rejoignent votre bibliothèque locale pour être lus en ligne ou téléchargés sans délai.',
                },
              ].map((pillar, idx) => (
                <motion.div
                  key={pillar.title}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{
                    duration: 0.5,
                    delay: idx * 0.08,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="flex flex-col"
                >
                  <pillar.icon className="h-5 w-5 text-gold" />
                  <h3 className="mt-4 font-display text-xl font-medium text-ivory">
                    {pillar.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-muted">
                    {pillar.text}
                  </p>
                </motion.div>
              ))}
            </div>
          </section>
        </main>

        <footer className="border-t border-hairline bg-surface/40">
          <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <div>
              <p className="font-display text-lg font-medium text-ivory">
                Kinétik Éditions
              </p>
              <p className="mt-1 text-xs text-muted">
                Librairie numérique · {books.length} ouvrages en PDF à {formatPrice(UNIT_PRICE)} l’unité.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-6 text-xs text-muted">
              <a href="#catalogue" className="transition-colors hover:text-ivory">
                Catalogue
              </a>
              <a href="#collection" className="transition-colors hover:text-ivory">
                Collection
              </a>
              <a href="#a-propos" className="transition-colors hover:text-ivory">
                À propos
              </a>
              <button
                type="button"
                onClick={() => setIsLibraryOpen(true)}
                className="cursor-pointer transition-colors hover:text-ivory"
              >
                Bibliothèque
              </button>
              <button
                type="button"
                onClick={() => setIsAdminOpen(true)}
                className="cursor-pointer transition-colors hover:text-ivory"
              >
                Admin
              </button>
              <span className="text-ivory/40">© 2026 Kinétik Éditions</span>
            </div>
          </div>
        </footer>

        <BookModal
          book={selectedBook}
          isPurchased={
            selectedBook ? purchasedIds.includes(selectedBook.id) : false
          }
          inCart={selectedBook ? cartIds.includes(selectedBook.id) : false}
          resolvedCoverUrl={
            selectedBook?.coverStorageKey
              ? mediaUrls[selectedBook.coverStorageKey]
              : undefined
          }
          resolvedPdfUrl={
            selectedBook?.pdfStorageKey
              ? mediaUrls[selectedBook.pdfStorageKey]
              : undefined
          }
          onClose={() => setSelectedBook(null)}
          onBuyNow={handleBuyBook}
          onAddToCart={handleAddToCart}
          onRead={handleReadBook}
        />

        <CartDrawer
          isOpen={isCartOpen}
          allBooks={books}
          cartBooks={cartBooks}
          purchasedIds={purchasedIds}
          mediaUrls={mediaUrls}
          onClose={() => setIsCartOpen(false)}
          onRemoveFromCart={handleRemoveFromCart}
          onClearCart={handleClearCart}
          onAddCollection={handleAddCollection}
          onCompleteOrder={handleCompleteOrder}
          onReadBook={(book) => handleReadBook(book, false)}
        />

        <LibraryModal
          isOpen={isLibraryOpen}
          purchasedBooks={purchasedBooks}
          mediaUrls={mediaUrls}
          onClose={() => setIsLibraryOpen(false)}
          onReadBook={(book) => handleReadBook(book, false)}
        />

        <PdfReaderModal
          book={readerState?.book ?? null}
          isPreview={readerState?.isPreview ?? false}
          resolvedPdfUrl={
            readerState?.book.pdfStorageKey
              ? mediaUrls[readerState.book.pdfStorageKey]
              : undefined
          }
          onClose={() => setReaderState(null)}
          onBuyFromPreview={handleBuyBook}
        />

        <AdminModal
          isOpen={isAdminOpen}
          books={books}
          mediaUrls={mediaUrls}
          onClose={() => setIsAdminOpen(false)}
          onAddBook={handleAddBook}
          onUpdateBook={handleUpdateBook}
          onDeleteBook={handleDeleteBook}
          onResetCatalog={handleResetCatalog}
        />

        <AnimatePresence>
          {toastMessage && (
            <motion.div
              key={toastMessage}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.25 }}
              role="status"
              aria-live="polite"
              className="fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 border border-gold/40 bg-elevated/95 px-5 py-3 text-sm font-medium text-ivory shadow-2xl backdrop-blur-md"
            >
              {toastMessage}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
