export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface UnitSpherePoint {
  x: number;
  y: number;
  z: number;
}

/**
 * Projects a geographic coordinate onto the unit sphere in screen space:
 * +x is screen-right (EAST), -y is screen-up (NORTH), +z points toward the viewer.
 * The longitude facing the viewer is `spinRad`.
 */
export function projectLatLonToUnitSphere(
  latDeg: number,
  lonDeg: number,
  spinRad: number,
  pitchRad = 0,
  tiltRad = 0,
): UnitSpherePoint {
  const latRad = (latDeg * Math.PI) / 180;
  const lonRad = (lonDeg * Math.PI) / 180;

  const cosLat = Math.cos(latRad);
  const x1 = cosLat * Math.sin(lonRad - spinRad);
  const y1 = -Math.sin(latRad);
  const z1 = cosLat * Math.cos(lonRad - spinRad);

  const cosP = Math.cos(pitchRad);
  const sinP = Math.sin(pitchRad);
  const y2 = y1 * cosP + z1 * sinP;
  const z2 = -y1 * sinP + z1 * cosP;

  const cosT = Math.cos(tiltRad);
  const sinT = Math.sin(tiltRad);

  return {
    x: x1 * cosT - y2 * sinT,
    y: x1 * sinT + y2 * cosT,
    z: z2,
  };
}

/**
 * Earth rotates west -> east (counterclockwise seen from above the North Pole).
 * Screen-right is EAST and `spinRad` is the longitude facing the viewer, so a prograde
 * spin must DECREASE `spinRad`: the surface then drifts left -> right on screen.
 */
export function spinEarthPrograde(spinRad: number, dtSec: number, radPerSec: number): number {
  return spinRad - dtSec * radPerSec;
}

export interface SphereRenderOptions {
  /** Radius in CSS pixels to draw onto target canvas */
  radius: number;
  /** Center position on target canvas */
  cx: number;
  cy: number;
  /** Axial tilt in radians (positive tilts North Pole to the right in screen space) */
  tiltRad: number;
  /** Earth spin angle in radians (longitude facing viewer front) */
  spinRad: number;
  /** Optional latitude pitch in radians (positive brings Northern Hemisphere toward viewer) */
  pitchRad?: number;
  /** Normalized 3D direction vector pointing FROM Earth TOWARD the Sun (screen space: +x right, +y down, +z toward viewer) */
  sunDir: Vec3;
  /** Cloud drift angle in radians */
  cloudOffsetRad: number;
  /** Render resolution of the sphere buffer */
  bufferSize?: number;
}

interface SphereLutEntry {
  pixelIndex: number;
  nx: number;
  ny: number;
  nz: number;
  fresnel: number;
  edgeAlpha: number;
}

/**
 * Studio-grade 3D Topographic Earth Renderer:
 * - Loads real NASA Blue Marble Topography + Bathymetry (1024x512 decoded),
 *   NASA Black Marble Night City Lights, and NASA SRTM Global Elevation Bump Map.
 * - Uses smooth bilinear texture sampling + true 3D elevation normal-bump shading
 *   so plateaus (Tibetan), mountain peaks (Himalayas/Andes), deserts (Sahara),
 *   oases (Nile), basins (Sichuan/Tarim/Amazon), and ocean trenches pop in crisp 3D!
 */
export class Earth3DRenderer {
  private texW = 512;
  private texH = 256;
  private dayTex: Uint8ClampedArray;
  private nightTex: Uint8ClampedArray;
  private oceanMask: Uint8Array;
  private bumpDu: Float32Array;
  private bumpDv: Float32Array;
  private cloudTex: Uint8Array;
  private lutCache = new Map<number, SphereLutEntry[]>();
  private scratchCanvas: HTMLCanvasElement;
  private scratchCtx: CanvasRenderingContext2D;
  private texturesLoaded = false;

  constructor() {
    this.scratchCanvas = document.createElement('canvas');
    const ctx = this.scratchCanvas.getContext('2d');
    if (!ctx) throw new Error('Failed to create 2D context for 3D Earth renderer');
    this.scratchCtx = ctx;

    // Instant lightweight procedural fallback while NASA high-res textures decode (~20ms)
    const fallback = this.buildFallbackTextures(512, 256);
    this.dayTex = fallback.dayTex;
    this.nightTex = fallback.nightTex;
    this.oceanMask = fallback.oceanMask;
    this.bumpDu = fallback.bumpDu;
    this.bumpDv = fallback.bumpDv;
    this.cloudTex = fallback.cloudTex;

    void this.loadHighResSatelliteTextures();
  }

