import * as THREE from 'three';
import type { CollisionSystem } from './CollisionSystem';
import type { AudioManager } from './AudioManager';
import type { GameStateManager } from './GameState';
import type { PlayerController } from './PlayerController';
import type { World } from './World';
import {
  JUMPSCARE_SPAWN_POS,
  JUMPSCARE_TRIGGER_ZONE,
  isPointInAABB,
} from './LevelData';

const SCARE_DURATION = 1.45;
const MIN_FORWARD_DOT = 0.68; // ~47 deg cone ensures apparition is clearly framed in view

export interface ScareVisualIntensity {
  chromaticSpike: number;
  vignetteBoost: number;
  flickerIntensity: number;
}

export class ScareController {
  private armed = false;
  private triggered = false;
  private active = false;
  private timer = 0;
  private rumblePlayed = false;

  private readonly raycaster = new THREE.Raycaster();
  private readonly camPos = new THREE.Vector3();
  private readonly camForward = new THREE.Vector3();
  private readonly targetPos = new THREE.Vector3(
    JUMPSCARE_SPAWN_POS.x,
    1.45, // apparition chest/face height
    JUMPSCARE_SPAWN_POS.z,
  );
  private readonly toTarget = new THREE.Vector3();
  private readonly apparitionBounds = new THREE.Box3();
  private readonly frustum = new THREE.Frustum();
  private readonly projectionView = new THREE.Matrix4();

  constructor(
    private world: World,
    private collision: CollisionSystem,
    private camera: THREE.PerspectiveCamera,
    private player: PlayerController,
    private audio: AudioManager,
    private gameState: GameStateManager,
  ) {}

  public isActive(): boolean {
    return this.active;
  }

  public getFlashlightFlicker(): number {
    if (!this.active) return 0;
    return Math.max(0, 1 - this.timer / SCARE_DURATION);
  }

  /** Rendering-only feedback. Gameplay progression remains independent of rendering. */
  public getVisualIntensity(): ScareVisualIntensity {
    if (!this.active) {
      return { chromaticSpike: 0, vignetteBoost: 0, flickerIntensity: 0 };
    }
    const progress = Math.min(1, this.timer / SCARE_DURATION);
    const envelope = progress < 0.78 ? 1 : Math.max(0, (1 - progress) / 0.22);
    return {
      chromaticSpike: 0.48 * envelope,
      vignetteBoost: 0.32 * envelope,
      flickerIntensity: this.getFlashlightFlicker(),
    };
  }

  public update(dt: number, gameplayActive: boolean): void {
    if (!gameplayActive) return;

    // Handle active jumpscare sequence timeline
    if (this.active) {
      this.timer += dt;

      // Subtle eerie sway while apparition stands in the corridor archway
      const progress = Math.min(1, this.timer / SCARE_DURATION);
      this.world.apparition.position.set(
        JUMPSCARE_SPAWN_POS.x + Math.sin(this.timer * 24) * 0.025,
        JUMPSCARE_SPAWN_POS.y,
        JUMPSCARE_SPAWN_POS.z + progress * 0.45, // creeps slightly closer before vanishing
      );

      // Flash nearby red emergency light strongly during peak scare
      const flashEnvelope = progress < 0.78 ? 1.0 : (1 - progress) / 0.22;
      this.world.setScareFlash(flashEnvelope);

      if (this.timer >= SCARE_DURATION) {
        this.finishScare();
      }
      return;
    }

    if (this.triggered) return;

    // 1. Arm scare when player enters the Main Entrance Corridor trigger zone
    if (!this.armed) {
      if (isPointInAABB(this.player.position.x, this.player.position.z, JUMPSCARE_TRIGGER_ZONE)) {
        this.armed = true;
        if (!this.rumblePlayed) {
          this.rumblePlayed = true;
          this.audio.playScareRumble();
        }
      }
      return;
    }

    // 2. While armed, wait until the spawn point is valid AND clearly visible to the player
    if (this.canPlayerSeeApparitionSpawn()) {
      this.triggerScare();
    }
  }

  /**
   * Validates:
   * - Predefined monster spawn is clear of solid level geometry.
   * - Camera is within sensible corridor distance (2.2m to 10.5m).
   * - Camera forward vector faces the spawn point (dot > 0.68).
   * - Raycast against world wall geometry confirms unobstructed line of sight.
   */
  private canPlayerSeeApparitionSpawn(): boolean {
    if (
      this.collision.overlapsAnySolid(
        JUMPSCARE_SPAWN_POS.x,
        JUMPSCARE_SPAWN_POS.z,
        0.32,
      )
    ) {
      return false;
    }

    this.camera.getWorldPosition(this.camPos);
    this.camera.getWorldDirection(this.camForward);

    this.toTarget.subVectors(this.targetPos, this.camPos);
    const dist = this.toTarget.length();
    if (dist < 2.2 || dist > 10.5) return false;

    this.toTarget.divideScalar(dist);
    const dot = this.camForward.dot(this.toTarget);
    if (dot < MIN_FORWARD_DOT) return false;

    // Test the complete apparition's world-space bounds, not only its origin.
    this.world.apparition.updateWorldMatrix(true, true);
    this.apparitionBounds.setFromObject(this.world.apparition);
    if (this.apparitionBounds.isEmpty()) return false;

    // The full bounds must fit inside the camera frustum.
    this.camera.updateMatrixWorld(true);
    this.projectionView.multiplyMatrices(
      this.camera.projectionMatrix,
      this.camera.matrixWorldInverse,
    );
    this.frustum.setFromProjectionMatrix(this.projectionView);
    if (!this.frustum.intersectsBox(this.apparitionBounds)) return false;

    // Raycast through all geometry that can obstruct the player’s view.
    // The apparition itself is hidden until after this validation.
    this.raycaster.set(this.camPos, this.toTarget);
    this.raycaster.far = dist - 0.15;
    const blockers = this.world.getInteractionBlockers();
    const hits = this.raycaster.intersectObjects(blockers, true);
    return hits.length === 0;
  }

  private triggerScare(): void {
    if (!this.gameState.beginJumpscare()) return;

    this.triggered = true;
    this.active = true;
    this.timer = 0;

    // Position and reveal silhouette facing the player down the corridor
    this.world.apparition.position.set(
      JUMPSCARE_SPAWN_POS.x,
      JUMPSCARE_SPAWN_POS.y,
      JUMPSCARE_SPAWN_POS.z,
    );
    this.world.apparition.rotation.y = 0; // faces +Z down Main Entrance Corridor toward player
    this.world.apparition.visible = true;

    // Non-positional stereo horror stinger + subtle camera shake + red emergency flash
    this.audio.playJumpscareStinger();
    this.player.addShakeTrauma(0.68);
    this.world.setScareFlash(1.0);
  }

  private finishScare(): void {
    this.active = false;
    this.world.apparition.visible = false;
    this.world.setScareFlash(0);
    this.gameState.endJumpscare();
  }

  public reset(): void {
    this.armed = false;
    this.triggered = false;
    this.active = false;
    this.timer = 0;
    this.rumblePlayed = false;
    this.world.apparition.visible = false;
    this.world.setScareFlash(0);
  }
}
