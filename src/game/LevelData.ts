import type { DocumentNote } from './GameState';

export interface AABB {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  solid: boolean;
}

export interface WallSegment {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
  material?: 'ward' | 'security' | 'utility';
}

export interface RoomZone {
  id: string;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorType: 'linoleum' | 'utility' | 'security';
}

export interface DoorSpec {
  id: string;
  label: string;
  hingeX: number;
  hingeZ: number;
  width: number;
  height: number;
  thickness: number;
  /** Orientation of the closed door leaf along axis */
  axis: 'x' | 'z';
  /** Swing direction sign (+1 or -1) */
  swingDir: 1 | -1;
  maxOpenAngle: number;
  locked: boolean;
  requiresKeycard: boolean;
  isExit?: boolean;
  collider: AABB;
}

export interface PropPlacement {
  id: string;
  kind:
    | 'reception_desk'
    | 'hospital_bed'
    | 'nightstand'
    | 'wheelchair'
    | 'shelf_rack'
    | 'supply_crates'
    | 'gurney'
    | 'breaker_cabinet'
    | 'transformer'
    | 'waiting_bench'
    | 'iv_stand';
  x: number;
  z: number;
  rotationY: number;
  collider?: { halfW: number; halfD: number };
}

export interface SignPlacement {
  id: string;
  text: string;
  subtext?: string;
  x: number;
  y: number;
  z: number;
  rotationY: number;
  width: number;
  height: number;
  variant: 'directory' | 'exit' | 'restricted' | 'room';
}

export const CEILING_HEIGHT = 3.2;
export const DOOR_HEIGHT = 2.35;
export const PLAYER_EYE_HEIGHT = 1.65;
export const PLAYER_RADIUS = 0.36;

export const PLAYER_SPAWN = {
  x: 0,
  z: 11.4,
  yaw: 0, // Faces -Z straight down Main Entrance Corridor toward Reception
  pitch: 0,
};

export const JUMPSCARE_TRIGGER_ZONE: AABB = {
  id: 'trigger_corridor_scare',
  minX: -1.9,
  maxX: 1.9,
  minZ: 4.4,
  maxZ: 9.4,
  solid: false,
};

export const JUMPSCARE_SPAWN_POS = {
  x: 0,
  y: 0,
  z: 1.95,
};

export const KEYCARD_POSITION = {
  x: -11.95,
  y: 0.78,
  z: -3.55,
};

export const ELECTRICAL_SWITCH_POSITION = {
  x: 9.5,
  y: 1.38,
  z: -9.85,
};

export const EXIT_TRIGGER_ZONE: AABB = {
  id: 'trigger_exit',
  minX: -1.4,
  maxX: 1.4,
  minZ: -16.6,
  maxZ: -14.8,
  solid: false,
};

export const HOSPITAL_DOCUMENTS: Record<string, DocumentNote> = {
  doc_reception: {
    id: 'doc_reception',
    title: 'Night Shift Handover — Ward 4B',
    subtitle: 'Reception Intake Desk · Oct 14, 02:18',
    body: [
      'Evacuation order came through forty minutes ago. North Security Corridor doors locked automatically when the main grid tripped.',
      'Nurse Mercer left her Level 2 Security Keycard on the far bedside table inside the West Patient Room during the rush.',
      'Auxiliary breaker in the Northeast Electrical Room (through East Storage) still runs the wing lighting if the corridor tubes fail again.',
    ],
  },
  doc_patient: {
    id: 'doc_patient',
    title: 'Observation Chart #409',
    subtitle: 'West Patient Wing · Unassigned Bed',
    body: [
      'Patient woke disoriented after sedation. No intake bracelet on record.',
      'Staff reported a tall figure standing motionless beneath the Main Entrance archway whenever the red emergency sconce cycles.',
      'Do not turn off your flashlight in the halls. Get the keycard and head north through Reception.',
    ],
  },
  doc_storage: {
    id: 'doc_storage',
    title: 'Maintenance Notice — Panel C',
    subtitle: 'East Storage & Utility Wing',
    body: [
      'Fluorescent ballasts along Reception and Storage have been surging since midnight.',
      'Throw the auxiliary lever in the Electrical Room north of here to restore steady wing lighting and stabilize the emergency beacons.',
    ],
  },
};

