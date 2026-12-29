/**
 * Browser-only: reads a document with Tesseract. The image stays on this device while it is read.
 * Load it with a dynamic import, because the text reader and PDF renderer are large.
 */
import { extractFields } from "./extract-fields";
import { checkFile } from "./file-rules";
import { adaptiveThreshold, describeQuality, estimateTilt, stretchContrast, toGray, type GrayImage } from "./image-processing";
import { FIELD_KEYS } from "./labels";
import { findRestrictedIdentity, RESTRICTED_MESSAGE } from "./restricted";
import { DocumentError, makeCanvas, READING_WIDTH, renderPdf } from "./render-pdf";
import type { OcrAnalysis, OcrLine, OcrProgress } from "./types";

async function renderImage(file: Blob) {
  try {
    const bitmap = await createImageBitmap(file);
    const { canvas, context } = makeCanvas(bitmap.width, bitmap.height);
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    return canvas;
  } catch {
    throw new DocumentError("This image can't be opened. The file may be damaged.");
  }
}

function resize(source: HTMLCanvasElement, width: number) {
  const { canvas, context } = makeCanvas(width, (source.height * width) / source.width);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return { canvas, context };
}

function rotate(source: HTMLCanvasElement, degrees: number) {
  const { canvas, context } = makeCanvas(source.width, source.height);
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate((-degrees * Math.PI) / 180);
  context.drawImage(source, -source.width / 2, -source.height / 2);
  return canvas;
}

const readGray = (canvas: HTMLCanvasElement) => {
  const context = canvas.getContext("2d");
  if (!context) throw new DocumentError("This browser can't process images. Try another browser.");
  return toGray(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
};

function toCanvas(image: GrayImage) {
  const { canvas, context } = makeCanvas(image.width, image.height);
  const pixels = context.createImageData(image.width, image.height);
  image.data.forEach((value, i) => pixels.data.set([value, value, value, 255], i * 4));
  context.putImageData(pixels, 0, 0);
  return canvas;
}

function prepare(source: HTMLCanvasElement) {
  const small = stretchContrast(readGray(resize(source, 800).canvas)).image;
  const tilt = estimateTilt(adaptiveThreshold(small));
  const sized = resize(source, READING_WIDTH).canvas;
  const { image, contrast } = stretchContrast(readGray(Math.abs(tilt) >= 0.8 ? rotate(sized, tilt) : sized));
  return { image, quality: describeQuality(source, small, contrast, tilt) };
}

export async function runOcr(file: Blob, onProgress: (progress: OcrProgress) => void): Promise<OcrAnalysis> {
  onProgress({ stage: "checking", percent: 5 });
  const checked = await checkFile(file);
  if ("error" in checked) throw new DocumentError(checked.error);

  onProgress({ stage: "preparing", percent: 15 });
  const source = checked.type === "application/pdf" ? await renderPdf(file) : await renderImage(file);
  if (Math.min(source.width, source.height) < 200) throw new DocumentError("This image is too small to read. Use one at least 600 pixels wide.");
  const { image, quality } = prepare(source);

  onProgress({ stage: "reading", percent: 30 });
  const { createWorker, PSM } = await import("tesseract.js");
  let worker: Awaited<ReturnType<typeof createWorker>>;
  try {
    worker = await createWorker("eng", undefined, {
      logger: (event) => {
        if (event.status === "recognizing text") onProgress({ stage: "reading", percent: 40 + Math.round(event.progress * 45) });
      },
    });
  } catch {
    throw new DocumentError("The text reader couldn't load. Check your connection and try again.");
  }

  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO });
    const read = async (picture: GrayImage) => {
      const { data } = await worker.recognize(toCanvas(picture), {}, { text: true, blocks: true });
      const lines: OcrLine[] = (data.blocks ?? [])
        .flatMap((block) => block.paragraphs)
        .flatMap((paragraph) => paragraph.lines)
        .map((line) => ({ text: line.text.trim(), confidence: line.confidence }))
        .filter((line) => line.text.length > 0);
      return { confidence: data.confidence, fields: extractFields(lines), rawText: data.text.trim().slice(0, 8000) };
    };
    const countRead = (result: Awaited<ReturnType<typeof read>>) => FIELD_KEYS.filter((key) => result.fields[key].value !== null).length;

    let result = await read(image);
    if (countRead(result) < FIELD_KEYS.length) {
      // Second try in pure black and white, which helps with shadows and faint print.
      const retry = await read(adaptiveThreshold(image));
      if (countRead(retry) > countRead(result)) result = retry;
    }
    onProgress({ stage: "extracting", percent: 92 });
    if (findRestrictedIdentity(result.rawText)) throw new DocumentError(RESTRICTED_MESSAGE);
    return { ...result, confidence: Math.round(result.confidence), quality };
  } finally {
    await worker.terminate();
  }
}
