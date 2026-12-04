import source from '../../reference/inferno/native.json' with { type: 'json' };
import { infernoGraph } from './inferno-graph';
import { nativeParticleSampler, type NativeParticlePose } from './native-particles';
import { visualRandom } from './visual-random';
import type { Battle } from './model';

type Row = Record<string, string>;
const effects = source.effects['Dark Tower Hit'] as Row[];
const emitters = Object.fromEntries(
  Object.entries(source.particles).map(([name, rows]) => [
    name,
    rows.map((row) => ({ ...rows[0], ...row }) as Row),
  ]),
);
let sampler: ReturnType<typeof nativeParticleSampler> | undefined;
/** Built on first use: the graph arrives with the Inferno art family. */
const particle: ReturnType<typeof nativeParticleSampler> = (...args) =>
  (sampler ??= nativeParticleSampler(infernoGraph(), 1.2))(...args);
const lifetime = (effect: Row) => {
  const row = emitters[effect.ParticleEmitter][0];
  return (
    Number(effect.EmitterDelayMs ?? 0) / 1000 +
    Number(row.EmissionTime) / 1000 +
    Number(row.MaxLife) / 1000
  );
};
/** Seconds after which a hit's emitters are all past their last particle. */
const finite = (value: number) => (Number.isFinite(value) ? value : Infinity);
const hitHorizon = finite(Math.max(...effects.map(lifetime)));
/** Upper bound for the stage transition emitters (their emission plus longest life). */
const transitionHorizon = finite(
  Math.max(
    ...['DarkRay Up2', 'DarkRay Up3'].flatMap((name) =>
      emitters[name].map((row) => (Number(row.EmissionTime || 0) + Number(row.MaxLife)) / 1000),
    ),
  ),
);

const defaultIsoLayer = effects[0].IsoLayer;
const parsedEffects = effects.map((effect, emitterIndex) => {
  const name = effect.ParticleEmitter;
  const rows = emitters[name];
  const row = rows[0];
  const delaySec = Number(effect.EmitterDelayMs ?? 0) / 1000;
  const duration = Number(row.EmissionTime) / 1000;
  const minLifeMs = Number(row.MinLife ?? 0);
  const maxLifeMs = Number(row.MaxLife ?? 0);
  const maxLifeSec = (maxLifeMs >= minLifeMs ? maxLifeMs : minLifeMs) / 1000;
  const endAge = duration + maxLifeSec;
  const count = Number(row.ParticleCount);
  const step = count > 0 ? duration / count : 0;
  const layer = effect.IsoLayer ?? defaultIsoLayer;
  return { emitterIndex, name, rows, delaySec, duration, maxLifeSec, endAge, count, step, layer };
});

/**
 * Detached source hit emitters, seeded by immutable pulse tick and beam slot.
 *
 * `elapsed` is the presentation clock (see presentation-clock.ts): given, bursts keep sampling
 * after the finish and the caller decides when the grace window ends. Omitted, it is
 * `battle.elapsed` and a finished battle shows nothing.
 */
export function infernoImpactPoses(
  battle: Battle | null,
  reduced: boolean,
  iso: (x: number, y: number) => { x: number; y: number },
  elapsed?: number,
  inView?: (x: number, y: number) => boolean,
): NativeParticlePose[] {
  if (!battle || reduced || (elapsed === undefined && battle.finished)) return [];
  const infernos = battle.infernos;
  if (!infernos) return [];
  const now = elapsed ?? battle.elapsed;
  const result: NativeParticlePose[] = [];
  let rId = 0,
    rTick = 0,
    rBase = 0;
  const random = (slot: number) => visualRandom(rId, rTick, rBase + slot);
  for (const id in infernos) {
    const state = infernos[id];
    const numId = Number(id);
    const hits = state.hits;
    for (let hi = 0; hi < hits.length; hi++) {
      const hit = hits[hi];
      const dt = now - hit.at;
      if (dt < 0 || dt > hitHorizon) continue;
      const point = iso(hit.targetX, hit.targetY);
      const oy = point.y - (hit.toAir ? 46 : 0);
      if (inView && !inView(point.x, oy)) continue;
      const tick = Math.round((hit.at * 1000) / 64);
      const origin = { x: point.x, y: oy };
      rId = numId;
      rTick = tick;
      const slotBase = hit.slot * 100000;
      for (let ei = 0; ei < parsedEffects.length; ei++) {
        const ef = parsedEffects[ei];
        const age = dt - ef.delaySec;
        if (age < 0 || age >= ef.endAge) continue;
        const step = ef.step;
        const first = step > 0 ? Math.max(0, Math.floor((age - ef.maxLifeSec) / step)) : 0;
        const last = step > 0 ? Math.min(ef.count - 1, Math.floor(age / step)) : ef.count - 1;
        if (first > last) continue;
        const emBase = slotBase + ef.emitterIndex * 1000;
        const keyPrefix = `inferno:${id}:${tick}:${hit.slot}:${ef.emitterIndex}:`;
        for (let i = first; i <= last; i++) {
          const pAge = age - step * i;
          if (pAge < 0 || pAge >= ef.maxLifeSec) continue;
          rBase = emBase + i * 16;
          const pose = particle(
            keyPrefix + i,
            ef.name,
            ef.rows,
            pAge,
            origin,
            random,
            ef.layer,
            false,
          );
          if (pose) result.push(pose);
        }
      }
    }
    const transitions = state.transitions;
    if (transitions) {
      rId = numId;
      for (let ti = 0; ti < transitions.length; ti++) {
        const event = transitions[ti];
        const dt = now - event.at;
        if (dt < 0 || dt > transitionHorizon) continue;
        const point = iso(event.x, event.y);
        if (inView && !inView(point.x, point.y)) continue;
        const name = event.stage === 1 ? 'DarkRay Up2' : 'DarkRay Up3';
        const tick = Math.round((event.at * 1000) / 64);
        rTick = tick;
        rBase = 2000000 + event.slot * 16;
        const pose = particle(
          `inferno:${id}:transition:${tick}:${event.slot}`,
          name,
          emitters[name],
          dt,
          point,
          random,
          'Objects',
          false,
        );
        if (pose) result.push(pose);
      }
    }
  }
  return result;
}