  private loadImage(src: string): Promise<HTMLImageElement | null> {
    return new Promise((resolve) => {
      if (typeof Image === 'undefined') {
        resolve(null);
        return;
      }
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  private rasterizeToBuffer(img: HTMLImageElement, w: number, h: number): Uint8ClampedArray {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h).data;
  }

  private async loadHighResSatelliteTextures(): Promise<void> {
    if (this.texturesLoaded) return;

    const [dayImg, nightImg, topoImg] = await Promise.all([
      this.loadImage('./images/earth/earth_day.jpg'),
      this.loadImage('./images/earth/earth_night.jpg'),
      this.loadImage('./images/earth/earth_topo.jpg'),
    ]);

    if (!dayImg) return;

    const w = 1024;
    const h = 512;
    const dayData = this.rasterizeToBuffer(dayImg, w, h);
    const nightData = nightImg ? this.rasterizeToBuffer(nightImg, w, h) : new Uint8ClampedArray(w * h * 4);
    const topoData = topoImg ? this.rasterizeToBuffer(topoImg, w, h) : null;

    // Vivid color tuning + smart ocean mask detection from NASA Blue Marble Bathymetry
    const oceanMask = new Uint8Array(w * h);
    const elev = new Float32Array(w * h);

    for (let i = 0; i < w * h; i++) {
      const idx = i * 4;
      let r = dayData[idx]!;
      let g = dayData[idx + 1]!;
      let b = dayData[idx + 2]!;

      const topoVal = topoData ? topoData[idx]! / 255 : 0;
      // Ocean detection: strong blue dominance AND near-zero SRTM land elevation
      const isWater = b > r + 14 && b > g + 4 && topoVal < 0.035;
      oceanMask[i] = isWater ? 1 : 0;

      if (isWater) {
        // Enrich shallow coastal turquoise & deep sapphire ocean trenches!
        r = Math.min(255, Math.round(r * 0.92));
        g = Math.min(255, Math.round(g * 1.06 + 6));
        b = Math.min(255, Math.round(b * 1.15 + 14));
        // Subtle ocean floor relief from bathymetry brightness
        elev[i] = (b / 255) * 0.06;
      } else {
        // Gently boost saturation & landform clarity (deserts, oases, emerald basins, snowy plateaus!)
        const avg = (r + g + b) / 3;
        r = Math.min(255, Math.max(0, Math.round(avg + (r - avg) * 1.24 + 4)));
        g = Math.min(255, Math.max(0, Math.round(avg + (g - avg) * 1.26 + 5)));
        b = Math.min(255, Math.max(0, Math.round(avg + (b - avg) * 1.16)));

        // High mountain peaks (Himalayas, Andes, Tibetan ridges): crisp snowy ridge highlight
        if (topoVal > 0.56) {
          const snowMix = Math.min(0.65, (topoVal - 0.56) * 1.9);
          r = Math.round(r * (1 - snowMix) + 245 * snowMix);
          g = Math.round(g * (1 - snowMix) + 250 * snowMix);
          b = Math.round(b * (1 - snowMix) + 255 * snowMix);
        }
        elev[i] = topoVal;
      }

      dayData[idx] = r;
      dayData[idx + 1] = g;
      dayData[idx + 2] = b;
    }

    // Compute 3D elevation gradient bump map (Sobel derivative) for crisp mountain/plateau/basin relief!
    const bumpDu = new Float32Array(w * h);
    const bumpDv = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 0; x < w; x++) {
        const xm = (x - 1 + w) % w;
        const xp = (x + 1) % w;
        const du = elev[y * w + xp]! - elev[y * w + xm]!;
        const dv = elev[(y + 1) * w + x]! - elev[(y - 1) * w + x]!;
        bumpDu[y * w + x] = du * 3.8;
        bumpDv[y * w + x] = dv * 3.8;
      }
    }

    // Generate delicate wispy 1024x512 cloud layer so it enhances 3D realism without hiding landforms
    const cloudTex = this.buildWispyClouds(w, h);

    this.texW = w;
    this.texH = h;
    this.dayTex = dayData;
    this.nightTex = nightData;
    this.oceanMask = oceanMask;
    this.bumpDu = bumpDu;
    this.bumpDv = bumpDv;
    this.cloudTex = cloudTex;
    this.texturesLoaded = true;
  }

