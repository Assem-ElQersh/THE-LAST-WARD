import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CEILING_HEIGHT,
  DOCUMENT_PLACEMENTS,
  ELECTRICAL_SWITCH_POSITION,
  JUMPSCARE_SPAWN_POS,
  KEYCARD_POSITION,
  PROPS,
  ROOMS,
  SIGNS,
  WALL_SEGMENTS,
} from './LevelData';
import { ProceduralTextureLibrary } from './ProceduralTextures';
import {
  PropFactory,
  type ElectricalSwitchVisual,
  type KeycardVisual,
} from './PropFactory';

interface FlickerFixture {
  tubeMat: THREE.MeshStandardMaterial;
  light?: THREE.PointLight;
  baseIntensity: number;
  phase: number;
  stabilizedByPower: boolean;
}

export interface DocumentWorldEntry {
  id: string;
  group: THREE.Group;
  hitbox: THREE.Mesh;
}

export class World {
  public readonly textures: ProceduralTextureLibrary;
  public readonly propFactory: PropFactory;
  public readonly wallMeshes: THREE.Object3D[] = [];
  public readonly interactionBlockers: THREE.Object3D[] = [];
  public readonly keycardVisual: KeycardVisual;
  public readonly switchVisual: ElectricalSwitchVisual;
  public readonly documentEntries: DocumentWorldEntry[] = [];
  public readonly apparition: THREE.Group;

  // Lighting refs for flicker, electrical switch, and scare flash
  public readonly corridorRedLight: THREE.PointLight;
  private readonly corridorRedBulbMat: THREE.MeshStandardMaterial;
  private readonly receptionLight: THREE.PointLight;
  private readonly electricalLight: THREE.PointLight;
  private readonly securityRedLight: THREE.PointLight;
  private readonly patientLight: THREE.PointLight;
  private readonly exitGlowLight: THREE.PointLight;
  private readonly scareRimLight: THREE.PointLight;
  private readonly hemiLight: THREE.HemisphereLight;

  private readonly flickerFixtures: FlickerFixture[] = [];
  private readonly auxTubeMaterials: THREE.MeshStandardMaterial[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private envTexture: THREE.Texture | null = null;
  private powerRestored = false;
  private scareFlashIntensity = 0;
  private time = 0;
  private targetLeverAngle = 0.65;

  constructor(
    public readonly scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
  ) {
    // Atmospheric dark hospital fog matching scene background
    const fogColor = new THREE.Color(0x090d0c);
    scene.background = fogColor;
    scene.fog = new THREE.FogExp2(0x090d0c, 0.072);

    // Procedural RoomEnvironment PMREM so metallic hospital steel/chrome never reflects black void
    const pmrem = new THREE.PMREMGenerator(renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = this.envTexture;
    scene.environmentIntensity = 0.24;
    pmrem.dispose();

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    this.textures = new ProceduralTextureLibrary(maxAniso);
    this.propFactory = new PropFactory(this.textures);

    // Dim cool/warm hemisphere environmental fill (prevents pitch-black unnavigable rooms)
    this.hemiLight = new THREE.HemisphereLight(0x88a49c, 0x26211c, 0.58);
    scene.add(this.hemiLight);

    // Build architectural shell (floors, ceilings, walls, trim, signage)
    this.buildRoomsAndWalls();
    this.buildSigns();
    this.buildCeilingFixtures();

    // Build all hospital props
    for (const prop of PROPS) {
      const meshGroup = this.propFactory.createProp(prop);
      scene.add(meshGroup);
      if (prop.collider) {
        this.interactionBlockers.push(meshGroup);
      }
    }

    // Emergency red wall sconce at Main Corridor / Reception archway (used in scare sequence)
    this.corridorRedBulbMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd93636,
        emissive: 0xff2b2b,
        emissiveIntensity: 2.2,
        roughness: 0.2,
      }),
    );
    this.addEmergencySconce(1.94, 2.48, 3.2, -Math.PI / 2, this.corridorRedBulbMat);
    this.corridorRedLight = new THREE.PointLight(0xd92626, 4.2, 11.5, 1.5);
    this.corridorRedLight.position.set(1.3, 2.45, 3.2);
    scene.add(this.corridorRedLight);

