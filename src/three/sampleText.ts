/**
 * Render text to an offscreen canvas and sample opaque pixels into a set of
 * 3D target positions. Particles will fly to these to "build" the name.
 */
export function sampleText(
  text: string,
  count: number,
  opts: { width?: number; height?: number; font?: string } = {}
): Float32Array {
  const width = opts.width ?? 1024;
  const height = opts.height ?? 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = opts.font ?? `600 168px 'Fraunces', Georgia, serif`;
  ctx.fillText(text, width / 2, height / 2 + 6);

  const data = ctx.getImageData(0, 0, width, height).data;
  const pts: number[] = [];
  const step = 3; // sampling density
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      // The canvas is opaque black with white glyphs, so the RED channel is
      // the glyph mask (alpha is 255 everywhere and would match every pixel).
      const lum = data[(y * width + x) * 4];
      if (lum > 128) {
        // Map into world space, centered. Aspect ~ width/height, preserved.
        // Scaled down from 10x2.5: at the hero camera distance the wider
        // mapping spanned the full viewport, so the name read as a foreground
        // object competing with the headline rather than sitting behind it.
        const px = (x / width - 0.5) * 7.2;
        const py = -(y / height - 0.5) * 1.8;
        const pz = (Math.random() - 0.5) * 0.25;
        pts.push(px, py, pz);
      }
    }
  }

  // Resample (repeat/trim) to exactly `count` targets.
  const out = new Float32Array(count * 3);
  const total = pts.length / 3;

  // Guard: if nothing was sampled (blocked canvas readback, zero-width glyphs),
  // `i % 0` is NaN and would poison every vertex — the field would vanish.
  // Fall back to a small ring so the scene still renders.
  if (total === 0) {
    for (let i = 0; i < count; i++) {
      const t = (i / count) * Math.PI * 2;
      out[i * 3 + 0] = Math.cos(t) * 3;
      out[i * 3 + 1] = Math.sin(t) * 0.8;
      out[i * 3 + 2] = 0;
    }
    return out;
  }

  for (let i = 0; i < count; i++) {
    const src = (i % total) * 3;
    out[i * 3 + 0] = pts[src] + (Math.random() - 0.5) * 0.03;
    out[i * 3 + 1] = pts[src + 1] + (Math.random() - 0.5) * 0.03;
    out[i * 3 + 2] = pts[src + 2];
  }
  return out;
}

/** A fibonacci-sphere point cloud — the "impossible structure" pre-name state. */
export function sphereField(count: number, radius: number): Float32Array {
  const out = new Float32Array(count * 3);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const theta = golden * i;
    out[i * 3 + 0] = Math.cos(theta) * r * radius;
    out[i * 3 + 1] = y * radius;
    out[i * 3 + 2] = Math.sin(theta) * r * radius;
  }
  return out;
}

/** A wide, drifting galaxy plane — the dissolve/contact end state. */
export function scatterField(count: number, spread: number): Float32Array {
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const t = Math.random() * Math.PI * 2;
    const rad = Math.pow(Math.random(), 0.5) * spread;
    out[i * 3 + 0] = Math.cos(t) * rad;
    out[i * 3 + 1] = (Math.random() - 0.5) * spread * 0.4;
    out[i * 3 + 2] = Math.sin(t) * rad;
  }
  return out;
}
