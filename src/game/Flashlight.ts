import * as THREE from 'three';

export class Flashlight {
  public readonly light: THREE.SpotLight;
  public readonly fillLight: THREE.PointLight;
  public readonly target: THREE.Object3D;

  private isOn = true;
  private swayTime = 0;
  private readonly baseIntensity = 18.0;
  private readonly fillIntensity = 1.15;
  private readonly cookieTexture: THREE.CanvasTexture;

  constructor(private readonly camera: THREE.PerspectiveCamera, isSoftwareGl: boolean) {
    this.cookieTexture = this.createCookieTexture();
    this.light = new THREE.SpotLight(
      0xfff1dc, // warm tungsten-white flashlight beam
      this.baseIntensity,
      20, // reach
      Math.PI / 5.2, // beam cone angle
      0.58, // soft penumbra falloff
      1.6, // distance decay
    );
    this.light.position.set(0.18, -0.16, -0.15);
    this.light.map = this.cookieTexture;

    if (!isSoftwareGl) {
      this.light.castShadow = true;
      this.light.shadow.mapSize.width = 1024;
      this.light.shadow.mapSize.height = 1024;
      this.light.shadow.camera.near = 0.25;
      this.light.shadow.camera.far = 20;
      this.light.shadow.bias = -0.0005;
      this.light.shadow.normalBias = 0.02;
    }

    this.target = new THREE.Object3D();
    this.target.position.set(0, -0.05, -6);
    camera.add(this.target);
    this.light.target = this.target;
    camera.add(this.light);

    // Soft close-range spill bounce so nearby walls never turn pitch black
    this.fillLight = new THREE.PointLight(0xeef5ec, this.fillIntensity, 5.5, 1.8);
    this.fillLight.position.set(0.12, -0.1, -0.35);
    camera.add(this.fillLight);
  }

  private createCookieTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable while generating flashlight cookie');

    const center = 128;
    const beam = ctx.createRadialGradient(center, center, 10, center, center, 126);
    beam.addColorStop(0, 'rgba(255,255,255,0.96)');
    beam.addColorStop(0.48, 'rgba(255,255,255,0.90)');
    beam.addColorStop(0.78, 'rgba(230,238,232,0.76)');
    beam.addColorStop(0.94, 'rgba(150,170,160,0.34)');
    beam.addColorStop(1, 'rgba(20,30,28,0.02)');
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, 256, 256);

    for (const [radius, alpha, width] of [[74, 0.035, 1.2], [102, 0.045, 1.4], [119, 0.035, 1.0]] as const) {
      ctx.beginPath();
      ctx.arc(center, center, radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(26,38,34,${alpha})`;
      ctx.lineWidth = width;
      ctx.stroke();
    }

    let seed = 73421;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 180; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const alpha = 0.012 + rand() * 0.035;
      ctx.fillStyle = `rgba(20,28,25,${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, 0.35 + rand() * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.NoColorSpace;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }

  public toggle(): boolean {
    this.setEnabled(!this.isOn);
    return this.isOn;
  }

  public setEnabled(on: boolean): void {
    this.isOn = on;
    this.light.intensity = on ? this.baseIntensity : 0;
    this.fillLight.intensity = on ? this.fillIntensity : 0;
  }

  public getEnabled(): boolean {
    return this.isOn;
  }

  public update(dt: number, isMoving: boolean, isSprinting: boolean, scareFlicker = 0): void {
    const speed = isMoving ? (isSprinting ? 10.5 : 6.5) : 1.4;
    this.swayTime += dt * speed;

    const ampX = isMoving ? (isSprinting ? 0.038 : 0.02) : 0.006;
    const ampY = isMoving ? (isSprinting ? 0.032 : 0.016) : 0.005;

    this.light.position.set(
      0.18 + Math.sin(this.swayTime) * ampX,
      -0.16 + Math.abs(Math.cos(this.swayTime)) * ampY,
      -0.15,
    );

    if (this.isOn) {
      if (scareFlicker > 0) {
        const pulse = Math.sin(this.swayTime * 42) > -0.2 ? 0.45 : 1.0;
        this.light.intensity = this.baseIntensity * pulse;
        this.fillLight.intensity = this.fillIntensity * pulse;
      } else {
        this.light.intensity = this.baseIntensity;
        this.fillLight.intensity = this.fillIntensity;
      }
    }
  }

  public reset(): void {
    this.swayTime = 0;
    this.setEnabled(true);
  }

  public dispose(): void {
    this.light.map = null;
    this.camera.remove(this.light);
    this.camera.remove(this.fillLight);
    this.camera.remove(this.target);
    this.cookieTexture.dispose();
  }
}
