// V4.0 camera director for 偷點心大作戰.
// Dependency-free on purpose: it only needs an object with position.set(x,y,z),
// lookAt(x,y,z), aspect, fov and updateProjectionMatrix(), so it can be unit-tested
// in Node without Three.js and reused by the WebGL scene.

export const TRANSITION_MS = 700;          // spec: every camera move 0.6–0.8 s
export const MIN_TRANSITION_MS = 600;
export const MAX_TRANSITION_MS = 800;
export const BASE_FOV = 45;

// Fixed shots from the design spec (prep-table centre = origin, table top y = 0).
export const SHOTS = Object.freeze({
  overview: Object.freeze({ position: [-3.4, 9.8, 15.8], target: [-3.4, 0.9, 0] }),   // V6.1：後廚佔畫面 3/4，右邊 1/4 是咖啡廳
  door: Object.freeze({ position: [-2.8, 3.6, 1.8], target: [2.5, 1.4, -3.5] }),        // V6.1：從後廚看隔間牆上的門
});

/** Action Follow: camera (catX, 4.5, catZ + 5.5) looking at (catX, 1.0, catZ). */
export function actionFollowShot(catX, catZ) {
  return { position: [catX, 4.5, catZ + 5.5], target: [catX, 1.0, catZ] };
}

export const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * On narrow viewports the spec's overview would crop the left/right tiles,
 * so only the overview shot is pulled back along its own view line.
 * Desktop (aspect >= 1.45) uses the exact spec numbers.
 */
export function fitShotToAspect(shot, aspect, name) {
  if (name !== 'overview' || !(aspect > 0) || aspect >= 1.45) return shot;
  const k = Math.min(1.75, Math.pow(1.45 / aspect, 0.9));
  const [px, py, pz] = shot.position, [tx, ty, tz] = shot.target;
  return {
    position: [tx + (px - tx) * k, ty + (py - ty) * k, tz + (pz - tz) * k],
    target: [...shot.target],
  };
}

export class CameraDirector {
  constructor(camera, { duration = TRANSITION_MS, now = () => performance.now() } = {}) {
    this.camera = camera;
    this.duration = Math.min(MAX_TRANSITION_MS, Math.max(MIN_TRANSITION_MS, duration));
    this.now = now;
    // "Controller target": the look-at point that is interpolated together with position.
    this.target = { x: 0, y: 0, z: 0 };
    this.mode = 'overview';
    this.shotFn = () => SHOTS.overview;
    this.transition = null;
    this.listeners = new Set();
    this.snapTo('overview');
  }

  get moving() { return !!this.transition; }

  /** Hand the camera to the player (free orbit). update() stops writing the camera until the next goTo(). */
  release() { if (this.transition) this.transition.resolve(false); this.mode = 'user'; this.shotFn = null; this._emit(); }
  /** Keep our look-at point in sync while the player orbits, so the next goTo() starts exactly where they left it. */
  syncTarget(x, y, z) { this.target.x = x; this.target.y = y; this.target.z = z; }

  onMovingChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  _emit() { for (const fn of this.listeners) fn(this.moving, this.mode); }

  _resolveShot() {
    const shot = this.shotFn();
    return fitShotToAspect(shot, this.camera.aspect, this.mode);
  }

  _apply(pos, target) {
    this.camera.position.set(pos[0], pos[1], pos[2]);
    this.target.x = target[0]; this.target.y = target[1]; this.target.z = target[2];
    this.camera.lookAt(this.target.x, this.target.y, this.target.z);
  }

  /** Jump to a shot, resolving any transition it interrupts. */
  snapTo(mode, shotFn) {
    this.transition?.resolve(false);
    this.mode = mode;
    this.shotFn = shotFn || (() => SHOTS[mode]);
    const shot = this._resolveShot();
    this._apply(shot.position, shot.target);
  }

  /**
   * Smoothly move to a shot. `shotFn` is re-evaluated every frame, so a follow
   * shot keeps tracking a moving cat during the transition. Position and target
   * are always written in the same update call (synchronous interpolation).
   * Returns a promise that resolves when the transition ends (or is superseded).
   */
  goTo(mode, shotFn) {
    const nextFn = shotFn || (() => SHOTS[mode]);
    if (this.transition) this.transition.resolve(false);
    const p = this.camera.position;
    const from = { position: [p.x, p.y, p.z], target: [this.target.x, this.target.y, this.target.z] };
    this.mode = mode;
    this.shotFn = nextFn;
    const to = this._resolveShot();
    const distance = Math.hypot(...to.position.map((v, i) => v - from.position[i]))
      + Math.hypot(...to.target.map((v, i) => v - from.target[i]));
    if (distance < 1e-3) { this._apply(to.position, to.target); return Promise.resolve(true); }
    return new Promise((resolve) => {
      this.transition = {
        from, began: this.now(), duration: this.duration,
        resolve: (done) => { this.transition = null; this._emit(); resolve(done); },
      };
      this._emit();
    });
  }

  overview() { return this.goTo('overview'); }
  door() { return this.goTo('door'); }
  follow(getXZ) { return this.goTo('follow', () => { const [x, z] = getXZ(); return actionFollowShot(x, z); }); }

  /** Call once per animation frame. */
  update(now = this.now()) {
    if (this.mode === 'user' && !this.transition) return;   // player is orbiting: leave the camera alone
    const shot = this._resolveShot();
    const tr = this.transition;
    if (!tr) { this._apply(shot.position, shot.target); return; }
    const t = clamp01((now - tr.began) / tr.duration);
    const e = easeInOutCubic(t);
    const pos = shot.position.map((v, i) => lerp(tr.from.position[i], v, e));
    const target = shot.target.map((v, i) => lerp(tr.from.target[i], v, e));
    this._apply(pos, target);
    if (t >= 1) tr.resolve(true);
  }

  setAspect(aspect) {
    this.camera.aspect = aspect;
    this.camera.fov = BASE_FOV;
    this.camera.updateProjectionMatrix();
  }
}
