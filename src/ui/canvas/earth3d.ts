export interface Vec3 {
  x: number;
  y: number;
  z: number;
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
  /** Render resolution of the sphere buffer (e.g., 160 for big Earth, 84 for orbiting Earth) */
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
 * Realistic procedural 3D Blue Marble Earth renderer using an equirectangular
 * world map texture + real 3D spherical lighting, ocean sun-glint, golden twilight
 * terminator scattering, night city lights, drifting 3D clouds, and Fresnel atmosphere!
 */
export class Earth3DRenderer {
  private readonly texW = 512;
  private readonly texH = 256;
  private dayTex: Uint8ClampedArray;
  private nightTex: Uint8ClampedArray;
  private landMask: Uint8Array;
  private cloudTex: Uint8Array;
  private lutCache = new Map<number, SphereLutEntry[]>();
  private scratchCanvas: HTMLCanvasElement;
  private scratchCtx: CanvasRenderingContext2D;

  constructor() {
    this.scratchCanvas = document.createElement('canvas');
    const ctx = this.scratchCanvas.getContext('2d');
    if (!ctx) throw new Error('Failed to create 2D context for 3D Earth renderer');
    this.scratchCtx = ctx;

    const { dayTex, nightTex, landMask, cloudTex } = this.buildProceduralWorldTextures();
    this.dayTex = dayTex;
    this.nightTex = nightTex;
    this.landMask = landMask;
    this.cloudTex = cloudTex;
  }

  private lonToX(lonDeg: number): number {
    return ((lonDeg + 180) / 360) * this.texW;
  }

  private latToY(latDeg: number): number {
    return ((90 - latDeg) / 180) * this.texH;
  }

  private drawGeoPolygon(
    ctx: CanvasRenderingContext2D,
    coords: readonly [number, number][],
    fill: string | CanvasGradient,
  ): void {
    if (coords.length < 3) return;
    ctx.beginPath();
    coords.forEach(([lon, lat], i) => {
      const x = this.lonToX(lon);
      const y = this.latToY(lat);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  /**
   * Generates a crisp, recognizable procedural world map (equirectangular 512x256)
   * with Asia/China, Europe, Africa, Americas, Australia, Antarctica, polar ice,
   * relief shading, night city lights, and swirling cloud deck.
   */
  private buildProceduralWorldTextures(): {
    dayTex: Uint8ClampedArray;
    nightTex: Uint8ClampedArray;
    landMask: Uint8Array;
    cloudTex: Uint8Array;
  } {
    const w = this.texW;
    const h = this.texH;

    // 1. Day texture canvas
    const dayCanvas = document.createElement('canvas');
    dayCanvas.width = w;
    dayCanvas.height = h;
    const dctx = dayCanvas.getContext('2d')!;

    // Deep realistic bathymetric ocean gradient
    const oceanGrad = dctx.createLinearGradient(0, 0, 0, h);
    oceanGrad.addColorStop(0, '#0c4a6e');
    oceanGrad.addColorStop(0.2, '#0369a1');
    oceanGrad.addColorStop(0.5, '#0284c7');
    oceanGrad.addColorStop(0.8, '#0369a1');
    oceanGrad.addColorStop(1, '#0c4a6e');
    dctx.fillStyle = oceanGrad;
    dctx.fillRect(0, 0, w, h);

    // Subtle ocean depth variations
    for (let i = 0; i < 36; i++) {
      const ox = ((i * 137) % w);
      const oy = ((i * 73 + 25) % h);
      const og = dctx.createRadialGradient(ox, oy, 4, ox, oy, 42);
      og.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
      og.addColorStop(1, 'rgba(56, 189, 248, 0)');
      dctx.fillStyle = og;
      dctx.fillRect(ox - 45, oy - 45, 90, 90);
    }

    // 2. Mask canvas to distinguish ocean vs land for specular sun-glint
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = w;
    maskCanvas.height = h;
    const mctx = maskCanvas.getContext('2d')!;
    mctx.fillStyle = '#000';
    mctx.fillRect(0, 0, w, h);

    // Recognizable geographic polygons [lon, lat]
    const continents: { coords: [number, number][]; color: string }[] = [
      // Eurasia (Europe + Russia + Central/East/South Asia)
      {
        color: '#22a666',
        coords: [
          [-10, 36], [-9, 43], [-4, 48], [2, 51], [8, 54], [5, 61], [15, 69],
          [32, 70], [58, 70], [82, 73], [112, 73], [142, 70], [170, 66],
          [162, 58], [142, 53], [135, 44], [129, 36], [122, 31], [120, 23],
          [114, 22], [108, 21], [109, 12], [103, 2], [98, 15], [90, 22],
          [78, 8], [72, 20], [66, 25], [56, 26], [52, 22], [44, 13],
          [35, 31], [27, 36], [23, 38], [16, 40], [12, 44], [3, 43],
        ],
      },
      // China subtle vibrant emerald highlight region (makes China immediately recognizable for kids!)
      {
        color: '#34d399',
        coords: [
          [75, 39], [85, 47], [96, 44], [110, 44], [122, 52], [134, 48],
          [129, 41], [122, 37], [121, 31], [119, 25], [114, 22], [108, 21],
          [100, 22], [97, 28], [88, 28], [80, 31],
        ],
      },
      // Tibetan Plateau / Gobi warm desert-highland tint
      {
        color: '#d4b46a',
        coords: [
          [78, 36], [90, 42], [104, 41], [101, 32], [89, 29], [80, 32],
        ],
      },
      // Japan islands
      {
        color: '#34d399',
        coords: [
          [130, 31], [135, 34], [141, 38], [144, 43], [141, 44], [138, 37], [131, 33],
        ],
      },
      // Taiwan & Hainan
      {
        color: '#34d399',
        coords: [[120.2, 22], [121.8, 22.8], [121.9, 25.2], [120.5, 24.5]],
      },
      {
        color: '#34d399',
        coords: [[108.6, 18.3], [110.8, 18.5], [110.9, 20.0], [109.0, 19.8]],
      },
      // Indonesia / SE Asia islands
      {
        color: '#16a34a',
        coords: [[96, 5], [105, -6], [116, -8], [118, -3], [104, 0]],
      },
      {
        color: '#16a34a',
        coords: [[110, 1], [118, 5], [119, -3], [111, -3]],
      },
      // Africa
      {
        color: '#2ea860',
        coords: [
          [-16, 15], [-10, 31], [10, 37], [32, 31], [43, 12], [51, 11],
          [41, -2], [40, -15], [32, -26], [20, -35], [14, -22], [9, -4],
          [8, 4], [-8, 5], [-17, 14],
        ],
      },
      // Sahara Desert golden sand
      {
        color: '#e0be72',
        coords: [
          [-15, 22], [-5, 31], [12, 32], [31, 29], [36, 18], [20, 15], [0, 16], [-14, 18],
        ],
      },
      // Madagascar
      {
        color: '#22a666',
        coords: [[44, -25], [47, -25], [50, -13], [46, -15]],
      },
      // Australia (great for South Hemisphere contrast!)
      {
        color: '#d99b52',
        coords: [
          [114, -22], [122, -16], [131, -12], [142, -11], [153, -26],
          [150, -37], [138, -36], [128, -32], [115, -34], [113, -27],
        ],
      },
      // Australia green east coast
      {
        color: '#34d399',
        coords: [
          [143, -14], [153, -26], [150, -37], [145, -36], [147, -24],
        ],
      },
      // North America
      {
        color: '#27ab64',
        coords: [
          [-165, 65], [-140, 70], [-110, 69], [-82, 62], [-64, 58], [-55, 48],
          [-68, 44], [-75, 35], [-81, 25], [-89, 30], [-97, 26], [-96, 18],
          [-84, 10], [-90, 14], [-105, 20], [-117, 32], [-125, 42], [-134, 57],
          [-152, 60],
        ],
      },
      // Greenland
      {
        color: '#e2f2ff',
        coords: [
          [-52, 60], [-40, 62], [-22, 72], [-26, 82], [-56, 81], [-60, 72],
        ],
      },
      // South America
      {
        color: '#22a666',
        coords: [
          [-80, 10], [-70, 12], [-60, 7], [-50, 1], [-35, -6], [-38, -15],
          [-44, -23], [-54, -34], [-65, -44], [-68, -55], [-74, -50], [-72, -30],
          [-71, -18], [-81, -5],
        ],
      },
      // Antarctica
      {
        color: '#eaf4ff',
        coords: [
          [-180, -72], [-120, -73], [-60, -68], [0, -70], [60, -69],
          [120, -68], [180, -72], [180, -90], [-180, -90],
        ],
      },
    ];

    for (const poly of continents) {
      this.drawGeoPolygon(dctx, poly.coords, poly.color);
      this.drawGeoPolygon(mctx, poly.coords, '#ffffff');
    }

    // Subtle Arctic ice cap
    dctx.fillStyle = 'rgba(240, 249, 255, 0.85)';
    dctx.fillRect(0, 0, w, Math.round(h * 0.065));

    // Soft coastal glow outline
    dctx.strokeStyle = 'rgba(186, 230, 253, 0.25)';
    dctx.lineWidth = 1.4;
    for (const poly of continents.slice(0, 14)) {
      dctx.beginPath();
      poly.coords.forEach(([lon, lat], i) => {
        const x = this.lonToX(lon);
        const y = this.latToY(lat);
        if (i === 0) dctx.moveTo(x, y);
        else dctx.lineTo(x, y);
      });
      dctx.closePath();
      dctx.stroke();
    }

    // 3. Night city lights texture
    const nightCanvas = document.createElement('canvas');
    nightCanvas.width = w;
    nightCanvas.height = h;
    const nctx = nightCanvas.getContext('2d')!;
    nctx.fillStyle = '#000';
    nctx.fillRect(0, 0, w, h);

    // Bright urban clusters [lon, lat, radius]
    const cityHubs: [number, number, number][] = [
      [114.1, 22.5, 5.5], // Shenzhen / Pearl River Delta
      [121.5, 31.2, 5.5], // Shanghai / Yangtze Delta
      [116.4, 39.9, 5.2], // Beijing / Jing-Jin-Ji
      [104.1, 30.6, 4.0], // Chengdu
      [126.5, 45.8, 3.2], // Harbin
      [139.7, 35.7, 4.8], // Tokyo
      [127.0, 37.5, 3.5], // Seoul
      [77.2, 28.6, 5.0], // India
      [72.8, 19.1, 4.2],
      [2.3, 48.8, 5.5], // Europe
      [13.4, 52.5, 5.0],
      [37.6, 55.7, 4.0],
      [31.2, 30.0, 4.0], // Cairo
      [-74.0, 40.7, 5.5], // US East
      [-87.6, 41.8, 4.5],
      [-118.2, 34.0, 4.5], // US West
      [-46.6, -23.5, 4.0], // Sao Paulo
      [151.2, -33.8, 3.5], // Sydney
    ];

    for (const [lon, lat, rad] of cityHubs) {
      const cx = this.lonToX(lon);
      const cy = this.latToY(lat);
      const g = nctx.createRadialGradient(cx, cy, 0.5, cx, cy, rad);
      g.addColorStop(0, 'rgba(255, 232, 145, 1)');
      g.addColorStop(0.5, 'rgba(251, 180, 60, 0.55)');
      g.addColorStop(1, 'rgba(251, 180, 60, 0)');
      nctx.fillStyle = g;
      nctx.beginPath();
      nctx.arc(cx, cy, rad, 0, Math.PI * 2);
      nctx.fill();
    }

    // 4. Procedural wispy 3D cloud deck
    const cloudCanvas = document.createElement('canvas');
    cloudCanvas.width = w;
    cloudCanvas.height = h;
    const cctx = cloudCanvas.getContext('2d')!;
    cctx.clearRect(0, 0, w, h);
    for (let i = 0; i < 68; i++) {
      const cx = ((i * 97 + 19) % w);
      const cy = ((i * 53 + 22) % (h - 32)) + 16;
      const rx = 14 + ((i * 29) % 28);
      const ry = 4 + ((i * 11) % 8);
      const g = cctx.createRadialGradient(cx, cy, 1, cx, cy, rx);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      cctx.save();
      cctx.translate(cx, cy);
      cctx.scale(1, ry / rx);
      cctx.fillStyle = g;
      cctx.beginPath();
      cctx.arc(0, 0, rx, 0, Math.PI * 2);
      cctx.fill();
      cctx.restore();
    }

    const dayData = dctx.getImageData(0, 0, w, h).data;
    const nightData = nctx.getImageData(0, 0, w, h).data;
    const maskData = mctx.getImageData(0, 0, w, h).data;
    const cloudData = cctx.getImageData(0, 0, w, h).data;

    const landMask = new Uint8Array(w * h);
    const cloudTex = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      landMask[i] = maskData[i * 4]! > 100 ? 1 : 0;
      cloudTex[i] = cloudData[i * 4 + 3]!;
    }

    return {
      dayTex: dayData,
      nightTex: nightData,
      landMask,
      cloudTex,
    };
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
        const edgeAlpha = Math.min(1, Math.max(0, edgeDist * 0.95));
        const fresnel = Math.pow(1 - nz, 2.6);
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
    const latRad = (latDeg * Math.PI) / 180;
    const lonRad = (lonDeg * Math.PI) / 180;

    // Local Earth-fixed unit vector: +Y is South in screen space, so North is -sin(lat)
    const cosLat = Math.cos(latRad);
    const x1 = cosLat * Math.sin(lonRad - opts.spinRad);
    const y1 = -Math.sin(latRad);
    const z1 = cosLat * Math.cos(lonRad - opts.spinRad);

    // Apply X-axis latitude pitch (positive brings Northern Hemisphere toward viewer)
    const pitch = opts.pitchRad ?? 0;
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);
    const y2 = y1 * cosP + z1 * sinP;
    const z2 = -y1 * sinP + z1 * cosP;

    // Apply axial tilt around Z axis (tilts North Pole to the right when tiltRad > 0)
    const cosT = Math.cos(opts.tiltRad);
    const sinT = Math.sin(opts.tiltRad);
    const sx = x1 * cosT - y2 * sinT;
    const sy = x1 * sinT + y2 * cosT;
    const sz = z2;

    return {
      x: opts.cx + sx * opts.radius,
      y: opts.cy + sy * opts.radius,
      z: sz,
      visible: sz > -0.05,
    };
  }

  /**
   * Renders a photorealistic 3D lit Earth sphere directly onto targetCtx!
   */
  drawSphere(targetCtx: CanvasRenderingContext2D, opts: SphereRenderOptions): void {
    const size = opts.bufferSize ?? Math.min(188, Math.max(88, Math.round(opts.radius * 2.1)));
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

    // Halfway vector for Phong-Blinn ocean specular sun glint (view vector = (0, 0, 1))
    const hxRaw = sx;
    const hyRaw = sy;
    const hzRaw = sz + 1;
    const hLen = Math.hypot(hxRaw, hyRaw, hzRaw) || 1;
    const hx = hxRaw / hLen;
    const hy = hyRaw / hLen;
    const hz = hzRaw / hLen;

    // Inverse axial tilt rotation (-tiltRad) & inverse pitch (-pitchRad)
    const cosT = Math.cos(-opts.tiltRad);
    const sinT = Math.sin(-opts.tiltRad);
    const pitch = opts.pitchRad ?? 0;
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);

    const texW = this.texW;
    const texH = this.texH;
    const dayTex = this.dayTex;
    const nightTex = this.nightTex;
    const landMask = this.landMask;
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

      // Undo Z-axis tilt then undo X-axis pitch into Earth-fixed local frame
      const x2 = nx * cosT - ny * sinT;
      const y2 = nx * sinT + ny * cosT;
      const z2 = nz;

      const lx = x2;
      const ly = y2 * cosP - z2 * sinP;
      const lz = y2 * sinP + z2 * cosP;

      // Spherical UV mapping
      const lat = Math.asin(Math.max(-1, Math.min(1, -ly))); // +PI/2 North, -PI/2 South
      let lon = Math.atan2(lx, lz) + spinRad;
      lon = ((lon + Math.PI) % twoPi + twoPi) % twoPi; // 0..2PI

      const u = Math.floor(lon * invTwoPi * texW) % texW;
      const v = Math.min(texH - 1, Math.max(0, Math.floor((0.5 - lat * invPi) * texH)));
      const texIdx = v * texW + u;
      const rgbaIdx = texIdx * 4;

      // Cloud sample (drifts slightly relative to surface)
      const cu = Math.floor((((lon + cloudOffset) % twoPi) * invTwoPi) * texW) % texW;
      const cloudAlpha = (cloudTex[v * texW + cu]! / 255) * 0.72;

      // Surface albedo (blend clouds over day surface)
      const baseR = dayTex[rgbaIdx]!;
      const baseG = dayTex[rgbaIdx + 1]!;
      const baseB = dayTex[rgbaIdx + 2]!;

      const surfR = baseR * (1 - cloudAlpha) + 245 * cloudAlpha;
      const surfG = baseG * (1 - cloudAlpha) + 250 * cloudAlpha;
      const surfB = baseB * (1 - cloudAlpha) + 255 * cloudAlpha;

      // Lambertian 3D illumination
      const ndotl = nx * sx + ny * sy + nz * sz;

      // Smooth day-to-night transition across terminator
      const dayFactor = Math.min(1, Math.max(0, (ndotl + 0.14) / 0.34));
      const diffuse = 0.14 + Math.max(0, ndotl) * 1.02;

      // Golden-coral atmospheric twilight band right along the terminator!
      const twilight = Math.max(0, 1 - Math.abs(ndotl - 0.01) / 0.17);

      // Specular sun glint on ocean water (not on land or thick clouds)
      let spec = 0;
      if (ndotl > 0.05 && landMask[texIdx] === 0) {
        const ndoth = Math.max(0, nx * hx + ny * hy + nz * hz);
        spec = Math.pow(ndoth, 28) * 115 * (1 - cloudAlpha);
      }

      // Night hemisphere base + glowing golden city lights
      const nightStrength = 1 - dayFactor;
      const cityR = nightTex[rgbaIdx]!;
      const cityG = nightTex[rgbaIdx + 1]!;
      const cityB = nightTex[rgbaIdx + 2]!;

      let r =
        surfR * diffuse * dayFactor +
        (surfR * 0.09 + cityR * 1.15) * nightStrength +
        twilight * 62 +
        spec;
      let g =
        surfG * diffuse * dayFactor +
        (surfG * 0.12 + cityG * 0.92) * nightStrength +
        twilight * 24 +
        spec * 0.95;
      let b =
        surfB * diffuse * dayFactor +
        (surfB * 0.24 + cityB * 0.45) * nightStrength +
        twilight * 10 +
        spec * 0.85;

      // Fresnel blue atmospheric limb scattering (stronger on sunlit limb!)
      const limbLight = 0.28 + Math.max(0, ndotl + 0.25) * 0.95;
      const fres = e.fresnel * limbLight;
      r += fres * 58;
      g += fres * 165;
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
      opts.radius * 0.92,
      opts.cx,
      opts.cy,
      opts.radius * 1.24,
    );
    halo.addColorStop(0, 'rgba(56, 189, 248, 0.46)');
    halo.addColorStop(0.55, 'rgba(99, 102, 241, 0.14)');
    halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
    targetCtx.fillStyle = halo;
    targetCtx.beginPath();
    targetCtx.arc(opts.cx, opts.cy, opts.radius * 1.24, 0, Math.PI * 2);
    targetCtx.fill();

    // Draw 3D rendered sphere smoothly onto target canvas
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
