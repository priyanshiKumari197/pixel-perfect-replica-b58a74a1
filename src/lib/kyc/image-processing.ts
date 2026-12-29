import type { ImageQuality } from "./types";

export interface GrayImage {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export function toGray(rgba: Uint8ClampedArray, width: number, height: number): GrayImage {
  const data = new Uint8ClampedArray(width * height);
  for (let i = 0; i < data.length; i++) {
    const p = i * 4;
    data[i] = 0.299 * (rgba[p] ?? 0) + 0.587 * (rgba[p + 1] ?? 0) + 0.114 * (rgba[p + 2] ?? 0);
  }
  return { data, width, height };
}

function percentile(histogram: number[], total: number, share: number): number {
  let seen = 0;
  for (let level = 0; level < 256; level++) {
    seen += histogram[level] ?? 0;
    if (seen >= total * share) return level;
  }
  return 255;
}

/** Spreads the tones between the 1st and 99th percentile across the full range. */
export function stretchContrast(image: GrayImage): { image: GrayImage; contrast: number } {
  const histogram = new Array<number>(256).fill(0);
  for (const value of image.data) histogram[value] = (histogram[value] ?? 0) + 1;
  const low = percentile(histogram, image.data.length, 0.01);
  const high = percentile(histogram, image.data.length, 0.99);
  const scale = 255 / Math.max(1, high - low);
  return { image: { ...image, data: image.data.map((v) => (v - low) * scale) }, contrast: high - low };
}

/** Variance of the Laplacian: low when edges are soft. */
export function measureSharpness({ data, width, height }: GrayImage): number {
  let sum = 0;
  let squares = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y += 2) {
    for (let x = 1; x < width - 1; x += 2) {
      const i = y * width + x;
      const edge = 4 * (data[i] ?? 0) - (data[i - 1] ?? 0) - (data[i + 1] ?? 0) - (data[i - width] ?? 0) - (data[i + width] ?? 0);
      sum += edge;
      squares += edge * edge;
      count++;
    }
  }
  return count ? squares / count - (sum / count) ** 2 : 0;
}

/** Black text on white, judged against each pixel's surroundings, so uneven light matters less. */
export function adaptiveThreshold({ data, width, height }: GrayImage, radius = 18, offset = 12): GrayImage {
  const integral = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += data[y * width + x] ?? 0;
      integral[(y + 1) * (width + 1) + x + 1] = (integral[y * (width + 1) + x + 1] ?? 0) + row;
    }
  }
  const out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height, y + radius + 1);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width, x + radius + 1);
      const at = (yy: number, xx: number) => integral[yy * (width + 1) + xx] ?? 0;
      const mean = (at(y1, x1) - at(y0, x1) - at(y1, x0) + at(y0, x0)) / ((y1 - y0) * (x1 - x0));
      out[y * width + x] = (data[y * width + x] ?? 0) < mean - offset ? 0 : 255;
    }
  }
  return { data: out, width, height };
}

/**
 * Finds the tilt of the text, in degrees. When lines of text are level, dark pixels gather in
 * distinct rows, so the row totals vary most at the right angle.
 */
export function estimateTilt(binary: GrayImage, limit = 8): number {
  const points: [number, number][] = [];
  const { data, width, height } = binary;
  for (let y = 0; y < height; y += 2) for (let x = 0; x < width; x += 2) if (data[y * width + x] === 0) points.push([x - width / 2, y]);
  if (points.length < 200) return 0;
  const score = (degrees: number) => {
    const slope = Math.tan((degrees * Math.PI) / 180);
    const rows = new Float64Array(height * 2);
    for (const [x, y] of points) {
      const row = Math.round(y - x * slope + height / 2);
      if (row >= 0 && row < rows.length) rows[row] = (rows[row] ?? 0) + 1;
    }
    let total = 0;
    for (let i = 1; i < rows.length; i++) total += ((rows[i] ?? 0) - (rows[i - 1] ?? 0)) ** 2;
    return total;
  };
  let best = 0;
  let bestScore = score(0) * 1.05;
  for (let angle = -limit; angle <= limit; angle += 0.4) {
    const value = score(angle);
    if (value > bestScore) [best, bestScore] = [angle, value];
  }
  return Math.round(best * 10) / 10;
}

export function describeQuality(source: { width: number; height: number }, gray: GrayImage, contrast: number, rotation: number): ImageQuality {
  return { width: source.width, height: source.height, sharpness: Math.round(measureSharpness(gray)), contrast, rotation };
}
