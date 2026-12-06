// The "Scans perfectly" check: reads our own finished code or poster back with the browser's built-in QR reader
// (BarcodeDetector) before download. It never touches the camera. Where it is missing (Firefox, most Safari)
// createDetector() returns null and the check falls back to a colour-contrast check.

let cached;

/** @returns {Promise<{detect: (source: ImageBitmapSource) => Promise<{rawValue: string, format: string}[]>} | null>} */
export function createDetector() {
  cached ??= (async () => {
    if (!('BarcodeDetector' in globalThis)) return null;
    try {
      const supported = await globalThis.BarcodeDetector.getSupportedFormats();
      if (!supported.includes('qr_code')) return null;
      return new globalThis.BarcodeDetector({ formats: ['qr_code'] });
    } catch {
      return null;
    }
  })();
  return cached;
}

/** Reads the first QR code in an image Blob, or null when none is found. */
export async function detectInImage(detector, blob) {
  const bitmap = await createImageBitmap(blob);
  try {
    const [first] = await detector.detect(bitmap);
    return first ?? null;
  } finally {
    bitmap.close?.();
  }
}
