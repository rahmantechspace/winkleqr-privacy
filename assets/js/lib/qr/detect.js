// Reading codes uses the browser's built-in BarcodeDetector (Shape Detection API). It runs on the device and
// needs no download. Where it is missing (Firefox, Safari on most versions) createDetector() returns null and
// the UI explains it instead of failing silently.

const WANTED_FORMATS = ['qr_code', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39'];

const DISPLAY_NAMES = {
  qr_code: 'QR code', ean_13: 'EAN-13', ean_8: 'EAN-8', upc_a: 'UPC-A', upc_e: 'UPC-E',
  code_128: 'Code 128', code_39: 'Code 39',
};

export const formatName = (format) => DISPLAY_NAMES[format] ?? 'Barcode';

let cached;

/** @returns {Promise<{detect: (source: ImageBitmapSource) => Promise<{rawValue: string, format: string}[]>} | null>} */
export function createDetector() {
  cached ??= (async () => {
    if (!('BarcodeDetector' in globalThis)) return null;
    try {
      const supported = await globalThis.BarcodeDetector.getSupportedFormats();
      const formats = WANTED_FORMATS.filter((f) => supported.includes(f));
      if (!formats.includes('qr_code')) return null;
      return new globalThis.BarcodeDetector({ formats });
    } catch {
      return null;
    }
  })();
  return cached;
}

/** Reads the first code in an image File/Blob, or null when none is found. */
export async function detectInImage(detector, blob) {
  const bitmap = await createImageBitmap(blob);
  try {
    const [first] = await detector.detect(bitmap);
    return first ?? null;
  } finally {
    bitmap.close?.();
  }
}
