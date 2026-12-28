import test from 'node:test';
import assert from 'node:assert/strict';
import { CollisionSystem } from './CollisionSystem';
import {
  buildStaticColliders,
  DOORS,
  ELECTRICAL_SWITCH_POSITION,
  JUMPSCARE_SPAWN_POS,
  KEYCARD_POSITION,
  PLAYER_RADIUS,
  PLAYER_SPAWN,
  getRoomNameAt,
  EXIT_TRIGGER_ZONE,
  isPointInAABB,
} from './LevelData';
import { GamePhase, GameStateManager } from './GameState';
import { InteractionSystem } from './InteractionSystem';
import * as THREE from 'three';

function createLevelCollision(): CollisionSystem {
  const collision = new CollisionSystem(buildStaticColliders());
  for (const door of DOORS) {
    collision.registerDynamicCollider(door.collider);
  }
  return collision;
}

test('player spawn and jumpscare apparition spawn are completely clear of solid colliders', () => {
  const collision = createLevelCollision();
  assert.equal(
    collision.overlapsAnySolid(PLAYER_SPAWN.x, PLAYER_SPAWN.z, PLAYER_RADIUS),
    false,
    'Player spawn must not intersect any wall or prop',
  );
  assert.equal(
    collision.overlapsAnySolid(JUMPSCARE_SPAWN_POS.x, JUMPSCARE_SPAWN_POS.z, 0.35),
    false,
    'Jumpscare apparition spawn must not intersect any wall or prop',
  );
  assert.equal(getRoomNameAt(PLAYER_SPAWN.x, PLAYER_SPAWN.z), 'Main Entrance Corridor');
});

test('player cannot walk through corridor walls even with large single-frame displacement', () => {
  const collision = createLevelCollision();
  // Attempt to push straight through east wall (x = 2.0) by 5 meters in one frame
  const next = collision.resolveMovement(0, 10, 5.0, 0, PLAYER_RADIUS);
  assert.ok(
    next.x <= 2.0 - PLAYER_RADIUS + 0.01,
    `Expected player X (${next.x}) to stop before east wall at x=2.0`,
  );

  // Attempt to push through south entrance wall (z = 13.5)
  const nextSouth = collision.resolveMovement(0, 12.0, 0, 4.0, PLAYER_RADIUS);
  assert.ok(
    nextSouth.z <= 13.5 - PLAYER_RADIUS + 0.01,
    `Expected player Z (${nextSouth.z}) to stop before south wall at z=13.5`,
  );
});

test('player slides diagonally along walls without getting stuck', () => {
  const collision = createLevelCollision();
  const next = collision.resolveMovement(1.5, 10.0, 1.0, -1.5, PLAYER_RADIUS);
  assert.ok(next.x <= 2.0 - PLAYER_RADIUS + 0.01, 'X should stop at east wall');
  assert.ok(next.z < 9.0, 'Z should continue sliding north along the wall');
});

test('security door collider blocks passage while locked and permits passage when opened', () => {
  const collision = createLevelCollision();
  const secDoor = DOORS.find((d) => d.id === 'door_security');
  assert.ok(secDoor, 'Security door must exist');

  // Walk north toward locked security door at z = -4.5
  const blocked = collision.resolveMovement(0, -3.5, 0, -2.5, PLAYER_RADIUS);
  assert.ok(
    blocked.z >= -4.5 + PLAYER_RADIUS - 0.06,
    `Locked security door should block player (got z=${blocked.z})`,
  );

  // Disable door collision once opened enough
  collision.setDynamicColliderSolid(secDoor.collider.id, false);
  const passed = collision.resolveMovement(0, -3.5, 0, -2.5, PLAYER_RADIUS);
  assert.ok(passed.z < -5.5, `Opened security door should allow passage (got z=${passed.z})`);
  assert.equal(getRoomNameAt(passed.x, passed.z), 'Restricted Security Corridor');
});

test('keycard and electrical switch are located inside their target rooms', () => {
  assert.equal(getRoomNameAt(KEYCARD_POSITION.x, KEYCARD_POSITION.z), 'Patient Room');
  assert.equal(
    getRoomNameAt(ELECTRICAL_SWITCH_POSITION.x, ELECTRICAL_SWITCH_POSITION.z),
    'Electrical Room',
  );
});

