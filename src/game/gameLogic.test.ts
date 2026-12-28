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
} from './LevelData';
import { GamePhase, GameStateManager } from './GameState';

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

  // Now security door unlocks
  assert.equal(gsm.unlockSecurityDoor(), true);
  assert.equal(gsm.getSnapshot().securityDoorUnlocked, true);

  // Electrical switch toggles power
  assert.equal(gsm.toggleElectricalPower(), true);
  assert.equal(gsm.getSnapshot().electricalRestored, true);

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

  // Complete game captures run summary
  gsm.tick(42.4);
  gsm.beginEscape();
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
