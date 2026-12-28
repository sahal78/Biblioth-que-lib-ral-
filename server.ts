import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const BOOK_CATEGORIES = [
  'Trading & Finance',
  'Mental & Réussite',
  'Psychologie',
  'Roman & Bien-être',
  'Leadership & Vente',
  'Spiritualité & Foi',
] as const;

const PALETTE_IDS = [
  'obsidienne-or',
  'bordeaux-ambre',
  'marine-champagne',
  'emeraude-ivoire',
  'terracotta-sable',
  'indigo-cuivre',
  'ardoise-argent',
  'prune-or-rose',
] as const;

const COVER_PATTERNS = [
  'orbital',
  'monolith',
  'waves',
  'grid',
  'diamond',
  'arch',
] as const;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface GenerateBookMetadataRequest {
  title?: string;
  author?: string;
  category?: string;
  fileName?: string;
  pages?: number;
  year?: string;
  publisher?: string;
  notes?: string;
  pdfBase64?: string;
  coverImageBase64?: string;
  coverImageMimeType?: string;
}

interface GeneratedBookMetadata {
  title: string;
  shortTitle: string;
  subtitle: string;
  author: string;
  publisher: string;
  year: string;
  pages: number;
  category: (typeof BOOK_CATEGORIES)[number];
  tagline: string;
  synopsis: string;
  highlights: string[];
  chapters: string[];
  paletteId: (typeof PALETTE_IDS)[number];
  coverPattern: (typeof COVER_PATTERNS)[number];
}

const BOOK_METADATA_SCHEMA = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      description: 'Titre complet propre et soigné en français.',
    },
    shortTitle: {
      type: 'string',
      description:
        'Version courte du titre (34 caractères maximum) idéale pour la carte et le dos du livre 3D.',
    },
    subtitle: {
      type: 'string',
      description: 'Sous-titre éditorial clair et élégant en français.',
    },
    author: {
      type: 'string',
      description: 'Nom complet de l’auteur.',
    },
    publisher: {
      type: 'string',
      description: 'Maison d’édition d’origine si connue, sinon "Kinétik Éditions".',
    },
    year: {
      type: 'string',
      description: 'Année de publication sur 4 chiffres.',
    },
    pages: {
      type: 'integer',
      description: 'Nombre de pages réaliste de l’ouvrage.',
    },
    category: {
      type: 'string',
      enum: [...BOOK_CATEGORIES],
      description: 'Catégorie la plus pertinente du catalogue.',
    },
    tagline: {
      type: 'string',
      description: 'Accroche percutante d’une seule phrase (80 à 140 caractères).',
    },
    synopsis: {
      type: 'string',
      description: 'Synopsis éditorial fluide et convaincant de 3 à 4 phrases en français.',
    },
    highlights: {
      type: 'array',
      items: { type: 'string' },
      description: 'Exactement 4 points clés concrets et inspirants.',
    },
    chapters: {
      type: 'array',
      items: { type: 'string' },
      description: '6 chapitres ou parties structurées représentant le sommaire du livre.',
    },
    paletteId: {
      type: 'string',
      enum: [...PALETTE_IDS],
      description: 'Palette chromatique harmonieuse pour la couverture 3D animée.',
    },
    coverPattern: {
      type: 'string',
      enum: [...COVER_PATTERNS],
      description: 'Motif géométrique animé adapté à l’univers du livre.',
    },
  },
  required: [
    'title',
    'shortTitle',
    'subtitle',
    'author',
    'publisher',
    'year',
    'pages',
    'category',
    'tagline',
    'synopsis',
    'highlights',
    'chapters',
    'paletteId',
    'coverPattern',
  ],
};

function sanitizeString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback;
}

function sanitizeStringList(value: unknown, maxItems: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean)
    .slice(0, maxItems);
}

function pickFromEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T
): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function extractApiErrorInfo(err: unknown): { status: number; message: string } {
  const errorObj = err as { status?: number; code?: number; message?: string };
  const rawMessage = typeof errorObj?.message === 'string' ? errorObj.message : '';
  const status =
    typeof errorObj?.status === 'number'
      ? errorObj.status
      : typeof errorObj?.code === 'number'
      ? errorObj.code
      : 500;

  if (
    status === 401 ||
    status === 403 ||
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED')
  ) {
    return {
      status: 403,
      message:
        'La clé API Gemini est invalide ou non autorisée. Vérifiez-la dans le panneau Settings > Secrets.',
    };
  }

  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Quota de génération temporairement atteint. Réessayez dans un instant ou vérifiez votre clé dans Settings > Secrets.',
    };
  }

  if (status === 404 || rawMessage.includes('NOT_FOUND')) {
    return {
      status: 404,
      message: 'Le service de rédaction automatique est momentanément introuvable.',
    };
  }

  return {
    status: 502,
    message:
      'La rédaction automatique a échoué. Vérifiez les informations saisies et réessayez.',
  };
}

async function generateBookMetadataWithRetry(
  promptText: string,
  options?: {
    pdfBase64?: string;
    coverImageBase64?: string;
    coverImageMimeType?: string;
  }
): Promise<GeneratedBookMetadata> {
  const blocks: Array<
    | { type: 'image'; mime_type: string; data: string }
    | { type: 'document'; mime_type: string; data: string }
    | { type: 'text'; text: string }
  > = [];

  if (options?.coverImageBase64 && options?.coverImageMimeType) {
    blocks.push({
      type: 'image',
      mime_type: options.coverImageMimeType,
      data: options.coverImageBase64,
    });
  }

  if (options?.pdfBase64) {
    blocks.push({
      type: 'document',
      mime_type: 'application/pdf',
      data: options.pdfBase64,
    });
  }

  const input =
    blocks.length > 0
      ? [...blocks, { type: 'text' as const, text: promptText }]
      : promptText;

  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input,
        system_instruction:
          'Tu es directeur éditorial de Kinétik Éditions, une librairie numérique francophone haut de gamme. ' +
          'Rédige automatiquement toutes les informations éditoriales essentielles d’un livre en français soigné, précis, naturel et vendeur. ' +
          'Si une image de couverture est jointe, lis et prends impérativement en compte le texte, le style graphique, le titre exact, l’auteur, le sous-titre, l’éditeur et les couleurs dominantes visibles sur la couverture. ' +
          'Si un document PDF est joint, appuie-toi directement sur son contenu réel (titre, auteur, éditeur, année, nombre de pages, sommaire, thèmes). ' +
          'N’utilise ni markdown, ni puces, ni émojis, ni clichés commerciaux excessifs. ' +
          'Choisis aussi la palette chromatique (paletteId) la plus proche des couleurs dominantes de la couverture réelle (ou du ton de l’ouvrage) et un motif géométrique (coverPattern) adapté.',
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: BOOK_METADATA_SCHEMA,
        },
        store: false,
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        throw new Error('Réponse vide du modèle.');
      }

      const parsed = JSON.parse(rawJson) as Record<string, unknown>;
      const title = sanitizeString(parsed.title);
      const author = sanitizeString(parsed.author);

      if (!title) {
        throw new Error('Titre manquant dans la réponse générée.');
      }

      const shortTitleCandidate = sanitizeString(parsed.shortTitle, title);
      const shortTitle =
        shortTitleCandidate.length > 36
          ? `${shortTitleCandidate.slice(0, 33).trim()}…`
          : shortTitleCandidate;

      const pagesNum = Math.min(
        2000,
        Math.max(1, Math.round(Number(parsed.pages) || 180))
      );

      const yearRaw = sanitizeString(parsed.year);
      const year = /^\d{4}$/.test(yearRaw)
        ? yearRaw
        : String(new Date().getFullYear());

      return {
        title,
        shortTitle,
        subtitle: sanitizeString(parsed.subtitle),
        author: author || 'Auteur inconnu',
        publisher: sanitizeString(parsed.publisher, 'Kinétik Éditions'),
        year,
        pages: pagesNum,
        category: pickFromEnum(
          parsed.category,
          BOOK_CATEGORIES,
          'Mental & Réussite'
        ),
        tagline: sanitizeString(parsed.tagline),
        synopsis: sanitizeString(parsed.synopsis),
        highlights: sanitizeStringList(parsed.highlights, 6),
        chapters: sanitizeStringList(parsed.chapters, 10),
        paletteId: pickFromEnum(parsed.paletteId, PALETTE_IDS, 'obsidienne-or'),
        coverPattern: pickFromEnum(parsed.coverPattern, COVER_PATTERNS, 'orbital'),
      };
    } catch (error) {
      lastError = error;
      const { status } = extractApiErrorInfo(error);
      if (attempt === 0 && status >= 500) {
        await new Promise((resolve) => setTimeout(resolve, 600));
        continue;
      }
      throw error;
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.post('/api/generate-book-metadata', async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          'La clé API Gemini n’est pas configurée sur le serveur. Vérifiez le panneau Settings > Secrets.',
      });
      return;
    }

    const body = (req.body ?? {}) as GenerateBookMetadataRequest;
    const title = sanitizeString(body.title);
    const author = sanitizeString(body.author);
    const category = sanitizeString(body.category);
    const fileName = sanitizeString(body.fileName);
    const publisher = sanitizeString(body.publisher);
    const year = sanitizeString(body.year);
    const notes = sanitizeString(body.notes);
    const pages =
      typeof body.pages === 'number' && Number.isFinite(body.pages) && body.pages > 0
        ? Math.round(body.pages)
        : undefined;
    const pdfBase64 =
      typeof body.pdfBase64 === 'string' && body.pdfBase64.length > 0
        ? body.pdfBase64
        : undefined;
    const rawCoverBase64 =
      typeof body.coverImageBase64 === 'string' && body.coverImageBase64.length > 0
        ? body.coverImageBase64
        : undefined;
    const allowedImageTypes = new Set([
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
    ]);
    const coverImageMimeType =
      typeof body.coverImageMimeType === 'string' &&
      allowedImageTypes.has(body.coverImageMimeType)
        ? body.coverImageMimeType
        : undefined;
    const coverImageBase64 =
      rawCoverBase64 && coverImageMimeType ? rawCoverBase64 : undefined;

    if (!title && !author && !fileName && !notes && !pdfBase64 && !coverImageBase64) {
      res.status(400).json({
        error:
          'Importez une couverture, un PDF ou saisissez un titre ou un auteur pour rédiger la fiche automatiquement.',
      });
      return;
    }

    if (pdfBase64 && pdfBase64.length > 7_500_000) {
      res.status(413).json({
        error: 'Le fichier PDF transmis est trop volumineux pour une analyse directe.',
      });
      return;
    }

    if (coverImageBase64 && coverImageBase64.length > 5_500_000) {
      res.status(413).json({
        error: 'L’image de couverture est trop volumineuse pour une analyse directe.',
      });
      return;
    }

    const contextLines = [
      title ? `Titre indiqué : ${title}` : '',
      author ? `Auteur indiqué : ${author}` : '',
      category ? `Catégorie pressentie : ${category}` : '',
      fileName ? `Nom du fichier PDF : ${fileName}` : '',
      publisher ? `Éditeur indiqué : ${publisher}` : '',
      year ? `Année indiquée : ${year}` : '',
      pages ? `Nombre de pages détecté : ${pages}` : '',
      notes ? `Indications complémentaires : ${notes}` : '',
      coverImageBase64 ? 'Couverture du livre jointe en image : analyse-la attentivement.' : '',
    ].filter(Boolean);

    const promptText =
      'Rédige la fiche éditoriale complète de cet ouvrage pour notre catalogue.\n' +
      'Respecte strictement le schéma JSON demandé.\n\n' +
      (contextLines.length > 0
        ? contextLines.join('\n')
        : 'Analyse la couverture et/ou le document PDF joint pour en extraire toutes les informations principales.');

    try {
      const metadata = await generateBookMetadataWithRetry(promptText, {
        pdfBase64,
        coverImageBase64,
        coverImageMimeType,
      });
      res.json(metadata);
    } catch (error) {
      const { status, message } = extractApiErrorInfo(error);
      res.status(status).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (req: Request, res: Response) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({ error: 'Route introuvable.' });
          return;
        }
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Serveur Kinétik Éditions actif sur http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Impossible de démarrer le serveur :', err);
  process.exit(1);
});
