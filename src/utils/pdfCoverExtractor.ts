import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfExtractionResult {
  pageCount: number;
  coverFile: File | null;
}

const TARGET_COVER_WIDTH = 640;
const MAX_COVER_HEIGHT = 1000;

export async function extractPdfCoverAndInfo(
  file: File
): Promise<PdfExtractionResult | null> {
  let loadingTask: ReturnType<typeof pdfjsLib.getDocument> | null = null;

  try {
    const arrayBuffer = await file.arrayBuffer();
    loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
    const pdf = await loadingTask.promise;
    const pageCount = pdf.numPages;

    let coverFile: File | null = null;

    if (pageCount >= 1) {
      const page = await pdf.getPage(1);
      const baseViewport = page.getViewport({ scale: 1 });

      const scaleByWidth = TARGET_COVER_WIDTH / baseViewport.width;
      const scaleByHeight = MAX_COVER_HEIGHT / baseViewport.height;
      const scale = Math.min(2.5, Math.max(0.5, Math.min(scaleByWidth, scaleByHeight)));

      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));

      const context = canvas.getContext('2d');
      if (context) {
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({
          canvas,
          canvasContext: context,
          viewport,
        }).promise;

        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/jpeg', 0.86)
        );

        if (blob && blob.size > 0) {
          const baseName = file.name.replace(/\.pdf$/i, '').slice(0, 48) || 'couverture';
          coverFile = new File([blob], `${baseName}-cover.jpg`, {
            type: 'image/jpeg',
          });
        }
      }
      page.cleanup();
    }

    await pdf.destroy();
    return { pageCount, coverFile };
  } catch {
    if (loadingTask) {
      try {
        await loadingTask.destroy();
      } catch {
        // Ignore cleanup failure
      }
    }
    return null;
  }
}
