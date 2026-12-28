export enum GamePhase {
  MAIN_MENU = 'MAIN_MENU',
  PLAYING = 'PLAYING',
  PAUSED = 'PAUSED',
  JUMPSCARE = 'JUMPSCARE',
  ESCAPING = 'ESCAPING',
  GAME_COMPLETED = 'GAME_COMPLETED',
}

export interface DocumentNote {
  id: string;
  title: string;
  subtitle: string;
  body: string[];
}

export interface AudioSettings {
  masterVolume: number;
  ambientVolume: number;
  muted: boolean;
}

export interface RunSummary {
  clearTimeSeconds: number;
  documentsRead: number;
  totalDocuments: number;
  electricalRestored: boolean;
  scareWitnessed: boolean;
}

export interface HUDNotification {
  id: number;
  text: string;
  tone: 'info' | 'warning' | 'success';
}

export interface GameStateSnapshot {
  phase: GamePhase;
  hasKeycard: boolean;
  electricalRestored: boolean;
  securityDoorUnlocked: boolean;
  scareTriggered: boolean;
  flashlightOn: boolean;
  isSprinting: boolean;
  pointerLocked: boolean;
  objective: string;
  currentRoom: string;
  interactionPrompt: string | null;
  activeDocument: DocumentNote | null;
  documentsReadIds: string[];
  notification: HUDNotification | null;
  elapsedSeconds: number;
  escapeProgress: number;
  audio: AudioSettings;
  runSummary: RunSummary | null;
}

export const TOTAL_DOCUMENTS = 3;

export function computeObjective(state: {
  hasKeycard: boolean;
  securityDoorUnlocked: boolean;
  electricalRestored: boolean;
}): string {
  if (state.securityDoorUnlocked) {
    return 'Proceed down the security corridor and reach the emergency exit';
  }
  if (!state.hasKeycard) {
    return 'Explore the West Patient Wing and find the Security Keycard';
  }
  if (!state.electricalRestored) {
    return 'Reach the Electrical Room and restore auxiliary power';
  }
  return 'Return to Reception and unlock the North Security Door';
}

export function mapPhaseToBodyDatasetState(phase: GamePhase): string {
  switch (phase) {
    case GamePhase.MAIN_MENU:
      return 'title';
    case GamePhase.PLAYING:
    case GamePhase.JUMPSCARE:
    case GamePhase.ESCAPING:
      return 'playing';
    case GamePhase.PAUSED:
      return 'paused';
    case GamePhase.GAME_COMPLETED:
      return 'gameover';
  }
}

export class GameStateManager {
  private state: GameStateSnapshot;
  private notificationCounter = 0;
  private notificationTimer = 0;
  private listeners = new Set<(snapshot: GameStateSnapshot) => void>();

  constructor() {
    this.state = this.createInitialState({
      masterVolume: 0.75,
      ambientVolume: 0.65,
      muted: false,
    });
  }

  private createInitialState(audio: AudioSettings): GameStateSnapshot {
    const hasKeycard = false;
    const electricalRestored = false;
    const securityDoorUnlocked = false;
    return {
      phase: GamePhase.MAIN_MENU,
      hasKeycard,
      electricalRestored,
      securityDoorUnlocked,
      scareTriggered: false,
      flashlightOn: true,
      isSprinting: false,
      pointerLocked: false,
      objective: computeObjective({ hasKeycard, securityDoorUnlocked, electricalRestored }),
      currentRoom: 'Main Entrance Corridor',
      interactionPrompt: null,
      activeDocument: null,
      documentsReadIds: [],
      notification: null,
      elapsedSeconds: 0,
      escapeProgress: 0,
      audio: { ...audio },
      runSummary: null,
    };
  }