test('GameStateManager enforces keycard inventory, one-shot scare, pause, and clean restart', () => {
  const gsm = new GameStateManager();
  assert.equal(gsm.getPhase(), GamePhase.MAIN_MENU);
  assert.equal(gsm.canInteract(), false);

  gsm.startGame();
  assert.equal(gsm.getPhase(), GamePhase.PLAYING);
  assert.equal(gsm.canInteract(), true);

  // Security door refuses unlock before keycard
  assert.equal(gsm.unlockSecurityDoor(), false);
  assert.equal(gsm.getSnapshot().securityDoorUnlocked, false);

  // Keycard can only be collected once
  assert.equal(gsm.collectKeycard(), true);
  assert.equal(gsm.collectKeycard(), false);
  assert.equal(gsm.getSnapshot().hasKeycard, true);

  // Keycard alone is insufficient: auxiliary power is mandatory too.
  assert.equal(gsm.unlockSecurityDoor(), false);
  assert.equal(gsm.getSnapshot().securityDoorUnlocked, false);

  // Electrical switch toggles power, then both requirements allow unlocking.
  assert.equal(gsm.toggleElectricalPower(), true);
  assert.equal(gsm.getSnapshot().electricalRestored, true);
  assert.equal(gsm.unlockSecurityDoor(), true);
  assert.equal(gsm.getSnapshot().securityDoorUnlocked, true);

  // Jumpscare triggers strictly once
  assert.equal(gsm.beginJumpscare(), true);
  assert.equal(gsm.getPhase(), GamePhase.JUMPSCARE);
  gsm.endJumpscare();
  assert.equal(gsm.getPhase(), GamePhase.PLAYING);
  assert.equal(gsm.beginJumpscare(), false);

  // Pause prevents interaction
  gsm.pause();
  assert.equal(gsm.getPhase(), GamePhase.PAUSED);
  assert.equal(gsm.canInteract(), false);
  gsm.resume();
  assert.equal(gsm.getPhase(), GamePhase.PLAYING);

  // Completion is gated: it cannot occur before the exit sequence starts.
  gsm.tick(42.4);
  gsm.completeGame();
  assert.equal(gsm.getPhase(), GamePhase.PLAYING);
  assert.equal(gsm.beginEscape(), true);
  assert.equal(gsm.beginEscape(), false);
  gsm.completeGame();
  assert.equal(gsm.getPhase(), GamePhase.GAME_COMPLETED);
  assert.equal(gsm.getSnapshot().runSummary?.clearTimeSeconds, 42);
  assert.equal(gsm.getSnapshot().runSummary?.electricalRestored, true);

  // Restart resets all gameplay flags while preserving audio settings
  gsm.updateAudioSettings({ masterVolume: 0.4, muted: true });
  gsm.restartGame();
  const reset = gsm.getSnapshot();
  assert.equal(reset.phase, GamePhase.PLAYING);
  assert.equal(reset.hasKeycard, false);
  assert.equal(reset.securityDoorUnlocked, false);
  assert.equal(reset.electricalRestored, false);
  assert.equal(reset.scareTriggered, false);
  assert.equal(reset.elapsedSeconds, 0);
  assert.equal(reset.audio.masterVolume, 0.4);
  assert.equal(reset.audio.muted, true);
});


test('objective follows the required keycard -> power -> security door -> exit sequence', () => {
  const gsm = new GameStateManager();
  assert.match(gsm.getSnapshot().objective, /Keycard/i);

  gsm.startGame();
  gsm.collectKeycard();
  assert.match(gsm.getSnapshot().objective, /Electrical Room.*power/i);

  gsm.toggleElectricalPower();
  assert.match(gsm.getSnapshot().objective, /Reception.*Security Door/i);

  gsm.unlockSecurityDoor();
  assert.match(gsm.getSnapshot().objective, /security corridor.*exit/i);
});

test('security door cannot unlock with only one prerequisite', () => {
  const keycardOnly = new GameStateManager();
  keycardOnly.startGame();
  keycardOnly.collectKeycard();
  assert.equal(keycardOnly.unlockSecurityDoor(), false);

  const powerOnly = new GameStateManager();
  powerOnly.startGame();
  powerOnly.toggleElectricalPower();
  assert.equal(powerOnly.unlockSecurityDoor(), false);

  const ready = new GameStateManager();
  ready.startGame();
  ready.collectKeycard();
  ready.toggleElectricalPower();
  assert.equal(ready.unlockSecurityDoor(), true);
});