export const DOCUMENT_PLACEMENTS = [
  { id: 'doc_reception', x: 0.55, y: 1.07, z: -1.15, rotationY: 0.18 },
  { id: 'doc_patient', x: -8.35, y: 0.79, z: 0.75, rotationY: -0.3 },
  { id: 'doc_storage', x: 7.55, y: 0.87, z: 1.45, rotationY: 0.42 },
];

export const ROOMS: RoomZone[] = [
  {
    id: 'main_corridor',
    name: 'Main Entrance Corridor',
    minX: -2.0,
    maxX: 2.0,
    minZ: 2.0,
    maxZ: 13.5,
    floorType: 'linoleum',
  },
  {
    id: 'reception',
    name: 'Reception Area',
    minX: -6.5,
    maxX: 6.5,
    minZ: -4.5,
    maxZ: 2.0,
    floorType: 'linoleum',
  },
  {
    id: 'patient_room',
    name: 'Patient Room',
    minX: -13.5,
    maxX: -6.5,
    minZ: -5.5,
    maxZ: 2.5,
    floorType: 'linoleum',
  },
  {
    id: 'storage_room',
    name: 'Storage Room',
    minX: 6.5,
    maxX: 12.5,
    minZ: -5.0,
    maxZ: 2.5,
    floorType: 'utility',
  },
  {
    id: 'electrical_room',
    name: 'Electrical Room',
    minX: 6.5,
    maxX: 12.5,
    minZ: -10.0,
    maxZ: -5.0,
    floorType: 'utility',
  },
  {
    id: 'security_corridor',
    name: 'Restricted Security Corridor',
    minX: -2.2,
    maxX: 2.2,
    minZ: -15.5,
    maxZ: -4.5,
    floorType: 'security',
  },
];