  public getSnapshot(): GameStateSnapshot {
    return {
      ...this.state,
      documentsReadIds: [...this.state.documentsReadIds],
      audio: { ...this.state.audio },
      notification: this.state.notification ? { ...this.state.notification } : null,
      activeDocument: this.state.activeDocument ? { ...this.state.activeDocument } : null,
      runSummary: this.state.runSummary ? { ...this.state.runSummary } : null,
    };
  }

  public getPhase(): GamePhase {
    return this.state.phase;
  }

  public canInteract(): boolean {
    return (
      (this.state.phase === GamePhase.PLAYING || this.state.phase === GamePhase.JUMPSCARE) &&
      this.state.activeDocument === null
    );
  }

  public isGameplayActive(): boolean {
    return (
      (this.state.phase === GamePhase.PLAYING || this.state.phase === GamePhase.JUMPSCARE) &&
      this.state.activeDocument === null
    );
  }

  public subscribe(listener: (snapshot: GameStateSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  public startGame(): void {
    const preservedAudio = { ...this.state.audio };
    this.state = this.createInitialState(preservedAudio);
    this.state.phase = GamePhase.PLAYING;
    this.notificationTimer = 0;
    this.emit();
  }

  public restartGame(): void {
    this.startGame();
  }

  public returnToMainMenu(): void {
    const preservedAudio = { ...this.state.audio };
    this.state = this.createInitialState(preservedAudio);
    this.state.phase = GamePhase.MAIN_MENU;
    this.notificationTimer = 0;
    this.emit();
  }

  public pause(): void {
    if (this.state.phase === GamePhase.PLAYING || this.state.phase === GamePhase.JUMPSCARE) {
      this.state.phase = GamePhase.PAUSED;
      this.state.activeDocument = null;
      this.state.interactionPrompt = null;
      this.emit();
    }
  }

  public resume(): void {
    if (this.state.phase === GamePhase.PAUSED) {
      this.state.phase = GamePhase.PLAYING;
      this.emit();
    }
  }

  public beginJumpscare(): boolean {
    if (this.state.scareTriggered || this.state.phase !== GamePhase.PLAYING) {
      return false;
    }
    this.state.scareTriggered = true;
    this.state.phase = GamePhase.JUMPSCARE;
    this.emit();
    return true;
  }

  public endJumpscare(): void {
    if (this.state.phase === GamePhase.JUMPSCARE) {
      this.state.phase = GamePhase.PLAYING;
      this.emit();
    }
  }

  public beginEscape(): boolean {
    if (
      (this.state.phase !== GamePhase.PLAYING &&
        this.state.phase !== GamePhase.JUMPSCARE) ||
      !this.state.securityDoorUnlocked
    ) {
      return false;
    }
    this.state.phase = GamePhase.ESCAPING;
    this.state.interactionPrompt = null;
    this.state.activeDocument = null;
    this.state.escapeProgress = 0;
    this.emit();
    return true;
  }

  public setEscapeProgress(progress: number): void {
    if (this.state.phase !== GamePhase.ESCAPING) return;
    const clamped = Math.max(0, Math.min(1, progress));
    if (Math.abs(clamped - this.state.escapeProgress) > 0.02 || clamped === 1) {
      this.state.escapeProgress = clamped;
      this.emit();
    }
  }

  public completeGame(): void {
    if (
      this.state.phase !== GamePhase.ESCAPING ||
      !this.state.securityDoorUnlocked ||
      this.state.runSummary !== null
    ) return;
    this.state.phase = GamePhase.GAME_COMPLETED;
    this.state.escapeProgress = 1;
    this.state.interactionPrompt = null;
    this.state.activeDocument = null;
    this.state.runSummary = {
      clearTimeSeconds: Math.round(this.state.elapsedSeconds),
      documentsRead: this.state.documentsReadIds.length,
      totalDocuments: TOTAL_DOCUMENTS,
      electricalRestored: this.state.electricalRestored,
      scareWitnessed: this.state.scareTriggered,
    };
    this.emit();
  }

  public collectKeycard(): boolean {
    if (this.state.hasKeycard) return false;
    this.state.hasKeycard = true;
    this.state.objective = computeObjective(this.state);
    this.emit();
    this.pushNotification('Security Keycard acquired — Level 2 Ward Access', 'success', 4.5);
    return true;
  }

  public unlockSecurityDoor(): boolean {
    if (this.state.securityDoorUnlocked) return true;
    if (!this.state.hasKeycard || !this.state.electricalRestored) {
      const missing = [
        !this.state.hasKeycard ? 'Security Keycard' : null,
        !this.state.electricalRestored ? 'auxiliary power' : null,
      ].filter((item): item is string => item !== null);
      this.pushNotification(
        `Security Door locked. Required: ${missing.join(' and ')}.`,
        'warning',
        3.5,
      );
      return false;
    }
    this.state.securityDoorUnlocked = true;
    this.state.objective = computeObjective(this.state);
    this.emit();
    this.pushNotification('Keycard accepted — Restricted Security Corridor unlocked', 'success', 4.0);
    return true;
  }

  public toggleElectricalPower(): boolean {
    // Once the security door is unlocked, power is no longer a reversible prerequisite.
    if (this.state.securityDoorUnlocked) return this.state.electricalRestored;
    this.state.electricalRestored = !this.state.electricalRestored;
    this.state.objective = computeObjective(this.state);
    this.emit();
    this.pushNotification(
      this.state.electricalRestored
        ? 'Auxiliary breaker engaged — ward emergency circuits stabilized'
        : 'Auxiliary breaker disengaged — backup power offline',
      this.state.electricalRestored ? 'success' : 'warning',
      3.5,
    );
    return this.state.electricalRestored;
  }

  public setFlashlightOn(on: boolean): void {
    if (this.state.flashlightOn === on) return;
    this.state.flashlightOn = on;
    this.emit();
  }

  public setPointerLocked(locked: boolean): void {
    if (this.state.pointerLocked === locked) return;
    this.state.pointerLocked = locked;
    this.emit();
  }

  public setInteractionPrompt(prompt: string | null): void {
    if (this.state.interactionPrompt === prompt) return;
    this.state.interactionPrompt = prompt;
    this.emit();
  }

  public setCurrentRoom(room: string): void {
    if (this.state.currentRoom === room) return;
    this.state.currentRoom = room;
    this.emit();
  }

  public setSprinting(sprinting: boolean): void {
    if (this.state.isSprinting === sprinting) return;
    this.state.isSprinting = sprinting;
    this.emit();
  }

  public openDocument(doc: DocumentNote): void {
    this.state.activeDocument = doc;
    if (!this.state.documentsReadIds.includes(doc.id)) {
      this.state.documentsReadIds.push(doc.id);
    }
    this.state.interactionPrompt = null;
    this.emit();
  }

  public closeDocument(): void {
    if (this.state.activeDocument === null) return;
    this.state.activeDocument = null;
    this.emit();
  }

  public pushNotification(
    text: string,
    tone: HUDNotification['tone'] = 'info',
    durationSeconds = 3.5,
  ): void {
    this.notificationCounter += 1;
    this.state.notification = {
      id: this.notificationCounter,
      text,
      tone,
    };
    this.notificationTimer = durationSeconds;
    this.emit();
  }

  public updateAudioSettings(partial: Partial<AudioSettings>): void {
    this.state.audio = {
      ...this.state.audio,
      ...partial,
    };
    this.emit();
  }

  public tick(dt: number): void {
    if (this.state.phase === GamePhase.PLAYING || this.state.phase === GamePhase.JUMPSCARE) {
      this.state.elapsedSeconds += dt;
    }

    if (this.notificationTimer > 0) {
      this.notificationTimer -= dt;
      if (this.notificationTimer <= 0 && this.state.notification !== null) {
        this.state.notification = null;
        this.emit();
      }
    }
  }
}
