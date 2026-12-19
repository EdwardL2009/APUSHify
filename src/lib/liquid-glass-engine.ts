// Physics-based Apple Liquid Glass SVG displacement & chromatic/specular engine
// Combines Snell's Law convex-squircle bezel refraction (winaviation / archisvaze)
// with RGB chromatic dispersion (nikdelvin/liquid-glass).

export interface LiquidGlassFilterParams {
  width: number;
  height: number;
  radius: number;
  bezelWidth?: number;
  glassThickness?: number;
  ior?: number;
  refractionScale?: number;
  blurAmount?: number;
  specularOpacity?: number;
  specularSaturation?: number;
  chromaticAberration?: number;
}

export interface GeneratedFilterAssets {
  dispUrl: string;
  specUrl: string;
  scaleR: number;
  scaleG: number;
  scaleB: number;
  width: number;
  height: number;
  blurAmount: number;
  specularOpacity: number;
  specularSaturation: number;
}

const assetCache = new Map<string, GeneratedFilterAssets>();

const convexSquircle = (x: number): number =>
  Math.pow(1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 4), 0.25);

function calculateRefractionProfile(
  glassThickness: number,
  bezelWidth: number,
  ior: number,
  samples = 128
): Float64Array {
  const eta = 1 / ior;
  const refract = (nx: number, ny: number): [number, number] | null => {
    const dot = ny;
    const k = 1 - eta * eta * (1 - dot * dot);
    if (k < 0) return null;
    const sq = Math.sqrt(k);
    return [-(eta * dot + sq) * nx, eta - (eta * dot + sq) * ny];
  };

  const profile = new Float64Array(samples);
  for (let i = 0; i < samples; i++) {
    const x = i / samples;
    const y = convexSquircle(x);
    const dx = x < 1 ? 0.0002 : -0.0002;
    const y2 = convexSquircle(Math.max(0, Math.min(1, x + dx)));
    const deriv = (y2 - y) / dx;
    const mag = Math.sqrt(deriv * deriv + 1);
    const ref = refract(-deriv / mag, -1 / mag);
    if (!ref || Math.abs(ref[1]) < 1e-4) {
      profile[i] = 0;
      continue;
    }
    profile[i] = ref[0] * ((y * bezelWidth + glassThickness) / ref[1]);
  }
  return profile;
}

