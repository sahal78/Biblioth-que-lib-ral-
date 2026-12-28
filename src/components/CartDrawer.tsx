import { type FormEvent, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  CreditCard,
  Download,
  ShoppingBag,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { type Book, UNIT_PRICE, formatPrice } from '../data/books';
import { BookCoverArtwork } from './BookCoverArtwork';

type PaymentMethod = 'wave' | 'orange-money' | 'moov' | 'carte';

interface OrderReceipt {
  reference: string;
  customerName: string;
  contact: string;
  paymentLabel: string;
  books: Book[];
  total: number;
}

interface CartDrawerProps {
  isOpen: boolean;
  allBooks: Book[];
  cartBooks: Book[];
  purchasedIds: string[];
  mediaUrls?: Record<string, string>;
  onClose: () => void;
  onRemoveFromCart: (bookId: string) => void;
  onClearCart: () => void;
  onAddCollection: () => void;
  onCompleteOrder: (bookIds: string[]) => void;
  onReadBook: (book: Book) => void;
}

const PAYMENT_METHODS: {
  id: PaymentMethod;
  label: string;
  hint: string;
  icon: 'mobile' | 'card';
}[] = [
  { id: 'wave', label: 'Wave', hint: 'Mobile Money', icon: 'mobile' },
  {
    id: 'orange-money',
    label: 'Orange Money',
    hint: 'Mobile Money',
    icon: 'mobile',
  },
  { id: 'moov', label: 'Moov / Flooz', hint: 'Mobile Money', icon: 'mobile' },
  {
    id: 'carte',
    label: 'Carte bancaire',
    hint: 'Visa · Mastercard',
    icon: 'card',
  },
];

export function CartDrawer({
  isOpen,
  allBooks,
  cartBooks,
  purchasedIds,
  mediaUrls = {},
  onClose,
  onRemoveFromCart,
  onClearCart,
  onAddCollection,
  onCompleteOrder,
  onReadBook,
}: CartDrawerProps) {
  const [customerName, setCustomerName] = useState('');
  const [contact, setContact] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('wave');
  const [formError, setFormError] = useState('');
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);

  const remainingUnownedCount = allBooks.filter(
    (b) => !purchasedIds.includes(b.id) && !cartBooks.some((c) => c.id === b.id)
  ).length;

  const subtotal = cartBooks.reduce((sum, b) => sum + b.price, 0);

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

  useEffect(() => {
    if (!isOpen) {
      setFormError('');
      if (cartBooks.length > 0 && receipt) {
        setReceipt(null);
      }
    }
  }, [isOpen, cartBooks.length, receipt]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (cartBooks.length === 0) return;

    const trimmedName = customerName.trim();
    const trimmedContact = contact.trim();

    if (trimmedName.length < 2) {
      setFormError('Veuillez renseigner votre nom complet.');
      return;
    }
    if (trimmedContact.length < 5) {
      setFormError('Veuillez saisir un numéro de téléphone ou une adresse e-mail.');
      return;
    }

    setFormError('');
    const selectedMethod = PAYMENT_METHODS.find((m) => m.id === paymentMethod);
    const refNumber = String(1000 + Math.floor(Math.random() * 9000));
    const orderedBooks = [...cartBooks];

    setReceipt({
      reference: `#KN-${refNumber}`,
      customerName: trimmedName,
      contact: trimmedContact,
      paymentLabel: selectedMethod?.label ?? 'Wave',
      books: orderedBooks,
      total: subtotal,
    });

    onCompleteOrder(orderedBooks.map((b) => b.id));
    setCustomerName('');
    setContact('');
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="cart-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex justify-end bg-obsidian/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Panier et commande"
        >
          <motion.aside
            key="cart-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col border-l border-hairline bg-surface shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-hairline px-6 py-5">
              <div>
                <h2 className="font-display text-xl font-medium text-ivory">
                  {receipt ? 'Commande confirmée' : 'Votre panier'}
                </h2>
                {!receipt && (
                  <p className="mt-0.5 text-xs text-muted tabular-nums">
                    {cartBooks.length === 0
                      ? 'Aucun document sélectionné'
                      : `${cartBooks.length} ${
                          cartBooks.length > 1 ? 'livres' : 'livre'
                        } · ${formatPrice(UNIT_PRICE)} chacun`}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer le panier"
                className="flex h-9 w-9 cursor-pointer items-center justify-center border border-hairline text-ivory/80 transition-colors hover:border-ivory/40 hover:text-ivory"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-6">
              {receipt ? (
                <div className="space-y-6">
                  <div className="border border-gold/30 bg-gold/10 p-5">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-gold" />
                      <div>
                        <p className="text-xs uppercase tracking-[0.14em] text-gold-light">
                          Reçu de commande {receipt.reference}
                        </p>
                        <p className="mt-0.5 text-sm font-medium text-ivory">
                          Merci, {receipt.customerName}
                        </p>
                      </div>
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-ivory/80">
                      Paiement simulé via {receipt.paymentLabel} ({receipt.contact}) — aucun débit réel. Vos documents PDF sont désormais débloqués dans votre bibliothèque locale.
                    </p>
                    <p className="mt-3 border-t border-gold/20 pt-3 text-sm font-medium text-ivory tabular-nums">
                      Total réglé (simulé) : {formatPrice(receipt.total)}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-xs uppercase tracking-[0.14em] text-muted">
                      Vos documents débloqués ({receipt.books.length})
                    </h3>
                    <ul className="mt-3 divide-y divide-hairline border-y border-hairline">
                      {receipt.books.map((book) => {
                        const resolvedCoverUrl = book.coverStorageKey
                          ? mediaUrls[book.coverStorageKey]
                          : undefined;
                        const effectivePdfUrl =
                          (book.pdfStorageKey && mediaUrls[book.pdfStorageKey]) ||
                          book.pdfUrl;
                        return (
                          <li
                            key={book.id}
                            className="flex items-center gap-3.5 py-3.5"
                          >
                            <div className="h-16 w-11 shrink-0 overflow-hidden border border-hairline">
                              <BookCoverArtwork
                                book={book}
                                resolvedCoverUrl={resolvedCoverUrl}
                                compact
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-ivory">
                                {book.shortTitle}
                              </p>
                              <p className="text-xs text-muted">{book.author}</p>
                              <div className="mt-2 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onReadBook(book);
                                  }}
                                  className="inline-flex cursor-pointer items-center gap-1.5 bg-gold px-2.5 py-1 text-xs font-medium text-obsidian transition-colors hover:bg-gold-light"
                                >
                                  <BookOpen className="h-3.5 w-3.5" />
                                  Lire
                                </button>
                                {effectivePdfUrl ? (
                                  <a
                                    href={effectivePdfUrl}
                                    download={
                                      book.pdfStorageKey
                                        ? `${book.shortTitle}.pdf`
                                        : true
                                    }
                                    className="inline-flex items-center gap-1.5 border border-hairline px-2.5 py-1 text-xs font-medium text-ivory/90 transition-colors hover:border-ivory/40 hover:text-ivory"
                                  >
                                    <Download className="h-3.5 w-3.5" />
                                    Télécharger
                                  </a>
                                ) : (
                                  <span className="inline-flex items-center border border-hairline px-2.5 py-1 text-xs text-muted">
                                    PDF à ajouter
                                  </span>
                                )}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setReceipt(null);
                      onClose();
                    }}
                    className="w-full cursor-pointer border border-hairline py-3 text-sm font-medium text-ivory transition-colors hover:border-ivory/40"
                  >
                    Retourner au catalogue
                  </button>
                </div>
              ) : cartBooks.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <ShoppingBag className="h-9 w-9 text-muted/60" />
                  <h3 className="mt-4 font-display text-xl text-ivory">
                    Votre panier est vide
                  </h3>
                  <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted">
                    Ajoutez un ou plusieurs ouvrages à{' '}
                    <span className="tabular-nums text-ivory">
                      {formatPrice(UNIT_PRICE)}
                    </span>{' '}
                    pour accéder instantanément au téléchargement PDF.
                  </p>
                  {remainingUnownedCount > 0 && (
                    <button
                      type="button"
                      onClick={onAddCollection}
                      className="mt-6 inline-flex cursor-pointer items-center gap-2 bg-gold px-5 py-2.5 text-sm font-medium text-obsidian transition-colors hover:bg-gold-light"
                    >
                      Ajouter toute la collection (
                      <span className="tabular-nums">
                        {formatPrice(allBooks.length * UNIT_PRICE)}
                      </span>
                      )
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-6">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs uppercase tracking-[0.14em] text-muted">
                        Sélection
                      </span>
                      <button
                        type="button"
                        onClick={onClearCart}
                        className="cursor-pointer text-xs text-muted transition-colors hover:text-ivory"
                      >
                        Vider le panier
                      </button>
                    </div>

                    <ul className="mt-3 divide-y divide-hairline border-y border-hairline">
                      {cartBooks.map((book) => (
                        <li
                          key={book.id}
                          className="flex items-center gap-3.5 py-3.5"
                        >
                          <div className="h-16 w-11 shrink-0 overflow-hidden border border-hairline">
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
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-ivory">
                              {book.shortTitle}
                            </p>
                            <p className="mt-0.5 text-xs text-muted">
                              {book.author} ·{' '}
                              <span className="tabular-nums text-ivory/85">
                                {formatPrice(book.price)}
                              </span>
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveFromCart(book.id)}
                            aria-label={`Retirer ${book.shortTitle} du panier`}
                            className="cursor-pointer p-1.5 text-muted transition-colors hover:text-ivory"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </li>
                      ))}
                    </ul>

                    {remainingUnownedCount > 0 && (
                      <button
                        type="button"
                        onClick={onAddCollection}
                        className="mt-3 flex w-full cursor-pointer items-center justify-between border border-dashed border-gold/40 bg-gold/5 px-4 py-2.5 text-xs font-medium text-gold-light transition-colors hover:border-gold/70 hover:bg-gold/10"
                      >
                        <span>
                      Ajouter toute la collection (
                      <span className="tabular-nums">
                        {formatPrice(allBooks.length * UNIT_PRICE)}
                      </span>
                      )
                    </span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <form
                    id="checkout-form"
                    onSubmit={handleSubmit}
                    className="space-y-4 border-t border-hairline pt-6"
                  >
                    <h3 className="text-xs uppercase tracking-[0.14em] text-muted">
                      Validation de commande
                    </h3>

                    <div>
                      <label
                        htmlFor="checkout-name"
                        className="block text-xs text-ivory/85"
                      >
                        Nom complet
                      </label>
                      <input
                        id="checkout-name"
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Ex. Aminata Diallo"
                        className="mt-1.5 w-full border border-hairline bg-obsidian px-3.5 py-2.5 text-sm text-ivory placeholder:text-muted/60 focus:border-gold focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-contact"
                        className="block text-xs text-ivory/85"
                      >
                        Téléphone ou e-mail
                      </label>
                      <input
                        id="checkout-contact"
                        type="text"
                        value={contact}
                        onChange={(e) => setContact(e.target.value)}
                        placeholder="Ex. +225 07 00 00 00 00 ou nom@exemple.com"
                        className="mt-1.5 w-full border border-hairline bg-obsidian px-3.5 py-2.5 text-sm text-ivory placeholder:text-muted/60 focus:border-gold focus:outline-none"
                      />
                    </div>

                    <div>
                      <span className="block text-xs text-ivory/85">
                        Moyen de paiement
                      </span>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        {PAYMENT_METHODS.map((method) => {
                          const isSelected = paymentMethod === method.id;
                          return (
                            <button
                              key={method.id}
                              type="button"
                              onClick={() => setPaymentMethod(method.id)}
                              className={`flex cursor-pointer items-center gap-2 border px-3 py-2.5 text-left transition-colors ${
                                isSelected
                                  ? 'border-gold bg-gold/15 text-ivory'
                                  : 'border-hairline bg-obsidian/60 text-muted hover:border-ivory/30 hover:text-ivory'
                              }`}
                            >
                              {method.icon === 'card' ? (
                                <CreditCard className="h-4 w-4 shrink-0 text-gold" />
                              ) : (
                                <Smartphone className="h-4 w-4 shrink-0 text-gold" />
                              )}
                              <div className="min-w-0">
                                <p className="truncate text-xs font-medium text-ivory">
                                  {method.label}
                                </p>
                                <p className="truncate text-[10px] text-muted">
                                  {method.hint}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <p className="border border-hairline bg-elevated/60 p-3 text-xs leading-relaxed text-muted">
                      Paiement simulé — aucun débit réel. Vos documents PDF sont débloqués instantanément dans votre bibliothèque locale.
                    </p>

                    {formError && (
                      <p role="alert" className="text-xs text-red-400">
                        {formError}
                      </p>
                    )}
                  </form>
                </div>
              )}
            </div>

            {!receipt && cartBooks.length > 0 && (
              <div className="border-t border-hairline bg-obsidian/80 px-6 py-5">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-muted">Sous-total</span>
                  <span className="font-display text-xl font-medium text-ivory tabular-nums">
                    {formatPrice(subtotal)}
                  </span>
                </div>
                <button
                  type="submit"
                  form="checkout-form"
                  className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2 bg-gold px-5 py-3.5 text-sm font-semibold text-obsidian transition-colors hover:bg-gold-light"
                >
                  <span>Confirmer et débloquer</span>
                  <span className="tabular-nums">· {formatPrice(subtotal)}</span>
                </button>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
