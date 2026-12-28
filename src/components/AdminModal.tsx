import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  FileText,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  BOOK_CATEGORIES,
  UNIT_PRICE,
  formatPrice,
  type Book,
  type BookCategory,
  type CoverPattern,
} from '../data/books';
import { BookCover3D } from './BookCover3D';
import { BookCoverArtwork } from './BookCoverArtwork';
import { COVER_PALETTES, COVER_PATTERNS } from './GeneratedBookCover';
import { createMediaKey, saveMediaBlob } from '../utils/mediaStore';
import { extractPdfCoverAndInfo } from '../utils/pdfCoverExtractor';

interface AdminModalProps {
  isOpen: boolean;
  books: Book[];
  mediaUrls: Record<string, string>;
  onClose: () => void;
  onAddBook: (book: Book) => void;
  onUpdateBook: (book: Book, obsoleteMediaKeys: string[]) => void;
  onDeleteBook: (bookId: string) => void;
  onResetCatalog: () => void;
}

type AdminView = 'list' | 'form';
type FormCoverMode = 'generated' | 'image';

const EDITABLE_CATEGORIES = BOOK_CATEGORIES.filter(
  (c): c is Exclude<BookCategory, 'Tous'> => c !== 'Tous'
);

interface BookFormState {
  id: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  author: string;
  publisher: string;
  year: string;
  pages: string;
  category: Exclude<BookCategory, 'Tous'>;
  price: string;
  tagline: string;
  synopsis: string;
  highlightsText: string;
  chaptersText: string;
  coverMode: FormCoverMode;
  coverPattern: CoverPattern;
  spineColor: string;
  spineTextColor: string;
  accentColor: string;
  spineDepth: number;
  coverUrl: string;
  coverStorageKey?: string;
  pdfUrl: string;
  pdfStorageKey?: string;
  coverClassName?: string;
  isCustom?: boolean;
}

function slugifyId(input: string): string {
  const base = input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
  return base || `ouvrage-${Date.now()}`;
}

interface GeneratedBookMetadataResponse {
  title: string;
  shortTitle: string;
  subtitle: string;
  author: string;
  publisher: string;
  year: string;
  pages: number;
  category: Exclude<BookCategory, 'Tous'>;
  tagline: string;
  synopsis: string;
  highlights: string[];
  chapters: string[];
  paletteId: string;
  coverPattern: CoverPattern;
}

const MAX_INLINE_PDF_BYTES = 4.5 * 1024 * 1024;
const MAX_INLINE_COVER_BYTES = 3.8 * 1024 * 1024;

function parseBookFileName(fileName: string): string {
  return fileName
    .replace(/\.pdf$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b[0-9a-f]{8}\b\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function readBlobAsBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error('Lecture du fichier impossible.'));
    reader.readAsDataURL(blob);
  });
}

async function resolveCoverImagePayload(
  coverFile: File | null,
  fallbackUrl: string
): Promise<{ base64: string; mimeType: string } | null> {
  try {
    if (coverFile) {
      if (!coverFile.type.startsWith('image/') || coverFile.size > MAX_INLINE_COVER_BYTES) {
        return null;
      }
      const base64 = await readBlobAsBase64(coverFile);
      return {
        base64,
        mimeType: coverFile.type === 'image/jpg' ? 'image/jpeg' : coverFile.type,
      };
    }

    const trimmed = fallbackUrl.trim();
    if (!trimmed) return null;
    // Only fetch blob URLs or local same-origin paths to avoid CORS failures
    const isLocalOrBlob =
      trimmed.startsWith('blob:') ||
      trimmed.startsWith('/') ||
      (typeof window !== 'undefined' && trimmed.startsWith(window.location.origin));
    if (!isLocalOrBlob) return null;

    const response = await fetch(trimmed);
    if (!response.ok) return null;
    const blob = await response.blob();
    if (!blob.type.startsWith('image/') || blob.size > MAX_INLINE_COVER_BYTES) {
      return null;
    }
    const base64 = await readBlobAsBase64(blob);
    return {
      base64,
      mimeType: blob.type === 'image/jpg' ? 'image/jpeg' : blob.type,
    };
  } catch {
    return null;
  }
}

async function estimatePdfPageCount(file: File): Promise<number | undefined> {
  try {
    if (file.size > 25 * 1024 * 1024) return undefined;
    const buffer = await file.arrayBuffer();
    const text = new TextDecoder('latin1').decode(buffer);
    const matches = text.match(/\/Type\s*\/Page\b(?!s)/g);
    if (matches && matches.length > 0 && matches.length <= 2000) {
      return matches.length;
    }
  } catch {
    // Ignore binary inspection errors
  }
  return undefined;
}

function createEmptyFormState(): BookFormState {
  const palette = COVER_PALETTES[0];
  return {
    id: `livre-${Date.now()}`,
    title: '',
    shortTitle: '',
    subtitle: '',
    author: '',
    publisher: 'Kinétik Éditions',
    year: String(new Date().getFullYear()),
    pages: '120',
    category: 'Mental & Réussite',
    price: String(UNIT_PRICE),
    tagline: '',
    synopsis: '',
    highlightsText: '',
    chaptersText: '',
    coverMode: 'generated',
    coverPattern: 'orbital',
    spineColor: palette.spineColor,
    spineTextColor: palette.spineTextColor,
    accentColor: palette.accentColor,
    spineDepth: 34,
    coverUrl: '',
    coverStorageKey: undefined,
    pdfUrl: '',
    pdfStorageKey: undefined,
    coverClassName: undefined,
    isCustom: true,
  };
}

function bookToFormState(book: Book): BookFormState {
  const isGenerated =
    book.coverMode === 'generated' ||
    (!book.coverUrl && !book.coverStorageKey);

  return {
    id: book.id,
    title: book.title,
    shortTitle: book.shortTitle,
    subtitle: book.subtitle,
    author: book.author,
    publisher: book.publisher,
    year: book.year,
    pages: String(book.pages || 120),
    category: book.category,
    price: String(book.price),
    tagline: book.tagline,
    synopsis: book.synopsis,
    highlightsText: book.highlights.join('\n'),
    chaptersText: book.chapters.join('\n'),
    coverMode: isGenerated ? 'generated' : 'image',
    coverPattern: book.coverPattern ?? 'orbital',
    spineColor: book.spineColor,
    spineTextColor: book.spineTextColor,
    accentColor: book.accentColor,
    spineDepth: book.spineDepth || 34,
    coverUrl: book.coverUrl,
    coverStorageKey: book.coverStorageKey,
    pdfUrl: book.pdfUrl,
    pdfStorageKey: book.pdfStorageKey,
    coverClassName: book.coverClassName,
    isCustom: book.isCustom,
  };
}

