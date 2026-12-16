// SVG markup -> canvas -> image file, all in the page. Data URLs need no extra CSP allowance (img-src data:).

/** Draws an SVG document onto a new canvas `width` pixels wide. `background` null keeps transparency. */
export async function svgToCanvas(svg, width, background = null) {
  const [, w, h] = svg.match(/viewBox="[\d.-]+ [\d.-]+ ([\d.]+) ([\d.]+)"/).map(Number);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width);
  canvas.height = Math.round((width * h) / w);
  // Firefox will not draw an SVG that has no size of its own.
  const root = svg.slice(0, svg.indexOf('>'));
  const sized = / width="/.test(root) ? svg : svg.replace('<svg ', `<svg width="${canvas.width}" height="${canvas.height}" `);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sized)}`;
  await image.decode();
  const ctx = canvas.getContext('2d');
  const paint = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  };
  paint();
  if (svg.includes('<image ')) {
    // Safari can report an SVG as ready before the picture inside it is: give it a moment, then draw again.
    await new Promise((done) => setTimeout(done, 80));
    paint();
  }
  return canvas;
}

export const canvasToBlob = (canvas, type = 'image/png', quality) =>
  new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not draw the image'))), type, quality));

const LOGO_PIXELS = 320;

/** Reads a picture the visitor chose as a small PNG data URL. The file never leaves the page. */
export async function pictureToLogo(file) {
  const source = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.src = source;
  await image.decode();
  const w = image.naturalWidth || LOGO_PIXELS;
  const h = image.naturalHeight || LOGO_PIXELS;
  const scale = LOGO_PIXELS / Math.max(w, h);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = LOGO_PIXELS;
  canvas.getContext('2d').drawImage(image, (LOGO_PIXELS - w * scale) / 2, (LOGO_PIXELS - h * scale) / 2, w * scale, h * scale);
  return canvas.toDataURL('image/png');
}
