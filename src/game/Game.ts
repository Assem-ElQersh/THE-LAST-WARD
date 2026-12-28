import * as THREE from 'three';
import { AudioManager } from './AudioManager';
import { CollisionSystem } from './CollisionSystem';
import { DoorController, type DoorRuntime } from './DoorController';
import { Flashlight } from './Flashlight';
import {
  GamePhase,
  GameStateManager,
  mapPhaseToBodyDatasetState,
  type AudioSettings,
  type GameStateSnapshot,
} from './GameState';
import { InteractionSystem } from './InteractionSystem';
import {
  EXIT_TRIGGER_ZONE,
  HOSPITAL_DOCUMENTS,
  PLAYER_EYE_HEIGHT,
  buildStaticColliders,
  getRoomNameAt,
  isPointInAABB,
} from './LevelData';
import { PlayerController } from './PlayerController';
import { PostProcessing } from './PostProcessing';
import { ScareController } from './ScareController';
import { World } from './World';

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class Game {
  public readonly stateManager = new GameStateManager();

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly isSoftwareGl: boolean;

  private readonly collision: CollisionSystem;
  private readonly world: World;
  private readonly doors: DoorController;
  private readonly flashlight: Flashlight;
  private readonly player: PlayerController;
  private readonly interaction: InteractionSystem;
  private readonly scare: ScareController;
  private readonly audio: AudioManager;
  private readonly postProcessing: PostProcessing | null;

  private readonly container: HTMLElement;
  private frameId = 0;
  private disposed = false;
  private lastTimestamp = 0;
  private menuTourTime = 0;
  private escapeTimer = 0;
  private suppressAutoPauseUntil = 0;

  private readonly onResizeBound: () => void;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onCanvasClickBound: () => void;
  private readonly onContextLostBound: (e: Event) => void;
  private readonly onContextRestoredBound: () => void;
  private readonly unsubscribeState: () => void;

  constructor(container: HTMLElement) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.scene = new THREE.Scene();
    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);

    this.camera = new THREE.PerspectiveCamera(68, width / height, 0.1, 45);
    this.scene.add(this.camera);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    container.appendChild(this.renderer.domElement);

    // Core gameplay subsystems
    this.collision = new CollisionSystem(buildStaticColliders());
    this.audio = new AudioManager();
    this.world = new World(this.scene, this.renderer);
    this.doors = new DoorController(this.scene, this.collision, this.world.textures);
    this.flashlight = new Flashlight(this.camera, this.isSoftwareGl);

    let postProcessing: PostProcessing | null = null;
    if (!this.isSoftwareGl) {
      try {
        postProcessing = new PostProcessing(
          this.renderer,
          this.scene,
          this.camera,
          width,
          height,
        );
      } catch {
        // Keep the direct renderer path if post-processing cannot initialize.
        postProcessing = null;
      }
    }
    this.postProcessing = postProcessing;

    this.player = new PlayerController(
      this.camera,
      this.renderer.domElement,
      this.collision,
      {
        onPointerLockChange: (locked) => {
          this.stateManager.setPointerLocked(locked);
          const phase = this.stateManager.getPhase();
          // Pressing Escape unlocks pointer -> transition cleanly to PAUSED unless suppressed
          if (
            !locked &&
            performance.now() > this.suppressAutoPauseUntil &&
            (phase === GamePhase.PLAYING || phase === GamePhase.JUMPSCARE) &&
            this.stateManager.getSnapshot().activeDocument === null
          ) {
            this.pauseGame();
          }
        },
        onFootstep: (sprinting) => {
          this.audio.playFootstep(sprinting);
        },
      },
    );

    this.interaction = new InteractionSystem(this.camera);
    this.registerInteractables();

    this.scare = new ScareController(
      this.world,
      this.collision,
      this.camera,
      this.player,
      this.audio,
      this.stateManager,
    );

    // Sync body dataset state for accessibility & automated checks
    this.unsubscribeState = this.stateManager.subscribe((snap) => {
      document.body.dataset.state = mapPhaseToBodyDatasetState(snap.phase);
      document.body.dataset.phase = snap.phase;
      document.body.dataset.keycard = snap.hasKeycard ? '1' : '0';
      document.body.dataset.power = snap.electricalRestored ? '1' : '0';
      document.body.dataset.flashlight = snap.flashlightOn ? '1' : '0';
      document.body.dataset.scare = snap.scareTriggered ? '1' : '0';
      document.body.dataset.room = snap.currentRoom;
    });

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.onResizeBound = this.handleResize.bind(this);
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onCanvasClickBound = this.handleCanvasClick.bind(this);
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
    };
    this.onContextRestoredBound = () => {
      this.handleResize();
    };

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    this.renderer.domElement.addEventListener('click', this.onCanvasClickBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    // Support ?autostart=1 for direct gameplay entry (defer AudioContext until first click/key gesture)
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      this.startGame(false, false);
    }

    this.lastTimestamp = performance.now();
    this.renderFrame();
    this.scheduleNextFrame();
  }

  private registerInteractables(): void {
    // 1. Security Keycard (West Patient Room)
    this.interaction.register({
      id: 'item_keycard',
      mesh: this.world.keycardVisual.hitbox,
      isActive: () => !this.stateManager.getSnapshot().hasKeycard,
      getPrompt: () => '[E] Pick up security keycard',
      onInteract: () => {
        if (this.stateManager.collectKeycard()) {
          this.world.setKeycardVisible(false);
          this.audio.playInteractChime();
        }
      },
    });

    // 2. Electrical Switch (Northeast Electrical Room)
    this.interaction.register({
      id: 'device_electrical_switch',
      mesh: this.world.switchVisual.hitbox,
      isActive: () => true,
      getPrompt: () =>
        this.stateManager.getSnapshot().electricalRestored
          ? '[E] Cut auxiliary power switch'
          : '[E] Activate electrical switch',
      onInteract: () => {
        const restored = this.stateManager.toggleElectricalPower();
        this.world.setElectricalPower(restored);
        this.audio.setElectricalPower(restored);
        this.audio.playElectricalSwitch(restored);
      },
    });

    // 3. Readable Hospital Documents
    for (const entry of this.world.documentEntries) {
      const doc = HOSPITAL_DOCUMENTS[entry.id];
      if (!doc) continue;
      this.interaction.register({
        id: entry.id,
        mesh: entry.hitbox,
        isActive: () => true,
        getPrompt: () => `[E] Read document — ${doc.title}`,
        onInteract: () => {
          this.audio.playInteractChime();
          this.suppressAutoPauseUntil = performance.now() + 350;
          this.player.exitPointerLock();
          this.player.clearKeys();
          this.stateManager.openDocument(doc);
        },
      });
    }

    // 4. All Hospital Doors (interior, locked security door, exit door)
    for (const door of this.doors.doors) {
      this.interaction.register({
        id: door.spec.id,
        mesh: door.hitbox,
        maxDistance: 2.7,
        isActive: () => true,
        getPrompt: () => this.getDoorPrompt(door),
        onInteract: () => this.handleDoorInteract(door),
      });
    }
  }

  private getDoorPrompt(door: DoorRuntime): string {
    if (door.spec.isExit) {
      return '[E] Push open Emergency Exit and escape';
    }
    if (door.locked && door.spec.requiresKeycard) {
      const progress = this.stateManager.getSnapshot();
      if (!progress.hasKeycard) return '[E] Security Door (Locked — Keycard required)';
      if (!progress.electricalRestored) return '[E] Security Door (Locked — Auxiliary power required)';
      return '[E] Swipe keycard to unlock Security Door';
    }
    return door.targetOpen ? `[E] Close ${door.spec.label}` : `[E] Open ${door.spec.label}`;
  }

  private handleDoorInteract(door: DoorRuntime): void {
    if (door.spec.isExit) {
      this.beginEscapeSequence();
      return;
    }

    if (door.locked && door.spec.requiresKeycard) {
      const unlocked = this.stateManager.unlockSecurityDoor();
      if (unlocked) {
        this.doors.unlockAndOpen(door);
        this.audio.playKeycardUnlock();
        this.audio.playDoorOpen();
      } else {
        this.audio.playDoorLocked();
      }
      return;
    }

    if (this.doors.toggleOpen(door)) {
      this.audio.playDoorOpen();
    }
  }

  private beginEscapeSequence(): void {
    const progress = this.stateManager.getSnapshot();
    if (
      !progress.securityDoorUnlocked ||
      !isPointInAABB(this.player.position.x, this.player.position.z, EXIT_TRIGGER_ZONE)
    ) {
      return;
    }
    if (!this.stateManager.beginEscape()) return;
    this.escapeTimer = 0;
    this.doors.forceOpen('door_exit');
    this.audio.playDoorOpen();
    this.audio.playEscapeSwell();
    this.suppressAutoPauseUntil = performance.now() + 600;
    this.player.exitPointerLock();
    this.player.clearKeys();
  }

  public startGame(lockPointer = true, fromUserGesture = true): void {
    if (fromUserGesture) {
      this.audio.initFromUserGesture();
    }
    this.resetWorldState();
    this.stateManager.startGame();
    this.audio.setPaused(false);
    if (lockPointer) {
      this.player.requestPointerLock();
    }
  }

  public restartGame(lockPointer = true): void {
    this.audio.initFromUserGesture();
    this.resetWorldState();
    this.stateManager.restartGame();
    this.audio.setPaused(false);
    if (lockPointer) {
      this.player.requestPointerLock();
    }
  }

  public pauseGame(): void {
    const phase = this.stateManager.getPhase();
    if (phase !== GamePhase.PLAYING && phase !== GamePhase.JUMPSCARE) return;
    this.suppressAutoPauseUntil = performance.now() + 300;
    this.player.exitPointerLock();
    this.player.clearKeys();
    this.stateManager.pause();
    this.audio.setPaused(true);
  }

  public resumeGame(lockPointer = true): void {
    if (this.stateManager.getPhase() !== GamePhase.PAUSED) return;
    this.audio.initFromUserGesture();
    this.stateManager.resume();
    this.audio.setPaused(false);
    if (lockPointer) {
      this.player.requestPointerLock();
    }
  }

  public returnToMainMenu(): void {
    this.suppressAutoPauseUntil = performance.now() + 300;
    this.player.exitPointerLock();
    this.resetWorldState();
    this.stateManager.returnToMainMenu();
    this.audio.setPaused(true);
  }

  public closeDocument(relockPointer = true): void {
    this.stateManager.closeDocument();
    if (relockPointer) {
      this.player.requestPointerLock();
    }
  }

  public updateAudioSettings(partial: Partial<AudioSettings>): void {
    this.audio.initFromUserGesture();
    this.stateManager.updateAudioSettings(partial);
    this.audio.applySettings(this.stateManager.getSnapshot().audio);
  }

  public toggleMute(): void {
    const current = this.stateManager.getSnapshot().audio.muted;
    this.updateAudioSettings({ muted: !current });
  }

  public subscribe(listener: (snapshot: GameStateSnapshot) => void): () => void {
    return this.stateManager.subscribe(listener);
  }

  private resetWorldState(): void {
    this.world.reset();
    this.doors.reset();
    this.player.reset();
    this.flashlight.reset();
    this.interaction.clear();
    this.scare.reset();
    this.postProcessing?.reset();
    this.audio.reset();
    this.escapeTimer = 0;
  }

  private handleCanvasClick(): void {
    const snap = this.stateManager.getSnapshot();
    if (
      (snap.phase === GamePhase.PLAYING || snap.phase === GamePhase.JUMPSCARE) &&
      snap.activeDocument === null
    ) {
      this.audio.initFromUserGesture();
      if (!this.player.isPointerLocked()) {
        this.player.requestPointerLock();
      }
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.repeat) return;
    const snap = this.stateManager.getSnapshot();

    // Start from Main Menu with Enter or Space
    if (snap.phase === GamePhase.MAIN_MENU) {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        this.startGame(true);
      }
      return;
    }

    // Close document overlay with E or Escape
    if (snap.activeDocument !== null) {
      if (e.code === 'KeyE' || e.code === 'Escape') {
        e.preventDefault();
        this.closeDocument(false);
      }
      return;
    }

    // Pause / Resume with Escape or P
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (snap.phase === GamePhase.PLAYING || snap.phase === GamePhase.JUMPSCARE) {
        e.preventDefault();
        this.pauseGame();
      } else if (snap.phase === GamePhase.PAUSED && e.code === 'KeyP') {
        e.preventDefault();
        this.resumeGame(true);
      }
      return;
    }

    // Mute shortcut M
    if (e.code === 'KeyM') {
      this.toggleMute();
      return;
    }

    // Gameplay-only controls
    if (!this.stateManager.canInteract()) return;

    // Ensure Web Audio is unlocked on first keypress during gameplay
    this.audio.initFromUserGesture();

    if (e.code === 'KeyF') {
      const on = this.flashlight.toggle();
      this.stateManager.setFlashlightOn(on);
      this.audio.playFlashlightClick();
    } else if (e.code === 'KeyE') {
      this.interaction.triggerCurrent();
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    this.postProcessing?.resize(width, height);
  }

  /** Allows a settings UI to bypass full-screen passes on lower-end hardware. */
  public setPostProcessingEnabled(enabled: boolean): void {
    this.postProcessing?.setEnabled(enabled);
  }

  private renderFrame(): void {
    if (this.postProcessing) {
      this.postProcessing.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private tick(now: number): void {
    if (this.disposed) return;
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    const phase = this.stateManager.getPhase();

    if (phase === GamePhase.MAIN_MENU) {
      this.updateMenuCamera(dt);
      this.world.update(dt);
    } else if (phase === GamePhase.PLAYING || phase === GamePhase.JUMPSCARE) {
      const gameplayActive = this.stateManager.isGameplayActive();
      this.stateManager.tick(dt);
      this.player.update(dt, gameplayActive);
      this.doors.update(dt);
      this.world.update(dt);
      this.scare.update(dt, gameplayActive);
      this.flashlight.update(
        dt,
        this.player.getIsMoving(),
        this.player.getIsSprinting(),
        this.scare.getFlashlightFlicker(),
      );
      this.audio.update(dt, gameplayActive);

      // Update current room name and sprint state
      const roomName = getRoomNameAt(this.player.position.x, this.player.position.z);
      this.stateManager.setCurrentRoom(roomName);
      this.stateManager.setSprinting(this.player.getIsSprinting());

      // Check center-screen raycast interactable
      const prompt = this.interaction.update(
        this.stateManager.canInteract(),
        this.world.getInteractionBlockers(),
      );
      this.stateManager.setInteractionPrompt(prompt);

      // If player opens exit door and walks into exit threshold
      if (isPointInAABB(this.player.position.x, this.player.position.z, EXIT_TRIGGER_ZONE)) {
        const exitDoor = this.doors.getDoorRuntime('door_exit');
        if (exitDoor && exitDoor.openProgress > 0.5) {
          this.beginEscapeSequence();
        }
      }
    } else if (phase === GamePhase.ESCAPING) {
      this.escapeTimer += dt;
      this.doors.update(dt);
      this.world.update(dt);
      const progress = Math.min(1, this.escapeTimer / 2.2);
      // Smoothly glide camera forward through the open exit doors toward cold night mist
      this.camera.position.z = THREE.MathUtils.lerp(
        this.camera.position.z,
        -17.4,
        1 - Math.exp(-2.1 * dt),
      );
      this.camera.position.x = THREE.MathUtils.lerp(
        this.camera.position.x,
        0,
        1 - Math.exp(-3.0 * dt),
      );
      this.camera.position.y = PLAYER_EYE_HEIGHT;
      this.camera.lookAt(0, PLAYER_EYE_HEIGHT, -20);
      this.stateManager.setEscapeProgress(progress);

      if (progress >= 1) {
        this.stateManager.completeGame();
      }
    } else if (phase === GamePhase.PAUSED || phase === GamePhase.GAME_COMPLETED) {
      // Frozen simulation during pause / completion
    }

    this.postProcessing?.update(dt, this.scare.getVisualIntensity());
    this.renderFrame();
    this.scheduleNextFrame();
  }

  private updateMenuCamera(dt: number): void {
    this.menuTourTime += dt;
    // Slow atmospheric surveillance drift down the abandoned Main Entrance Corridor
    const swayX = Math.sin(this.menuTourTime * 0.28) * 0.55;
    const driftZ = 10.6 + Math.cos(this.menuTourTime * 0.18) * 1.15;
    this.camera.position.set(swayX, 1.72, driftZ);
    this.camera.lookAt(0.25, 1.48, -1.6);
    this.flashlight.setEnabled(true);
    this.flashlight.update(dt, false, false, 0);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        this.tick(performance.now());
      });
    } else {
      this.frameId = requestAnimationFrame((now) => this.tick(now));
    }
  }

  /**
   * Software-WebGL frame pacing using WebGL2 fenceSync so headless SwiftShader
   * completes each draw before queuing the next frame, keeping the browser responsive.
   */
  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    this.unsubscribeState();
    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    this.renderer.domElement.removeEventListener('click', this.onCanvasClickBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.player.dispose();
    this.flashlight.dispose();
    this.postProcessing?.dispose();
    this.doors.dispose();
    this.world.dispose();
    this.audio.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
