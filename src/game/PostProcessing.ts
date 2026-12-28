import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { ScareVisualIntensity } from './ScareController';

const HorrorShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uVignette: { value: 0.17 },
    uGrain: { value: 0.018 },
    uChromatic: { value: 0 },
    uFlicker: { value: 0 },
    uGrade: { value: 1 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uChromatic;
    uniform float uFlicker;
    uniform float uGrade;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float radius = length(centered);
      vec2 radial = centered / max(radius, 0.0001);
      float aberration = uChromatic * 0.0032;
      float red = texture2D(tDiffuse, vUv + radial * aberration).r;
      float green = texture2D(tDiffuse, vUv).g;
      float blue = texture2D(tDiffuse, vUv - radial * aberration).b;
      vec3 source = vec3(red, green, blue);
      vec3 color = mix(texture2D(tDiffuse, vUv).rgb, source, clamp(uChromatic * 1.6, 0.0, 1.0));

      float luminance = dot(color, vec3(0.2126, 0.7152, 0.0722));
      float redDominance = smoothstep(0.035, 0.18, color.r - max(color.g, color.b));
      vec3 desaturated = mix(color, vec3(luminance), 0.34 * uGrade);
      float shadowWeight = 1.0 - smoothstep(0.08, 0.58, luminance);
      vec3 coldShadow = desaturated * vec3(0.83, 0.94, 1.08);
      desaturated = mix(desaturated, coldShadow, shadowWeight * 0.28 * uGrade);
      color = mix(desaturated, color, redDominance * 0.88);

      float vignette = smoothstep(0.32, 0.78, radius);
      color *= 1.0 - vignette * uVignette;

      float grain = hash(gl_FragCoord.xy + vec2(uTime * 73.0, uTime * 19.0)) - 0.5;
      color += grain * uGrain;

      float flicker = 0.5 + 0.5 * sin(uTime * 41.0);
      color *= 1.0 - (uFlicker * 0.035 * flicker);
      gl_FragColor = vec4(max(color, vec3(0.0)), 1.0);
    }
  `,
};

export class PostProcessing {
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;
  private readonly horrorPass: ShaderPass;
  private readonly outputPass: OutputPass;
  private enabled = true;
  private disposed = false;
  private time = 0;
  private currentChromatic = 0;
  private currentVignette = 0.17;
  private currentFlicker = 0;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.Camera,
    width: number,
    height: number,
  ) {
    this.composer = new EffectComposer(renderer);
    this.composer.setPixelRatio(renderer.getPixelRatio());
    this.composer.setSize(width, height);

    const renderPass = new RenderPass(scene, camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.24,
      0.22,
      0.91,
    );
    this.horrorPass = new ShaderPass(HorrorShader);
    this.outputPass = new OutputPass();

    this.composer.addPass(renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.horrorPass);
    this.composer.addPass(this.outputPass);
  }

  public setEnabled(enabled: boolean): void {
    if (!this.disposed) this.enabled = enabled;
  }

  public update(dt: number, scare: ScareVisualIntensity): void {
    if (this.disposed) return;
    this.time += dt;
    const blend = 1 - Math.exp(-9 * Math.max(0, dt));
    this.currentChromatic += (scare.chromaticSpike - this.currentChromatic) * blend;
    this.currentVignette += (0.17 + scare.vignetteBoost - this.currentVignette) * blend;
    this.currentFlicker += (scare.flickerIntensity - this.currentFlicker) * blend;

    const uniforms = this.horrorPass.uniforms;
    uniforms.uTime.value = this.time;
    uniforms.uChromatic.value = this.currentChromatic;
    uniforms.uVignette.value = this.currentVignette;
    uniforms.uFlicker.value = this.currentFlicker;
  }

  public resize(width: number, height: number): void {
    if (this.disposed) return;
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(Math.max(1, width), Math.max(1, height));
  }

  public reset(): void {
    if (this.disposed) return;
    this.currentChromatic = 0;
    this.currentVignette = 0.17;
    this.currentFlicker = 0;
    this.horrorPass.uniforms.uChromatic.value = 0;
    this.horrorPass.uniforms.uVignette.value = 0.17;
    this.horrorPass.uniforms.uFlicker.value = 0;
  }

  public render(): void {
    if (this.disposed) return;
    if (this.enabled) {
      try {
        this.composer.render();
        return;
      } catch {
        // A failed composer render falls back to the known-good direct renderer path.
        this.enabled = false;
      }
    }
    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.bloomPass.dispose();
    this.horrorPass.dispose();
    this.outputPass.dispose();
    this.composer.dispose();
  }
}
