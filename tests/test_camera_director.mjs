// V4.0 camera tests. Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CameraDirector, SHOTS, actionFollowShot, fitShotToAspect,
  TRANSITION_MS, MIN_TRANSITION_MS, MAX_TRANSITION_MS, BASE_FOV,
} from '../static/camera-director.js';

function fakeCamera(aspect = 16 / 9) {
  const cam = {
    aspect, fov: 45, projectionUpdates: 0, writes: [],
    position: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
    lookAt(x, y, z) { cam.writes.push({ pos: [cam.position.x, cam.position.y, cam.position.z], target: [x, y, z] }); },
    updateProjectionMatrix() { cam.projectionUpdates++; },
  };
  return cam;
}
function clock() { let t = 0; return { now: () => t, advance: (ms) => { t += ms; return t; } }; }
const near = (a, b, eps = 1e-9) => a.every((v, i) => Math.abs(v - b[i]) < eps);
const posOf = (cam) => [cam.position.x, cam.position.y, cam.position.z];
const tgtOf = (d) => [d.target.x, d.target.y, d.target.z];

test('fixed shot parameters match the spec', () => {
  assert.deepEqual(SHOTS.overview, { position: [-3.4, 9.8, 15.8], target: [-3.4, 0.9, 0] });   // V6.0 L 形後廚＋吧檯
  assert.deepEqual(SHOTS.door, { position: [-2.8, 3.6, 1.8], target: [2.5, 1.4, -3.5] });
  assert.deepEqual(actionFollowShot(2, -1), { position: [2, 4.5, 4.5], target: [2, 1.0, -1] });
  assert.equal(BASE_FOV, 45);
});

test('transition duration is clamped to 0.6–0.8 s', () => {
  assert.ok(TRANSITION_MS >= 600 && TRANSITION_MS <= 800);
  const c = clock();
  assert.equal(new CameraDirector(fakeCamera(), { now: c.now, duration: 200 }).duration, MIN_TRANSITION_MS);
  assert.equal(new CameraDirector(fakeCamera(), { now: c.now, duration: 3000 }).duration, MAX_TRANSITION_MS);
});

test('starts exactly on the overview shot', () => {
  const cam = fakeCamera(); const d = new CameraDirector(cam, { now: clock().now });
  assert.ok(near(posOf(cam), SHOTS.overview.position));
  assert.ok(near(tgtOf(d), SHOTS.overview.target));
});

test('overview -> door: position and target interpolate together and finish at 700 ms', async () => {
  const cam = fakeCamera(); const c = clock();
  const d = new CameraDirector(cam, { now: c.now });
  let resolved = false;
  const done = d.door().then((v) => { resolved = v; });
  assert.equal(d.moving, true);
  cam.writes.length = 0;
  for (let ms = 0; ms <= 700; ms += 50) { d.update(c.now()); if (ms < 700) c.advance(50); }
  await done;
  assert.equal(resolved, true);
  assert.equal(d.moving, false);
  assert.ok(near(posOf(cam), SHOTS.door.position));
  assert.ok(near(tgtOf(d), SHOTS.door.target));
  // Every frame writes position and look-at target in the same update, and both
  // have progressed by the same eased fraction (synchronous interpolation).
  for (const w of cam.writes) {
    const O = SHOTS.overview, D = SHOTS.door;   // V6.0：改用常數，不寫死座標
    const fp = (w.pos[0] - O.position[0]) / (D.position[0] - O.position[0]);
    const ft = (w.target[0] - O.target[0]) / (D.target[0] - O.target[0]);
    assert.ok(Math.abs(fp - ft) < 1e-9, `position/target out of sync: ${fp} vs ${ft}`);
  }
  // Smooth: not a jump — the midpoint frame is strictly between the two shots.
  const mid = cam.writes[Math.floor(cam.writes.length / 2)];
  assert.ok(mid.pos[1] < 14 && mid.pos[1] > 4);
});

test('no frame jumps more than a fraction of the path (no hard cut)', () => {
  const cam = fakeCamera(); const c = clock();
  const d = new CameraDirector(cam, { now: c.now });
  d.door(); cam.writes.length = 0;
  for (let i = 0; i <= 42; i++) { d.update(c.now()); c.advance(1000 / 60); }
  const total = Math.hypot(1.5, 10, 10.5);
  let maxStep = 0;
  for (let i = 1; i < cam.writes.length; i++) {
    const a = cam.writes[i - 1].pos, b = cam.writes[i].pos;
    maxStep = Math.max(maxStep, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  assert.ok(maxStep < total * 0.1, `max per-frame step ${maxStep.toFixed(3)} too large`);
});

test('follow keeps tracking a moving cat during and after the transition', () => {
  const cam = fakeCamera(); const c = clock();
  const d = new CameraDirector(cam, { now: c.now });
  const cat = { x: -4.95, z: 2.25 };
  d.follow(() => [cat.x, cat.z]);
  for (let i = 0; i < 20; i++) { d.update(c.now()); c.advance(50); }
  assert.equal(d.moving, false);
  assert.ok(near(posOf(cam), [cat.x, 4.5, cat.z + 5.5]));
  cat.x = -2.47; d.update(c.advance(16));
  assert.ok(near(posOf(cam), [-2.47, 4.5, 7.75]));
  assert.ok(near(tgtOf(d), [-2.47, 1.0, 2.25]));
});

test('a new shot interrupting a transition starts from the current in-between pose', () => {
  const cam = fakeCamera(); const c = clock();
  const d = new CameraDirector(cam, { now: c.now });
  let first;
  d.door().then((v) => { first = v; });
  d.update(c.advance(350));
  const mid = posOf(cam);
  d.overview();
  d.update(c.now());          // t = 0 of the new transition: no jump
  assert.ok(near(posOf(cam), mid));
  return Promise.resolve().then(() => assert.equal(first, false));
});

test('narrow screens pull the overview back; desktop keeps exact spec numbers', () => {
  assert.deepEqual(fitShotToAspect(SHOTS.overview, 16 / 9, 'overview'), SHOTS.overview);
  const narrow = fitShotToAspect(SHOTS.overview, 0.8, 'overview');
  assert.ok(narrow.position[1] > 14 && narrow.position[2] > 12);
  assert.deepEqual(narrow.target, SHOTS.overview.target);
  assert.deepEqual(fitShotToAspect(SHOTS.door, 0.8, 'door'), SHOTS.door);
});

test('skipping the door shot immediately unlocks the overview', async () => {
  const cam = fakeCamera();
  const c = clock();
  const director = new CameraDirector(cam, { now: c.now });
  const transition = director.door();
  director.update(c.advance(350));
  director.snapTo('overview');
  assert.equal(await transition, false);
  assert.equal(director.moving, false);
  assert.equal(director.mode, 'overview');
  assert.deepEqual(posOf(cam), SHOTS.overview.position);
});

test('setAspect keeps FOV at 45° and updates projection', () => {
  const cam = fakeCamera(); const d = new CameraDirector(cam, { now: clock().now });
  d.setAspect(1.2);
  assert.equal(cam.fov, 45); assert.equal(cam.aspect, 1.2); assert.equal(cam.projectionUpdates, 1);
});

test('moving-change listeners fire on start and end (used to lock buttons)', async () => {
  const cam = fakeCamera(); const c = clock();
  const d = new CameraDirector(cam, { now: c.now });
  const events = [];
  d.onMovingChange((m) => events.push(m));
  const p = d.door();
  d.update(c.advance(800));
  await p;
  assert.deepEqual(events, [true, false]);
});
