/** A friendly damage/movement boost; omitted components contribute zero. */
export interface BoostSource {
  until: number;
  damage: number;
  speed?: number;
  attackSpeed?: number;
}
export interface NativeBoost extends BoostSource {
  /** Version 93: each source keeps its own expiry instead of extending a shared maximum. */
  sources?: Record<string, BoostSource>;
}
const EPS = 1e-9;
function strongestRecord(sources: Record<string, BoostSource>, at: number): BoostSource | undefined {
  let single: BoostSource | undefined;
  let result: Required<BoostSource> | undefined;
  for (const name in sources) {
    const source = sources[name];
    if (source.until <= at + EPS) continue;
    if (!single) {
      single = source;
      continue;
    }
    if (!result) {
      result = {
        until: single.until,
        damage: single.damage,
        speed: single.speed ?? 0,
        attackSpeed: single.attackSpeed ?? 0,
      };
    }
    if (source.until > result.until) result.until = source.until;
    if (source.damage > result.damage) result.damage = source.damage;
    const speed = source.speed ?? 0;
    if (speed > result.speed) result.speed = speed;
    const attackSpeed = source.attackSpeed ?? 0;
    if (attackSpeed > result.attackSpeed) result.attackSpeed = attackSpeed;
  }
  return result ?? single;
}
/** Read-only: paused rendering and delayed hits never mutate the simulation's boost records. */
export function activeBoost(boost: NativeBoost | undefined, at: number): BoostSource | undefined {
  if (!boost || boost.until <= at + EPS) return undefined;
  return boost.sources ? strongestRecord(boost.sources, at) : boost;
}
/** Refresh one source, pruning expired sources without prolonging their stronger components. */
export function mergeBoost(
  current: NativeBoost | undefined,
  key: string,
  source: BoostSource,
  at: number,
): NativeBoost {
  const sources: Record<string, BoostSource> = {};
  if (current?.sources) {
    const prev = current.sources;
    for (const name in prev) {
      const value = prev[name];
      if (value.until > at + EPS) sources[name] = value;
    }
  } else if (current && current.until > at + EPS) {
    sources.legacy = {
      until: current.until,
      damage: current.damage,
      speed: current.speed ?? 0,
      attackSpeed: current.attackSpeed ?? 0,
    };
  }
  if (source.until > at + EPS) sources[key] = source;
  const best = strongestRecord(sources, at);
  return {
    until: best?.until ?? at,
    damage: best?.damage ?? 0,
    speed: best?.speed ?? 0,
    attackSpeed: best?.attackSpeed ?? 0,
    sources,
  };
}
