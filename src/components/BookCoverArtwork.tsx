import { useEffect, useState } from 'react';
import type { Book } from '../data/books';
import { GeneratedBookCover } from './GeneratedBookCover';

interface BookCoverArtworkProps {
  book: Book;
  resolvedCoverUrl?: string;
  compact?: boolean;
  className?: string;
  imgClassName?: string;
  loading?: 'eager' | 'lazy';
  draggable?: boolean;
}

export function BookCoverArtwork({
  book,
  resolvedCoverUrl,
  compact = false,
  className,
  imgClassName,
  loading = 'lazy',
  draggable = false,
}: BookCoverArtworkProps) {
  const effectiveSrc =
    book.coverMode === 'generated'
      ? ''
      : (resolvedCoverUrl || book.coverUrl || '').trim();

  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [effectiveSrc]);

  const content =
    !effectiveSrc || imgError ? (
      <GeneratedBookCover book={book} compact={compact} />
    ) : (
      <img
        src={effectiveSrc}
        alt={book.title}
        loading={loading}
        draggable={draggable}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={
          imgClassName ?? `h-full w-full object-cover ${book.coverClassName ?? ''}`
        }
      />
    );

  if (className) {
    return <div className={className}>{content}</div>;
  }

  return content;
}