// Full-height walls (solid colliders) and doorway transoms (minY > 0 -> visual only, walkable beneath)
export const WALL_SEGMENTS: WallSegment[] = [
  // Main Entrance Corridor
  { id: 'w_corr_s', minX: -2.24, maxX: 2.24, minZ: 13.5, maxZ: 13.74, material: 'ward' },
  { id: 'w_corr_w', minX: -2.24, maxX: -2.0, minZ: 2.0, maxZ: 13.5, material: 'ward' },
  { id: 'w_corr_e', minX: 2.0, maxX: 2.24, minZ: 2.0, maxZ: 13.5, material: 'ward' },

  // Reception South walls flanking archway
  { id: 'w_rec_sw', minX: -6.74, maxX: -2.0, minZ: 2.0, maxZ: 2.24, material: 'ward' },
  { id: 'w_rec_se', minX: 2.0, maxX: 6.74, minZ: 2.0, maxZ: 2.24, material: 'ward' },

  // Reception North walls flanking Security Doorway (x: -0.8..0.8)
  { id: 'w_rec_nw', minX: -6.74, maxX: -0.8, minZ: -4.74, maxZ: -4.5, material: 'ward' },
  { id: 'w_rec_ne', minX: 0.8, maxX: 6.74, minZ: -4.74, maxZ: -4.5, material: 'ward' },
  {
    id: 't_sec_door',
    minX: -0.8,
    maxX: 0.8,
    minZ: -4.74,
    maxZ: -4.5,
    minY: DOOR_HEIGHT,
    maxY: CEILING_HEIGHT,
    material: 'security',
  },

  // Wall between Reception and Patient Room (x: -6.74..-6.5, doorway z: -2.3..-0.9)
  { id: 'w_pat_rec_n', minX: -6.74, maxX: -6.5, minZ: -5.74, maxZ: -2.3, material: 'ward' },
  { id: 'w_pat_rec_s', minX: -6.74, maxX: -6.5, minZ: -0.9, maxZ: 2.74, material: 'ward' },
  {
    id: 't_pat_door',
    minX: -6.74,
    maxX: -6.5,
    minZ: -2.3,
    maxZ: -0.9,
    minY: DOOR_HEIGHT,
    maxY: CEILING_HEIGHT,
    material: 'ward',
  },

  // Patient Room perimeter
  { id: 'w_pat_w', minX: -13.74, maxX: -13.5, minZ: -5.74, maxZ: 2.74, material: 'ward' },
  { id: 'w_pat_n', minX: -13.5, maxX: -6.74, minZ: -5.74, maxZ: -5.5, material: 'ward' },
  { id: 'w_pat_s', minX: -13.5, maxX: -6.74, minZ: 2.5, maxZ: 2.74, material: 'ward' },

  // Wall between Reception and Storage Room (x: 6.5..6.74, doorway z: -2.3..-0.9)
  { id: 'w_sto_rec_n', minX: 6.5, maxX: 6.74, minZ: -5.24, maxZ: -2.3, material: 'ward' },
  { id: 'w_sto_rec_s', minX: 6.5, maxX: 6.74, minZ: -0.9, maxZ: 2.74, material: 'ward' },
  {
    id: 't_sto_door',
    minX: 6.5,
    maxX: 6.74,
    minZ: -2.3,
    maxZ: -0.9,
    minY: DOOR_HEIGHT,
    maxY: CEILING_HEIGHT,
    material: 'ward',
  },

  // Storage & Electrical East & South outer walls
  { id: 'w_east_outer', minX: 12.5, maxX: 12.74, minZ: -10.24, maxZ: 2.74, material: 'utility' },
  { id: 'w_sto_s', minX: 6.74, maxX: 12.5, minZ: 2.5, maxZ: 2.74, material: 'utility' },

  // Wall between Storage Room and Electrical Room (z: -5.24..-5.0, doorway x: 8.8..10.2)
  { id: 'w_elec_s_w', minX: 6.5, maxX: 8.8, minZ: -5.24, maxZ: -5.0, material: 'utility' },
  { id: 'w_elec_s_e', minX: 10.2, maxX: 12.5, minZ: -5.24, maxZ: -5.0, material: 'utility' },
  {
    id: 't_elec_door',
    minX: 8.8,
    maxX: 10.2,
    minZ: -5.24,
    maxZ: -5.0,
    minY: DOOR_HEIGHT,
    maxY: CEILING_HEIGHT,
    material: 'utility',
  },

  // Electrical Room West & North outer walls
  { id: 'w_elec_w', minX: 6.5, maxX: 6.74, minZ: -10.24, maxZ: -5.24, material: 'utility' },
  { id: 'w_elec_n', minX: 6.74, maxX: 12.5, minZ: -10.24, maxZ: -10.0, material: 'utility' },

  // Restricted Security Corridor
  { id: 'w_sec_w', minX: -2.44, maxX: -2.2, minZ: -15.74, maxZ: -4.74, material: 'security' },
  { id: 'w_sec_e', minX: 2.2, maxX: 2.44, minZ: -15.74, maxZ: -4.74, material: 'security' },
  // Exit wall flanking Exit Doorway (x: -1.0..1.0)
  { id: 'w_exit_w', minX: -2.2, maxX: -1.0, minZ: -15.74, maxZ: -15.5, material: 'security' },
  { id: 'w_exit_e', minX: 1.0, maxX: 2.2, minZ: -15.74, maxZ: -15.5, material: 'security' },
  {
    id: 't_exit_door',
    minX: -1.0,
    maxX: 1.0,
    minZ: -15.74,
    maxZ: -15.5,
    minY: DOOR_HEIGHT,
    maxY: CEILING_HEIGHT,
    material: 'security',
  },
];

export const DOORS: DoorSpec[] = [
  {
    id: 'door_patient',
    label: 'Patient Room Door',
    hingeX: -6.62,
    hingeZ: -2.3,
    width: 1.38,
    height: DOOR_HEIGHT,
    thickness: 0.08,
    axis: 'z',
    swingDir: -1, // swings into Patient Room (-X)
    maxOpenAngle: Math.PI * 0.56,
    locked: false,
    requiresKeycard: false,
    collider: {
      id: 'col_door_patient',
      minX: -6.78,
      maxX: -6.46,
      minZ: -2.32,
      maxZ: -0.88,
      solid: true,
    },
  },
  {
    id: 'door_storage',
    label: 'Storage Room Door',
    hingeX: 6.62,
    hingeZ: -2.3,
    width: 1.38,
    height: DOOR_HEIGHT,
    thickness: 0.08,
    axis: 'z',
    swingDir: 1, // swings into Storage Room (+X)
    maxOpenAngle: Math.PI * 0.56,
    locked: false,
    requiresKeycard: false,
    collider: {
      id: 'col_door_storage',
      minX: 6.46,
      maxX: 6.78,
      minZ: -2.32,
      maxZ: -0.88,
      solid: true,
    },
  },
  {
    id: 'door_electrical',
    label: 'Electrical Room Door',
    hingeX: 8.8,
    hingeZ: -5.12,
    width: 1.38,
    height: DOOR_HEIGHT,
    thickness: 0.08,
    axis: 'x',
    swingDir: -1, // swings into Electrical Room (-Z)
    maxOpenAngle: Math.PI * 0.56,
    locked: false,
    requiresKeycard: false,
    collider: {
      id: 'col_door_electrical',
      minX: 8.78,
      maxX: 10.22,
      minZ: -5.28,
      maxZ: -4.96,
      solid: true,
    },
  },
  {
    id: 'door_security',
    label: 'Security Door',
    hingeX: -0.8,
    hingeZ: -4.62,
    width: 1.58,
    height: DOOR_HEIGHT,
    thickness: 0.1,
    axis: 'x',
    swingDir: -1, // swings into Security Corridor (-Z)
    maxOpenAngle: Math.PI * 0.54,
    locked: true,
    requiresKeycard: true,
    collider: {
      id: 'col_door_security',
      minX: -0.82,
      maxX: 0.82,
      minZ: -4.78,
      maxZ: -4.46,
      solid: true,
    },
  },
  {
    id: 'door_exit',
    label: 'Emergency Exit Door',
    hingeX: -1.0,
    hingeZ: -15.62,
    width: 1.98,
    height: DOOR_HEIGHT,
    thickness: 0.1,
    axis: 'x',
    swingDir: -1,
    maxOpenAngle: Math.PI * 0.52,
    locked: false,
    requiresKeycard: false,
    isExit: true,
    collider: {
      id: 'col_door_exit',
      minX: -1.02,
      maxX: 1.02,
      minZ: -15.78,
      maxZ: -15.46,
      solid: true,
    },
  },
];