function generateDisplacementMap(
  w: number,
  h: number,
  radius: number,
  bezelWidth: number,
  profile: Float64Array,
  maxDisp: number
): string {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = 128;
    d[i + 1] = 128;
    d[i + 2] = 0;
    d[i + 3] = 255;
  }

  const r = radius;
  const rSq = r * r;
  const r1Sq = (r + 1) * (r + 1);
  const rBSq = Math.max(r - bezelWidth, 0) ** 2;
  const wB = w - r * 2;
  const hB = h - r * 2;
  const S = profile.length;

  for (let y1 = 0; y1 < h; y1++) {
    for (let x1 = 0; x1 < w; x1++) {
      const x = x1 < r ? x1 - r : x1 >= w - r ? x1 - r - wB : 0;
      const y = y1 < r ? y1 - r : y1 >= h - r ? y1 - r - hB : 0;
      const dSq = x * x + y * y;
      if (dSq > r1Sq || dSq < rBSq) continue;

      const dist = Math.sqrt(dSq);
      if (dist === 0) continue;
      const fromSide = r - dist;
      const op =
        dSq < rSq
          ? 1
          : 1 - (dist - Math.sqrt(rSq)) / (Math.sqrt(r1Sq) - Math.sqrt(rSq));
      if (op <= 0) continue;

      const cos = x / dist;
      const sin = y / dist;
      const bi = Math.min(Math.max(0, ((fromSide / bezelWidth) * S) | 0), S - 1);
      const disp = profile[bi] || 0;
      const dX = (-cos * disp) / maxDisp;
      const dY = (-sin * disp) / maxDisp;
      const idx = (y1 * w + x1) * 4;
      d[idx] = Math.min(255, Math.max(0, (128 + dX * 127 * op + 0.5) | 0));
      d[idx + 1] = Math.min(255, Math.max(0, (128 + dY * 127 * op + 0.5) | 0));
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

function generateSpecularMap(
  w: number,
  h: number,
  radius: number,
  angle = Math.PI / 3
): string {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(w, h);
  const d = img.data;
  d.fill(0);

  const r = radius;
  const specularThickness = 2.2;
  const rSq = r * r;
  const r1Sq = (r + 1) * (r + 1);
  const rBSq = Math.max(r - specularThickness, 0) ** 2;
  const wB = w - r * 2;
  const hB = h - r * 2;
  const sv = [Math.cos(angle), Math.sin(angle)];

  for (let y1 = 0; y1 < h; y1++) {
    for (let x1 = 0; x1 < w; x1++) {
      const x = x1 < r ? x1 - r : x1 >= w - r ? x1 - r - wB : 0;
      const y = y1 < r ? y1 - r : y1 >= h - r ? y1 - r - hB : 0;
      const dSq = x * x + y * y;
      if (dSq > r1Sq || dSq < rBSq) continue;

      const dist = Math.sqrt(dSq);
      if (dist === 0) continue;
      const fromSide = r - dist;
      const op =
        dSq < rSq
          ? 1
          : 1 - (dist - Math.sqrt(rSq)) / (Math.sqrt(r1Sq) - Math.sqrt(rSq));
      if (op <= 0) continue;

      const cos = x / dist;
      const sin = -y / dist;
      const dot = Math.abs(cos * sv[0] + sin * sv[1]);
      const edgeRatio = Math.max(0, Math.min(1, fromSide / specularThickness));
      const edge = Math.sqrt(Math.max(0, 1 - (1 - edgeRatio) ** 2));
      const coeff = dot * edge;
      const col = Math.min(255, (255 * coeff) | 0);
      const alpha = Math.min(255, (col * coeff * op) | 0);
      const idx = (y1 * w + x1) * 4;
      d[idx] = col;
      d[idx + 1] = col;
      d[idx + 2] = col;
      d[idx + 3] = alpha;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

export function isChromiumEngine(): boolean {
  if (typeof navigator === 'undefined') return false;
  const uad = (navigator as any).userAgentData;
  if (
    uad?.brands?.some((b: { brand: string }) =>
      /Chromium|Google Chrome|Microsoft Edge/.test(b.brand)
    )
  ) {
    return true;
  }
  return /\bChrome\/|\bChromium\/|\bEdg\//.test(navigator.userAgent);
}

export function getLiquidGlassAssets(
  params: LiquidGlassFilterParams
): GeneratedFilterAssets | null {
  if (typeof document === 'undefined') return null;

  const w = Math.max(24, Math.round(params.width / 2) * 2);
  const h = Math.max(24, Math.round(params.height / 2) * 2);
  const radius = Math.floor(Math.min(params.radius, w / 2, h / 2));
  const bezelWidth = Math.max(
    4,
    Math.min(params.bezelWidth ?? 26, radius, Math.min(w, h) / 2 - 1)
  );
  const glassThickness = params.glassThickness ?? 96;
  const ior = params.ior ?? 1.65;
  const refractionScale = params.refractionScale ?? 1.4;
  const blurAmount = params.blurAmount ?? 0.5;
  const specularOpacity = params.specularOpacity ?? 0.75;
  const specularSaturation = params.specularSaturation ?? 2.0;
  const chromaticAberration = params.chromaticAberration ?? 6;

  const cacheKey = `${w}x${h}:${radius}:${bezelWidth}:${glassThickness}:${ior}:${refractionScale}:${blurAmount}:${specularOpacity}:${chromaticAberration}`;
  const cached = assetCache.get(cacheKey);
  if (cached) return cached;

  const profile = calculateRefractionProfile(glassThickness, bezelWidth, ior, 128);
  const maxDisp = Math.max(...Array.from(profile).map(Math.abs)) || 1;
  const dispUrl = generateDisplacementMap(w, h, radius, bezelWidth, profile, maxDisp);
  const specUrl = generateSpecularMap(w, h, radius);

  const baseScale = maxDisp * refractionScale;
  const assets: GeneratedFilterAssets = {
    dispUrl,
    specUrl,
    scaleR: Number((baseScale + chromaticAberration * 2).toFixed(2)),
    scaleG: Number((baseScale + chromaticAberration).toFixed(2)),
    scaleB: Number(baseScale.toFixed(2)),
    width: w,
    height: h,
    blurAmount,
    specularOpacity,
    specularSaturation,
  };

  if (assetCache.size > 80) {
    const oldest = assetCache.keys().next().value;
    if (oldest) assetCache.delete(oldest);
  }
  assetCache.set(cacheKey, assets);
  return assets;
}
