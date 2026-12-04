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
/** Zero-allocation scalar accessors for hot per-tick damage/speed/attack-rate queries. */
export function activeBoostDamage(boost: NativeBoost | undefined, at: number): number {
  if (!boost || boost.until <= at + EPS) return 0;
  const sources = boost.sources;
  if (!sources) return boost.damage;
  let best = 0;
  const cutoff = at + EPS;
  for (const name in sources) {
    const source = sources[name];
    if (source.until > cutoff && source.damage > best) best = source.damage;
  }
  return best;
}
export function activeBoostSpeed(boost: NativeBoost | undefined, at: number): number {
  if (!boost || boost.until <= at + EPS) return 0;
  const sources = boost.sources;
  if (!sources) return boost.speed ?? 0;
  let best = 0;
  const cutoff = at + EPS;
  for (const name in sources) {
    const source = sources[name];
    if (source.until > cutoff) {
      const s = source.speed ?? 0;
      if (s > best) best = s;
    }
  }
  return best;
}
export function activeBoostAttackSpeed(boost: NativeBoost | undefined, at: number): number {
  if (!boost || boost.until <= at + EPS) return 0;
  const sources = boost.sources;
  if (!sources) return boost.attackSpeed ?? 0;
  let best = 0;
  const cutoff = at + EPS;
  for (const name in sources) {
    const source = sources[name];
    if (source.until > cutoff) {
      const a = source.attackSpeed ?? 0;
      if (a > best) best = a;
    }
  }
  return best;
}
/** Refresh one source from scalar components without allocating intermediate source/wrapper objects. */
export function mergeBoostValues(
  current: NativeBoost | undefined,
  key: string,
  until: number,
  damage: number,
  speed: number,
  attackSpeed: number,
  at: number,
): NativeBoost {
  const cutoff = at + EPS;
  const live = until > cutoff;
  if (current?.sources) {
    const sources = current.sources;
    let maxUntil = -Infinity;
    let maxDamage = 0;
    let maxSpeed = 0;
    let maxAttackSpeed = 0;
    let hasKey = false;
    for (const name in sources) {
      const value = sources[name];
      if (value.until <= cutoff) {
        delete sources[name];
        continue;
      }
      if (name === key) {
        hasKey = true;
        if (live) {
          value.until = until;
          value.damage = damage;
          value.speed = speed;
          value.attackSpeed = attackSpeed;
          if (until > maxUntil) maxUntil = until;
          if (damage > maxDamage) maxDamage = damage;
          if (speed > maxSpeed) maxSpeed = speed;
          if (attackSpeed > maxAttackSpeed) maxAttackSpeed = attackSpeed;
        } else {
          delete sources[name];
        }
        continue;
      }
      if (value.until > maxUntil) maxUntil = value.until;
      if (value.damage > maxDamage) maxDamage = value.damage;
      const vs = value.speed ?? 0;
      if (vs > maxSpeed) maxSpeed = vs;
      const va = value.attackSpeed ?? 0;
      if (va > maxAttackSpeed) maxAttackSpeed = va;
    }
    if (live && !hasKey) {
      sources[key] = { until, speed, damage, attackSpeed };
      if (until > maxUntil) maxUntil = until;
      if (damage > maxDamage) maxDamage = damage;
      if (speed > maxSpeed) maxSpeed = speed;
      if (attackSpeed > maxAttackSpeed) maxAttackSpeed = attackSpeed;
    }
    current.until = maxUntil > -Infinity ? maxUntil : at;
    current.damage = maxDamage;
    current.speed = maxSpeed;
    current.attackSpeed = maxAttackSpeed;
    return current;
  }
  const sources: Record<string, BoostSource> = {};
  let maxUntil = -Infinity;
  let maxDamage = 0;
  let maxSpeed = 0;
  let maxAttackSpeed = 0;
  if (current && current.until > cutoff) {
    const cs = current.speed ?? 0;
    const ca = current.attackSpeed ?? 0;
    sources.legacy = {
      until: current.until,
      damage: current.damage,
      speed: cs,
      attackSpeed: ca,
    };
    maxUntil = current.until;
    maxDamage = current.damage;
    maxSpeed = cs;
    maxAttackSpeed = ca;
  }
  if (live) {
    sources[key] = { until, speed, damage, attackSpeed };
    if (until > maxUntil) maxUntil = until;
    if (damage > maxDamage) maxDamage = damage;
    if (speed > maxSpeed) maxSpeed = speed;
    if (attackSpeed > maxAttackSpeed) maxAttackSpeed = attackSpeed;
  }
  return {
    until: maxUntil > -Infinity ? maxUntil : at,
    damage: maxDamage,
    speed: maxSpeed,
    attackSpeed: maxAttackSpeed,
    sources,
  };
}
/** Refresh one source, pruning expired sources without prolonging their stronger components. */
export function mergeBoost(
  current: NativeBoost | undefined,
  key: string,
  source: BoostSource,
  at: number,
): NativeBoost {
  const cutoff = at + EPS;
  const live = source.until > cutoff;
  if (current?.sources) {
    const sources = current.sources;
    let maxUntil = -Infinity;
    let maxDamage = 0;
    let maxSpeed = 0;
    let maxAttackSpeed = 0;
    let hasKey = false;
    for (const name in sources) {
      const value = sources[name];
      if (value.until <= cutoff) {
        delete sources[name];
        continue;
      }
      if (name === key) {
        hasKey = true;
        if (live) {
          sources[key] = source;
          if (source.until > maxUntil) maxUntil = source.until;
          if (source.damage > maxDamage) maxDamage = source.damage;
          const ss = source.speed ?? 0;
          if (ss > maxSpeed) maxSpeed = ss;
          const sa = source.attackSpeed ?? 0;
          if (sa > maxAttackSpeed) maxAttackSpeed = sa;
        } else {
          delete sources[name];
        }
        continue;
      }
      if (value.until > maxUntil) maxUntil = value.until;
      if (value.damage > maxDamage) maxDamage = value.damage;
      const vs = value.speed ?? 0;
      if (vs > maxSpeed) maxSpeed = vs;
      const va = value.attackSpeed ?? 0;
      if (va > maxAttackSpeed) maxAttackSpeed = va;
    }
    if (live && !hasKey) {
      sources[key] = source;
      if (source.until > maxUntil) maxUntil = source.until;
      if (source.damage > maxDamage) maxDamage = source.damage;
      const ss = source.speed ?? 0;
      if (ss > maxSpeed) maxSpeed = ss;
      const sa = source.attackSpeed ?? 0;
      if (sa > maxAttackSpeed) maxAttackSpeed = sa;
    }
    current.until = maxUntil > -Infinity ? maxUntil : at;
    current.damage = maxDamage;
    current.speed = maxSpeed;
    current.attackSpeed = maxAttackSpeed;
    return current;
  }
  const sources: Record<string, BoostSource> = {};
  if (current && current.until > cutoff) {
    sources.legacy = {
      until: current.until,
      damage: current.damage,
      speed: current.speed ?? 0,
      attackSpeed: current.attackSpeed ?? 0,
    };
  }
  if (live) sources[key] = source;
  const best = strongestRecord(sources, at);
  return {
    until: best?.until ?? at,
    damage: best?.damage ?? 0,
    speed: best?.speed ?? 0,
    attackSpeed: best?.attackSpeed ?? 0,
    sources,
  };
}
