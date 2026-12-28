import * as THREE from 'three';
import type { PropPlacement } from './LevelData';
import type { ProceduralTextureLibrary } from './ProceduralTextures';

export interface ElectricalSwitchVisual {
  group: THREE.Group;
  leverPivot: THREE.Group;
  indicatorMat: THREE.MeshStandardMaterial;
  hitbox: THREE.Mesh;
}

export interface KeycardVisual {
  group: THREE.Group;
  hitbox: THREE.Mesh;
}

export class PropFactory {
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private readonly blockerMeshes: THREE.Object3D[] = [];

  private readonly metalDark: THREE.MeshStandardMaterial;
  private readonly metalChrome: THREE.MeshStandardMaterial;
  private readonly paintedHospitalGreen: THREE.MeshStandardMaterial;
  private readonly mattressMat: THREE.MeshStandardMaterial;
  private readonly pillowMat: THREE.MeshStandardMaterial;
  private readonly woodDeskMat: THREE.MeshStandardMaterial;
  private readonly deskTopMat: THREE.MeshStandardMaterial;
  private readonly rubberMat: THREE.MeshStandardMaterial;
  private readonly crateMat: THREE.MeshStandardMaterial;
  private readonly cardboardMat: THREE.MeshStandardMaterial;
  private readonly monitorScreenMat: THREE.MeshStandardMaterial;
  private readonly contactShadowMat: THREE.MeshBasicMaterial;

