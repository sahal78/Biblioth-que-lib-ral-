import { motion } from 'framer-motion';
import { BookOpen, Check, ShoppingBag } from 'lucide-react';
import { type Book, formatPrice } from '../data/books';
import { BookCover3D } from './BookCover3D';

interface BookCardProps {
  book: Book;
  isPurchased: boolean;
  inCart: boolean;
  index: number;
  resolvedCoverUrl?: string;
  resolvedPdfUrl?: string;
  onSelect: (book: Book) => void;
  onBuy: (book: Book) => void;
  onRead: (book: Book) => void;
}

export function BookCard({
  book,
  isPurchased,
  inCart,
  index,
  resolvedCoverUrl,
  resolvedPdfUrl,
  onSelect,
  onBuy,
  onRead,
}: BookCardProps) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{
        duration: 0.55,
        delay: Math.min(index * 0.06, 0.3),
        ease: [0.22, 1, 0.36, 1],
      }}
      className="group flex h-full flex-col border border-hairline bg-surface/70 transition-colors duration-300 hover:border-ivory/25 hover:bg-surface"
    >
      <button
        type="button"
        onClick={() => onSelect(book)}
        aria-label={`Découvrir la fiche de ${book.title}`}
        className="relative flex w-full cursor-pointer items-center justify-center overflow-hidden bg-gradient-to-b from-elevated/90 via-surface/60 to-obsidian/90 px-6 pb-8 pt-10 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
          style={{
            background: `radial-gradient(circle at 50% 45%, ${book.accentColor}22 0%, transparent 65%)`,
          }}
        />
        <div className="transition-transform duration-500 ease-out group-hover:-translate-y-1.5">
          <BookCover3D
            book={book}
            variant="card"
            angle="three-quarter"
            interactive={true}
            resolvedCoverUrl={resolvedCoverUrl}
          />
        </div>
      </button>

      <div className="flex flex-1 flex-col border-t border-hairline p-6">
        <p className="text-xs tracking-[0.06em] text-muted">
          <span>{book.category}</span>
          <span className="mx-1.5 text-ivory/25">·</span>
          <span>{book.author}</span>
          {book.pages > 0 && (
            <>
              <span className="mx-1.5 text-ivory/25">·</span>
              <span className="tabular-nums">{book.pages} p.</span>
            </>
          )}
        </p>

        <h3 className="mt-2.5 font-display text-xl font-medium leading-snug text-ivory">
          <button
            type="button"
            onClick={() => onSelect(book)}
            className="cursor-pointer text-left transition-colors hover:text-gold-light focus:outline-none focus-visible:underline"
          >
            {book.shortTitle}
          </button>
        </h3>

        <p className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed text-muted">
          {book.tagline}
        </p>

        <div className="mt-6 flex items-baseline justify-between border-t border-hairline pt-4">
          <span className="text-xs uppercase tracking-[0.14em] text-muted">
            {isPurchased ? 'Dans votre bibliothèque' : resolvedPdfUrl || book.pdfUrl ? 'PDF intégral' : 'PDF à ajouter'}
          </span>
          <span className="font-display text-lg font-medium text-ivory tabular-nums">
            {formatPrice(book.price)}
          </span>
        </div>

        <div className="mt-4 flex items-center gap-2.5">
          {isPurchased ? (
            <button
              type="button"
              onClick={() => onRead(book)}
              className="flex flex-1 cursor-pointer items-center justify-center gap-2 bg-ivory px-4 py-2.5 text-sm font-medium text-obsidian transition-colors hover:bg-gold-light"
            >
              <BookOpen className="h-4 w-4 shrink-0" />
              Lire
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onBuy(book)}
              className={`flex flex-1 cursor-pointer items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                inCart
                  ? 'border border-gold/60 bg-gold/15 text-gold-light hover:bg-gold/25'
                  : 'bg-gold text-obsidian hover:bg-gold-light'
              }`}
            >
              {inCart ? (
                <>
                  <Check className="h-4 w-4 shrink-0" />
                  Dans le panier
                </>
              ) : (
                <>
                  <ShoppingBag className="h-4 w-4 shrink-0" />
                  Acheter
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => onSelect(book)}
            className="cursor-pointer border border-hairline px-4 py-2.5 text-sm font-medium text-ivory/90 transition-colors hover:border-ivory/40 hover:text-ivory"
          >
            Détails
          </button>
        </div>
      </div>
    </motion.article>
  );
}