test('exit requires the security door progression state and a physical exit-zone position', () => {
  assert.equal(isPointInAABB(0, -15.6, EXIT_TRIGGER_ZONE), true);
  assert.equal(isPointInAABB(4, -15.6, EXIT_TRIGGER_ZONE), false);

  const gsm = new GameStateManager();
  gsm.startGame();
  assert.equal(gsm.beginEscape(), false);

  gsm.collectKeycard();
  gsm.toggleElectricalPower();
  gsm.unlockSecurityDoor();
  assert.equal(gsm.beginEscape(), true);
  assert.equal(gsm.getPhase(), GamePhase.ESCAPING);
});

test('escape completion is idempotent and requires ESCAPING phase', () => {
  const gsm = new GameStateManager();
  gsm.startGame();
  gsm.completeGame();
  assert.equal(gsm.getPhase(), GamePhase.PLAYING);

  gsm.collectKeycard();
  gsm.toggleElectricalPower();
  gsm.unlockSecurityDoor();
  assert.equal(gsm.beginEscape(), true);
  gsm.completeGame();
  assert.equal(gsm.getPhase(), GamePhase.GAME_COMPLETED);
  const firstSummary = gsm.getSnapshot().runSummary;
  gsm.completeGame();
  assert.deepEqual(gsm.getSnapshot().runSummary, firstSummary);
});

test('documents remain optional for completing the level', () => {
  const gsm = new GameStateManager();
  gsm.startGame();
  gsm.collectKeycard();
  gsm.toggleElectricalPower();
  assert.equal(gsm.unlockSecurityDoor(), true);
  assert.equal(gsm.getSnapshot().documentsReadIds.length, 0);
  assert.equal(gsm.beginEscape(), true);
  gsm.completeGame();
  assert.equal(gsm.getPhase(), GamePhase.GAME_COMPLETED);
  assert.equal(gsm.getSnapshot().runSummary?.documentsRead, 0);
});

test('turning auxiliary power off again does not revoke an unlocked security door', () => {
  const gsm = new GameStateManager();
  gsm.startGame();
  gsm.collectKeycard();
  gsm.toggleElectricalPower();
  gsm.unlockSecurityDoor();
  assert.equal(gsm.getSnapshot().securityDoorUnlocked, true);
  assert.equal(gsm.toggleElectricalPower(), true);
  assert.equal(gsm.getSnapshot().electricalRestored, true);
  assert.equal(gsm.getSnapshot().securityDoorUnlocked, true);
});


test('interaction raycast rejects a target hidden behind a solid wall', () => {
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 20);
  camera.position.set(0, 0, 0);
  camera.lookAt(0, 0, -1);
  camera.updateMatrixWorld(true);

  const wall = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 0.2));
  wall.position.set(0, 0, -1);
  wall.updateMatrixWorld(true);

  const targetMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.2));
  targetMesh.position.set(0, 0, -2);
  targetMesh.updateMatrixWorld(true);

  const interactions = new InteractionSystem(camera);
  let invoked = false;
  interactions.register({
    id: 'behind-wall',
    mesh: targetMesh,
    isActive: () => true,
    getPrompt: () => '[E] Hidden target',
    onInteract: () => { invoked = true; },
  });

  assert.equal(interactions.update(true, [wall]), null);
  assert.equal(interactions.triggerCurrent(), false);
  assert.equal(invoked, false);
});

test('interaction raycast allows an unobstructed target and does not self-occlude it', () => {
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 20);
  camera.position.set(0, 0, 0);
  camera.lookAt(0, 0, -1);
  camera.updateMatrixWorld(true);

  const targetMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.2));
  targetMesh.position.set(0, 0, -2);
  targetMesh.updateMatrixWorld(true);

  const interactions = new InteractionSystem(camera);
  let invoked = false;
  interactions.register({
    id: 'visible-target',
    mesh: targetMesh,
    isActive: () => true,
    getPrompt: () => '[E] Visible target',
    onInteract: () => { invoked = true; },
  });

  assert.equal(interactions.update(true, [targetMesh]), '[E] Visible target');
  assert.equal(interactions.triggerCurrent(), true);
  assert.equal(invoked, true);
});
