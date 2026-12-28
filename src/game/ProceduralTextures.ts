import * as THREE from 'three';
import type { SignPlacement } from './LevelData';

export class ProceduralTextureLibrary {
  private textures: THREE.Texture[] = [];
  private maxAnisotropy: number;

  public readonly wardWallColor: THREE.CanvasTexture;
  public readonly wardWallBump: THREE.CanvasTexture;
  public readonly utilityWallColor: THREE.CanvasTexture;
  public readonly securityWallColor: THREE.CanvasTexture;
  public readonly linoleumFloorColor: THREE.CanvasTexture;
  public readonly linoleumFloorBump: THREE.CanvasTexture;
  public readonly utilityFloorColor: THREE.CanvasTexture;
  public readonly securityFloorColor: THREE.CanvasTexture;
  public readonly ceilingColor: THREE.CanvasTexture;
  public readonly doorWoodColor: THREE.CanvasTexture;
  public readonly doorMetalColor: THREE.CanvasTexture;
  public readonly keycardColor: THREE.CanvasTexture;
  public readonly documentColor: THREE.CanvasTexture;

  public readonly wardWallRoughness: THREE.CanvasTexture;
  public readonly utilityWallRoughness: THREE.CanvasTexture;
  public readonly utilityWallBump: THREE.CanvasTexture;
  public readonly securityWallRoughness: THREE.CanvasTexture;
  public readonly securityWallBump: THREE.CanvasTexture;
  public readonly linoleumFloorRoughness: THREE.CanvasTexture;
  public readonly utilityFloorRoughness: THREE.CanvasTexture;
  public readonly utilityFloorBump: THREE.CanvasTexture;
  public readonly securityFloorRoughness: THREE.CanvasTexture;
  public readonly securityFloorBump: THREE.CanvasTexture;
  public readonly ceilingRoughness: THREE.CanvasTexture;
  public readonly ceilingBump: THREE.CanvasTexture;
  public readonly doorWoodRoughness: THREE.CanvasTexture;
  public readonly doorWoodBump: THREE.CanvasTexture;
  public readonly doorMetalRoughness: THREE.CanvasTexture;
  public readonly doorMetalBump: THREE.CanvasTexture;
  public readonly rustedMetalColor: THREE.CanvasTexture;
  public readonly rustedMetalRoughness: THREE.CanvasTexture;
  public readonly rustedMetalBump: THREE.CanvasTexture;
  public readonly corridorStainOverlay: THREE.CanvasTexture;

  constructor(maxAnisotropy: number) {
    this.maxAnisotropy = Math.min(maxAnisotropy, 8);

    this.wardWallColor = this.createWardWallTexture(false);
    this.wardWallBump = this.createWardWallTexture(true);
    this.utilityWallColor = this.createUtilityWallTexture();
    this.securityWallColor = this.createSecurityWallTexture();
    this.linoleumFloorColor = this.createLinoleumFloorTexture(false);
    this.linoleumFloorBump = this.createLinoleumFloorTexture(true);
    this.utilityFloorColor = this.createUtilityFloorTexture();
    this.securityFloorColor = this.createSecurityFloorTexture();
    this.ceilingColor = this.createCeilingTexture();
    this.doorWoodColor = this.createDoorTexture('#4a544d', '#333b35', false);
    this.doorMetalColor = this.createDoorTexture('#3b4145', '#23282b', true);
    this.keycardColor = this.createKeycardTexture();
    this.documentColor = this.createDocumentTexture();

    this.rustedMetalColor = this.createRustedMetalTexture();
    this.wardWallRoughness = this.createDerivedMap(this.wardWallColor, 'roughness', 0.93, 0.055, 0.82);
    this.utilityWallRoughness = this.createDerivedMap(this.utilityWallColor, 'roughness', 0.91, 0.07, 0.62);
    this.utilityWallBump = this.createDerivedMap(this.utilityWallColor, 'height', 128, 0.72, 0);
    this.securityWallRoughness = this.createDerivedMap(this.securityWallColor, 'roughness', 0.59, 0.13, 0.22);
    this.securityWallBump = this.createDerivedMap(this.securityWallColor, 'height', 128, 0.92, 0);
    this.linoleumFloorRoughness = this.createDerivedMap(this.linoleumFloorColor, 'roughness', 0.78, 0.12, 0.96);
    this.utilityFloorRoughness = this.createDerivedMap(this.utilityFloorColor, 'roughness', 0.91, 0.06, 0.68);
    this.utilityFloorBump = this.createDerivedMap(this.utilityFloorColor, 'height', 128, 0.7, 0);
    this.securityFloorRoughness = this.createDerivedMap(this.securityFloorColor, 'roughness', 0.5, 0.16, 0.28);
    this.securityFloorBump = this.createDerivedMap(this.securityFloorColor, 'height', 128, 0.82, 0);
    this.ceilingRoughness = this.createDerivedMap(this.ceilingColor, 'roughness', 0.95, 0.035, 0.5);
    this.ceilingBump = this.createDerivedMap(this.ceilingColor, 'height', 128, 0.52, 0);
    this.doorWoodRoughness = this.createDerivedMap(this.doorWoodColor, 'roughness', 0.86, 0.09, 0.42);
    this.doorWoodBump = this.createDerivedMap(this.doorWoodColor, 'height', 128, 0.7, 0);
    this.doorMetalRoughness = this.createDerivedMap(this.doorMetalColor, 'roughness', 0.56, 0.16, 0.24);
    this.doorMetalBump = this.createDerivedMap(this.doorMetalColor, 'height', 128, 0.9, 0);
    this.rustedMetalRoughness = this.createDerivedMap(this.rustedMetalColor, 'roughness', 0.84, 0.13, 0.16);
    this.rustedMetalBump = this.createDerivedMap(this.rustedMetalColor, 'height', 128, 1.12, 0);
    this.corridorStainOverlay = this.createStainOverlay();
  }

