import type { AABB } from './LevelData';

export interface Vec2 {
  x: number;
  z: number;
}

const MAX_STEP_DISTANCE = 0.12;
const PUSH_EPSILON = 0.0005;

export class CollisionSystem {
  private staticColliders: AABB[] = [];
  private dynamicColliders = new Map<string, AABB>();

  constructor(staticColliders: AABB[] = []) {
    this.staticColliders = staticColliders.map((c) => ({ ...c }));
  }

  public registerDynamicCollider(box: AABB): void {
    this.dynamicColliders.set(box.id, { ...box });
  }

  public setDynamicColliderSolid(id: string, solid: boolean): void {
    const existing = this.dynamicColliders.get(id);
    if (existing) {
      existing.solid = solid;
    }
  }

  public isDynamicColliderSolid(id: string): boolean {
    return this.dynamicColliders.get(id)?.solid ?? false;
  }

  public getAllSolidColliders(): AABB[] {
    const result: AABB[] = [];
    for (const c of this.staticColliders) {
      if (c.solid) result.push(c);
    }
    for (const c of this.dynamicColliders.values()) {
      if (c.solid) result.push(c);
    }
    return result;
  }

  /**
   * Checks whether a circle at (x, z) with given radius overlaps any solid AABB.
   */
  public overlapsAnySolid(x: number, z: number, radius: number): boolean {
    for (const box of this.staticColliders) {
      if (box.solid && circleIntersectsAABB(x, z, radius, box)) return true;
    }
    for (const box of this.dynamicColliders.values()) {
      if (box.solid && circleIntersectsAABB(x, z, radius, box)) return true;
    }
    return false;
  }

  /**
   * Moves a player circle from (startX, startZ) by (dx, dz) using movement substeps
   * and axis-separated resolution against all solid AABBs so the player slides cleanly
   * along walls and never tunnels or gets stuck inside geometry.
   */
  public resolveMovement(
    startX: number,
    startZ: number,
    dx: number,
    dz: number,
    radius: number,
  ): Vec2 {
    const totalDist = Math.hypot(dx, dz);
    if (totalDist === 0) {
      return this.depentrate(startX, startZ, radius);
    }

    const steps = Math.max(1, Math.ceil(totalDist / MAX_STEP_DISTANCE));
    const stepX = dx / steps;
    const stepZ = dz / steps;

    let x = startX;
    let z = startZ;

    for (let s = 0; s < steps; s++) {
      // Resolve X axis first
      x += stepX;
      x = this.resolveAxisX(x, z, radius, stepX);

      // Resolve Z axis second
      z += stepZ;
      z = this.resolveAxisZ(x, z, radius, stepZ);
    }

    return this.depentrate(x, z, radius);
  }

  private resolveAxisX(x: number, z: number, radius: number, moveX: number): number {
    let resolvedX = x;
    const resolveBox = (box: AABB) => {
      if (!box.solid) return;
      if (!circleIntersectsAABB(resolvedX, z, radius, box)) return;

      const closestZ = clamp(z, box.minZ, box.maxZ);
      const dz = z - closestZ;
      const distSqZ = dz * dz;
      if (distSqZ >= radius * radius) return;

      const xAllowance = Math.sqrt(Math.max(0, radius * radius - distSqZ));
      if (moveX > 0) {
        resolvedX = Math.min(resolvedX, box.minX - xAllowance - PUSH_EPSILON);
      } else if (moveX < 0) {
        resolvedX = Math.max(resolvedX, box.maxX + xAllowance + PUSH_EPSILON);
      } else {
        const centerX = (box.minX + box.maxX) * 0.5;
        if (resolvedX < centerX) {
          resolvedX = box.minX - xAllowance - PUSH_EPSILON;
        } else {
          resolvedX = box.maxX + xAllowance + PUSH_EPSILON;
        }
      }
    };

    for (const box of this.staticColliders) resolveBox(box);
    for (const box of this.dynamicColliders.values()) resolveBox(box);
    return resolvedX;
  }

  private resolveAxisZ(x: number, z: number, radius: number, moveZ: number): number {
    let resolvedZ = z;
    const resolveBox = (box: AABB) => {
      if (!box.solid) return;
      if (!circleIntersectsAABB(x, resolvedZ, radius, box)) return;

      const closestX = clamp(x, box.minX, box.maxX);
      const dx = x - closestX;
      const distSqX = dx * dx;
      if (distSqX >= radius * radius) return;

      const zAllowance = Math.sqrt(Math.max(0, radius * radius - distSqX));
      if (moveZ > 0) {
        resolvedZ = Math.min(resolvedZ, box.minZ - zAllowance - PUSH_EPSILON);
      } else if (moveZ < 0) {
        resolvedZ = Math.max(resolvedZ, box.maxZ + zAllowance + PUSH_EPSILON);
      } else {
        const centerZ = (box.minZ + box.maxZ) * 0.5;
        if (resolvedZ < centerZ) {
          resolvedZ = box.minZ - zAllowance - PUSH_EPSILON;
        } else {
          resolvedZ = box.maxZ + zAllowance + PUSH_EPSILON;
        }
      }
    };

    for (const box of this.staticColliders) resolveBox(box);
    for (const box of this.dynamicColliders.values()) resolveBox(box);
    return resolvedZ;
  }

  /**
   * Safety depenetration pass in case a dynamic collider closes near the player.
   */
  private depentrate(x: number, z: number, radius: number): Vec2 {
    let rx = x;
    let rz = z;
    const pushOut = (box: AABB) => {
      if (!box.solid) return;
      const closestX = clamp(rx, box.minX, box.maxX);
      const closestZ = clamp(rz, box.minZ, box.maxZ);
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist + PUSH_EPSILON;
          rx += (dx / dist) * overlap;
          rz += (dz / dist) * overlap;
        } else {
          // Center inside box: push out along shallowest axis
          const penLeft = Math.abs(rx - box.minX);
          const penRight = Math.abs(box.maxX - rx);
          const penTop = Math.abs(rz - box.minZ);
          const penBottom = Math.abs(box.maxZ - rz);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) rx = box.minX - radius - PUSH_EPSILON;
          else if (minPen === penRight) rx = box.maxX + radius + PUSH_EPSILON;
          else if (minPen === penTop) rz = box.minZ - radius - PUSH_EPSILON;
          else rz = box.maxZ + radius + PUSH_EPSILON;
        }
      }
    };

    for (let iter = 0; iter < 2; iter++) {
      for (const box of this.staticColliders) pushOut(box);
      for (const box of this.dynamicColliders.values()) pushOut(box);
    }
    return { x: rx, z: rz };
  }
}

export function circleIntersectsAABB(x: number, z: number, radius: number, box: AABB): boolean {
  const closestX = clamp(x, box.minX, box.maxX);
  const closestZ = clamp(z, box.minZ, box.maxZ);
  const dx = x - closestX;
  const dz = z - closestZ;
  return dx * dx + dz * dz < radius * radius;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}
