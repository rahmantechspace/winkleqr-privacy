// A minimal PDF writer: one page holding one JPEG, centred and scaled to fit inside a margin. Enough for a
// print-ready poster without a PDF library. No DOM access, so it is unit tested in Node.

const encoder = new TextEncoder();

/**
 * @param {Uint8Array} jpeg baseline JPEG bytes (as from canvas.toBlob(..., 'image/jpeg'))
 * @param {number} pixelWidth image width in pixels
 * @param {number} pixelHeight image height in pixels
 * @param {{width: number, height: number}} page page size in points (1/72 inch)
 * @param {number} [margin] in points
 * @returns {Uint8Array} the PDF file
 */
export function jpegToPdf(jpeg, pixelWidth, pixelHeight, page, margin = 28) {
  const scale = Math.min((page.width - margin * 2) / pixelWidth, (page.height - margin * 2) / pixelHeight);
  const w = pixelWidth * scale;
  const h = pixelHeight * scale;
  const x = (page.width - w) / 2;
  const y = (page.height - h) / 2;
  const n = (v) => Number(v.toFixed(2));
  const content = `q ${n(w)} 0 0 ${n(h)} ${n(x)} ${n(y)} cm /Im0 Do Q`;

  const chunks = [];
  const offsets = [];
  let length = 0;
  const push = (part) => {
    const bytes = typeof part === 'string' ? encoder.encode(part) : part;
    chunks.push(bytes);
    length += bytes.length;
  };
  const object = (id, body, stream) => {
    offsets[id] = length;
    push(`${id} 0 obj\n${body}\n`);
    if (stream) {
      push('stream\n');
      push(stream);
      push('\nendstream\n');
    }
    push('endobj\n');
  };

  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(page.width)} ${n(page.height)}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`);
  object(4, `<< /Length ${encoder.encode(content).length} >>`, encoder.encode(content));
  object(5, `<< /Type /XObject /Subtype /Image /Width ${pixelWidth} /Height ${pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);

  const xref = length;
  push(`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`);
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const out = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}
