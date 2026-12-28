import * as THREE from 'three';
import type { CollisionSystem } from './CollisionSystem';
import { PLAYER_EYE_HEIGHT, PLAYER_RADIUS, PLAYER_SPAWN } from './LevelData';

const WALK_SPEED = 3.15;
const SPRINT_SPEED = 5.15;
const MOUSE_SENSITIVITY = 0.0021;
const MAX_PITCH = THREE.MathUtils.degToRad(78);
const FOOTSTEP_STRIDE_WALK = 1.65;
const FOOTSTEP_STRIDE_SPRINT = 2.05;

export interface PlayerControllerCallbacks {
  onPointerLockChange: (locked: boolean) => void;
  onFootstep: (sprinting: boolean) => void;
}

export class PlayerController {
  public readonly position = new THREE.Vector3(PLAYER_SPAWN.x, PLAYER_EYE_HEIGHT, PLAYER_SPAWN.z);
  public yaw = PLAYER_SPAWN.yaw;
  public pitch = PLAYER_SPAWN.pitch;

  private keys = new Set<string>();
  private pointerLocked = false;
  private isMoving = false;
  private isSprinting = false;
  private bobDistance = 0;
  private stepAccum = 0;
  private shakeTrauma = 0;
  private shakeClock = 0;

  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly moveVec = new THREE.Vector3();

  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onKeyUpBound: (e: KeyboardEvent) => void;
  private readonly onMouseMoveBound: (e: MouseEvent) => void;
  private readonly onPointerLockChangeBound: () => void;
  private readonly onWindowBlurBound: () => void;
  private readonly onVisibilityChangeBound: () => void;

  constructor(
    private camera: THREE.PerspectiveCamera,
    private domElement: HTMLElement,
    private collision: CollisionSystem,
    private callbacks: PlayerControllerCallbacks,
  ) {
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onMouseMoveBound = this.handleMouseMove.bind(this);
    this.onPointerLockChangeBound = this.handlePointerLockChange.bind(this);
    this.onWindowBlurBound = this.clearKeys.bind(this);
    this.onVisibilityChangeBound = () => {
      if (document.hidden) this.clearKeys();
    };

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    document.addEventListener('mousemove', this.onMouseMoveBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);
    window.addEventListener('blur', this.onWindowBlurBound);
    document.addEventListener('visibilitychange', this.onVisibilityChangeBound);

    this.syncCamera(0);
  }

