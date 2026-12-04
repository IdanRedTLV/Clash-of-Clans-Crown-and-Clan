type Target = {
  active: boolean;
  x: number;
  y: number;
  alpha: number;
  scaleX: number;
  scaleY: number;
  destroy(): void;
};
type Property = 'x' | 'y' | 'alpha' | 'scaleX' | 'scaleY';
export type EffectTween = Partial<Record<Property | 'scale', number>> & {
  targets: Target;
  duration: number;
  delay?: number;
  onComplete: () => void;
};
interface Entry {
  config: EffectTween;
  start: number;
  mask: number;
  x0: number;
  dx: number;
  y0: number;
  dy: number;
  a0: number;
  da: number;
  sx0: number;
  dsx: number;
  sy0: number;
  dsy: number;
}
const MASK_X = 1;
const MASK_Y = 2;
const MASK_ALPHA = 4;
const MASK_SCALE_X = 8;
const MASK_SCALE_Y = 16;

/** Linear combat feedback driven explicitly by simulation time, in seconds. */
export class EffectTimeline {
  private entries: Entry[] = [];

  add(config: EffectTween, now: number) {
    const t = config.targets;
    let mask = 0;
    let x0 = 0,
      dx = 0,
      y0 = 0,
      dy = 0,
      a0 = 0,
      da = 0,
      sx0 = 0,
      dsx = 0,
      sy0 = 0,
      dsy = 0;
    if (config.x !== undefined) {
      mask |= MASK_X;
      x0 = t.x;
      dx = config.x - x0;
    }
    if (config.y !== undefined) {
      mask |= MASK_Y;
      y0 = t.y;
      dy = config.y - y0;
    }
    if (config.alpha !== undefined) {
      mask |= MASK_ALPHA;
      a0 = t.alpha;
      da = config.alpha - a0;
    }
    const toSx = config.scaleX ?? config.scale;
    if (toSx !== undefined) {
      mask |= MASK_SCALE_X;
      sx0 = t.scaleX;
      dsx = toSx - sx0;
    }
    const toSy = config.scaleY ?? config.scale;
    if (toSy !== undefined) {
      mask |= MASK_SCALE_Y;
      sy0 = t.scaleY;
      dsy = toSy - sy0;
    }
    this.entries.push({
      config,
      start: now + (config.delay ?? 0) / 1000,
      mask,
      x0,
      dx,
      y0,
      dy,
      a0,
      da,
      sx0,
      dsx,
      sy0,
      dsy,
    });
  }

  update(now: number) {
    const entries = this.entries;
    // Entries added by an onComplete during this pass wait for the next update.
    const count = entries.length;
    if (count === 0) return;
    let kept = 0;
    let done: Entry[] | undefined;
    for (let i = 0; i < count; i++) {
      const entry = entries[i];
      const config = entry.config;
      const target = config.targets;
      if (!target.active) continue;
      const start = entry.start;
      if (now < start) {
        entries[kept++] = entry;
        continue;
      }
      const duration = config.duration;
      let progress = duration <= 0 ? 1 : Math.min(1, ((now - start) * 1000) / duration);
      if (!(progress >= 0)) progress = 1;
      const mask = entry.mask;
      if (mask & MASK_X) target.x = entry.x0 + entry.dx * progress;
      if (mask & MASK_Y) target.y = entry.y0 + entry.dy * progress;
      if (mask & MASK_ALPHA) target.alpha = entry.a0 + entry.da * progress;
      if (mask & MASK_SCALE_X) target.scaleX = entry.sx0 + entry.dsx * progress;
      if (mask & MASK_SCALE_Y) target.scaleY = entry.sy0 + entry.dsy * progress;
      if (progress === 1) (done ??= []).push(entry);
      else entries[kept++] = entry;
    }
    // Keep anything appended meanwhile, then compact.
    for (let i = count; i < entries.length; i++) entries[kept++] = entries[i];
    entries.length = kept;
    // Completions run after the list is consistent: an onComplete may add or clear entries.
    if (done) for (let i = 0; i < done.length; i++) done[i].config.onComplete();
  }

  clear() {
    const entries = this.entries;
    this.entries = [];
    for (const { config } of entries) if (config.targets.active) config.targets.destroy();
  }

  get size() {
    return this.entries.length;
  }
}
