export const READING_WIDTH = 1700;

/** An error whose message is safe to show. */
export class DocumentError extends Error {}

export function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new DocumentError("This browser can't process images. Try another browser.");
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  return { canvas, context };
}

/** Draws the first page. Browser-only. */
export async function renderPdf(file: Blob) {
  const [pdfjs, worker] = await Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url")]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const page = await (await task.promise).getPage(1);
    const viewport = page.getViewport({ scale: (READING_WIDTH * 1.15) / page.getViewport({ scale: 1 }).width });
    const { canvas, context } = makeCanvas(viewport.width, viewport.height);
    await page.render({ canvas, canvasContext: context, viewport }).promise;
    return canvas;
  } catch {
    throw new DocumentError("This PDF can't be opened. It may be damaged or locked with a password.");
  } finally {
    await task.destroy();
  }
}