  private buildWispyClouds(w: number, h: number): Uint8Array {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);

    for (let i = 0; i < 85; i++) {
      const cx = (i * 173 + 29) % w;
      const cy = ((i * 89 + 34) % (h - 60)) + 30;
      const rx = 24 + ((i * 41) % 58);
      const ry = 5 + ((i * 13) % 14);
      const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, rx);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
      g.addColorStop(0.6, 'rgba(255, 255, 255, 0.12)');
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(((i % 7) - 3) * 0.08);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const raw = ctx.getImageData(0, 0, w, h).data;
    const out = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      out[i] = raw[i * 4 + 3]!;
    }
    return out;
  }

  private buildFallbackTextures(w: number, h: number) {
    const dayCanvas = document.createElement('canvas');
    dayCanvas.width = w;
    dayCanvas.height = h;
    const dctx = dayCanvas.getContext('2d')!;
    const grad = dctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0c4a6e');
    grad.addColorStop(0.5, '#0284c7');
    grad.addColorStop(1, '#0c4a6e');
    dctx.fillStyle = grad;
    dctx.fillRect(0, 0, w, h);

    const dayTex = dctx.getImageData(0, 0, w, h).data;
    const nightTex = new Uint8ClampedArray(w * h * 4);
    const oceanMask = new Uint8Array(w * h).fill(1);
    const bumpDu = new Float32Array(w * h);
    const bumpDv = new Float32Array(w * h);
    const cloudTex = this.buildWispyClouds(w, h);
    return { dayTex, nightTex, oceanMask, bumpDu, bumpDv, cloudTex };
  }

  private getLut(size: number): SphereLutEntry[] {
    const cached = this.lutCache.get(size);
    if (cached) return cached;

    const entries: SphereLutEntry[] = [];
    const half = size * 0.5;
    const invR = 1 / (half - 1.5);

    for (let py = 0; py < size; py++) {
      const ny = (py + 0.5 - half) * invR;
      const ny2 = ny * ny;
      for (let px = 0; px < size; px++) {
        const nx = (px + 0.5 - half) * invR;
        const r2 = nx * nx + ny2;
        if (r2 >= 1.0) continue;
        const nz = Math.sqrt(1 - r2);
        const edgeDist = (1 - Math.sqrt(r2)) * half;
        const edgeAlpha = Math.min(1, Math.max(0, edgeDist * 1.1));
        const fresnel = Math.pow(1 - nz, 2.7);
        entries.push({
          pixelIndex: (py * size + px) * 4,
          nx,
          ny,
          nz,
          fresnel,
          edgeAlpha,
        });
      }
    }

    this.lutCache.set(size, entries);
    return entries;
  }

  /**
   * Projects a geographic coordinate (latDeg, lonDeg) into screen-space 3D position
   * matching the EXACT sphere transform used by drawSphere().
   */
  projectLatLon(
    latDeg: number,
    lonDeg: number,
    opts: Pick<SphereRenderOptions, 'cx' | 'cy' | 'radius' | 'tiltRad' | 'spinRad' | 'pitchRad'>,
  ): { x: number; y: number; z: number; visible: boolean } {
    const p = projectLatLonToUnitSphere(latDeg, lonDeg, opts.spinRad, opts.pitchRad ?? 0, opts.tiltRad);

    return {
      x: opts.cx + p.x * opts.radius,
      y: opts.cy + p.y * opts.radius,
      z: p.z,
      visible: p.z > -0.05,
    };
  }

  /**
   * Renders a crisp, high-detail 3D Topographic Relief Earth sphere with:
   * - Bilinear satellite texture filtering
   * - SRTM 3D elevation normal-bump shading (mountains, plateaus, basins!)
   * - Ocean Phong specular sun-glint & shallow bathymetry
   * - Golden twilight terminator scattering + real NASA night city lights
   * - Drifting clouds + Fresnel atmospheric limb glow
   */
  drawSphere(targetCtx: CanvasRenderingContext2D, opts: SphereRenderOptions): void {
    const size = opts.bufferSize ?? Math.min(300, Math.max(120, Math.round(opts.radius * 2.2)));
    const lut = this.getLut(size);

    if (this.scratchCanvas.width !== size || this.scratchCanvas.height !== size) {
      this.scratchCanvas.width = size;
      this.scratchCanvas.height = size;
    }

    const img = this.scratchCtx.createImageData(size, size);
    const out = img.data;

    // Normalize Sun direction vector
    const sLen = Math.hypot(opts.sunDir.x, opts.sunDir.y, opts.sunDir.z) || 1;
    const sx = opts.sunDir.x / sLen;
    const sy = opts.sunDir.y / sLen;
    const sz = opts.sunDir.z / sLen;

    // Halfway vector for ocean specular glint
    const hxRaw = sx;
    const hyRaw = sy;
    const hzRaw = sz + 1;
    const hLen = Math.hypot(hxRaw, hyRaw, hzRaw) || 1;
    const hx = hxRaw / hLen;
    const hy = hyRaw / hLen;
    const hz = hzRaw / hLen;

    const cosT = Math.cos(-opts.tiltRad);
    const sinT = Math.sin(-opts.tiltRad);
    const pitch = opts.pitchRad ?? 0;
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);

    const texW = this.texW;
    const texH = this.texH;
    const texHm1 = texH - 1;
    const dayTex = this.dayTex;
    const nightTex = this.nightTex;
    const oceanMask = this.oceanMask;
    const bumpDu = this.bumpDu;
    const bumpDv = this.bumpDv;
    const cloudTex = this.cloudTex;
    const spinRad = opts.spinRad;
    const cloudOffset = opts.cloudOffsetRad;
    const twoPi = Math.PI * 2;
    const invTwoPi = 1 / twoPi;
    const invPi = 1 / Math.PI;

    for (let i = 0; i < lut.length; i++) {
      const e = lut[i]!;
      const nx = e.nx;
      const ny = e.ny;
      const nz = e.nz;

      // Undo Z-axis tilt then X-axis pitch into Earth-fixed local frame
      const x2 = nx * cosT - ny * sinT;
      const y2 = nx * sinT + ny * cosT;
      const z2 = nz;

      const lx = x2;
      const ly = y2 * cosP - z2 * sinP;
      const lz = y2 * sinP + z2 * cosP;

      // Spherical UV (continuous floating coordinates for smooth bilinear filtering)
      const lat = Math.asin(Math.max(-1, Math.min(1, -ly)));
      let lon = Math.atan2(lx, lz) + spinRad;
      lon = (((lon + Math.PI) % twoPi) + twoPi) % twoPi;

      const uf = lon * invTwoPi * texW;
      const vf = Math.min(texHm1, Math.max(0, (0.5 - lat * invPi) * texHm1));
      const u0 = Math.floor(uf) % texW;
      const u1 = (u0 + 1) % texW;
      const v0 = Math.floor(vf);
      const v1 = v0 < texHm1 ? v0 + 1 : texHm1;
      const fu = uf - Math.floor(uf);
      const fv = vf - v0;
      const invFu = 1 - fu;
      const invFv = 1 - fv;

      const w00 = invFu * invFv;
      const w10 = fu * invFv;
      const w01 = invFu * fv;
      const w11 = fu * fv;

      const i00 = (v0 * texW + u0) * 4;
      const i10 = (v0 * texW + u1) * 4;
      const i01 = (v1 * texW + u0) * 4;
      const i11 = (v1 * texW + u1) * 4;

      // Bilinear sampled high-res satellite day color
      const baseR = dayTex[i00]! * w00 + dayTex[i10]! * w10 + dayTex[i01]! * w01 + dayTex[i11]! * w11;
      const baseG = dayTex[i00 + 1]! * w00 + dayTex[i10 + 1]! * w10 + dayTex[i01 + 1]! * w01 + dayTex[i11 + 1]! * w11;
      const baseB = dayTex[i00 + 2]! * w00 + dayTex[i10 + 2]! * w10 + dayTex[i01 + 2]! * w01 + dayTex[i11 + 2]! * w11;

      const texIdx = v0 * texW + u0;

      // Cloud sample (delicate 3D wispy layer)
      const cu = Math.floor(((lon + cloudOffset) % twoPi) * invTwoPi * texW) % texW;
      const cloudAlpha = (cloudTex[v0 * texW + cu]! / 255) * 0.48;

      const surfR = baseR * (1 - cloudAlpha) + 248 * cloudAlpha;
      const surfG = baseG * (1 - cloudAlpha) + 251 * cloudAlpha;
      const surfB = baseB * (1 - cloudAlpha) + 255 * cloudAlpha;

      // True 3D Topographic Relief Bump-Normal Perturbation!
      const bDu = bumpDu[texIdx]!;
      const bDv = bumpDv[texIdx]!;
      let bnx = nx - bDu * (1 - cloudAlpha);
      let bny = ny - bDv * (1 - cloudAlpha);
      let bnz = nz;
      const bInvLen = 1 / (Math.hypot(bnx, bny, bnz) || 1);
      bnx *= bInvLen;
      bny *= bInvLen;
      bnz *= bInvLen;

      // Smooth geometric terminator from true sphere normal; crisp mountain/plateau shading from bumped normal!
      const geoNdotl = nx * sx + ny * sy + nz * sz;
      const bumpNdotl = bnx * sx + bny * sy + bnz * sz;

      const dayFactor = Math.min(1, Math.max(0, (geoNdotl + 0.14) / 0.34));
      const diffuse = 0.16 + Math.max(0, bumpNdotl) * 1.05;

      // Golden-coral atmospheric twilight band along the terminator
      const twilight = Math.max(0, 1 - Math.abs(geoNdotl - 0.01) / 0.16);

      // Phong-Blinn specular sun glint on ocean water
      let spec = 0;
      if (geoNdotl > 0.06 && oceanMask[texIdx] === 1) {
        const ndoth = Math.max(0, nx * hx + ny * hy + nz * hz);
        spec = Math.pow(ndoth, 32) * 105 * (1 - cloudAlpha);
      }

      // Real NASA night city lights shining in the dark hemisphere!
      const nightStrength = 1 - dayFactor;
      const cityR = nightTex[i00]!;
      const cityG = nightTex[i00 + 1]!;
      const cityB = nightTex[i00 + 2]!;

      let r = surfR * diffuse * dayFactor + (surfR * 0.085 + cityR * 1.15) * nightStrength + twilight * 56 + spec;
      let g =
        surfG * diffuse * dayFactor + (surfG * 0.115 + cityG * 0.96) * nightStrength + twilight * 22 + spec * 0.96;
      let b = surfB * diffuse * dayFactor + (surfB * 0.21 + cityB * 0.58) * nightStrength + twilight * 9 + spec * 0.9;

      // NASA Apollo Fresnel blue atmospheric limb scattering
      const limbLight = 0.24 + Math.max(0, geoNdotl + 0.25) * 0.92;
      const fres = e.fresnel * limbLight;
      r += fres * 52;
      g += fres * 158;
      b += fres * 255;

      const pi = e.pixelIndex;
      out[pi] = r > 255 ? 255 : r < 0 ? 0 : r;
      out[pi + 1] = g > 255 ? 255 : g < 0 ? 0 : g;
      out[pi + 2] = b > 255 ? 255 : b < 0 ? 0 : b;
      out[pi + 3] = Math.round(e.edgeAlpha * 255);
    }

    this.scratchCtx.putImageData(img, 0, 0);

    // Outer luminous atmospheric halo around the 3D globe
    const halo = targetCtx.createRadialGradient(
      opts.cx,
      opts.cy,
      opts.radius * 0.93,
      opts.cx,
      opts.cy,
      opts.radius * 1.22,
    );
    halo.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
    halo.addColorStop(0.55, 'rgba(99, 102, 241, 0.12)');
    halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
    targetCtx.fillStyle = halo;
    targetCtx.beginPath();
    targetCtx.arc(opts.cx, opts.cy, opts.radius * 1.22, 0, Math.PI * 2);
    targetCtx.fill();

    targetCtx.save();
    targetCtx.imageSmoothingEnabled = true;
    targetCtx.imageSmoothingQuality = 'high';
    targetCtx.drawImage(
      this.scratchCanvas,
      opts.cx - opts.radius,
      opts.cy - opts.radius,
      opts.radius * 2,
      opts.radius * 2,
    );
    targetCtx.restore();
  }
}

let sharedRendererInstance: Earth3DRenderer | null = null;
export function getSharedEarth3DRenderer(): Earth3DRenderer {
  if (!sharedRendererInstance) {
    sharedRendererInstance = new Earth3DRenderer();
  }
  return sharedRendererInstance;
}
