import * as THREE from 'three';

export interface InteractableTarget {
  id: string;
  mesh: THREE.Object3D;
  maxDistance?: number;
  isActive: () => boolean;
  getPrompt: () => string;
  onInteract: () => void;
}

const DEFAULT_INTERACT_RANGE = 2.6;

export class InteractionSystem {
  private readonly raycaster = new THREE.Raycaster();
  private readonly centerNdc = new THREE.Vector2(0, 0);
  private readonly targets: InteractableTarget[] = [];
  private readonly targetMeshes: THREE.Object3D[] = [];
  private readonly meshToTarget = new Map<THREE.Object3D, InteractableTarget>();

  private currentTarget: InteractableTarget | null = null;

  constructor(private camera: THREE.PerspectiveCamera) {
    this.raycaster.far = DEFAULT_INTERACT_RANGE;
  }

  public register(target: InteractableTarget): void {
    this.targets.push(target);
    this.targetMeshes.push(target.mesh);
    this.meshToTarget.set(target.mesh, target);
  }

  public update(canInteract: boolean, wallMeshes: THREE.Object3D[]): string | null {
    if (!canInteract) {
      this.currentTarget = null;
      return null;
    }

    this.raycaster.setFromCamera(this.centerNdc, this.camera);
    this.raycaster.far = DEFAULT_INTERACT_RANGE;

    const hits = this.raycaster.intersectObjects(this.targetMeshes, false);
    if (hits.length === 0) {
      this.currentTarget = null;
      return null;
    }

    // Check first active target within range
    for (const hit of hits) {
      const target = this.meshToTarget.get(hit.object);
      if (!target || !target.isActive()) continue;
      const limit = target.maxDistance ?? DEFAULT_INTERACT_RANGE;
      if (hit.distance > limit) continue;

      // Ensure no solid wall occludes the interactable
      this.raycaster.far = hit.distance - 0.05;
      const wallHits = this.raycaster.intersectObjects(wallMeshes, false);
      if (wallHits.length > 0) continue;

      this.currentTarget = target;
      return target.getPrompt();
    }

    this.currentTarget = null;
    return null;
  }

  public triggerCurrent(): boolean {
    if (!this.currentTarget || !this.currentTarget.isActive()) return false;
    this.currentTarget.onInteract();
    return true;
  }

  public clear(): void {
    this.currentTarget = null;
  }
}
