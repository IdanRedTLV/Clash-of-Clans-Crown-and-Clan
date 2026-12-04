import type Phaser from 'phaser';
import { NativeSceneView, effectSceneView } from './native-scene-view';
import type { NativeParticlePose } from './native-particles';
import { nativeEffectInView } from './native-scene-culling';
import { cameraShakePadding } from './camera-shake-layer';

/** Parked views kept per layer for reuse; beyond this they are destroyed. */
const SPARE_LIMIT = 48;

interface EffectView extends NativeSceneView {
  fxStamp?: number;
  fxData?: unknown;
  fxPrefix?: string;
}

/**
 * Keyed transient effect views (particles, trail births) with a reuse pool.
 *
 * Particles live a fraction of a second, and each used to get a fresh NativeSceneView (meshes,
 * blend buffers, a context-loss listener) that was destroyed when it expired. A retired view is
 * parked hidden instead and handed to the next particle: particles of the same emitter share
 * leaf keys, so its meshes and group buffers are reused as they are.
 *
 * `views` holds rendered effects (key → view); off-screen effects retain their caller-owned
 * clocks and need no meshes. Call `show` for every live particle, then `sweep` each frame.
 */
export class NativeEffectViews {
  readonly views = new Map<string, NativeSceneView>();
  private spare: EffectView[] = [];
  private stamp = 1;
  private culledShown = new Set<string>();
  private camFrame = -1;
  private camRef: Phaser.Cameras.Scene2D.Camera | undefined;
  private camScrollX = NaN;
  private camScrollY = NaN;
  private camZoomX = NaN;
  private camZoomY = NaN;
  private camViewport: Phaser.Geom.Rectangle | undefined;
  private camCx = 0;
  private camCy = 0;
  private camHw = 0;
  private camHh = 0;
  private camSettled = false;
  private camPadding = 0;
  constructor(
    private scene: Phaser.Scene,
    private prefix: string,
    /** `setData` name carrying `{ key, emitter, ...extra }` on every object of the effect. */
    private dataName: string,
  ) {}
  private acquire(prefix: string): EffectView {
    // Views are prefix-bound (texture keys); only reuse views of the same art.
    const spare = this.spare;
    for (let i = spare.length - 1; i >= 0; i--) {
      if (spare[i].fxPrefix === prefix) {
        const view = spare[i];
        if (i === spare.length - 1) spare.pop();
        else spare.splice(i, 1);
        return view;
      }
    }
    const view = effectSceneView(this.scene, prefix) as EffectView;
    view.fxPrefix = prefix;
    return view;
  }
  private park(view: EffectView) {
    view.fxData = undefined;
    if (this.spare.length >= SPARE_LIMIT) {
      view.destroy();
      return;
    }
    // Parked objects stay on the display list: hide them and clear their effect tag so
    // display-list scans only find live effects (writing undefined avoids DataManager.remove
    // property deletion / dictionary-mode transitions and event dispatch on hot particle churn).
    const objects = view.objects;
    const dataName = this.dataName;
    for (let i = 0; i < objects.length; i++) {
      const object = objects[i];
      if (object.visible) object.setVisible(false);
      const list = object.data?.list as Record<string, unknown> | undefined;
      if (list && list[dataName] !== undefined) list[dataName] = undefined;
    }
    if (!view.fxPrefix) view.fxPrefix = this.prefix;
    this.spare.push(view);
  }
  private syncCamera() {
    const frame = (this.scene.game as { loop?: { frame?: number } } | undefined)?.loop?.frame;
    const camera = this.scene.cameras?.main as
      | (Phaser.Cameras.Scene2D.Camera & { rotation?: number })
      | undefined;
    if (
      frame === undefined ||
      frame !== this.camFrame ||
      camera !== this.camRef ||
      camera?.scrollX !== this.camScrollX ||
      camera?.scrollY !== this.camScrollY ||
      camera?.zoomX !== this.camZoomX ||
      camera?.zoomY !== this.camZoomY
    ) {
      this.camFrame = frame ?? -1;
      this.camRef = camera;
      this.camScrollX = camera?.scrollX ?? NaN;
      this.camScrollY = camera?.scrollY ?? NaN;
      this.camZoomX = camera?.zoomX ?? NaN;
      this.camZoomY = camera?.zoomY ?? NaN;
      const viewport = camera?.worldView;
      this.camViewport = viewport;
      if (camera && viewport) {
        this.camCx = viewport.centerX;
        this.camCy = viewport.centerY;
        this.camHw = viewport.width / 2;
        this.camHh = viewport.height / 2;
        // Phaser refreshes worldView at preRender. A pan/zoom since then must not use stale
        // bounds. Rotated cameras and Phaser's own random shake conservatively keep effects.
        this.camSettled =
          camera.rotation === 0 &&
          !camera.shakeEffect.isRunning &&
          Math.abs(camera.scrollX + camera.width / 2 - this.camCx) < 1e-6 &&
          Math.abs(camera.scrollY + camera.height / 2 - this.camCy) < 1e-6 &&
          Math.abs(camera.width / camera.zoomX - viewport.width) < 1e-6 &&
          Math.abs(camera.height / camera.zoomY - viewport.height) < 1e-6;
        if (this.camSettled) {
          // Preserve two physical pixels of filtering and everything a custom shake may expose.
          const zoom = Math.min(Math.abs(camera.zoomX), Math.abs(camera.zoomY));
          this.camPadding = Math.max(1, 2 / zoom) + cameraShakePadding(camera);
        }
      } else {
        this.camSettled = false;
      }
    }
  }
  /** Conservative coarse visibility test when the camera's worldView is settled. */
  inView(x: number, y: number, margin: number) {
    this.syncCamera();
    if (!this.camSettled || !this.camViewport) return true;
    const pad = margin + this.camPadding;
    return (
      Math.abs(x - this.camCx) <= this.camHw + pad &&
      Math.abs(y - this.camCy) <= this.camHh + pad
    );
  }
  /** Conservative coarse visibility test for a line segment (beams/arcs) when settled. */
  segmentInView(x1: number, y1: number, x2: number, y2: number, margin: number) {
    this.syncCamera();
    if (!this.camSettled || !this.camViewport) return true;
    const pad = margin + this.camPadding;
    const minX = this.camCx - this.camHw - pad,
      maxX = this.camCx + this.camHw + pad;
    const minY = this.camCy - this.camHh - pad,
      maxY = this.camCy + this.camHh + pad;
    return (
      Math.max(x1, x2) >= minX &&
      Math.min(x1, x2) <= maxX &&
      Math.max(y1, y2) >= minY &&
      Math.min(y1, y2) <= maxY
    );
  }
  /** Renders one particle; `extra` fields join `{ key, emitter }` in its object data. */
  show(
    fx: Pick<NativeParticlePose, 'key' | 'emitter' | 'poses' | 'x' | 'y' | 'depth'>,
    extra?: Record<string, unknown>,
    prefix = this.prefix,
  ) {
    this.syncCamera();
    const viewport = this.camViewport;
    const onScreen =
      viewport !== undefined &&
      Math.abs(fx.x - this.camCx) <= this.camHw &&
      Math.abs(fx.y - this.camCy) <= this.camHh;
    if (!onScreen && this.camSettled && viewport) {
      if (!nativeEffectInView(fx.poses, fx.x, fx.y, viewport, this.camPadding)) {
        this.culledShown.add(fx.key);
        const hidden = this.views.get(fx.key) as EffectView | undefined;
        if (hidden) {
          this.views.delete(fx.key);
          this.park(hidden);
        }
        return;
      }
    }
    let view = this.views.get(fx.key) as EffectView | undefined;
    if (!view) this.views.set(fx.key, (view = this.acquire(prefix)));
    view.fxStamp = this.stamp;
    view.render(fx.poses, fx.x, fx.y, fx.depth);
    // One data object per effect key, attached only to objects that do not carry it yet.
    let value = view.fxData;
    if (!value) view.fxData = value = extra ? { key: fx.key, emitter: fx.emitter, ...extra } : { key: fx.key, emitter: fx.emitter };
    const dataName = this.dataName;
    const objects = view.objects;
    for (let i = 0; i < objects.length; i++) {
      const object = objects[i];
      const list = object.data?.list as Record<string, unknown> | undefined;
      if (list) {
        if (list[dataName] !== value) list[dataName] = value;
      } else {
        object.setData(dataName, value);
      }
    }
  }
  /** True when `show` ran for this key since the last sweep. */
  has(key: string) {
    const view = this.views.get(key) as EffectView | undefined;
    return (view !== undefined && view.fxStamp === this.stamp) || this.culledShown.has(key);
  }
  /** Parks every effect that was not shown since the previous sweep. */
  sweep() {
    const stamp = this.stamp;
    for (const [key, view] of this.views)
      if ((view as EffectView).fxStamp !== stamp) {
        this.views.delete(key);
        this.park(view as EffectView);
      }
    this.stamp = stamp + 1;
    if (this.culledShown.size) this.culledShown.clear();
  }
  clear() {
    for (const view of this.views.values()) view.destroy();
    for (const view of this.spare) view.destroy();
    this.views.clear();
    this.spare.length = 0;
    this.culledShown.clear();
    this.stamp++;
  }
}