export const PROPS: PropPlacement[] = [
  // Main Entrance Corridor
  {
    id: 'prop_corr_gurney',
    kind: 'gurney',
    x: -1.42,
    z: 8.9,
    rotationY: 0.06,
    collider: { halfW: 0.46, halfD: 1.05 },
  },
  {
    id: 'prop_corr_wheelchair',
    kind: 'wheelchair',
    x: 1.38,
    z: 5.2,
    rotationY: -2.4,
    collider: { halfW: 0.36, halfD: 0.38 },
  },

  // Reception Area (visual landmark desk + waiting benches)
  {
    id: 'prop_reception_desk',
    kind: 'reception_desk',
    x: 0,
    z: -1.2,
    rotationY: 0,
    collider: { halfW: 1.75, halfD: 0.58 },
  },
  {
    id: 'prop_bench_west',
    kind: 'waiting_bench',
    x: -4.4,
    z: 1.25,
    rotationY: 0,
    collider: { halfW: 1.15, halfD: 0.36 },
  },
  {
    id: 'prop_bench_east',
    kind: 'waiting_bench',
    x: 4.4,
    z: 1.25,
    rotationY: 0,
    collider: { halfW: 1.15, halfD: 0.36 },
  },

  // Patient Room (West Wing)
  {
    id: 'prop_bed_north',
    kind: 'hospital_bed',
    x: -11.9,
    z: -1.5,
    rotationY: Math.PI / 2,
    collider: { halfW: 1.12, halfD: 0.56 },
  },
  {
    id: 'prop_bed_south',
    kind: 'hospital_bed',
    x: -11.9,
    z: 1.15,
    rotationY: Math.PI / 2,
    collider: { halfW: 1.12, halfD: 0.56 },
  },
  {
    id: 'prop_keycard_nightstand',
    kind: 'nightstand',
    x: -11.95,
    z: -3.55,
    rotationY: 0,
    collider: { halfW: 0.38, halfD: 0.36 },
  },
  {
    id: 'prop_patient_nightstand_2',
    kind: 'nightstand',
    x: -8.35,
    z: 0.75,
    rotationY: Math.PI / 2,
    collider: { halfW: 0.36, halfD: 0.38 },
  },
  {
    id: 'prop_patient_iv',
    kind: 'iv_stand',
    x: -10.5,
    z: -2.4,
    rotationY: 0.4,
    collider: { halfW: 0.22, halfD: 0.22 },
  },
  {
    id: 'prop_patient_wheelchair',
    kind: 'wheelchair',
    x: -8.8,
    z: -4.2,
    rotationY: 0.8,
    collider: { halfW: 0.36, halfD: 0.38 },
  },

  // Storage Room (East Wing)
  {
    id: 'prop_shelf_1',
    kind: 'shelf_rack',
    x: 11.75,
    z: -2.5,
    rotationY: -Math.PI / 2,
    collider: { halfW: 0.42, halfD: 1.05 },
  },
  {
    id: 'prop_shelf_2',
    kind: 'shelf_rack',
    x: 11.75,
    z: 0.4,
    rotationY: -Math.PI / 2,
    collider: { halfW: 0.42, halfD: 1.05 },
  },
  {
    id: 'prop_crates_1',
    kind: 'supply_crates',
    x: 7.65,
    z: 1.45,
    rotationY: 0.12,
    collider: { halfW: 0.58, halfD: 0.55 },
  },
  {
    id: 'prop_storage_gurney',
    kind: 'gurney',
    x: 7.45,
    z: -3.85,
    rotationY: 0.03,
    collider: { halfW: 0.46, halfD: 1.02 },
  },

  // Electrical Room (Northeast)
  {
    id: 'prop_breaker_main',
    kind: 'breaker_cabinet',
    x: 9.5,
    z: -9.75,
    rotationY: 0,
    collider: { halfW: 0.9, halfD: 0.28 },
  },
  {
    id: 'prop_transformer_west',
    kind: 'transformer',
    x: 7.5,
    z: -8.2,
    rotationY: Math.PI / 2,
    collider: { halfW: 0.52, halfD: 0.68 },
  },
  {
    id: 'prop_crates_elec',
    kind: 'supply_crates',
    x: 11.65,
    z: -8.8,
    rotationY: -0.25,
    collider: { halfW: 0.55, halfD: 0.55 },
  },
];