  constructor(private textures: ProceduralTextureLibrary) {
    this.metalDark = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.textures.rustedMetalColor,
        roughnessMap: this.textures.rustedMetalRoughness,
        bumpMap: this.textures.rustedMetalBump,
        bumpScale: 0.018,
        roughness: 0.78,
        metalness: 0.62,
      }),
    );
    this.metalChrome = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x8e999b, roughness: 0.24, metalness: 0.85 }),
    );
    this.paintedHospitalGreen = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x4b5e54,
        roughnessMap: this.textures.wardWallRoughness,
        bumpMap: this.textures.wardWallBump,
        bumpScale: 0.012,
        roughness: 0.88,
        metalness: 0.08,
      }),
    );
    this.mattressMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x8d8e83, roughness: 0.92, metalness: 0.02 }),
    );
    this.pillowMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb1b0a5, roughness: 0.95, metalness: 0.0 }),
    );
    this.woodDeskMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x3b352f, roughness: 0.76, metalness: 0.08 }),
    );
    this.deskTopMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x5c645e, roughness: 0.42, metalness: 0.12 }),
    );
    this.rubberMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1a1c1d, roughness: 0.88, metalness: 0.05 }),
    );
    this.crateMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x4f564c, roughness: 0.82, metalness: 0.08 }),
    );
    this.cardboardMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x6e5f48, roughness: 0.92, metalness: 0.02 }),
    );
    this.monitorScreenMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x16382c,
        emissive: 0x246b50,
        emissiveIntensity: 0.9,
        roughness: 0.2,
        metalness: 0.1,
      }),
    );
    this.contactShadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private addContactShadow(group: THREE.Group, radiusX: number, radiusZ: number): void {
    const geo = this.trackGeo(new THREE.CircleGeometry(1, 20));
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, this.contactShadowMat);
    mesh.scale.set(radiusX, 1, radiusZ);
    mesh.position.y = 0.015;
    group.add(mesh);
  }

  public createProp(placement: PropPlacement): THREE.Group {
    let group: THREE.Group;
    switch (placement.kind) {
      case 'reception_desk':
        group = this.buildReceptionDesk();
        break;
      case 'hospital_bed':
        group = this.buildHospitalBed();
        break;
      case 'nightstand':
        group = this.buildNightstand();
        break;
      case 'wheelchair':
        group = this.buildWheelchair();
        break;
      case 'shelf_rack':
        group = this.buildShelfRack();
        break;
      case 'supply_crates':
        group = this.buildSupplyCrates();
        break;
      case 'gurney':
        group = this.buildGurney();
        break;
      case 'breaker_cabinet':
        group = this.buildBreakerCabinet();
        break;
      case 'transformer':
        group = this.buildTransformer();
        break;
      case 'waiting_bench':
        group = this.buildWaitingBench();
        break;
      case 'iv_stand':
        group = this.buildIVStand();
        break;
    }

    group.position.set(placement.x, 0, placement.z);
    group.rotation.y = placement.rotationY;
    group.name = placement.id;
    group.traverse((child) => {
      if (child instanceof THREE.Mesh && child.visible) {
        child.userData.blocksInteraction = true;
        this.blockerMeshes.push(child);
      }
    });
    return group;
  }

  private buildReceptionDesk(): THREE.Group {
    const g = new THREE.Group();
    this.addContactShadow(g, 2.0, 0.85);

    // Main counter body
    const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.4, 1.02, 0.95)), this.woodDeskMat);
    body.position.set(0, 0.51, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Front kick strip
    const kick = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.44, 0.14, 0.99)), this.metalDark);
    kick.position.set(0, 0.07, 0);
    g.add(kick);

    // Countertop overhang
    const top = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.52, 0.07, 1.1)), this.deskTopMat);
    top.position.set(0, 1.05, 0);
    top.receiveShadow = true;
    g.add(top);

    // Raised privacy transaction ledge
    const ledge = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.1, 0.28, 0.24)), this.paintedHospitalGreen);
    ledge.position.set(-0.5, 1.21, 0.36);
    g.add(ledge);

    // Old hospital CRT monitor (subtle green beacon landmark)
    const monitorBase = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.46, 0.36, 0.38)), this.metalDark);
    monitorBase.position.set(-0.75, 1.26, -0.05);
    monitorBase.rotation.y = 0.22;
    g.add(monitorBase);

    const screen = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(0.36, 0.26)), this.monitorScreenMat);
    screen.position.set(-0.71, 1.27, 0.145);
    screen.rotation.y = 0.22;
    g.add(screen);

    // Desk lamp housing + warm glowing shade
    const lampStem = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.02, 0.025, 0.38, 10)), this.metalChrome);
    lampStem.position.set(1.25, 1.26, -0.1);
    g.add(lampStem);

    const lampShadeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3f6b56,
        emissive: 0x6ba87c,
        emissiveIntensity: 0.75,
        roughness: 0.35,
      }),
    );
    const shade = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.14, 0.14, 12)), lampShadeMat);
    shade.position.set(1.25, 1.47, -0.1);
    g.add(shade);

    return g;
  }

  private buildHospitalBed(): THREE.Group {
    const g = new THREE.Group();
    this.addContactShadow(g, 0.65, 1.2);

    // Metal frame
    const frame = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.02, 0.1, 2.08)), this.metalDark);
    frame.position.y = 0.52;
    g.add(frame);

    // 4 legs + caster wheels
    const legGeo = this.trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.52, 8));
    const offsets: [number, number][] = [
      [-0.45, -0.96],
      [0.45, -0.96],
      [-0.45, 0.96],
      [0.45, 0.96],
    ];
    for (const [lx, lz] of offsets) {
      const leg = new THREE.Mesh(legGeo, this.metalChrome);
      leg.position.set(lx, 0.26, lz);
      g.add(leg);
    }

    // Headboard & footboard
    const head = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.04, 0.62, 0.06)), this.paintedHospitalGreen);
    head.position.set(0, 0.84, -1.02);
    g.add(head);

    const foot = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.04, 0.38, 0.06)), this.paintedHospitalGreen);
    foot.position.set(0, 0.72, 1.02);
    g.add(foot);

    // Side safety rails
    const railGeo = this.trackGeo(new THREE.BoxGeometry(0.03, 0.16, 1.15));
    const railL = new THREE.Mesh(railGeo, this.metalChrome);
    railL.position.set(-0.51, 0.76, -0.1);
    g.add(railL);
    const railR = new THREE.Mesh(railGeo, this.metalChrome);
    railR.position.set(0.51, 0.76, -0.1);
    g.add(railR);

    // Mattress & stained sheet
    const mattress = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.96, 0.2, 1.96)), this.mattressMat);
    mattress.position.set(0, 0.66, 0);
    mattress.castShadow = true;
    mattress.receiveShadow = true;
    g.add(mattress);

    // Rumpled pillow
    const pillow = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.62, 0.11, 0.34)), this.pillowMat);
    pillow.position.set(-0.04, 0.81, -0.7);
    pillow.rotation.y = 0.09;
    g.add(pillow);

    return g;
  }

  private buildNightstand(): THREE.Group {
    const g = new THREE.Group();
    this.addContactShadow(g, 0.45, 0.45);

    const cabinet = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.66, 0.72, 0.6)), this.paintedHospitalGreen);
    cabinet.position.y = 0.36;
    cabinet.receiveShadow = true;
    g.add(cabinet);

    const top = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.7, 0.05, 0.64)), this.deskTopMat);
    top.position.y = 0.745;
    top.receiveShadow = true;
    g.add(top);

    const drawer = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.54, 0.18, 0.03)), this.metalDark);
    drawer.position.set(0, 0.54, 0.31);
    g.add(drawer);

    const handle = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.16, 0.025, 0.04)), this.metalChrome);
    handle.position.set(0, 0.54, 0.34);
    g.add(handle);

    return g;
  }

  private buildWheelchair(): THREE.Group {
    const g = new THREE.Group();
    this.addContactShadow(g, 0.48, 0.48);

    // Seat & backrest
    const seat = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.5, 0.06, 0.48)), this.rubberMat);
    seat.position.set(0, 0.5, 0);
    g.add(seat);

    const back = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.5, 0.52, 0.06)), this.rubberMat);
    back.position.set(0, 0.78, -0.22);
    g.add(back);

    // Armrests & push handles
    const armGeo = this.trackGeo(new THREE.BoxGeometry(0.05, 0.04, 0.48));
    const armL = new THREE.Mesh(armGeo, this.metalChrome);
    armL.position.set(-0.27, 0.72, -0.02);
    g.add(armL);
    const armR = new THREE.Mesh(armGeo, this.metalChrome);
    armR.position.set(0.27, 0.72, -0.02);
    g.add(armR);

    // Large side wheels (Torus)
    const wheelGeo = this.trackGeo(new THREE.TorusGeometry(0.32, 0.03, 8, 18));
    wheelGeo.rotateY(Math.PI / 2);
    const wheelL = new THREE.Mesh(wheelGeo, this.rubberMat);
    wheelL.position.set(-0.31, 0.34, -0.04);
    g.add(wheelL);
    const wheelR = new THREE.Mesh(wheelGeo, this.rubberMat);
    wheelR.position.set(0.31, 0.34, -0.04);
    g.add(wheelR);

    // Wheel hubs
    const hubGeo = this.trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.64, 8));
    hubGeo.rotateZ(Math.PI / 2);
    const axle = new THREE.Mesh(hubGeo, this.metalChrome);
    axle.position.set(0, 0.34, -0.04);
    g.add(axle);

    // Footrests
    const foot = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.42, 0.03, 0.16)), this.metalDark);
    foot.position.set(0, 0.16, 0.32);
    g.add(foot);

    return g;
  }

  private buildShelfRack(): THREE.Group {
    const g = new THREE.Group();
    this.addContactShadow(g, 1.0, 0.42);

    const postGeo = this.trackGeo(new THREE.BoxGeometry(0.05, 2.05, 0.05));
    for (const px of [-0.92, 0.92]) {
      for (const pz of [-0.32, 0.32]) {
        const post = new THREE.Mesh(postGeo, this.metalDark);
        post.position.set(px, 1.025, pz);
        g.add(post);
      }
    }

    const shelfGeo = this.trackGeo(new THREE.BoxGeometry(1.9, 0.04, 0.68));
    for (const sy of [0.22, 0.85, 1.48, 2.02]) {
      const shelf = new THREE.Mesh(shelfGeo, this.metalDark);
      shelf.position.y = sy;
      g.add(shelf);
    }

    // Medical supply boxes on shelves
    const box1 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.46, 0.36, 0.44)), this.cardboardMat);
    box1.position.set(-0.42, 0.42, 0);
    g.add(box1);

    const box2 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.52, 0.34, 0.42)), this.crateMat);
    box2.position.set(0.38, 1.04, 0.04);
    box2.rotation.y = 0.08;
    g.add(box2);

    const box3 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.42, 0.3, 0.38)), this.cardboardMat);
    box3.position.set(-0.28, 1.65, -0.02);
    g.add(box3);

    return g;
  }

  private buildSupplyCrates(): THREE.Group {
    const g = new THREE.Group();
    this.addContactShadow(g, 0.68, 0.68);

    const lower = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.95, 0.56, 0.88)), this.crateMat);
    lower.position.set(0, 0.28, 0);
    g.add(lower);

    const mid = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.68, 0.3, 0.62)), this.cardboardMat);
    mid.position.set(-0.08, 0.71, 0.04);
    mid.rotation.y = 0.14;
    g.add(mid);

    const trim = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.98, 0.06, 0.91)), this.metalDark);
    trim.position.set(0, 0.54, 0);
    g.add(trim);

    return g;
  }

  private buildGurney(): THREE.Group {
    const g = new THREE.Group();
    this.addContactShadow(g, 0.5, 1.05);

    const deck = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.76, 0.08, 1.92)), this.metalChrome);
    deck.position.y = 0.82;
    g.add(deck);

    const pad = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.72, 0.12, 1.86)), this.mattressMat);
    pad.position.y = 0.91;
    g.add(pad);

    const lowerTray = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.62, 0.04, 1.45)), this.metalDark);
    lowerTray.position.y = 0.32;
    g.add(lowerTray);

    const legGeo = this.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.8, 8));
    for (const lx of [-0.32, 0.32]) {
      for (const lz of [-0.76, 0.76]) {
        const leg = new THREE.Mesh(legGeo, this.metalChrome);
        leg.position.set(lx, 0.4, lz);
        g.add(leg);
      }
    }

    return g;
  }

  private buildBreakerCabinet(): THREE.Group {
    const g = new THREE.Group();
    this.addContactShadow(g, 1.0, 0.35);

    const chassis = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.65, 2.05, 0.42)), this.metalDark);
    chassis.position.set(0, 1.025, 0);
    g.add(chassis);

    const panelDoor = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.48, 1.82, 0.05)), this.paintedHospitalGreen);
    panelDoor.position.set(0, 1.04, 0.22);
    g.add(panelDoor);

    // Industrial conduits rising to ceiling
    const pipeGeo = this.trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 1.15, 10));
    for (const px of [-0.55, -0.25, 0.25, 0.55]) {
      const pipe = new THREE.Mesh(pipeGeo, this.metalChrome);
      pipe.position.set(px, 2.62, -0.05);
      g.add(pipe);
    }

    return g;
  }

  private buildTransformer(): THREE.Group {
    const g = new THREE.Group();
    this.addContactShadow(g, 0.72, 0.56);

    const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.15, 1.38, 0.86)), this.metalDark);
    body.position.y = 0.69;
    g.add(body);

    // Cooling fins
    const finGeo = this.trackGeo(new THREE.BoxGeometry(0.04, 1.1, 0.94));
    for (let x = -0.45; x <= 0.45; x += 0.15) {
      const fin = new THREE.Mesh(finGeo, this.paintedHospitalGreen);
      fin.position.set(x, 0.69, 0);
      g.add(fin);
    }

    // Ceramic insulators on top
    const insGeo = this.trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 0.28, 10));
    for (const ix of [-0.3, 0, 0.3]) {
      const ins = new THREE.Mesh(insGeo, this.cardboardMat);
      ins.position.set(ix, 1.52, 0);
      g.add(ins);
    }

    return g;
  }

  private buildWaitingBench(): THREE.Group {
    const g = new THREE.Group();
    this.addContactShadow(g, 1.18, 0.38);

    const beam = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.15, 0.08, 0.12)), this.metalDark);
    beam.position.set(0, 0.4, 0);
    g.add(beam);

    const seatGeo = this.trackGeo(new THREE.BoxGeometry(0.58, 0.06, 0.48));
    const backGeo = this.trackGeo(new THREE.BoxGeometry(0.58, 0.44, 0.06));
    for (const sx of [-0.72, 0, 0.72]) {
      const seat = new THREE.Mesh(seatGeo, this.paintedHospitalGreen);
      seat.position.set(sx, 0.46, 0.04);
      g.add(seat);
      const back = new THREE.Mesh(backGeo, this.paintedHospitalGreen);
      back.position.set(sx, 0.71, -0.18);
      g.add(back);
    }

    const legGeo = this.trackGeo(new THREE.BoxGeometry(0.07, 0.42, 0.48));
    const legL = new THREE.Mesh(legGeo, this.metalChrome);
    legL.position.set(-0.92, 0.21, 0);
    g.add(legL);
    const legR = new THREE.Mesh(legGeo, this.metalChrome);
    legR.position.set(0.92, 0.21, 0);
    g.add(legR);

    return g;
  }

  private buildIVStand(): THREE.Group {
    const g = new THREE.Group();
    const base = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.24, 0.26, 0.05, 10)), this.metalDark);
    base.position.y = 0.04;
    g.add(base);

    const pole = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.018, 0.022, 1.92, 8)), this.metalChrome);
    pole.position.y = 1.0;
    g.add(pole);

    const crossBar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.32, 0.02, 0.02)), this.metalChrome);
    crossBar.position.y = 1.94;
    g.add(crossBar);

    const bagMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x99b3a9, roughness: 0.3, transparent: true, opacity: 0.75 }),
    );
    const bag = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.11, 0.22, 0.04)), bagMat);
    bag.position.set(0.12, 1.78, 0);
    g.add(bag);

    return g;
  }

  public createKeycardPickup(x: number, y: number, z: number): KeycardVisual {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const cardMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.keycardColor,
        color: 0xffffff,
        emissive: 0x2c4b3f,
        emissiveIntensity: 0.55,
        roughness: 0.28,
        metalness: 0.15,
      }),
    );
    const card = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.24, 0.012, 0.15)), cardMat);
    card.rotation.y = 0.35;
    group.add(card);

    // Lanyard clip + red fabric strap coiled beside card
    const clip = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.03, 0.02, 0.04)), this.metalChrome);
    clip.position.set(-0.12, 0.01, -0.04);
    group.add(clip);

    const strapMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x8b1e24, roughness: 0.85, emissive: 0x3b0b0d, emissiveIntensity: 0.35 }),
    );
    const strap = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.085, 0.012, 6, 16)), strapMat);
    strap.rotation.x = Math.PI / 2;
    strap.position.set(-0.18, 0.01, -0.05);
    group.add(strap);

    // Generous invisible raycast hitbox for effortless [E] targeting
    const hitbox = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.55, 0.35, 0.55)),
      this.trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    hitbox.position.y = 0.12;
    hitbox.userData.interactionTarget = true;
    group.add(hitbox);

    return { group, hitbox };
  }

  public createElectricalSwitch(x: number, y: number, z: number): ElectricalSwitchVisual {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    // Breaker switch housing box mounted on front of cabinet
    const box = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.36, 0.48, 0.14)), this.metalDark);
    group.add(box);

    const plate = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.28, 0.36, 0.03)), this.metalChrome);
    plate.position.z = 0.075;
    group.add(plate);

    // Indicator light (starts red/amber, flips to green when engaged)
    const indicatorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcc2c2c,
        emissive: 0xff3b3b,
        emissiveIntensity: 1.6,
        roughness: 0.2,
      }),
    );
    const led = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.035, 10, 10)), indicatorMat);
    led.position.set(0, 0.14, 0.095);
    group.add(led);

    // Lever pivot
    const leverPivot = new THREE.Group();
    leverPivot.position.set(0, -0.02, 0.09);
    const arm = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.18, 8)), this.metalChrome);
    arm.position.set(0, 0, 0.08);
    arm.rotation.x = Math.PI / 2;
    leverPivot.add(arm);

    const gripMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x992626, roughness: 0.6 }));
    const grip = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.14, 10)), gripMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(0, 0, 0.16);
    leverPivot.add(grip);

    // Starts angled downward (OFF)
    leverPivot.rotation.x = 0.65;
    group.add(leverPivot);

    const hitbox = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.7, 0.85, 0.55)),
      this.trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    hitbox.position.z = 0.12;
    hitbox.userData.interactionTarget = true;
    group.add(hitbox);

    return { group, leverPivot, indicatorMat, hitbox };
  }

  public createDocumentProp(x: number, y: number, z: number, rotationY: number): { group: THREE.Group; hitbox: THREE.Mesh } {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = rotationY;

    const board = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.28, 0.012, 0.36)), this.woodDeskMat);
    group.add(board);

    const paperMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.documentColor,
        color: 0xffffff,
        emissive: 0x26241d,
        emissiveIntensity: 0.3,
        roughness: 0.9,
      }),
    );
    const paper = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(0.24, 0.31)), paperMat);
    paper.rotation.x = -Math.PI / 2;
    paper.position.y = 0.008;
    group.add(paper);

    const clip = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.09, 0.02, 0.03)), this.metalChrome);
    clip.position.set(0, 0.015, -0.15);
    group.add(clip);

    const hitbox = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.52, 0.32, 0.56)),
      this.trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    hitbox.position.y = 0.1;
    hitbox.userData.interactionTarget = true;
    group.add(hitbox);

    return { group, hitbox };
  }

  /**
   * Builds the unsettling, tall, gaunt humanoid apparition silhouette for the scripted scare.
   * Composite 9-part procedural figure grounded cleanly at y = 0.
   */
  public createApparition(): THREE.Group {
    const g = new THREE.Group();
    const darkFlesh = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0b0c0c,
        roughness: 0.92,
        metalness: 0.05,
        emissive: 0x090203,
        emissiveIntensity: 0.4,
      }),
    );
    const shroudMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x161918,
        roughness: 0.96,
        metalness: 0.0,
      }),
    );
    const eyeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe6e0d5,
      }),
    );

    // Elongated legs
    const legGeo = this.trackGeo(new THREE.CylinderGeometry(0.055, 0.04, 1.05, 8));
    const legL = new THREE.Mesh(legGeo, darkFlesh);
    legL.position.set(-0.11, 0.525, 0);
    g.add(legL);
    const legR = new THREE.Mesh(legGeo, darkFlesh);
    legR.position.set(0.11, 0.525, 0);
    g.add(legR);

    // Tattered hospital gown / elongated torso
    const gown = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.19, 0.28, 1.18, 10)), shroudMat);
    gown.position.set(0, 1.18, 0);
    g.add(gown);

    // Hunched shoulders
    const shoulders = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.54, 0.18, 0.22)), shroudMat);
    shoulders.position.set(0, 1.76, 0.02);
    g.add(shoulders);

    // Unnaturally long hanging arms
    const armGeo = this.trackGeo(new THREE.CylinderGeometry(0.045, 0.032, 0.96, 8));
    const armL = new THREE.Mesh(armGeo, darkFlesh);
    armL.position.set(-0.29, 1.32, 0.04);
    armL.rotation.z = 0.08;
    armL.rotation.x = -0.06;
    g.add(armL);

    const armR = new THREE.Mesh(armGeo, darkFlesh);
    armR.position.set(0.29, 1.32, 0.04);
    armR.rotation.z = -0.08;
    armR.rotation.x = -0.06;
    g.add(armR);

    // Thin neck & slightly tilted head
    const neck = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.05, 0.06, 0.14, 8)), darkFlesh);
    neck.position.set(0, 1.88, 0.04);
    g.add(neck);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 2.04, 0.06);
    headGroup.rotation.z = 0.14; // unsettling head tilt
    const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.135, 12, 12)), darkFlesh);
    head.scale.set(0.88, 1.15, 0.94);
    headGroup.add(head);

    // Subtle pale sunken eye pinpricks catching the emergency red glare
    const eyeGeo = this.trackGeo(new THREE.SphereGeometry(0.016, 6, 6));
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.044, 0.02, 0.115);
    headGroup.add(eyeL);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.044, 0.02, 0.115);
    headGroup.add(eyeR);

    g.add(headGroup);
    g.visible = false;
    return g;
  }


  public getInteractionBlockers(): THREE.Object3D[] {
    return this.blockerMeshes;
  }

  public dispose(): void {
    this.blockerMeshes.length = 0;
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
