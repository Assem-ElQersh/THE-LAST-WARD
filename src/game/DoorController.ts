import * as THREE from 'three';
import { DOORS, type DoorSpec } from './LevelData';
import type { CollisionSystem } from './CollisionSystem';
import type { ProceduralTextureLibrary } from './ProceduralTextures';

export interface DoorRuntime {
  spec: DoorSpec;
  pivot: THREE.Group;
  hitbox: THREE.Mesh;
  readerLedMat?: THREE.MeshStandardMaterial;
  locked: boolean;
  targetOpen: boolean;
  openProgress: number; // 0 = closed, 1 = fully open
}

const PASSABLE_OPEN_THRESHOLD = 0.72;

export class DoorController {
  public readonly doors: DoorRuntime[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor(
    scene: THREE.Scene,
    private collision: CollisionSystem,
    textures: ProceduralTextureLibrary,
  ) {
    const frameMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x202523, roughness: 0.55, metalness: 0.45 }),
    );
    const handleMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x9aa6a4, roughness: 0.25, metalness: 0.85 }),
    );
    const woodDoorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.doorWoodColor,
        roughnessMap: textures.doorWoodRoughness,
        bumpMap: textures.doorWoodBump,
        bumpScale: 0.018,
        color: 0xffffff,
        roughness: 0.86,
        metalness: 0.15,
      }),
    );
    const securityDoorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.doorMetalColor,
        roughnessMap: textures.doorMetalRoughness,
        bumpMap: textures.doorMetalBump,
        bumpScale: 0.02,
        color: 0xffffff,
        roughness: 0.58,
        metalness: 0.58,
      }),
    );
    const exitDoorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.doorMetalColor,
        roughnessMap: textures.doorMetalRoughness,
        bumpMap: textures.doorMetalBump,
        bumpScale: 0.02,
        color: 0x9cb5a8,
        roughness: 0.62,
        metalness: 0.5,
      }),
    );

    for (const spec of DOORS) {
      this.collision.registerDynamicCollider(spec.collider);

      // Door jamb frame anchored cleanly around opening
      const frameGroup = new THREE.Group();
      frameGroup.position.set(spec.hingeX, 0, spec.hingeZ);
      const jambGeo = this.trackGeo(new THREE.BoxGeometry(0.08, spec.height, 0.28));
      const jamb1 = new THREE.Mesh(jambGeo, frameMat);
      jamb1.position.set(0, spec.height / 2, 0);
      frameGroup.add(jamb1);

      const jamb2 = new THREE.Mesh(jambGeo, frameMat);
      if (spec.axis === 'x') {
        jamb2.position.set(spec.width, spec.height / 2, 0);
      } else {
        jamb1.rotation.y = Math.PI / 2;
        jamb2.rotation.y = Math.PI / 2;
        jamb2.position.set(0, spec.height / 2, spec.width);
      }
      frameGroup.add(jamb2);
      scene.add(frameGroup);

      // Hinged door leaf pivot
      const pivot = new THREE.Group();
      pivot.position.set(spec.hingeX, 0, spec.hingeZ);

      const leafMat = spec.isExit
        ? exitDoorMat
        : spec.requiresKeycard
          ? securityDoorMat
          : woodDoorMat;

      const leafGeo =
        spec.axis === 'x'
          ? this.trackGeo(new THREE.BoxGeometry(spec.width, spec.height, spec.thickness))
          : this.trackGeo(new THREE.BoxGeometry(spec.thickness, spec.height, spec.width));

      const leaf = new THREE.Mesh(leafGeo, leafMat);
      if (spec.axis === 'x') {
        leaf.position.set(spec.width * 0.5, spec.height * 0.5, 0);
      } else {
        leaf.position.set(0, spec.height * 0.5, spec.width * 0.5);
      }
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      pivot.add(leaf);

      // Door handle / push bar
      if (spec.isExit) {
        const pushBar = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(spec.width * 0.72, 0.08, 0.18)),
          handleMat,
        );
        pushBar.position.set(spec.width * 0.5, 1.04, 0.05);
        pivot.add(pushBar);
      } else {
        const handleGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 0.035, 0.16));
        const handle = new THREE.Mesh(handleGeo, handleMat);
        if (spec.axis === 'x') {
          handle.position.set(spec.width - 0.18, 1.02, 0);
        } else {
          handle.rotation.y = Math.PI / 2;
          handle.position.set(0, 1.02, spec.width - 0.18);
        }
        pivot.add(handle);
      }

      // Raycast proxy mesh attached to the door pivot
      const hitboxGeo =
        spec.axis === 'x'
          ? this.trackGeo(new THREE.BoxGeometry(spec.width, spec.height, 0.24))
          : this.trackGeo(new THREE.BoxGeometry(0.24, spec.height, spec.width));
      const hitbox = new THREE.Mesh(
        hitboxGeo,
        this.trackMat(new THREE.MeshBasicMaterial({ visible: false })),
      );
      if (spec.axis === 'x') {
        hitbox.position.set(spec.width * 0.5, spec.height * 0.5, 0);
      } else {
        hitbox.position.set(0, spec.height * 0.5, spec.width * 0.5);
      }
      hitbox.userData.blocksInteraction = true;
      pivot.add(hitbox);
      scene.add(pivot);

      // Wall-mounted keycard reader panel beside the Security Door
      let readerLedMat: THREE.MeshStandardMaterial | undefined;
      if (spec.requiresKeycard) {
        const readerGroup = new THREE.Group();
        readerGroup.position.set(spec.hingeX + spec.width + 0.24, 1.32, spec.hingeZ + 0.16);

        const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.18, 0.26, 0.06)), frameMat);
        readerGroup.add(body);

        readerLedMat = this.trackMat(
          new THREE.MeshStandardMaterial({
            color: 0xcc2626,
            emissive: 0xff2c2c,
            emissiveIntensity: 2.0,
            roughness: 0.2,
          }),
        );
        const led = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.09, 0.035, 0.02)), readerLedMat);
        led.position.set(0, 0.06, 0.036);
        readerGroup.add(led);

        scene.add(readerGroup);
      }

      this.doors.push({
        spec,
        pivot,
        hitbox,
        readerLedMat,
        locked: spec.locked,
        targetOpen: false,
        openProgress: 0,
      });
    }
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  public getDoorRuntime(id: string): DoorRuntime | undefined {
    return this.doors.find((d) => d.spec.id === id);
  }

  public unlockAndOpen(door: DoorRuntime): void {
    door.locked = false;
    door.targetOpen = true;
    if (door.readerLedMat) {
      door.readerLedMat.color.setHex(0x28c76f);
      door.readerLedMat.emissive.setHex(0x3be886);
    }
  }

  public toggleOpen(door: DoorRuntime): boolean {
    if (door.locked) return false;
    door.targetOpen = !door.targetOpen;
    return true;
  }

  public forceOpen(id: string): void {
    const door = this.doors.find((d) => d.spec.id === id);
    if (!door) return;
    door.locked = false;
    door.targetOpen = true;
  }

  public update(dt: number): void {
    const alpha = 1 - Math.exp(-5.2 * dt);

    for (const door of this.doors) {
      const goal = door.targetOpen ? 1 : 0;
      door.openProgress += (goal - door.openProgress) * alpha;
      if (Math.abs(goal - door.openProgress) < 0.002) {
        door.openProgress = goal;
      }

      // Apply hinged Y rotation
      const angle = door.openProgress * door.spec.maxOpenAngle;
      const rotSign =
        door.spec.axis === 'x'
          ? door.spec.swingDir === -1
            ? 1
            : -1
          : door.spec.swingDir === -1
            ? -1
            : 1;
      door.pivot.rotation.y = rotSign * angle;

      // Disable collision ONLY when the door has actually opened enough to allow passage
      const isPassable = door.openProgress >= PASSABLE_OPEN_THRESHOLD;
      this.collision.setDynamicColliderSolid(door.spec.collider.id, !isPassable);
    }
  }

  public reset(): void {
    for (const door of this.doors) {
      door.locked = door.spec.locked;
      door.targetOpen = false;
      door.openProgress = 0;
      door.pivot.rotation.y = 0;
      this.collision.setDynamicColliderSolid(door.spec.collider.id, true);
      if (door.readerLedMat) {
        door.readerLedMat.color.setHex(0xcc2626);
        door.readerLedMat.emissive.setHex(0xff2c2c);
      }
    }
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