export const SIGNS: SignPlacement[] = [
  {
    id: 'sign_ward_directory',
    text: 'WARD 4B — RECEPTION',
    subtext: '← PATIENT ROOM   |   ↑ SECURITY EXIT   |   STORAGE & POWER →',
    x: 0,
    y: 2.65,
    z: 1.98,
    rotationY: 0,
    width: 3.1,
    height: 0.56,
    variant: 'directory',
  },
  {
    id: 'sign_security_door',
    text: 'RESTRICTED EXIT — KEYCARD REQUIRED',
    subtext: 'LEVEL 2 SECURITY CLEARANCE',
    x: 0,
    y: 2.68,
    z: -4.46,
    rotationY: 0,
    width: 2.0,
    height: 0.44,
    variant: 'restricted',
  },
  {
    id: 'sign_patient_room',
    text: 'PATIENT WING 409',
    x: -6.46,
    y: 2.62,
    z: -1.6,
    rotationY: Math.PI / 2,
    width: 1.3,
    height: 0.34,
    variant: 'room',
  },
  {
    id: 'sign_storage_room',
    text: 'STORAGE & UTILITY',
    x: 6.46,
    y: 2.62,
    z: -1.6,
    rotationY: -Math.PI / 2,
    width: 1.3,
    height: 0.34,
    variant: 'room',
  },
  {
    id: 'sign_electrical_room',
    text: 'ELECTRICAL PANEL C',
    x: 9.5,
    y: 2.62,
    z: -4.96,
    rotationY: 0,
    width: 1.4,
    height: 0.34,
    variant: 'room',
  },
  {
    id: 'sign_final_exit',
    text: 'EXIT',
    subtext: 'EMERGENCY STAIRWELL',
    x: 0,
    y: 2.68,
    z: -15.46,
    rotationY: 0,
    width: 1.4,
    height: 0.46,
    variant: 'exit',
  },
];

export function buildStaticColliders(): AABB[] {
  const colliders: AABB[] = [];

  for (const w of WALL_SEGMENTS) {
    // Transoms above doorways (minY >= 2.0) are walkable underneath
    if (w.minY !== undefined && w.minY >= 2.0) continue;
    colliders.push({
      id: `col_${w.id}`,
      minX: w.minX,
      maxX: w.maxX,
      minZ: w.minZ,
      maxZ: w.maxZ,
      solid: true,
    });
  }

  for (const p of PROPS) {
    if (!p.collider) continue;
    colliders.push({
      id: `col_${p.id}`,
      minX: p.x - p.collider.halfW,
      maxX: p.x + p.collider.halfW,
      minZ: p.z - p.collider.halfD,
      maxZ: p.z + p.collider.halfD,
      solid: true,
    });
  }

  return colliders;
}

export function getRoomNameAt(x: number, z: number): string {
  for (const r of ROOMS) {
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
      return r.name;
    }
  }
  return 'Abandoned Ward';
}

export function isPointInAABB(x: number, z: number, box: AABB): boolean {
  return x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ;
}