    // Reception desk & hub ambient point light (unshadowed, capped within 5-light budget)
    this.receptionLight = new THREE.PointLight(0xaad1bf, 4.5, 14.0, 1.45);
    this.receptionLight.position.set(0, 2.85, -1.2);
    scene.add(this.receptionLight);

    // Patient Room dim cold bedside/window light
    this.patientLight = new THREE.PointLight(0x7fa4b5, 3.2, 11.5, 1.55);
    this.patientLight.position.set(-10.6, 2.7, -2.0);
    scene.add(this.patientLight);

    // Electrical & Storage utility light (brightens dramatically when switch is flipped!)
    this.electricalLight = new THREE.PointLight(0xd4b681, 2.4, 12.5, 1.5);
    this.electricalLight.position.set(9.5, 2.8, -6.2);
    scene.add(this.electricalLight);

    // Restricted Security Corridor crimson beacon
    const secBulbMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcc2222,
        emissive: 0xff2424,
        emissiveIntensity: 2.4,
        roughness: 0.25,
      }),
    );
    this.addEmergencySconce(-2.14, 2.48, -9.8, Math.PI / 2, secBulbMat);
    this.securityRedLight = new THREE.PointLight(0xd42222, 5.2, 12.5, 1.45);
    this.securityRedLight.position.set(-1.3, 2.5, -9.8);
    scene.add(this.securityRedLight);

    // Exit door glowing green beacon
    this.exitGlowLight = new THREE.PointLight(0x4be096, 4.0, 8.5, 1.5);
    this.exitGlowLight.position.set(0, 2.5, -14.6);
    scene.add(this.exitGlowLight);

    // Cold, unshadowed backlight separates the apparition silhouette from the dark corridor.
    this.scareRimLight = new THREE.PointLight(0x7897ad, 0, 4.6, 1.8);
    this.scareRimLight.position.set(
      JUMPSCARE_SPAWN_POS.x,
      2.0,
      JUMPSCARE_SPAWN_POS.z - 0.95,
    );
    scene.add(this.scareRimLight);

    // Interactive pickups & devices
    this.keycardVisual = this.propFactory.createKeycardPickup(
      KEYCARD_POSITION.x,
      KEYCARD_POSITION.y,
      KEYCARD_POSITION.z,
    );
    scene.add(this.keycardVisual.group);

    this.switchVisual = this.propFactory.createElectricalSwitch(
      ELECTRICAL_SWITCH_POSITION.x,
      ELECTRICAL_SWITCH_POSITION.y,
      ELECTRICAL_SWITCH_POSITION.z,
    );
    scene.add(this.switchVisual.group);

    for (const docSpec of DOCUMENT_PLACEMENTS) {
      const entry = this.propFactory.createDocumentProp(
        docSpec.x,
        docSpec.y,
        docSpec.z,
        docSpec.rotationY,
      );
      scene.add(entry.group);
      this.documentEntries.push({
        id: docSpec.id,
        group: entry.group,
        hitbox: entry.hitbox,
      });
    }

    // Scripted scare apparition positioned at predefined validated spawn
    this.apparition = this.propFactory.createApparition();
    this.apparition.position.set(
      JUMPSCARE_SPAWN_POS.x,
      JUMPSCARE_SPAWN_POS.y,
      JUMPSCARE_SPAWN_POS.z,
    );
    scene.add(this.apparition);

    // Exterior moonlight pocket behind exit door for escape reveal
    const outsideFloor = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(5, 4)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x24312d, roughness: 0.9 })),
    );
    outsideFloor.rotation.x = -Math.PI / 2;
    outsideFloor.position.set(0, -0.01, -17.5);
    scene.add(outsideFloor);

    const exitMistMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x9ec7ba }),
    );
    const mistBackdrop = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(6, 4.2)), exitMistMat);
    mistBackdrop.position.set(0, 1.9, -18.8);
    scene.add(mistBackdrop);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private buildRoomsAndWalls(): void {
    const linoleumMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.linoleumFloorColor,
        roughnessMap: this.textures.linoleumFloorRoughness,
        bumpMap: this.textures.linoleumFloorBump,
        bumpScale: 0.022,
        color: 0xffffff,
        roughness: 0.78,
        metalness: 0.05,
      }),
    );
    const utilityFloorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.utilityFloorColor,
        roughnessMap: this.textures.utilityFloorRoughness,
        bumpMap: this.textures.utilityFloorBump,
        bumpScale: 0.018,
        color: 0xffffff,
        roughness: 0.91,
        metalness: 0.06,
      }),
    );
    const securityFloorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.securityFloorColor,
        roughnessMap: this.textures.securityFloorRoughness,
        bumpMap: this.textures.securityFloorBump,
        bumpScale: 0.02,
        color: 0xffffff,
        roughness: 0.58,
        metalness: 0.35,
      }),
    );
    const ceilingMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.ceilingColor,
        roughnessMap: this.textures.ceilingRoughness,
        bumpMap: this.textures.ceilingBump,
        bumpScale: 0.012,
        color: 0xffffff,
        roughness: 0.95,
        metalness: 0.02,
      }),
    );

    const wardWallMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.wardWallColor,
        roughnessMap: this.textures.wardWallRoughness,
        bumpMap: this.textures.wardWallBump,
        bumpScale: 0.024,
        color: 0xffffff,
        roughness: 0.9,
        metalness: 0.04,
      }),
    );
    const utilityWallMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.utilityWallColor,
        roughnessMap: this.textures.utilityWallRoughness,
        bumpMap: this.textures.utilityWallBump,
        bumpScale: 0.02,
        color: 0xffffff,
        roughness: 0.92,
        metalness: 0.08,
      }),
    );
    const securityWallMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.securityWallColor,
        roughnessMap: this.textures.securityWallRoughness,
        bumpMap: this.textures.securityWallBump,
        bumpScale: 0.018,
        color: 0xffffff,
        roughness: 0.62,
        metalness: 0.42,
      }),
    );

    // Floors and ceilings per room (slightly extended by 0.25m under walls to prevent light leaks)
    for (const room of ROOMS) {
      const w = room.maxX - room.minX + 0.48;
      const d = room.maxZ - room.minZ + 0.48;
      const cx = (room.minX + room.maxX) * 0.5;
      const cz = (room.minZ + room.maxZ) * 0.5;

      const floorMat =
        room.floorType === 'utility'
          ? utilityFloorMat
          : room.floorType === 'security'
            ? securityFloorMat
            : linoleumMat;

      const floor = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(w, d)), floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(cx, 0, cz);
      floor.receiveShadow = true;
      this.scene.add(floor);

      const ceiling = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(w, d)), ceilingMat);
      ceiling.rotation.x = Math.PI / 2;
      ceiling.position.set(cx, CEILING_HEIGHT, cz);
      this.scene.add(ceiling);
    }

    // A few translucent, shared stain decals break up the otherwise repeated corridor flooring.
    const stainMaterial = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.textures.corridorStainOverlay,
        color: 0x899087,
        transparent: true,
        opacity: 0.62,
        alphaTest: 0.012,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        side: THREE.DoubleSide,
      }),
    );
    const floorStains = [
      { x: 0.42, z: 10.2, width: 0.92, depth: 1.5, rotation: 0.22 },
      { x: -0.62, z: 6.55, width: 0.78, depth: 1.25, rotation: -0.34 },
      { x: 0.28, z: 3.1, width: 0.94, depth: 1.35, rotation: 0.48 },
    ];
    for (const stain of floorStains) {
      const decal = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(stain.width, stain.depth)),
        stainMaterial,
      );
      decal.rotation.set(-Math.PI / 2, 0, stain.rotation);
      decal.position.set(stain.x, 0.024, stain.z);
      decal.renderOrder = 1;
      this.scene.add(decal);
    }

    // Walls & doorway transoms with proportional horizontal UV tiling (no texture stretching)
    for (const seg of WALL_SEGMENTS) {
      const w = seg.maxX - seg.minX;
      const d = seg.maxZ - seg.minZ;
      const minY = seg.minY ?? 0;
      const maxY = seg.maxY ?? CEILING_HEIGHT;
      const h = maxY - minY;

      const mat =
        seg.material === 'utility'
          ? utilityWallMat
          : seg.material === 'security'
            ? securityWallMat
            : wardWallMat;

      const geo = this.trackGeo(new THREE.BoxGeometry(w, h, d));
      const uv = geo.attributes.uv;
      const span = Math.max(w, d);
      const uScale = Math.max(1, span / 3.2);
      const vScale = h / CEILING_HEIGHT;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) * uScale, uv.getY(i) * vScale);
      }
      uv.needsUpdate = true;

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(
        (seg.minX + seg.maxX) * 0.5,
        minY + h * 0.5,
        (seg.minZ + seg.maxZ) * 0.5,
      );
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.name = seg.id;
      this.scene.add(mesh);
      this.wallMeshes.push(mesh);
    }

    // Architectural archway frame & corridor wall pilasters for spatial depth and specular highlights
    const trimMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x262e2a, roughness: 0.62, metalness: 0.28 }),
    );
    const pillarGeo = this.trackGeo(new THREE.BoxGeometry(0.18, CEILING_HEIGHT, 0.34));
    const leftPillar = new THREE.Mesh(pillarGeo, trimMat);
    leftPillar.position.set(-1.95, CEILING_HEIGHT / 2, 2.08);
    this.scene.add(leftPillar);
    const rightPillar = new THREE.Mesh(pillarGeo, trimMat);
    rightPillar.position.set(1.95, CEILING_HEIGHT / 2, 2.08);
    this.scene.add(rightPillar);
    const lintel = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.08, 0.26, 0.34)), trimMat);
    lintel.position.set(0, CEILING_HEIGHT - 0.13, 2.08);
    this.scene.add(lintel);

    // Subtle corridor pilasters catching flashlight & emergency light along Main Entrance Corridor
    const pilasterGeo = this.trackGeo(new THREE.BoxGeometry(0.1, CEILING_HEIGHT, 0.16));
    for (const pz of [5.8, 9.6]) {
      const pL = new THREE.Mesh(pilasterGeo, trimMat);
      pL.position.set(-1.97, CEILING_HEIGHT / 2, pz);
      this.scene.add(pL);
      const pR = new THREE.Mesh(pilasterGeo, trimMat);
      pR.position.set(1.97, CEILING_HEIGHT / 2, pz);
      this.scene.add(pR);
    }
  }

  private buildSigns(): void {
    const casingMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1c2120, roughness: 0.5, metalness: 0.6 }),
    );
    for (const sign of SIGNS) {
      const tex = this.textures.createSignTexture(sign);
      const emissiveHex =
        sign.variant === 'exit'
          ? 0x2fd67c
          : sign.variant === 'restricted'
            ? 0x992525
            : 0x5c7c70;

      const faceMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          map: tex,
          color: 0xffffff,
          emissive: emissiveHex,
          emissiveMap: tex,
          emissiveIntensity: sign.variant === 'exit' ? 1.15 : 0.62,
          roughness: 0.35,
        }),
      );

      const group = new THREE.Group();
      group.position.set(sign.x, sign.y, sign.z);
      group.rotation.y = sign.rotationY;

      const casing = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(sign.width + 0.08, sign.height + 0.06, 0.06)),
        casingMat,
      );
      group.add(casing);

      const face = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(sign.width, sign.height)), faceMat);
      face.position.z = 0.036;
      group.add(face);

      this.scene.add(group);
    }
  }

  private buildCeilingFixtures(): void {
    const housingMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2c3230, roughness: 0.55, metalness: 0.5 }),
    );
    const fixtures: {
      x: number;
      z: number;
      rotY: number;
      flicker: boolean;
      aux: boolean;
      dim: boolean;
    }[] = [
      // Main Corridor: flickering tube mid-hall
      { x: 0, z: 8.2, rotY: 0, flicker: true, aux: false, dim: false },
      { x: 0, z: 4.0, rotY: 0, flicker: false, aux: true, dim: true },
      // Reception
      { x: -3.2, z: -1.3, rotY: Math.PI / 2, flicker: false, aux: true, dim: false },
      { x: 3.2, z: -1.3, rotY: Math.PI / 2, flicker: true, aux: true, dim: false },
      // Patient Room
      { x: -10.2, z: -1.5, rotY: 0, flicker: true, aux: true, dim: true },
      // Storage Room
      { x: 9.5, z: -1.5, rotY: 0, flicker: false, aux: true, dim: true },
      // Electrical Room
      { x: 9.5, z: -7.5, rotY: 0, flicker: false, aux: true, dim: true },
      // Security Corridor
      { x: 0, z: -7.8, rotY: 0, flicker: true, aux: false, dim: true },
      { x: 0, z: -12.6, rotY: 0, flicker: false, aux: false, dim: true },
    ];

    const housingGeo = this.trackGeo(new THREE.BoxGeometry(0.28, 0.07, 1.32));
    const tubeGeo = this.trackGeo(new THREE.BoxGeometry(0.18, 0.03, 1.2));

    for (let i = 0; i < fixtures.length; i++) {
      const f = fixtures[i];
      const g = new THREE.Group();
      g.position.set(f.x, CEILING_HEIGHT - 0.04, f.z);
      g.rotation.y = f.rotY;

      const housing = new THREE.Mesh(housingGeo, housingMat);
      g.add(housing);

      const tubeMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xd9eee5,
          emissive: 0x99cbb9,
          emissiveIntensity: f.dim ? 0.22 : 0.85,
          roughness: 0.25,
        }),
      );
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      tube.position.y = -0.04;
      g.add(tube);

      this.scene.add(g);

      if (f.aux) {
        this.auxTubeMaterials.push(tubeMat);
      }
      if (f.flicker) {
        this.flickerFixtures.push({
          tubeMat,
          baseIntensity: f.dim ? 0.35 : 0.9,
          phase: i * 1.9,
          stabilizedByPower: f.aux,
        });
      }
    }
  }

  private addEmergencySconce(
    x: number,
    y: number,
    z: number,
    rotY: number,
    bulbMat: THREE.MeshStandardMaterial,
  ): void {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;

    const mount = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.18, 0.24, 0.08)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x26292a, roughness: 0.5, metalness: 0.7 })),
    );
    g.add(mount);

    const bulb = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 10)), bulbMat);
    bulb.position.z = 0.08;
    g.add(bulb);

    this.scene.add(g);
  }

  public getInteractionBlockers(): THREE.Object3D[] {
    return [
      ...this.wallMeshes,
      ...this.interactionBlockers,
      ...this.propFactory.getInteractionBlockers(),
    ];
  }

  public setElectricalPower(restored: boolean): void {
    this.powerRestored = restored;
    this.targetLeverAngle = restored ? -0.65 : 0.65;

    if (restored) {
      this.switchVisual.indicatorMat.color.setHex(0x28c76f);
      this.switchVisual.indicatorMat.emissive.setHex(0x3be886);
      this.electricalLight.color.setHex(0xcbe8dc);
      this.electricalLight.intensity = 7.8;
      this.receptionLight.intensity = 6.8;
      this.patientLight.intensity = 4.6;
      this.hemiLight.intensity = 0.78;
      for (const m of this.auxTubeMaterials) {
        m.emissiveIntensity = 1.25;
      }
    } else {
      this.switchVisual.indicatorMat.color.setHex(0xcc2c2c);
      this.switchVisual.indicatorMat.emissive.setHex(0xff3b3b);
      this.electricalLight.color.setHex(0xd4b681);
      this.electricalLight.intensity = 2.4;
      this.receptionLight.intensity = 4.5;
      this.patientLight.intensity = 3.2;
      this.hemiLight.intensity = 0.58;
      for (const m of this.auxTubeMaterials) {
        m.emissiveIntensity = 0.24;
      }
    }
  }

  public setKeycardVisible(visible: boolean): void {
    this.keycardVisual.group.visible = visible;
  }

  public setScareFlash(intensity: number): void {
    this.scareFlashIntensity = THREE.MathUtils.clamp(intensity, 0, 1);
  }

  public update(dt: number): void {
    this.time += dt;

    // Smoothly animate electrical breaker lever
    const leverAlpha = 1 - Math.exp(-12 * dt);
    this.switchVisual.leverPivot.rotation.x +=
      (this.targetLeverAngle - this.switchVisual.leverPivot.rotation.x) * leverAlpha;

    // Flickering fluorescent ceiling fixtures
    for (const fx of this.flickerFixtures) {
      if (this.powerRestored && fx.stabilizedByPower) {
        fx.tubeMat.emissiveIntensity = 1.2;
        continue;
      }
      const wave =
        Math.sin(this.time * 13.5 + fx.phase) *
        Math.sin(this.time * 27.3 + fx.phase * 2.1);
      const irregularSurge =
        Math.sin(this.time * 4.7 + fx.phase * 1.31) *
        Math.sin(this.time * 8.9 + fx.phase * 0.73);
      const dropout = wave > 0.58 + irregularSurge * 0.035;
      const shimmer = 0.86 + (Math.sin(this.time * 9.1 + fx.phase) + 1) * 0.07;
      fx.tubeMat.emissiveIntensity = fx.baseIntensity * (dropout ? 0.12 : shimmer);
    }

    // Subtle heartbeat pulse on security corridor emergency red light
    this.securityRedLight.intensity = 4.6 + Math.sin(this.time * 2.6) * 0.85;

    // Main corridor emergency red light (flashes violently during jumpscare, then restores)
    if (this.scareFlashIntensity > 0) {
      const strobe = Math.sin(this.time * 52) > 0 ? 1.0 : 0.15;
      this.corridorRedLight.intensity = 4.2 + this.scareFlashIntensity * 14.0 * strobe;
      this.corridorRedBulbMat.emissiveIntensity = 2.2 + this.scareFlashIntensity * 6.0 * strobe;
      this.scareRimLight.intensity = this.scareFlashIntensity * (1.7 + 0.8 * strobe);
    } else {
      this.scareRimLight.intensity = 0;
      const idlePulse = 3.9 + Math.sin(this.time * 1.9) * 0.45;
      this.corridorRedLight.intensity = idlePulse;
      this.corridorRedBulbMat.emissiveIntensity = 2.0 + Math.sin(this.time * 1.9) * 0.3;
    }

    // Subtle glint on uncollected keycard
    if (this.keycardVisual.group.visible) {
      this.keycardVisual.group.position.y =
        KEYCARD_POSITION.y + Math.sin(this.time * 2.4) * 0.004;
    }

    // Subtle green exit beacon pulse
    this.exitGlowLight.intensity = 3.8 + Math.sin(this.time * 2.2) * 0.4;
  }

  public reset(): void {
    this.setElectricalPower(false);
    this.setKeycardVisible(true);
    this.setScareFlash(0);
    this.scareRimLight.intensity = 0;
    this.apparition.visible = false;
  }

  public dispose(): void {
    this.scene.remove(
      this.hemiLight,
      this.corridorRedLight,
      this.receptionLight,
      this.patientLight,
      this.electricalLight,
      this.securityRedLight,
      this.exitGlowLight,
      this.scareRimLight,
    );
    this.textures.dispose();
    this.propFactory.dispose();
    if (this.envTexture) {
      this.envTexture.dispose();
      this.envTexture = null;
    }
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
