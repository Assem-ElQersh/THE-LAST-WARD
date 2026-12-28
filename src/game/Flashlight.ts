import * as THREE from 'three';

export class Flashlight {
  public readonly light: THREE.SpotLight;
  public readonly fillLight: THREE.PointLight;
  public readonly target: THREE.Object3D;

  private isOn = true;
  private swayTime = 0;
  private readonly baseIntensity = 18.0;
  private readonly fillIntensity = 1.15;

  constructor(camera: THREE.PerspectiveCamera, isSoftwareGl: boolean) {
    this.light = new THREE.SpotLight(
      0xfff1dc, // warm tungsten-white flashlight beam
      this.baseIntensity,
      20, // reach
      Math.PI / 5.2, // beam cone angle
      0.58, // soft penumbra falloff
      1.6, // distance decay
    );
    this.light.position.set(0.18, -0.16, -0.15);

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
}