export function AdminModal({
  isOpen,
  books,
  mediaUrls,
  onClose,
  onAddBook,
  onUpdateBook,
  onDeleteBook,
  onResetCatalog,
}: AdminModalProps) {
  const [view, setView] = useState<AdminView>('list');
  const [editingOriginalBook, setEditingOriginalBook] = useState<Book | null>(null);
  const [form, setForm] = useState<BookFormState>(createEmptyFormState);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<BookCategory>('Tous');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const [pendingCoverFile, setPendingCoverFile] = useState<File | null>(null);
  const [pendingCoverPreviewUrl, setPendingCoverPreviewUrl] = useState<string>('');
  const [pendingPdfFile, setPendingPdfFile] = useState<File | null>(null);
  const [clearStoredCover, setClearStoredCover] = useState(false);
  const [clearStoredPdf, setClearStoredPdf] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isAutoDrafting, setIsAutoDrafting] = useState(false);
  const [autoDraftStatus, setAutoDraftStatus] = useState<string | null>(null);
  const [autoDraftNotes, setAutoDraftNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const coverInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (pendingCoverPreviewUrl) {
        URL.revokeObjectURL(pendingCoverPreviewUrl);
      }
    };
  }, [pendingCoverPreviewUrl]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (view === 'form') {
          returnToList();
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, view, onClose]);

  useEffect(() => {
    if (!isOpen) {
      setPendingDeleteId(null);
      setConfirmReset(false);
      setErrorMessage(null);
    }
  }, [isOpen]);

  const cleanupPendingCoverPreview = () => {
    if (pendingCoverPreviewUrl) {
      URL.revokeObjectURL(pendingCoverPreviewUrl);
      setPendingCoverPreviewUrl('');
    }
  };

  const resetFormMedia = () => {
    cleanupPendingCoverPreview();
    setPendingCoverFile(null);
    setPendingPdfFile(null);
    setClearStoredCover(false);
    setClearStoredPdf(false);
    setAutoDraftStatus(null);
    setAutoDraftNotes('');
    setErrorMessage(null);
    if (coverInputRef.current) coverInputRef.current.value = '';
    if (pdfInputRef.current) pdfInputRef.current.value = '';
  };

  const returnToList = () => {
    resetFormMedia();
    setEditingOriginalBook(null);
    setView('list');
  };

  const openCreateForm = () => {
    resetFormMedia();
    setEditingOriginalBook(null);
    setForm(createEmptyFormState());
    setPendingDeleteId(null);
    setConfirmReset(false);
    setView('form');
  };

  const openEditForm = (book: Book) => {
    resetFormMedia();
    setEditingOriginalBook(book);
    setForm(bookToFormState(book));
    setPendingDeleteId(null);
    setConfirmReset(false);
    setView('form');
  };

  const stats = useMemo(() => {
    const generatedCount = books.filter(
      (b) => b.coverMode === 'generated' || (!b.coverUrl && !b.coverStorageKey)
    ).length;
    const pdfReadyCount = books.filter(
      (b) => Boolean(b.pdfUrl || b.pdfStorageKey)
    ).length;
    return {
      total: books.length,
      generatedCount,
      pdfReadyCount,
    };
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books.filter((book) => {
      const matchesCategory =
        categoryFilter === 'Tous' || book.category === categoryFilter;
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        book.title.toLowerCase().includes(q) ||
        book.shortTitle.toLowerCase().includes(q) ||
        book.author.toLowerCase().includes(q) ||
        book.category.toLowerCase().includes(q)
      );
    });
  }, [books, searchQuery, categoryFilter]);

  const previewCoverUrl = useMemo(() => {
    if (form.coverMode === 'generated') return '';
    if (pendingCoverPreviewUrl) return pendingCoverPreviewUrl;
    if (!clearStoredCover && form.coverStorageKey && mediaUrls[form.coverStorageKey]) {
      return mediaUrls[form.coverStorageKey];
    }
    return form.coverUrl.trim();
  }, [
    form.coverMode,
    form.coverStorageKey,
    form.coverUrl,
    pendingCoverPreviewUrl,
    clearStoredCover,
    mediaUrls,
  ]);

  const previewBook = useMemo<Book>(() => {
    const pagesNum = Math.max(1, parseInt(form.pages, 10) || 120);
    const priceNum = Math.max(0, parseInt(form.price, 10) || UNIT_PRICE);
    const title = form.title.trim() || 'Titre de l’ouvrage';
    const shortTitle = form.shortTitle.trim() || title;
    return {
      id: editingOriginalBook?.id ?? form.id,
      title,
      shortTitle,
      subtitle: form.subtitle.trim() || 'Édition numérique intégrale',
      author: form.author.trim() || 'Nom de l’auteur',
      publisher: form.publisher.trim() || 'Kinétik Éditions',
      year: form.year.trim() || String(new Date().getFullYear()),
      pages: pagesNum,
      category: form.category,
      price: priceNum,
      currency: 'FCFA',
      pdfUrl: form.pdfUrl.trim(),
      coverUrl: form.coverMode === 'image' ? form.coverUrl.trim() : '',
      coverClassName:
        form.coverMode === 'image' && !pendingCoverFile && form.coverUrl.trim() === editingOriginalBook?.coverUrl
          ? form.coverClassName
          : undefined,
      coverMode: form.coverMode,
      coverPattern: form.coverPattern,
      coverStorageKey:
        form.coverMode === 'image' && !clearStoredCover ? form.coverStorageKey : undefined,
      pdfStorageKey: !clearStoredPdf ? form.pdfStorageKey : undefined,
      spineColor: form.spineColor,
      spineTextColor: form.spineTextColor,
      accentColor: form.accentColor,
      spineDepth: Math.min(48, Math.max(22, Math.round(18 + pagesNum / 30))),
      tagline: form.tagline.trim(),
      synopsis: form.synopsis.trim(),
      highlights: [],
      chapters: [],
      isCustom: editingOriginalBook ? editingOriginalBook.isCustom : true,
    };
  }, [
    form,
    editingOriginalBook,
    pendingCoverFile,
    clearStoredCover,
    clearStoredPdf,
  ]);

  const handleCoverFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMessage('Veuillez sélectionner un fichier image valide (JPG, PNG, WebP).');
      return;
    }
    cleanupPendingCoverPreview();
    const objectUrl = URL.createObjectURL(file);
    setPendingCoverFile(file);
    setPendingCoverPreviewUrl(objectUrl);
    setClearStoredCover(false);
    const nextForm: BookFormState = { ...form, coverMode: 'image' };
    setForm(nextForm);
    setErrorMessage(null);

    // Analyze the uploaded book cover automatically to draft/complete editorial fields
    if (!editingOriginalBook || !form.synopsis.trim() || !form.tagline.trim()) {
      await requestAutoDraft({
        overwrite: false,
        coverFile: file,
        baseForm: nextForm,
      });
    }
  };

  const applyGeneratedMetadata = (
    current: BookFormState,
    data: GeneratedBookMetadataResponse,
    overwrite: boolean
  ): BookFormState => {
    const pick = (existing: string, generated: string) =>
      overwrite ? generated || existing : existing.trim() ? existing : generated;

    const palette = COVER_PALETTES.find((p) => p.id === data.paletteId);
    const shouldApplyVisualTheme = overwrite || !editingOriginalBook;

    return {
      ...current,
      title: pick(current.title, data.title),
      shortTitle: pick(current.shortTitle, data.shortTitle),
      subtitle: pick(current.subtitle, data.subtitle),
      author: pick(current.author, data.author),
      publisher:
        overwrite || !current.publisher.trim() || current.publisher.trim() === 'Kinétik Éditions'
          ? data.publisher || current.publisher || 'Kinétik Éditions'
          : current.publisher,
      year:
        overwrite || !current.year.trim()
          ? data.year || current.year
          : current.year,
      pages:
        overwrite || !current.pages.trim() || current.pages === '120'
          ? String(data.pages || current.pages || 180)
          : current.pages,
      category:
        overwrite || !editingOriginalBook
          ? data.category || current.category
          : current.category,
      tagline: pick(current.tagline, data.tagline),
      synopsis: pick(current.synopsis, data.synopsis),
      highlightsText:
        overwrite || !current.highlightsText.trim()
          ? data.highlights.join('\n')
          : current.highlightsText,
      chaptersText:
        overwrite || !current.chaptersText.trim()
          ? data.chapters.join('\n')
          : current.chaptersText,
      coverPattern: shouldApplyVisualTheme
        ? data.coverPattern || current.coverPattern
        : current.coverPattern,
      spineColor:
        shouldApplyVisualTheme && palette ? palette.spineColor : current.spineColor,
      spineTextColor:
        shouldApplyVisualTheme && palette
          ? palette.spineTextColor
          : current.spineTextColor,
      accentColor:
        shouldApplyVisualTheme && palette ? palette.accentColor : current.accentColor,
    };
  };

  const requestAutoDraft = async (options?: {
    overwrite?: boolean;
    pdfFile?: File | null;
    coverFile?: File | null;
    baseForm?: BookFormState;
    detectedPages?: number;
  }): Promise<BookFormState | null> => {
    const overwrite = options?.overwrite ?? true;
    const targetForm = options?.baseForm ?? form;
    const pdfFile = options?.pdfFile !== undefined ? options.pdfFile : pendingPdfFile;
    const coverFile =
      options?.coverFile !== undefined ? options.coverFile : pendingCoverFile;
    const detectedPages = options?.detectedPages;

    const cleanTitle = targetForm.title.trim();
    const cleanAuthor = targetForm.author.trim();
    const cleanNotes = autoDraftNotes.trim();
    const fileName = pdfFile?.name ?? '';

    const fallbackCoverUrl =
      targetForm.coverMode === 'image'
        ? (!clearStoredCover && targetForm.coverStorageKey && mediaUrls[targetForm.coverStorageKey]) ||
          targetForm.coverUrl
        : '';

    const hasCoverSource = Boolean(coverFile || fallbackCoverUrl.trim());

    if (!cleanTitle && !cleanAuthor && !fileName && !cleanNotes && !hasCoverSource) {
      setErrorMessage(
        'Importez une couverture, un PDF ou saisissez au moins un titre pour lancer la rédaction automatique.'
      );
      return null;
    }

    setIsAutoDrafting(true);
    setAutoDraftStatus(null);
    setErrorMessage(null);

    try {
      let pdfBase64: string | undefined;
      if (pdfFile && pdfFile.size <= MAX_INLINE_PDF_BYTES) {
        pdfBase64 = await readBlobAsBase64(pdfFile);
      }

      const coverPayload =
        targetForm.coverMode === 'image' || coverFile
          ? await resolveCoverImagePayload(coverFile, fallbackCoverUrl)
          : null;

      const pagesHint =
        detectedPages ??
        (parseInt(targetForm.pages, 10) !== 120
          ? parseInt(targetForm.pages, 10) || undefined
          : undefined);

      const response = await fetch('/api/generate-book-metadata', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: cleanTitle || (fileName ? parseBookFileName(fileName) : ''),
          author: cleanAuthor,
          category: editingOriginalBook ? targetForm.category : '',
          fileName,
          pages: pagesHint,
          year: targetForm.year.trim(),
          publisher:
            targetForm.publisher.trim() && targetForm.publisher.trim() !== 'Kinétik Éditions'
              ? targetForm.publisher.trim()
              : '',
          notes: cleanNotes,
          pdfBase64,
          coverImageBase64: coverPayload?.base64,
          coverImageMimeType: coverPayload?.mimeType,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as Partial<
        GeneratedBookMetadataResponse & { error?: string }
      >;

      if (!response.ok) {
        throw new Error(
          payload.error || 'La rédaction automatique a échoué. Réessayez dans un instant.'
        );
      }

      if (!payload.title) {
        throw new Error('La réponse générée est incomplète. Veuillez réessayer.');
      }

      const generated = payload as GeneratedBookMetadataResponse;
      const mergedForm = applyGeneratedMetadata(targetForm, generated, overwrite);
      setForm(mergedForm);

      const sourceNote =
        coverPayload && pdfBase64
          ? 'la couverture et le PDF'
          : coverPayload
          ? 'la couverture du livre'
          : pdfBase64
          ? 'le document PDF'
          : 'les informations saisies';

      setAutoDraftStatus(
        `Fiche rédigée automatiquement à partir de ${sourceNote} et reliure 3D harmonisée.`
      );
      return mergedForm;
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Impossible de contacter le service de rédaction automatique.';
      setErrorMessage(message);
      return null;
    } finally {
      setIsAutoDrafting(false);
    }
  };

  const handlePdfFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMessage('Veuillez sélectionner un fichier au format PDF.');
      return;
    }
    setPendingPdfFile(file);
    setClearStoredPdf(false);
    setErrorMessage(null);
    setAutoDraftStatus('Extraction de la couverture et du nombre de pages du PDF…');

    const extracted = await extractPdfCoverAndInfo(file);
    const detectedPages = extracted?.pageCount ?? (await estimatePdfPageCount(file));
    const cleanedFileName = parseBookFileName(file.name);

    let activeCoverFile: File | null = pendingCoverFile;
    let nextCoverMode: FormCoverMode = form.coverMode;

    // Automatically extract page 1 as the real book cover if the user hasn't picked a custom image
    const hasCustomCover = Boolean(
      pendingCoverFile ||
        (!clearStoredCover && form.coverStorageKey) ||
        form.coverUrl.trim()
    );
    if (extracted?.coverFile && (!hasCustomCover || !editingOriginalBook)) {
      cleanupPendingCoverPreview();
      activeCoverFile = extracted.coverFile;
      setPendingCoverFile(extracted.coverFile);
      setPendingCoverPreviewUrl(URL.createObjectURL(extracted.coverFile));
      setClearStoredCover(false);
      nextCoverMode = 'image';
    }

    const nextBaseForm: BookFormState = {
      ...form,
      title: form.title.trim() ? form.title : cleanedFileName,
      pages: detectedPages ? String(detectedPages) : form.pages,
      coverMode: nextCoverMode,
    };
    setForm(nextBaseForm);

    // Automatically draft all essential book details taking the real extracted cover into account
    if (!editingOriginalBook || !form.synopsis.trim() || !form.tagline.trim()) {
      await requestAutoDraft({
        overwrite: false,
        pdfFile: file,
        coverFile: activeCoverFile,
        baseForm: nextBaseForm,
        detectedPages,
      });
    } else if (extracted?.coverFile) {
      setAutoDraftStatus('Couverture extraite de la première page du PDF.');
    } else {
      setAutoDraftStatus(null);
    }
  };

  const handleClearCoverImage = () => {
    cleanupPendingCoverPreview();
    setPendingCoverFile(null);
    setClearStoredCover(true);
    setForm((prev) => ({ ...prev, coverUrl: '', coverClassName: undefined }));
    if (coverInputRef.current) coverInputRef.current.value = '';
  };

  const handleClearPdf = () => {
    setPendingPdfFile(null);
    setClearStoredPdf(true);
    setForm((prev) => ({ ...prev, pdfUrl: '' }));
    if (pdfInputRef.current) pdfInputRef.current.value = '';
  };

  const handleApplyPalette = (palette: (typeof COVER_PALETTES)[number]) => {
    setForm((prev) => ({
      ...prev,
      spineColor: palette.spineColor,
      spineTextColor: palette.spineTextColor,
      accentColor: palette.accentColor,
    }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    let activeForm = form;
    const needsAutoComplete =
      !activeForm.author.trim() ||
      !activeForm.subtitle.trim() ||
      !activeForm.tagline.trim() ||
      !activeForm.synopsis.trim() ||
      !activeForm.highlightsText.trim() ||
      !activeForm.chaptersText.trim();

    if (
      needsAutoComplete &&
      (activeForm.title.trim() || activeForm.author.trim() || pendingPdfFile || autoDraftNotes.trim())
    ) {
      const drafted = await requestAutoDraft({
        overwrite: false,
        baseForm: activeForm,
      });
      if (!drafted) {
        return;
      }
      activeForm = drafted;
    }

    const title = activeForm.title.trim();
    const author = activeForm.author.trim();

    if (!title) {
      setErrorMessage('Importez un PDF ou saisissez un titre pour créer l’ouvrage.');
      return;
    }
    if (!author) {
      setErrorMessage('Le nom de l’auteur est obligatoire.');
      return;
    }

    const pagesNum = Math.max(1, parseInt(activeForm.pages, 10) || 120);
    const parsedPrice = parseInt(activeForm.price, 10);
    const priceNum = Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : UNIT_PRICE;

    const existingIds = new Set(books.map((b) => b.id));
    let bookId = editingOriginalBook?.id ?? slugifyId(title);
    if (!editingOriginalBook && existingIds.has(bookId)) {
      bookId = `${bookId}-${Date.now().toString(36).slice(-4)}`;
    }

    setIsSaving(true);
    try {
      const obsoleteMediaKeys: string[] = [];

      let nextCoverMode: FormCoverMode = activeForm.coverMode;
      let nextCoverUrl = activeForm.coverUrl.trim();
      let nextCoverStorageKey = clearStoredCover ? undefined : activeForm.coverStorageKey;
      let nextCoverClassName =
        editingOriginalBook &&
        !pendingCoverFile &&
        !clearStoredCover &&
        nextCoverUrl === editingOriginalBook.coverUrl
          ? editingOriginalBook.coverClassName
          : undefined;

      if (pendingCoverFile) {
        const newCoverKey = createMediaKey('cover', bookId);
        await saveMediaBlob(newCoverKey, pendingCoverFile);
        if (
          editingOriginalBook?.coverStorageKey &&
          editingOriginalBook.coverStorageKey !== newCoverKey
        ) {
          obsoleteMediaKeys.push(editingOriginalBook.coverStorageKey);
        }
        nextCoverStorageKey = newCoverKey;
        nextCoverUrl = '';
        nextCoverMode = 'image';
        nextCoverClassName = undefined;
      } else if (nextCoverMode === 'generated') {
        if (editingOriginalBook?.coverStorageKey) {
          obsoleteMediaKeys.push(editingOriginalBook.coverStorageKey);
        }
        nextCoverStorageKey = undefined;
        nextCoverUrl = '';
        nextCoverClassName = undefined;
      } else if (clearStoredCover && editingOriginalBook?.coverStorageKey) {
        obsoleteMediaKeys.push(editingOriginalBook.coverStorageKey);
        nextCoverStorageKey = undefined;
      }

      if (nextCoverMode === 'image' && !nextCoverUrl && !nextCoverStorageKey) {
        nextCoverMode = 'generated';
      }

      let nextPdfUrl = activeForm.pdfUrl.trim();
      let nextPdfStorageKey = clearStoredPdf ? undefined : activeForm.pdfStorageKey;

      if (pendingPdfFile) {
        const newPdfKey = createMediaKey('pdf', bookId);
        await saveMediaBlob(newPdfKey, pendingPdfFile);
        if (
          editingOriginalBook?.pdfStorageKey &&
          editingOriginalBook.pdfStorageKey !== newPdfKey
        ) {
          obsoleteMediaKeys.push(editingOriginalBook.pdfStorageKey);
        }
        nextPdfStorageKey = newPdfKey;
        nextPdfUrl = '';
      } else if (clearStoredPdf && editingOriginalBook?.pdfStorageKey) {
        obsoleteMediaKeys.push(editingOriginalBook.pdfStorageKey);
        nextPdfStorageKey = undefined;
      }

      const highlights = activeForm.highlightsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      const chapters = activeForm.chaptersText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      const finalBook: Book = {
        id: bookId,
        title,
        shortTitle: activeForm.shortTitle.trim() || title,
        subtitle: activeForm.subtitle.trim(),
        author,
        publisher: activeForm.publisher.trim() || 'Kinétik Éditions',
        year: activeForm.year.trim() || String(new Date().getFullYear()),
        pages: pagesNum,
        category: activeForm.category,
        price: priceNum,
        currency: 'FCFA',
        pdfUrl: nextPdfUrl,
        coverUrl: nextCoverUrl,
        coverClassName: nextCoverClassName,
        coverMode: nextCoverMode,
        coverPattern: activeForm.coverPattern,
        coverStorageKey: nextCoverStorageKey,
        pdfStorageKey: nextPdfStorageKey,
        spineColor: activeForm.spineColor,
        spineTextColor: activeForm.spineTextColor,
        accentColor: activeForm.accentColor,
        spineDepth: Math.min(48, Math.max(22, Math.round(18 + pagesNum / 30))),
        tagline: activeForm.tagline.trim(),
        synopsis: activeForm.synopsis.trim(),
        highlights,
        chapters,
        isCustom: editingOriginalBook ? editingOriginalBook.isCustom : true,
      };

      if (editingOriginalBook) {
        onUpdateBook(finalBook, obsoleteMediaKeys);
      } else {
        onAddBook(finalBook);
      }

      returnToList();
    } catch {
      setErrorMessage(
        'Impossible d’enregistrer les fichiers dans le navigateur. Vérifiez l’espace de stockage disponible.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2 sm:p-5"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Espace d'administration du catalogue"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex w-full max-w-6xl max-h-[94vh] flex-col overflow-hidden rounded-lg border border-white/10 bg-[#0d0c0b] text-[#f5f1e8] shadow-2xl"
          >
            {/* En-tête */}
            <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4 sm:px-7">
              <div className="flex min-w-0 items-center gap-3">
                {view === 'form' && (
                  <button
                    type="button"
                    onClick={returnToList}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-white/15 text-[#f5f1e8]/80 transition-colors hover:border-[#d4af6a]/60 hover:text-[#f5f1e8] cursor-pointer"
                    aria-label="Retour à la liste"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                )}
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-[0.22em] text-[#d4af6a]">
                    Gestion éditoriale
                  </p>
                  <h2 className="truncate font-serif text-xl sm:text-2xl font-medium tracking-tight text-[#f5f1e8]">
                    {view === 'list'
                      ? 'Espace Admin'
                      : editingOriginalBook
                      ? 'Modifier l’ouvrage'
                      : 'Ajouter un livre'}
                  </h2>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {view === 'list' && (
                  <button
                    type="button"
                    onClick={openCreateForm}
                    className="inline-flex items-center gap-2 rounded-md bg-[#d4af6a] px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#110f0d] transition-colors hover:bg-[#e2c286] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Ajouter un livre
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-white/15 text-[#f5f1e8]/75 transition-colors hover:border-white/35 hover:text-[#f5f1e8] cursor-pointer"
                  aria-label="Fermer l’espace admin"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Contenu */}
            {view === 'list' ? (
              <div className="flex flex-1 flex-col overflow-hidden">
                {/* Barre d’outils et indicateurs */}
                <div className="border-b border-white/10 bg-[#12100e] px-5 py-4 sm:px-7">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
                      <div className="relative flex-1 max-w-md">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#f5f1e8]/40" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Rechercher par titre, auteur ou catégorie…"
                          className="w-full rounded-md border border-white/12 bg-[#0d0c0b] py-2 pl-9 pr-3 text-sm text-[#f5f1e8] placeholder:text-[#f5f1e8]/35 focus:border-[#d4af6a]/70 focus:outline-none"
                        />
                      </div>

                      <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value as BookCategory)}
                        aria-label="Filtrer par catégorie"
                        className="rounded-md border border-white/12 bg-[#0d0c0b] px-3 py-2 text-sm text-[#f5f1e8] focus:border-[#d4af6a]/70 focus:outline-none"
                      >
                        {BOOK_CATEGORIES.map((category) => (
                          <option key={category} value={category} className="bg-[#0d0c0b]">
                            {category}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#f5f1e8]/65 tabular-nums">
                      <span>
                        <strong className="font-semibold text-[#f5f1e8]">{stats.total}</strong>{' '}
                        ouvrages
                      </span>
                      <span>
                        <strong className="font-semibold text-[#d4af6a]">
                          {stats.generatedCount}
                        </strong>{' '}
                        auto 3D
                      </span>
                      <span>
                        <strong className="font-semibold text-[#f5f1e8]">
                          {stats.pdfReadyCount}
                        </strong>{' '}
                        PDF prêts
                      </span>
                    </div>
                  </div>
                </div>

                {/* Liste des ouvrages */}
                <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-7">
                  {filteredBooks.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-white/15 py-16 text-center">
                      <p className="font-serif text-lg text-[#f5f1e8]/80">
                        Aucun ouvrage ne correspond à cette recherche.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setCategoryFilter('Tous');
                        }}
                        className="mt-4 text-xs uppercase tracking-[0.14em] text-[#d4af6a] underline underline-offset-4 hover:text-[#e2c286] cursor-pointer"
                      >
                        Effacer les filtres
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-white/8 border border-white/10 rounded-md bg-[#12100e]/60">
                      {filteredBooks.map((book) => {
                        const isGenerated =
                          book.coverMode === 'generated' ||
                          (!book.coverUrl && !book.coverStorageKey);
                        const hasPdf = Boolean(book.pdfUrl || book.pdfStorageKey);
                        const resolvedCover = book.coverStorageKey
                          ? mediaUrls[book.coverStorageKey]
                          : undefined;
                        const isConfirmingDelete = pendingDeleteId === book.id;

                        return (
                          <div
                            key={book.id}
                            className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between hover:bg-white/[0.025] transition-colors"
                          >
                            <div className="flex min-w-0 items-center gap-3.5">
                              <div className="h-16 w-11 shrink-0 overflow-hidden rounded-[2px] border border-white/15 bg-black shadow-md">
                                <BookCoverArtwork
                                  book={book}
                                  resolvedCoverUrl={resolvedCover}
                                  compact
                                  className="h-full w-full"
                                  imgClassName="h-full w-full object-cover"
                                />
                              </div>

                              <div className="min-w-0">
                                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                  <h3 className="truncate text-sm font-medium text-[#f5f1e8]">
                                    {book.shortTitle || book.title}
                                  </h3>
                                  {book.isCustom && (
                                    <span className="text-[10px] uppercase tracking-[0.14em] text-[#d4af6a]">
                                      Ajouté
                                    </span>
                                  )}
                                </div>
                                <p className="truncate text-xs text-[#f5f1e8]/55">
                                  {book.author} · {book.category} ·{' '}
                                  <span className="tabular-nums">{book.pages} p.</span>
                                </p>
                                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#f5f1e8]/50">
                                  <span className="inline-flex items-center gap-1">
                                    {isGenerated ? (
                                      <>
                                        <Sparkles className="h-3 w-3 text-[#d4af6a]" />
                                        Auto 3D
                                      </>
                                    ) : (
                                      <>
                                        <ImageIcon className="h-3 w-3 text-[#f5f1e8]/60" />
                                        Image
                                      </>
                                    )}
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <FileText
                                      className={`h-3 w-3 ${
                                        hasPdf ? 'text-emerald-400/80' : 'text-amber-300/80'
                                      }`}
                                    />
                                    {hasPdf ? 'PDF prêt' : 'PDF à ajouter'}
                                  </span>
                                  <span className="tabular-nums text-[#d4af6a]/90">
                                    {formatPrice(book.price)}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 shrink-0">
                              {isConfirmingDelete ? (
                                <>
                                  <span className="text-xs text-red-300 mr-1">Supprimer ?</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteBook(book.id);
                                      setPendingDeleteId(null);
                                    }}
                                    className="rounded-md bg-red-600/90 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-red-500 cursor-pointer"
                                  >
                                    Confirmer
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPendingDeleteId(null)}
                                    className="rounded-md border border-white/15 px-2.5 py-1.5 text-xs text-[#f5f1e8]/75 transition-colors hover:border-white/35 cursor-pointer"
                                  >
                                    Annuler
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openEditForm(book)}
                                    className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-3 py-1.5 text-xs text-[#f5f1e8]/85 transition-colors hover:border-[#d4af6a]/60 hover:text-[#f5f1e8] cursor-pointer"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                    Modifier
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmReset(false);
                                      setPendingDeleteId(book.id);
                                    }}
                                    className="inline-flex items-center gap-1.5 rounded-md border border-white/12 px-2.5 py-1.5 text-xs text-red-300/85 transition-colors hover:border-red-400/50 hover:bg-red-500/10 hover:text-red-200 cursor-pointer"
                                    aria-label={`Supprimer ${book.title}`}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    <span className="hidden sm:inline">Supprimer</span>
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Pied de liste */}
                <div className="flex flex-col gap-3 border-t border-white/10 bg-[#12100e] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
                  <p className="text-xs text-[#f5f1e8]/50">
                    La fiche éditoriale et la couverture 3D animée sont rédigées et générées automatiquement dès l’ajout d’un PDF ou d’un titre.
                  </p>
                  <div className="flex items-center justify-end gap-2 shrink-0">
                    {confirmReset ? (
                      <>
                        <span className="text-xs text-amber-200">
                          Restaurer les 23 livres d’origine ?
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onResetCatalog();
                            setConfirmReset(false);
                          }}
                          className="rounded-md bg-amber-500 px-3 py-1.5 text-xs font-semibold text-[#110f0d] hover:bg-amber-400 cursor-pointer"
                        >
                          Confirmer
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="rounded-md border border-white/15 px-3 py-1.5 text-xs text-[#f5f1e8]/80 hover:border-white/35 cursor-pointer"
                        >
                          Annuler
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setPendingDeleteId(null);
                          setConfirmReset(true);
                        }}
                        className="inline-flex items-center gap-1.5 text-xs text-[#f5f1e8]/60 transition-colors hover:text-[#d4af6a] cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Réinitialiser le catalogue
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              /* Formulaire Ajout / Modification */
              <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
                <div className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12">
                  {/* Aperçu 3D en direct */}
                  <div className="border-b border-white/10 bg-[#12100e] px-5 py-6 sm:px-7 lg:col-span-4 lg:border-b-0 lg:border-r lg:sticky lg:top-0">
                    <p className="text-[11px] uppercase tracking-[0.2em] text-[#d4af6a]">
                      Aperçu motion 3D
                    </p>
                    <p className="mt-1 text-xs text-[#f5f1e8]/55">
                      {form.coverMode === 'generated'
                        ? 'Couverture générée automatiquement par le site. Survolez pour tester l’inclinaison 3D.'
                        : 'Aperçu de votre image personnalisée sur la reliure 3D.'}
                    </p>

                    <div className="my-7 flex items-center justify-center py-4">
                      <BookCover3D
                        book={previewBook}
                        resolvedCoverUrl={previewCoverUrl || undefined}
                        variant="card"
                        angle="three-quarter"
                        interactive
                      />
                    </div>

                    <div className="border-t border-white/10 pt-4 space-y-2 text-xs text-[#f5f1e8]/65">
                      <div className="flex items-center justify-between gap-2">
                        <span>Tarif affiché</span>
                        <span className="font-semibold text-[#d4af6a] tabular-nums">
                          {formatPrice(previewBook.price)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span>Épaisseur du dos</span>
                        <span className="tabular-nums text-[#f5f1e8]/85">
                          {previewBook.pages} pages
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span>Type de couverture</span>
                        <span className="text-[#f5f1e8]/85">
                          {form.coverMode === 'generated' ? 'Auto 3D Motion' : 'Image'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Champs du formulaire */}
                  <div className="space-y-6 px-5 py-6 sm:px-7 lg:col-span-8">
                    {errorMessage && (
                      <div className="rounded-md border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                        {errorMessage}
                      </div>
                    )}

                    {/* Rédaction automatique IA */}
                    <section className="rounded-md border border-[#d4af6a]/35 bg-[#d4af6a]/[0.05] p-4 sm:p-5 space-y-3.5">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Wand2 className="h-4 w-4 text-[#d4af6a]" />
                            <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#d4af6a]">
                              Rédaction automatique IA
                            </h3>
                          </div>
                          <p className="text-xs leading-relaxed text-[#f5f1e8]/70">
                            Importez une couverture ou un PDF : la première page du PDF devient automatiquement la couverture 3D et l’IA rédige tous les champs principaux en analysant le visuel.
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => coverInputRef.current?.click()}
                            disabled={isAutoDrafting}
                            className="inline-flex items-center gap-1.5 rounded-md border border-white/20 bg-[#0d0c0b] px-3 py-2 text-xs font-medium text-[#f5f1e8] transition-colors hover:border-[#d4af6a]/60 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                          >
                            <ImageIcon className="h-3.5 w-3.5 text-[#d4af6a]" />
                            Couverture
                          </button>
                          <button
                            type="button"
                            onClick={() => pdfInputRef.current?.click()}
                            disabled={isAutoDrafting}
                            className="inline-flex items-center gap-1.5 rounded-md border border-white/20 bg-[#0d0c0b] px-3 py-2 text-xs font-medium text-[#f5f1e8] transition-colors hover:border-[#d4af6a]/60 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                          >
                            <Upload className="h-3.5 w-3.5 text-[#d4af6a]" />
                            {pendingPdfFile ? 'Changer PDF' : 'Importer PDF'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void requestAutoDraft({ overwrite: true })}
                            disabled={isAutoDrafting}
                            className="inline-flex items-center gap-1.5 rounded-md bg-[#d4af6a] px-3.5 py-2 text-xs font-semibold text-[#110f0d] transition-colors hover:bg-[#e2c286] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                          >
                            {isAutoDrafting ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                Rédaction…
                              </>
                            ) : (
                              <>
                                <Sparkles className="h-3.5 w-3.5" />
                                Tout rédiger
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <input
                          type="text"
                          value={autoDraftNotes}
                          onChange={(e) => setAutoDraftNotes(e.target.value)}
                          placeholder="Précision facultative pour l’IA (ex. : angle commercial, public ciblé, ton…)"
                          className="w-full rounded-md border border-white/12 bg-[#0d0c0b]/90 px-3 py-2 text-xs text-[#f5f1e8] placeholder:text-[#f5f1e8]/35 focus:border-[#d4af6a]/70 focus:outline-none"
                        />
                      </div>

                      {pendingPdfFile && (
                        <p className="text-[11px] text-[#f5f1e8]/65">
                          PDF sélectionné : <span className="text-[#f5f1e8]">{pendingPdfFile.name}</span>
                          {pendingPdfFile.size > MAX_INLINE_PDF_BYTES
                            ? ' (fichier volumineux : analyse basée sur le nom, le nombre de pages et vos indications).'
                            : ' (analyse directe du document).'}
                        </p>
                      )}

                      {autoDraftStatus && (
                        <p className="text-xs text-emerald-300/90 flex items-center gap-1.5">
                          <Check className="h-3.5 w-3.5 shrink-0" />
                          <span>{autoDraftStatus}</span>
                        </p>
                      )}
                    </section>

                    {/* Section couverture */}
                    <section className="space-y-4">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#d4af6a]">
                        Couverture 3D
                      </h3>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => setForm((prev) => ({ ...prev, coverMode: 'generated' }))}
                          className={`flex items-start gap-2.5 rounded-md border px-3.5 py-3 text-left transition-colors cursor-pointer ${
                            form.coverMode === 'generated'
                              ? 'border-[#d4af6a] bg-[#d4af6a]/10 text-[#f5f1e8]'
                              : 'border-white/12 bg-[#141210] text-[#f5f1e8]/65 hover:border-white/25'
                          }`}
                        >
                          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#d4af6a]" />
                          <div>
                            <p className="text-xs font-semibold">
                              Générer automatiquement (3D Motion)
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#f5f1e8]/55">
                              Design animé créé par le site.
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setForm((prev) => ({ ...prev, coverMode: 'image' }))}
                          className={`flex items-start gap-2.5 rounded-md border px-3.5 py-3 text-left transition-colors cursor-pointer ${
                            form.coverMode === 'image'
                              ? 'border-[#d4af6a] bg-[#d4af6a]/10 text-[#f5f1e8]'
                              : 'border-white/12 bg-[#141210] text-[#f5f1e8]/65 hover:border-white/25'
                          }`}
                        >
                          <ImageIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#d4af6a]" />
                          <div>
                            <p className="text-xs font-semibold">Image personnalisée</p>
                            <p className="mt-0.5 text-[11px] text-[#f5f1e8]/55">
                              Importer un fichier ou saisir une URL.
                            </p>
                          </div>
                        </button>
                      </div>

                      {form.coverMode === 'generated' ? (
                        <div className="space-y-4 rounded-md border border-white/10 bg-[#12100e] p-4">
                          {/* Palettes */}
                          <div>
                            <p className="mb-2 text-[11px] uppercase tracking-[0.14em] text-[#f5f1e8]/60">
                              Palette chromatique
                            </p>
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                              {COVER_PALETTES.map((palette) => {
                                const isActive =
                                  form.spineColor.toLowerCase() === palette.spineColor.toLowerCase() &&
                                  form.accentColor.toLowerCase() === palette.accentColor.toLowerCase();
                                return (
                                  <button
                                    key={palette.id}
                                    type="button"
                                    onClick={() => handleApplyPalette(palette)}
                                    className={`flex items-center gap-2 rounded-md border px-2.5 py-2 text-left text-[11px] transition-colors cursor-pointer ${
                                      isActive
                                        ? 'border-[#d4af6a] bg-white/8 text-[#f5f1e8]'
                                        : 'border-white/10 bg-[#0d0c0b] text-[#f5f1e8]/70 hover:border-white/25'
                                    }`}
                                  >
                                    <span
                                      className="h-4 w-4 shrink-0 rounded-[2px] border border-white/20"
                                      style={{
                                        background: `linear-gradient(135deg, ${palette.spineColor} 55%, ${palette.accentColor} 55%)`,
                                      }}
                                    />
                                    <span className="truncate">{palette.name}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Couleurs personnalisées */}
                          <div className="grid grid-cols-3 gap-3">
                            <label className="block text-[11px] text-[#f5f1e8]/65">
                              Fond
                              <div className="mt-1 flex items-center gap-2 rounded-md border border-white/12 bg-[#0d0c0b] px-2 py-1.5">
                                <input
                                  type="color"
                                  value={form.spineColor}
                                  onChange={(e) =>
                                    setForm((prev) => ({ ...prev, spineColor: e.target.value }))
                                  }
                                  className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                                />
                                <span className="truncate font-mono text-[11px] text-[#f5f1e8]/70">
                                  {form.spineColor}
                                </span>
                              </div>
                            </label>

                            <label className="block text-[11px] text-[#f5f1e8]/65">
                              Accent
                              <div className="mt-1 flex items-center gap-2 rounded-md border border-white/12 bg-[#0d0c0b] px-2 py-1.5">
                                <input
                                  type="color"
                                  value={form.accentColor}
                                  onChange={(e) =>
                                    setForm((prev) => ({ ...prev, accentColor: e.target.value }))
                                  }
                                  className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                                />
                                <span className="truncate font-mono text-[11px] text-[#f5f1e8]/70">
                                  {form.accentColor}
                                </span>
                              </div>
                            </label>

                            <label className="block text-[11px] text-[#f5f1e8]/65">
                              Texte
                              <div className="mt-1 flex items-center gap-2 rounded-md border border-white/12 bg-[#0d0c0b] px-2 py-1.5">
                                <input
                                  type="color"
                                  value={form.spineTextColor}
                                  onChange={(e) =>
                                    setForm((prev) => ({
                                      ...prev,
                                      spineTextColor: e.target.value,
                                    }))
                                  }
                                  className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                                />
                                <span className="truncate font-mono text-[11px] text-[#f5f1e8]/70">
                                  {form.spineTextColor}
                                </span>
                              </div>
                            </label>
                          </div>

                          {/* Motifs */}
                          <div>
                            <p className="mb-2 text-[11px] uppercase tracking-[0.14em] text-[#f5f1e8]/60">
                              Motif géométrique animé
                            </p>
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                              {COVER_PATTERNS.map((pattern) => {
                                const isActive = form.coverPattern === pattern.id;
                                return (
                                  <button
                                    key={pattern.id}
                                    type="button"
                                    onClick={() =>
                                      setForm((prev) => ({ ...prev, coverPattern: pattern.id }))
                                    }
                                    className={`rounded-md border px-3 py-2 text-left transition-colors cursor-pointer ${
                                      isActive
                                        ? 'border-[#d4af6a] bg-[#d4af6a]/10 text-[#f5f1e8]'
                                        : 'border-white/10 bg-[#0d0c0b] text-[#f5f1e8]/70 hover:border-white/25'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-1">
                                      <span className="text-xs font-medium">{pattern.label}</span>
                                      {isActive && <Check className="h-3.5 w-3.5 text-[#d4af6a]" />}
                                    </div>
                                    <p className="mt-0.5 text-[10px] text-[#f5f1e8]/45 line-clamp-1">
                                      {pattern.description}
                                    </p>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3 rounded-md border border-white/10 bg-[#12100e] p-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              ref={coverInputRef}
                              type="file"
                              accept="image/*"
                              onChange={handleCoverFileChange}
                              className="hidden"
                            />
                            <button
                              type="button"
                              onClick={() => coverInputRef.current?.click()}
                              className="inline-flex items-center gap-2 rounded-md border border-white/20 bg-[#0d0c0b] px-3.5 py-2 text-xs font-medium text-[#f5f1e8] transition-colors hover:border-[#d4af6a]/60 cursor-pointer"
                            >
                              <Upload className="h-3.5 w-3.5 text-[#d4af6a]" />
                              Importer une image
                            </button>
                            {(pendingCoverFile ||
                              (!clearStoredCover && form.coverStorageKey) ||
                              form.coverUrl.trim()) && (
                              <button
                                type="button"
                                onClick={handleClearCoverImage}
                                className="text-xs text-red-300/85 hover:text-red-200 cursor-pointer"
                              >
                                Retirer l’image
                              </button>
                            )}
                          </div>
                          {pendingCoverFile && (
                            <p className="text-xs text-emerald-300/85">
                              Nouvelle image sélectionnée : {pendingCoverFile.name}
                            </p>
                          )}
                          {!pendingCoverFile && !clearStoredCover && form.coverStorageKey && (
                            <p className="text-xs text-[#f5f1e8]/65">
                              Une image personnalisée est enregistrée dans ce navigateur.
                            </p>
                          )}
                          <label className="block text-[11px] text-[#f5f1e8]/65">
                            Ou URL de l’image
                            <input
                              type="text"
                              value={form.coverUrl}
                              onChange={(e) => {
                                setForm((prev) => ({ ...prev, coverUrl: e.target.value }));
                                if (pendingCoverFile) {
                                  cleanupPendingCoverPreview();
                                  setPendingCoverFile(null);
                                }
                              }}
                              placeholder="/assets/covers/... ou https://..."
                              className="mt-1 w-full rounded-md border border-white/12 bg-[#0d0c0b] px-3 py-2 text-sm text-[#f5f1e8] placeholder:text-[#f5f1e8]/30 focus:border-[#d4af6a]/70 focus:outline-none"
                            />
                          </label>
                          <p className="text-[11px] text-[#f5f1e8]/45">
                            Si aucune image n’est valide, le site générera automatiquement la couverture 3D animée.
                          </p>
                        </div>
                      )}
                    </section>

                    {/* Informations principales */}
                    <section className="space-y-4">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#d4af6a]">
                        Informations principales
                      </h3>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <label className="block text-xs text-[#f5f1e8]/75 sm:col-span-2">
                          Titre *
                          <input
                            type="text"
                            value={form.title}
                            onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                            placeholder="Ex. : L’art de la discipline"
                            className="mt-1 w-full rounded-md border border-white/12 bg-[#141210] px-3 py-2 text-sm text-[#f5f1e8] placeholder:text-[#f5f1e8]/30 focus:border-[#d4af6a]/70 focus:outline-none"
                          />
                        </label>

                        <label className="block text-xs text-[#f5f1e8]/75">
                          Titre court
                          <input
                            type="text"
                            value={form.shortTitle}
                            onChange={(e) =>
                              setForm((prev) => ({ ...prev, shortTitle: e.target.value }))
                            }
                            placeholder="Rédigé automatiquement"
                            className="mt-1 w-full rounded-md border border-white/12 bg-[#141210] px-3 py-2 text-sm text-[#f5f1e8] placeholder:text-[#f5f1e8]/30 focus:border-[#d4af6a]/70 focus:outline-none"
                          />
                        </label>

                        <label className="block text-xs text-[#f5f1e8]/75">
                          Auteur (auto-détecté si vide)
                          <input
                            type="text"
                            value={form.author}
                            onChange={(e) => setForm((prev) => ({ ...prev, author: e.target.value }))}
                            placeholder="Ex. : Napoléon Hill"
                            className="mt-1 w-full rounded-md border border-white/12 bg-[#141210] px-3 py-2 text-sm text-[#f5f1e8] placeholder:text-[#f5f1e8]/30 focus:border-[#d4af6a]/70 focus:outline-none"
                          />
                        </label>

                        <label className="block text-xs text-[#f5f1e8]/75 sm:col-span-2">
                          Sous-titre
                          <input
                            type="text"
                            value={form.subtitle}
                            onChange={(e) =>
                              setForm((prev) => ({ ...prev, subtitle: e.target.value }))
                            }
                            placeholder="Complément de titre"
                            className="mt-1 w-full rounded-md border border-white/12 bg-[#141210] px-3 py-2 text-sm text-[#f5f1e8] placeholder:text-[#f5f1e8]/30 focus:border-[#d4af6a]/70 focus:outline-none"
                          />
                        </label>

                        <label className="block text-xs text-[#f5f1e8]/75">
                          Catégorie
                          <select
                            value={form.category}
                            onChange={(e) =>
                              setForm((prev) => ({
                                ...prev,
                                category: e.target.value as Exclude<BookCategory, 'Tous'>,
                              }))
                            }
                            className="mt-1 w-full rounded-md border border-white/12 bg-[#141210] px-3 py-2 text-sm text-[#f5f1e8] focus:border-[#d4af6a]/70 focus:outline-none"
                          >
                            {EDITABLE_CATEGORIES.map((category) => (
                              <option key={category} value={category} className="bg-[#0d0c0b]">
                                {category}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="block text-xs text-[#f5f1e8]/75">
                          Prix (FCFA)
                          <input
                            type="number"
                            min={0}
                            step={50}
                            value={form.price}
                            onChange={(e) => setForm((prev) => ({ ...prev, price: e.target.value }))}
                            className="mt-1 w-full rounded-md border border-white/12 bg-[#141210] px-3 py-2 text-sm text-[#f5f1e8] tabular-nums focus:border-[#d4af6a]/70 focus:outline-none"
                          />
                        </label>

                        <label className="block text-xs text-[#f5f1e8]/75">
                          Éditeur
                          <input
                            type="text"
                            value={form.publisher}
                            onChange={(e) =>
                              setForm((prev) => ({ ...prev, publisher: e.target.value }))
                            }
                            placeholder="Kinétik Éditions"
                            className="mt-1 w-full rounded-md border border-white/12 bg-[#141210] px-3 py-2 text-sm text-[#f5f1e8] placeholder:text-[#f5f1e8]/30 focus:border-[#d4af6a]/70 focus:outline-none"
                          />
                        </label>

                        <div className="grid grid-cols-2 gap-3">
                          <label className="block text-xs text-[#f5f1e8]/75">
                            Année
                            <input
                              type="text"
                              value={form.year}
                              onChange={(e) =>
                                setForm((prev) => ({ ...prev, year: e.target.value }))
                              }
                              placeholder="2026"
                              className="mt-1 w-full rounded-md border border-white/12 bg-[#141210] px-3 py-2 text-sm text-[#f5f1e8] tabular-nums focus:border-[#d4af6a]/70 focus:outline-none"
                            />
                          </label>
                          <label className="block text-xs text-[#f5f1e8]/75">
                            Pages
                            <input
                              type="number"
                              min={1}
                              value={form.pages}
                              onChange={(e) =>
                                setForm((prev) => ({ ...prev, pages: e.target.value }))
                              }
                              className="mt-1 w-full rounded-md border border-white/12 bg-[#141210] px-3 py-2 text-sm text-[#f5f1e8] tabular-nums focus:border-[#d4af6a]/70 focus:outline-none"
                            />
                          </label>
                        </div>
                      </div>
                    </section>

                    {/* Contenu éditorial */}
                    <section className="space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#d4af6a]">
                          Présentation éditoriale
                        </h3>
                        <button
                          type="button"
                          onClick={() => void requestAutoDraft({ overwrite: true })}
                          disabled={isAutoDrafting}
                          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#d4af6a] transition-colors hover:text-[#e2c286] disabled:opacity-50 cursor-pointer"
                        >
                          {isAutoDrafting ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Wand2 className="h-3 w-3" />
                          )}
                          Régénérer avec l’IA
                        </button>
                      </div>

                      <label className="block text-xs text-[#f5f1e8]/75">
                        Accroche
                        <input
                          type="text"
                          value={form.tagline}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, tagline: e.target.value }))
                          }
                          placeholder="Une phrase courte pour donner envie de lire"
                          className="mt-1 w-full rounded-md border border-white/12 bg-[#141210] px-3 py-2 text-sm text-[#f5f1e8] placeholder:text-[#f5f1e8]/30 focus:border-[#d4af6a]/70 focus:outline-none"
                        />
                      </label>

                      <label className="block text-xs text-[#f5f1e8]/75">
                        Synopsis
                        <textarea
                          rows={3}
                          value={form.synopsis}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, synopsis: e.target.value }))
                          }
                          placeholder="Résumé complet du livre…"
                          className="mt-1 w-full rounded-md border border-white/12 bg-[#141210] px-3 py-2 text-sm text-[#f5f1e8] placeholder:text-[#f5f1e8]/30 focus:border-[#d4af6a]/70 focus:outline-none resize-y"
                        />
                      </label>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <label className="block text-xs text-[#f5f1e8]/75">
                          Points clés (1 par ligne)
                          <textarea
                            rows={4}
                            value={form.highlightsText}
                            onChange={(e) =>
                              setForm((prev) => ({ ...prev, highlightsText: e.target.value }))
                            }
                            placeholder={'Méthode concrète\nExercices pratiques\nVersion intégrale'}
                            className="mt-1 w-full rounded-md border border-white/12 bg-[#141210] px-3 py-2 text-sm text-[#f5f1e8] placeholder:text-[#f5f1e8]/30 focus:border-[#d4af6a]/70 focus:outline-none resize-y"
                          />
                        </label>

                        <label className="block text-xs text-[#f5f1e8]/75">
                          Chapitres / Sommaire (1 par ligne)
                          <textarea
                            rows={4}
                            value={form.chaptersText}
                            onChange={(e) =>
                              setForm((prev) => ({ ...prev, chaptersText: e.target.value }))
                            }
                            placeholder={'Chapitre 1 : Introduction\nChapitre 2 : Mise en pratique'}
                            className="mt-1 w-full rounded-md border border-white/12 bg-[#141210] px-3 py-2 text-sm text-[#f5f1e8] placeholder:text-[#f5f1e8]/30 focus:border-[#d4af6a]/70 focus:outline-none resize-y"
                          />
                        </label>
                      </div>
                    </section>

                    {/* Fichier PDF */}
                    <section className="space-y-3">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#d4af6a]">
                        Document PDF
                      </h3>

                      <div className="space-y-3 rounded-md border border-white/10 bg-[#12100e] p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            ref={pdfInputRef}
                            type="file"
                            accept="application/pdf,.pdf"
                            onChange={handlePdfFileChange}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => pdfInputRef.current?.click()}
                            className="inline-flex items-center gap-2 rounded-md border border-white/20 bg-[#0d0c0b] px-3.5 py-2 text-xs font-medium text-[#f5f1e8] transition-colors hover:border-[#d4af6a]/60 cursor-pointer"
                          >
                            <Upload className="h-3.5 w-3.5 text-[#d4af6a]" />
                            Importer un PDF
                          </button>
                          {(pendingPdfFile ||
                            (!clearStoredPdf && form.pdfStorageKey) ||
                            form.pdfUrl.trim()) && (
                            <button
                              type="button"
                              onClick={handleClearPdf}
                              className="text-xs text-red-300/85 hover:text-red-200 cursor-pointer"
                            >
                              Retirer le PDF
                            </button>
                          )}
                        </div>

                        {pendingPdfFile && (
                          <p className="text-xs text-emerald-300/85">
                            Nouveau PDF sélectionné : {pendingPdfFile.name} (
                            {(pendingPdfFile.size / (1024 * 1024)).toFixed(2)} Mo)
                          </p>
                        )}
                        {!pendingPdfFile && !clearStoredPdf && form.pdfStorageKey && (
                          <p className="text-xs text-[#f5f1e8]/65">
                            Un fichier PDF importé est enregistré dans ce navigateur.
                          </p>
                        )}

                        <label className="block text-[11px] text-[#f5f1e8]/65">
                          Ou chemin / URL du PDF
                          <input
                            type="text"
                            value={form.pdfUrl}
                            onChange={(e) => {
                              setForm((prev) => ({ ...prev, pdfUrl: e.target.value }));
                              if (pendingPdfFile) {
                                setPendingPdfFile(null);
                              }
                            }}
                            placeholder="/assets/aistudio/... ou https://..."
                            className="mt-1 w-full rounded-md border border-white/12 bg-[#0d0c0b] px-3 py-2 text-sm text-[#f5f1e8] placeholder:text-[#f5f1e8]/30 focus:border-[#d4af6a]/70 focus:outline-none"
                          />
                        </label>
                      </div>
                    </section>
                  </div>
                </div>

                {/* Pied du formulaire */}
                <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-[#12100e] px-5 py-3.5 sm:px-7">
                  <button
                    type="button"
                    onClick={returnToList}
                    className="rounded-md border border-white/15 px-4 py-2 text-xs font-medium uppercase tracking-[0.12em] text-[#f5f1e8]/75 transition-colors hover:border-white/35 hover:text-[#f5f1e8] cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving || isAutoDrafting}
                    className="inline-flex items-center gap-2 rounded-md bg-[#d4af6a] px-5 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#110f0d] transition-colors hover:bg-[#e2c286] disabled:opacity-60 cursor-pointer"
                  >
                    {isSaving || isAutoDrafting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    {isAutoDrafting
                      ? 'Rédaction IA…'
                      : isSaving
                      ? 'Enregistrement…'
                      : editingOriginalBook
                      ? 'Enregistrer les modifications'
                      : 'Ajouter au catalogue'}
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