  public requestPointerLock(): void {
    try {
      if (document.pointerLockElement !== this.domElement && this.domElement.requestPointerLock) {
        const res = this.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {
            // Pointer lock may be rejected in headless/non-gesture contexts
          });
        }
      }
    } catch {
      // Ignore unsupported pointer lock errors
    }
  }

  public exitPointerLock(): void {
    try {
      if (document.pointerLockElement && document.exitPointerLock) {
        document.exitPointerLock();
      }
    } catch {
      // Ignore
    }
  }

  public isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  public getIsMoving(): boolean {
    return this.isMoving;
  }

  public getIsSprinting(): boolean {
    return this.isSprinting;
  }

  public addShakeTrauma(amount: number): void {
    this.shakeTrauma = Math.min(1.0, this.shakeTrauma + amount);
  }

  public clearKeys(): void {
    this.keys.clear();
    this.isMoving = false;
    this.isSprinting = false;
  }

  public reset(): void {
    this.clearKeys();
    this.position.set(PLAYER_SPAWN.x, PLAYER_EYE_HEIGHT, PLAYER_SPAWN.z);
    this.yaw = PLAYER_SPAWN.yaw;
    this.pitch = PLAYER_SPAWN.pitch;
    this.bobDistance = 0;
    this.stepAccum = 0;
    this.shakeTrauma = 0;
    this.syncCamera(0);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    this.keys.add(e.code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.pointerLocked) return;
    // Clamp extreme pointer jump spikes on initial lock
    const dx = THREE.MathUtils.clamp(e.movementX || 0, -140, 140);
    const dy = THREE.MathUtils.clamp(e.movementY || 0, -140, 140);

    this.yaw -= dx * MOUSE_SENSITIVITY;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch - dy * MOUSE_SENSITIVITY,
      -MAX_PITCH,
      MAX_PITCH,
    );
  }

  private handlePointerLockChange(): void {
    this.pointerLocked = document.pointerLockElement === this.domElement;
    if (!this.pointerLocked) {
      this.clearKeys();
    }
    this.callbacks.onPointerLockChange(this.pointerLocked);
  }

  public update(dt: number, active: boolean): void {
    if (!active) {
      this.isMoving = false;
      this.isSprinting = false;
      return;
    }

    // Keyboard look fallback (Q/ArrowLeft/ArrowRight if user plays without pointer lock)
    const turnSpeed = 1.9;
    if (this.keys.has('ArrowLeft')) this.yaw += turnSpeed * dt;
    if (this.keys.has('ArrowRight')) this.yaw -= turnSpeed * dt;

    let forwardInput = 0;
    let strafeInput = 0;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forwardInput += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forwardInput -= 1;
    if (this.keys.has('KeyD')) strafeInput += 1;
    if (this.keys.has('KeyA')) strafeInput -= 1;

    const wantsMove = forwardInput !== 0 || strafeInput !== 0;
    const shiftHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    this.isSprinting = wantsMove && shiftHeld && forwardInput >= 0;

    const speed = this.isSprinting ? SPRINT_SPEED : WALK_SPEED;

    if (wantsMove) {
      // Forward vector in XZ plane from yaw (yaw=0 faces -Z)
      this.forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      this.right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

      this.moveVec
        .set(0, 0, 0)
        .addScaledVector(this.forward, forwardInput)
        .addScaledVector(this.right, strafeInput);

      if (this.moveVec.lengthSq() > 0) {
        this.moveVec.normalize().multiplyScalar(speed * dt);
      }

      const prevX = this.position.x;
      const prevZ = this.position.z;
      const resolved = this.collision.resolveMovement(
        prevX,
        prevZ,
        this.moveVec.x,
        this.moveVec.z,
        PLAYER_RADIUS,
      );

      this.position.x = resolved.x;
      this.position.z = resolved.z;

      const movedDist = Math.hypot(resolved.x - prevX, resolved.z - prevZ);
      this.isMoving = movedDist > 0.0005;

      if (this.isMoving) {
        this.bobDistance += movedDist;
        this.stepAccum += movedDist;
        const stride = this.isSprinting ? FOOTSTEP_STRIDE_SPRINT : FOOTSTEP_STRIDE_WALK;
        if (this.stepAccum >= stride) {
          this.stepAccum = 0;
          this.callbacks.onFootstep(this.isSprinting);
        }
      }
    } else {
      this.isMoving = false;
      this.stepAccum = Math.min(this.stepAccum, 0.8);
    }

    // Decay camera shake trauma smoothly
    if (this.shakeTrauma > 0) {
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 0.95);
    }

    this.syncCamera(dt);
  }

  public syncCamera(dt: number): void {
    this.shakeClock += dt;

    // Distance-synced subtle vertical head bob (zero skating)
    const bobAmp = this.isMoving ? (this.isSprinting ? 0.045 : 0.026) : 0;
    const bobOffset = Math.sin(this.bobDistance * 3.8) * bobAmp;

    // Decaying trauma^2 rotational shake for jumpscare
    const shake = this.shakeTrauma * this.shakeTrauma;
    const shakePitch = shake * Math.sin(this.shakeClock * 47.0) * 0.045;
    const shakeYaw = shake * Math.cos(this.shakeClock * 39.0) * 0.045;
    const shakeRoll = shake * Math.sin(this.shakeClock * 53.0) * 0.035;

    this.camera.position.set(this.position.x, PLAYER_EYE_HEIGHT + bobOffset, this.position.z);
    this.euler.set(
      THREE.MathUtils.clamp(this.pitch + shakePitch, -MAX_PITCH, MAX_PITCH),
      this.yaw + shakeYaw,
      shakeRoll,
      'YXZ',
    );
    this.camera.quaternion.setFromEuler(this.euler);
  }

  public dispose(): void {
    this.exitPointerLock();
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    document.removeEventListener('mousemove', this.onMouseMoveBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
    window.removeEventListener('blur', this.onWindowBlurBound);
    document.removeEventListener('visibilitychange', this.onVisibilityChangeBound);
  }
}
