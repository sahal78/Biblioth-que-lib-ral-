import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Menu, ShoppingBag, SlidersHorizontal, X } from 'lucide-react';

interface HeaderProps {
  cartCount: number;
  libraryCount: number;
  onOpenCart: () => void;
  onOpenLibrary: () => void;
  onOpenAdmin: () => void;
}

const NAV_LINKS = [
  { label: 'Catalogue', href: '#catalogue' },
  { label: 'Collection', href: '#collection' },
  { label: 'À propos', href: '#a-propos' },
];

export function Header({
  cartCount,
  libraryCount,
  onOpenCart,
  onOpenLibrary,
  onOpenAdmin,
}: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-300 ${
        scrolled
          ? 'bg-obsidian/88 backdrop-blur-md border-b border-hairline'
          : 'bg-obsidian/40 backdrop-blur-sm border-b border-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-18 flex items-center justify-between gap-4">
        {/* Left: Brand Wordmark */}
        <a
          href="#accueil"
          className="flex items-center gap-3 whitespace-nowrap shrink-0 group focus:outline-none focus-visible:ring-1 focus-visible:ring-gold rounded-sm"
        >
          <span className="w-8 h-8 rounded-sm border border-gold/50 bg-surface flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M4 19.5V4.5L11.5 7.5V21L4 19.5Z"
                fill="currentColor"
                className="text-gold"
              />
              <path
                d="M12.5 7.5L20 4.5V19.5L12.5 21V7.5Z"
                stroke="currentColor"
                strokeWidth="1.5"
                className="text-ivory/85"
              />
            </svg>
          </span>
          <span className="font-display text-lg tracking-tight text-ivory font-medium">
            Kinétik <span className="text-gold">Éditions</span>
          </span>
        </a>

        {/* Center: Navigation Links */}
        <nav
          aria-label="Navigation principale"
          className="hidden md:flex items-center gap-7"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm text-muted hover:text-ivory transition-colors whitespace-nowrap shrink-0"
            >
              {link.label}
            </a>
          ))}
          <button
            type="button"
            onClick={onOpenLibrary}
            className="text-sm text-muted hover:text-ivory transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-gold/80" />
            <span>
              Bibliothèque
              {libraryCount > 0 && (
                <span className="ml-1 text-gold tabular-nums">({libraryCount})</span>
              )}
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="text-sm text-muted hover:text-ivory transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-gold/80" />
            <span>Admin</span>
          </button>
        </nav>

        {/* Right: Cart & Mobile Toggle */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="flex items-center gap-2 px-3.5 py-2 rounded-sm border border-hairline bg-surface/70 hover:border-gold/50 hover:bg-elevated text-sm text-ivory transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={`Ouvrir le panier (${cartCount} article${cartCount > 1 ? 's' : ''})`}
          >
            <ShoppingBag className="w-4 h-4 text-gold" />
            <span>Panier</span>
            <span className="tabular-nums text-gold font-medium">({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-sm border border-hairline bg-surface/70 text-ivory hover:border-gold/40 transition-colors cursor-pointer"
            aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="md:hidden overflow-hidden border-b border-hairline bg-obsidian/96 backdrop-blur-lg"
          >
            <nav
              aria-label="Navigation mobile"
              className="px-5 py-4 flex flex-col gap-1"
            >
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2.5 px-2 text-sm text-ivory/85 hover:text-gold transition-colors border-b border-hairline/60"
                >
                  {link.label}
                </a>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenLibrary();
                }}
                className="py-2.5 px-2 text-left text-sm text-ivory/85 hover:text-gold transition-colors flex items-center gap-2 cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-gold" />
                <span>
                  Bibliothèque
                  {libraryCount > 0 && (
                    <span className="ml-1.5 text-gold tabular-nums">({libraryCount})</span>
                  )}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAdmin();
                }}
                className="py-2.5 px-2 text-left text-sm text-ivory/85 hover:text-gold transition-colors flex items-center gap-2 border-t border-hairline/60 cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4 text-gold" />
                <span>Espace Admin</span>
              </button>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