  private register(
    canvas: HTMLCanvasElement,
    isColor: boolean,
    repeatX = 1,
    repeatY = 1,
  ): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = this.maxAnisotropy;
    tex.needsUpdate = true;
    this.textures.push(tex);
    return tex;
  }

  /**
   * Builds a reusable grayscale roughness or height map from an existing albedo.
   * The same canvas is shared by all meshes using the corresponding surface family.
   */
  private createDerivedMap(
    source: THREE.CanvasTexture,
    kind: 'roughness' | 'height',
    base: number,
    variation: number,
    wetStrength: number,
  ): THREE.CanvasTexture {
    const sourceCanvas = source.image as HTMLCanvasElement;
    const canvas = document.createElement('canvas');
    canvas.width = sourceCanvas.width;
    canvas.height = sourceCanvas.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable while generating material maps');
    ctx.drawImage(sourceCanvas, 0, 0, canvas.width, canvas.height);

    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = pixels.data;
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const i = (y * canvas.width + x) * 4;
        const luminance = data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722;
        let value: number;

        if (kind === 'roughness') {
          value = base + ((luminance - 128) / 128) * variation;
          const stainWave =
            Math.sin(x * 0.019 + Math.sin(y * 0.013)) *
            Math.sin(y * 0.027 + Math.cos(x * 0.011));
          const wetMask = Math.pow(Math.max(0, (stainWave - 0.24) / 0.76), 2.2) * wetStrength;
          if (wetMask > 0.015) {
            const wetPatchRoughness = 0.09 + 0.12 * (1 - wetMask / Math.max(wetStrength, 0.001));
            value = THREE.MathUtils.lerp(value, wetPatchRoughness, wetMask);
          }
        } else {
          value = 128 + (luminance - 128) * variation;
        }

        const channel = Math.round(THREE.MathUtils.clamp(value * (kind === 'roughness' ? 255 : 1), 0, 255));
        data[i] = channel;
        data[i + 1] = channel;
        data[i + 2] = channel;
        data[i + 3] = 255;
      }
    }
    ctx.putImageData(pixels, 0, 0);
    return this.register(canvas, false, source.repeat.x, source.repeat.y);
  }

  private createRustedMetalTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable while generating rust texture');

    ctx.fillStyle = '#353b3c';
    ctx.fillRect(0, 0, 512, 512);
    let seed = 99173;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 180; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const radius = 3 + rand() * 22;
      const grad = ctx.createRadialGradient(x, y, 1, x, y, radius);
      grad.addColorStop(0, rand() > 0.5 ? 'rgba(126,67,39,0.78)' : 'rgba(93,57,39,0.62)');
      grad.addColorStop(0.55, 'rgba(105,67,44,0.38)');
      grad.addColorStop(1, 'rgba(105,67,44,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }

    ctx.strokeStyle = 'rgba(12,16,17,0.34)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 70; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 70, y + 2 + rand() * 18);
      ctx.stroke();
    }

    for (let i = 0; i < 2200; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const shade = Math.floor(40 + rand() * 48);
      ctx.fillStyle = rand() > 0.72
        ? `rgba(145,76,42,${0.08 + rand() * 0.18})`
        : `rgba(${shade},${shade + 4},${shade + 5},0.12)`;
      ctx.fillRect(x, y, 1 + rand() * 3, 1 + rand() * 2);
    }

    return this.register(canvas, true, 1, 1);
  }

  /** Transparent shared overlay used by a few floor decals to break up repeated tile patterns. */
  private createStainOverlay(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable while generating corridor stain overlay');
    ctx.clearRect(0, 0, 512, 512);

    let seed = 28741;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 16; i++) {
      const x = 35 + rand() * 442;
      const y = 35 + rand() * 442;
      const rx = 16 + rand() * 58;
      const ry = 12 + rand() * 46;
      const alpha = 0.12 + rand() * 0.13;
      const stain = ctx.createRadialGradient(x, y, 2, x, y, Math.max(rx, ry));
      stain.addColorStop(0, `rgba(12,18,16,${alpha})`);
      stain.addColorStop(0.55, `rgba(18,23,20,${alpha * 0.58})`);
      stain.addColorStop(1, 'rgba(18,23,20,0)');
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((rand() - 0.5) * 0.9);
      ctx.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
      ctx.fillStyle = stain;
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.max(rx, ry), Math.max(rx, ry), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Fine runoff tails create directional wear rather than circular blotches.
    for (let i = 0; i < 24; i++) {
      const x = 30 + rand() * 452;
      const y = rand() * 512;
      const length = 12 + rand() * 68;
      const grad = ctx.createLinearGradient(x, y, x + (rand() - 0.5) * 8, y + length);
      grad.addColorStop(0, `rgba(12,18,16,${0.08 + rand() * 0.1})`);
      grad.addColorStop(1, 'rgba(12,18,16,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1 + rand() * 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 8, y + length);
      ctx.stroke();
    }

    return this.register(canvas, true, 1, 1);
  }

  private createWardWallTexture(isBump: boolean): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    if (isBump) {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, 512, 512);
    } else {
      // Upper faded institutional cream-green plaster
      ctx.fillStyle = '#758278';
      ctx.fillRect(0, 0, 512, 290);
      // Lower faded hospital green wainscoting
      ctx.fillStyle = '#47594e';
      ctx.fillRect(0, 290, 512, 222);
      // Chair rail molding strip
      ctx.fillStyle = '#313d36';
      ctx.fillRect(0, 282, 512, 14);
      ctx.fillStyle = '#5f7065';
      ctx.fillRect(0, 282, 512, 3);
      // Dark baseboard
      ctx.fillStyle = '#1e2421';
      ctx.fillRect(0, 482, 512, 30);
    }

    // Deterministic fine plaster grain & subtle damp clouds (no polka-dot circles)
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Subtle vertical panel seam lines
    ctx.fillStyle = isBump ? 'rgba(50,50,50,0.35)' : 'rgba(24,30,27,0.22)';
    ctx.fillRect(0, 0, 3, 512);
    ctx.fillRect(256, 0, 2, 512);

    // Fine pixel-scale plaster texture mottle
    for (let i = 0; i < 2400; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const w = 2 + rand() * 7;
      const h = 2 + rand() * 5;
      const dark = rand() > 0.45;
      ctx.fillStyle = isBump
        ? dark
          ? 'rgba(58,58,58,0.14)'
          : 'rgba(182,182,182,0.10)'
        : dark
          ? 'rgba(22,29,25,0.08)'
          : 'rgba(176,188,178,0.05)';
      ctx.fillRect(x, y, w, h);
    }

    // Soft top-and-bottom ambient occlusion grime bands
    const topGrime = ctx.createLinearGradient(0, 0, 0, 120);
    topGrime.addColorStop(0, isBump ? 'rgba(55,55,55,0.22)' : 'rgba(18,23,20,0.44)');
    topGrime.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = topGrime;
    ctx.fillRect(0, 0, 512, 120);

    const botGrime = ctx.createLinearGradient(0, 390, 0, 512);
    botGrime.addColorStop(0, 'rgba(0,0,0,0)');
    botGrime.addColorStop(1, isBump ? 'rgba(50,50,50,0.24)' : 'rgba(14,18,16,0.46)');
    ctx.fillStyle = botGrime;
    ctx.fillRect(0, 390, 512, 122);

    // Water leak streaks from ceiling
    for (let i = 0; i < 22; i++) {
      const x = rand() * 512;
      const h = 35 + rand() * 145;
      const grad = ctx.createLinearGradient(x, 0, x, h);
      grad.addColorStop(0, isBump ? 'rgba(42,42,42,0.2)' : 'rgba(26,31,25,0.3)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, 1.5 + rand() * 3.5, h);
    }

    // Hairline plaster cracks & wainscoting scuffs
    ctx.strokeStyle = isBump ? 'rgba(30,30,30,0.42)' : 'rgba(26,32,28,0.38)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 18; i++) {
      let cx = rand() * 512;
      let cy = 60 + rand() * 380;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 3; s++) {
        cx += (rand() - 0.5) * 24;
        cy += (rand() - 0.5) * 20;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    return this.register(canvas, !isBump, 1, 1);
  }

  private createUtilityWallTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#5a605d';
    ctx.fillRect(0, 0, 512, 512);

    // Concrete cinderblock courses
    ctx.strokeStyle = 'rgba(24,28,27,0.45)';
    ctx.lineWidth = 3;
    const rowH = 32;
    const colW = 64;
    for (let y = 0; y < 512; y += rowH) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
      const offset = (Math.floor(y / rowH) % 2) * (colW / 2);
      for (let x = offset; x < 512; x += colW) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rowH);
        ctx.stroke();
      }
    }

    // Subtle yellow/black industrial stripe near bottom
    ctx.fillStyle = '#6c5a27';
    ctx.fillRect(0, 448, 512, 18);
    ctx.fillStyle = '#1f2321';
    for (let x = -32; x < 544; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 448);
      ctx.lineTo(x + 16, 448);
      ctx.lineTo(x + 4, 466);
      ctx.lineTo(x - 12, 466);
      ctx.closePath();
      ctx.fill();
    }

    // Grime overlay
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, 'rgba(15,18,17,0.35)');
    grad.addColorStop(0.5, 'rgba(15,18,17,0.05)');
    grad.addColorStop(1, 'rgba(12,15,14,0.48)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    return this.register(canvas, true, 1, 1);
  }

  private createSecurityWallTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#404649';
    ctx.fillRect(0, 0, 512, 512);

    // Ribbed steel panel seams
    for (let x = 0; x < 512; x += 64) {
      ctx.fillStyle = 'rgba(15,18,20,0.45)';
      ctx.fillRect(x, 0, 3, 512);
      ctx.fillStyle = 'rgba(150,165,172,0.12)';
      ctx.fillRect(x + 3, 0, 2, 512);
    }

    // Horizontal crimson security stripe
    ctx.fillStyle = '#6b2222';
    ctx.fillRect(0, 260, 512, 22);
    ctx.fillStyle = '#24292c';
    ctx.fillRect(0, 476, 512, 36);

    // Rivets
    ctx.fillStyle = '#252a2d';
    for (let x = 14; x < 512; x += 64) {
      for (let y = 30; y < 460; y += 90) {
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    return this.register(canvas, true, 1, 1);
  }

  private createLinoleumFloorTexture(isBump: boolean): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    const tileSize = 64;
    let seed = 4242;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let ty = 0; ty < 8; ty++) {
      for (let tx = 0; tx < 8; tx++) {
        const checker = (tx + ty) % 2 === 0;
        if (isBump) {
          ctx.fillStyle = checker ? '#888888' : '#7b7b7b';
        } else {
          const jitter = Math.floor((rand() - 0.5) * 14);
          const base = checker ? 92 + jitter : 74 + jitter;
          ctx.fillStyle = `rgb(${base - 2}, ${base + 4}, ${base - 1})`;
        }
        ctx.fillRect(tx * tileSize, ty * tileSize, tileSize, tileSize);

        // Tile grout seam
        ctx.strokeStyle = isBump ? '#3a3a3a' : 'rgba(20,25,22,0.55)';
        ctx.lineWidth = 2;
        ctx.strokeRect(tx * tileSize + 1, ty * tileSize + 1, tileSize - 2, tileSize - 2);
      }
    }

    // Fine scuff streaks instead of circular blotches
    for (let i = 0; i < 650; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const w = 2 + rand() * 10;
      const h = 1.5 + rand() * 4;
      ctx.fillStyle = isBump ? 'rgba(46,46,46,0.12)' : 'rgba(18,22,19,0.11)';
      ctx.fillRect(x, y, w, h);
    }

    // Cracks
    ctx.strokeStyle = isBump ? '#222222' : 'rgba(16,18,16,0.5)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 10; i++) {
      let cx = rand() * 512;
      let cy = rand() * 512;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 4; s++) {
        cx += (rand() - 0.5) * 28;
        cy += (rand() - 0.5) * 28;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    return this.register(canvas, !isBump, 4, 4);
  }

  private createUtilityFloorTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#3f4442';
    ctx.fillRect(0, 0, 512, 512);

    let seed = 8080;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 900; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const w = 2 + rand() * 8;
      const h = 2 + rand() * 6;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(20,24,23,0.16)' : 'rgba(95,102,98,0.08)';
      ctx.fillRect(x, y, w, h);
    }

    // Expansion joints
    ctx.strokeStyle = 'rgba(15,18,17,0.6)';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, 256, 256);
    ctx.strokeRect(256, 256, 256, 256);

    return this.register(canvas, true, 3, 3);
  }

  private createSecurityFloorTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#313639';
    ctx.fillRect(0, 0, 512, 512);

    // Industrial metal diamond-plate pattern
    ctx.strokeStyle = 'rgba(130,145,152,0.16)';
    ctx.lineWidth = 2;
    for (let y = 16; y < 512; y += 32) {
      for (let x = 16; x < 512; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x - 6, y);
        ctx.lineTo(x + 6, y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, y + 10);
        ctx.lineTo(x, y + 22);
        ctx.stroke();
      }
    }

    // Center warning guide line
    ctx.fillStyle = 'rgba(148,46,46,0.45)';
    ctx.fillRect(244, 0, 24, 512);

    return this.register(canvas, true, 2, 4);
  }

  private createCeilingTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#4e5450';
    ctx.fillRect(0, 0, 512, 512);

    // Acoustic drop-ceiling grid
    ctx.strokeStyle = '#2a2e2c';
    ctx.lineWidth = 4;
    for (let y = 0; y < 512; y += 128) {
      for (let x = 0; x < 512; x += 128) {
        ctx.strokeRect(x + 2, y + 2, 124, 124);
      }
    }

    // Water stain blotches
    const grad = ctx.createRadialGradient(180, 190, 10, 180, 190, 95);
    grad.addColorStop(0, 'rgba(42,36,24,0.45)');
    grad.addColorStop(1, 'rgba(42,36,24,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(60, 80, 240, 220);

    // Darkened perimeter corners suggest years of trapped moisture and ceiling dust.
    const cornerPoints: [number, number][] = [[0, 0], [512, 0], [0, 512], [512, 512]];
    for (const [cx, cy] of cornerPoints) {
      const corner = ctx.createRadialGradient(cx, cy, 4, cx, cy, 178);
      corner.addColorStop(0, 'rgba(17,21,19,0.30)');
      corner.addColorStop(0.48, 'rgba(17,21,19,0.15)');
      corner.addColorStop(1, 'rgba(17,21,19,0)');
      ctx.fillStyle = corner;
      ctx.fillRect(0, 0, 512, 512);
    }

    return this.register(canvas, true, 3, 3);
  }

  private createDoorTexture(base: string, trim: string, isSecurity: boolean): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 512);

    // Recessed panels / trim
    ctx.strokeStyle = trim;
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, 228, 484);

    // Observation slit window
    ctx.fillStyle = '#182124';
    ctx.fillRect(58, 56, 140, 118);
    ctx.strokeStyle = '#6c7572';
    ctx.lineWidth = 5;
    ctx.strokeRect(58, 56, 140, 118);
    // Wired glass crosshatch
    ctx.strokeStyle = 'rgba(130,155,150,0.28)';
    ctx.lineWidth = 1;
    for (let x = 66; x < 194; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 58);
      ctx.lineTo(x, 172);
      ctx.stroke();
    }

    // Metal kickplate at bottom
    ctx.fillStyle = '#2d3230';
    ctx.fillRect(16, 405, 224, 92);

    if (isSecurity) {
      // Security hazard stripe
      ctx.fillStyle = '#7e2424';
      ctx.fillRect(18, 225, 220, 34);
      ctx.fillStyle = '#e5d4c0';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RESTRICTED', 128, 249);
    }

    return this.register(canvas, true, 1, 1);
  }

  private createKeycardTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 160;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#dce5e0';
    ctx.fillRect(0, 0, 256, 160);
    ctx.fillStyle = '#8b1e24';
    ctx.fillRect(0, 0, 256, 44);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('ST. JUDE WARD 4B', 14, 28);
    ctx.fillStyle = '#1a2320';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('SECURITY LVL 2', 16, 86);
    ctx.fillStyle = '#4a5a54';
    ctx.font = '14px monospace';
    ctx.fillText('ACCESS: NORTH EXIT', 16, 112);
    // Magnetic barcode strip
    ctx.fillStyle = '#1b1d1c';
    ctx.fillRect(16, 128, 224, 18);

    return this.register(canvas, true, 1, 1);
  }

  private createDocumentTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 320;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#d8d2be';
    ctx.fillRect(0, 0, 256, 320);
    ctx.fillStyle = '#6f2424';
    ctx.fillRect(18, 20, 220, 12);
    ctx.fillStyle = '#2b2d2a';
    for (let y = 54; y < 285; y += 18) {
      const w = y % 54 === 0 ? 150 : 210;
      ctx.fillRect(20, y, w, 5);
    }
    return this.register(canvas, true, 1, 1);
  }

  public createSignTexture(sign: SignPlacement): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    if (sign.variant === 'exit') {
      ctx.fillStyle = '#12291c';
      ctx.fillRect(0, 0, 512, 128);
      ctx.strokeStyle = '#3bd17f';
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, 496, 112);
      ctx.fillStyle = '#62f5a2';
      ctx.font = 'bold 62px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(sign.text, 256, 74);
      if (sign.subtext) {
        ctx.fillStyle = '#a4e8c1';
        ctx.font = 'bold 17px monospace';
        ctx.fillText(sign.subtext, 256, 105);
      }
    } else if (sign.variant === 'restricted') {
      ctx.fillStyle = '#291112';
      ctx.fillRect(0, 0, 512, 128);
      ctx.strokeStyle = '#b93434';
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, 496, 112);
      ctx.fillStyle = '#f2d3cf';
      ctx.font = 'bold 23px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(sign.text, 256, 58);
      if (sign.subtext) {
        ctx.fillStyle = '#d97670';
        ctx.font = 'bold 17px monospace';
        ctx.fillText(sign.subtext, 256, 96);
      }
    } else if (sign.variant === 'directory') {
      ctx.fillStyle = '#17231e';
      ctx.fillRect(0, 0, 512, 128);
      ctx.strokeStyle = '#627c70';
      ctx.lineWidth = 5;
      ctx.strokeRect(6, 6, 500, 116);
      ctx.fillStyle = '#dce8e1';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(sign.text, 256, 54);
      if (sign.subtext) {
        ctx.fillStyle = '#9db8ac';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(sign.subtext, 256, 92);
      }
    } else {
      ctx.fillStyle = '#1b2621';
      ctx.fillRect(0, 0, 512, 128);
      ctx.strokeStyle = '#5d7369';
      ctx.lineWidth = 5;
      ctx.strokeRect(8, 8, 496, 112);
      ctx.fillStyle = '#d5e0da';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(sign.text, 256, 76);
    }

    return this.register(canvas, true, 1, 1);
  }

  public dispose(): void {
    for (const tex of this.textures) {
      tex.dispose();
    }
    this.textures.length = 0;
  }
}
