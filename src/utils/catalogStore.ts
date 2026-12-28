import type { Book } from '../data/books';

export const CATALOG_STORAGE_KEY = 'kinetik_catalog_v1';

export interface CatalogOverrideState {
  addedBooks: Book[];
  updatedBooks: Record<string, Book>;
  deletedIds: string[];
}

export function createEmptyCatalogState(): CatalogOverrideState {
  return {
    addedBooks: [],
    updatedBooks: {},
    deletedIds: [],
  };
}

function isValidBookRecord(value: unknown): value is Book {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<Book>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.title === 'string' &&
    typeof candidate.author === 'string' &&
    typeof candidate.price === 'number'
  );
}

export function loadCatalog(): CatalogOverrideState {
  if (typeof window === 'undefined') {
    return createEmptyCatalogState();
  }

  try {
    const raw = window.localStorage.getItem(CATALOG_STORAGE_KEY);
    if (!raw) return createEmptyCatalogState();

    const parsed = JSON.parse(raw) as Partial<CatalogOverrideState>;
    const addedBooks = Array.isArray(parsed.addedBooks)
      ? parsed.addedBooks.filter(isValidBookRecord)
      : [];

    const updatedBooks: Record<string, Book> = {};
    if (parsed.updatedBooks && typeof parsed.updatedBooks === 'object') {
      for (const [id, book] of Object.entries(parsed.updatedBooks)) {
        if (isValidBookRecord(book)) {
          updatedBooks[id] = book;
        }
      }
    }

    const deletedIds = Array.isArray(parsed.deletedIds)
      ? parsed.deletedIds.filter((id): id is string => typeof id === 'string')
      : [];

    return { addedBooks, updatedBooks, deletedIds };
  } catch {
    return createEmptyCatalogState();
  }
}

export function saveCatalog(state: CatalogOverrideState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CATALOG_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetCatalogStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CATALOG_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function mergeCatalog(
  baseBooks: Book[],
  state: CatalogOverrideState
): Book[] {
  const deletedSet = new Set(state.deletedIds);
  const mergedBase = baseBooks
    .filter((book) => !deletedSet.has(book.id))
    .map((book) => state.updatedBooks[book.id] ?? book);

  const mergedAdded = state.addedBooks
    .filter((book) => !deletedSet.has(book.id))
    .map((book) => state.updatedBooks[book.id] ?? book);

  return [...mergedAdded, ...mergedBase];
}
