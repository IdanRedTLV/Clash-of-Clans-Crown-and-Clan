import raw from '../../reference/wizard-tower/effects.json' with { type: 'json' };
import { nativeParticleSampler, type NativeParticlePose } from './native-particles';
import { visualRandom } from './visual-random';
import { WIZARD_TOWER_ART } from './wizard-tower-art';
import {
  wizardTowerGraph,
  wizardEffectGraph,
  wizardProjectileRow,
} from './wizard-tower-poses';
import { wizardTowerStats } from './wizard-tower-stats';
import type { WizardTowerShot } from './wizard-tower-attack';
import type { SampleCue } from './sample-audio';

type Row = Record<string, string>;
type Point = { x: number; y: number };
export type WizardTowerHandling = 'pickup' | 'place';
export const WIZARD_TOWER_EFFECTS = raw.effects as Record<string, Row[]>;
export const WIZARD_TOWER_EMITTERS = raw.particles as Record<string, Row[]>;
export const WIZARD_TOWER_SOUNDS = raw.sounds;
export type WizardTowerEffectPose = NativeParticlePose & {
  graph: 'wizardtower' | 'wizardtower-effects';
};
let built:
  | Record<'sc/buildings.sc' | 'sc/vfx_character.sc', ReturnType<typeof nativeParticleSampler>>
  | undefined;
/** Built on first use: the graphs arrive with the Wizard Tower art family. */
const samplers = () =>
  (built ??= {
    'sc/buildings.sc': nativeParticleSampler(wizardTowerGraph(), WIZARD_TOWER_ART.scale),
    'sc/vfx_character.sc': nativeParticleSampler(wizardEffectGraph(), WIZARD_TOWER_ART.scale),
  });
const n = (r: Row, key: string) => Number(r[key] ?? 0);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const handlingEffect = (kind: WizardTowerHandling) =>
  kind === 'pickup' ? 'Wizard Tower Pickup' : 'Wizard Tower Placing';
export const wizardTowerSample = (path: string) =>
  `wizardtower-${path.split('/').at(-1)!.replace('.ogg', '')}`;
export const wizardTowerHitEffect = (level: number) => wizardTowerStats(level).hitEffect;
export const wizardTowerAttackEffect = (level: number) => wizardTowerStats(level).attackEffect;

export function wizardTowerSoundCues(
  id: number,
  event: string,
  index: number,
  effect: string,
  at: number,
): SampleCue[] {
  return WIZARD_TOWER_EFFECTS[effect].flatMap((row, i) =>
    !row.Sound
      ? []
      : [
          {
            key: `wizardtower:${id}:${event}:${index}:${i}`,
            sample: wizardTowerSample(row.Sound),
            at: at + n(row, 'SoundDelay') / 1000,
            volume: n(row, 'Volume') / 100,
            pitch:
              mix(n(row, 'MinPitch'), n(row, 'MaxPitch'), visualRandom(id, index, 50000 + i)) / 100,
          },
        ],
  );
}
function sample(
  key: string,
  name: string,
  age: number,
  ground: Point,
  random: (slot: number) => number,
  layer: string,
  reduced: boolean,
): WizardTowerEffectPose | undefined {
  const rows = WIZARD_TOWER_EMITTERS[name],
    swf = rows[0].ParticleSwf as keyof ReturnType<typeof samplers>;
  const sampler = samplers()[swf];
  if (!sampler) throw Error(`Unsupported original Wizard Tower particle source: ${swf}`);
  const pose = sampler(key, name, rows, age, ground, random, layer, reduced);
  return pose
    ? { ...pose, graph: swf === 'sc/buildings.sc' ? 'wizardtower' : 'wizardtower-effects' }
    : undefined;
}
interface ParsedWizardEffectRow {
  emitter: string;
  emitterRows: Row[];
  count: number;
  delaySec: number;
  emissionSec: number;
  maxAgeSec: number;
  offsetZ: number;
  isoLayer: string;
}
const parsedEffectsCache = new Map<string, ParsedWizardEffectRow[]>();
function parsedEffectRows(effect: string): ParsedWizardEffectRow[] {
  let cached = parsedEffectsCache.get(effect);
  if (cached) return cached;
  const effectRows = WIZARD_TOWER_EFFECTS[effect];
  const baseOffsetZ = Number(effectRows[0]?.OffsetZ ?? 0);
  const baseLayer = effectRows[0]?.IsoLayer ?? '';
  cached = [];
  for (let i = 0; i < effectRows.length; i++) {
    const effectRow = effectRows[i];
    const name = effectRow.ParticleEmitter;
    if (!name) continue;
    const emitterRows = WIZARD_TOWER_EMITTERS[name];
    const row = emitterRows[0];
    const emissionSec = n(row, 'EmissionTime') / 1000;
    const maxLifeSec = n(row, 'MaxLife') / 1000;
    cached.push({
      emitter: name,
      emitterRows,
      count: n(row, 'ParticleCount'),
      delaySec: n(effectRow, 'EmitterDelayMs') / 1000,
      emissionSec,
      maxAgeSec: emissionSec + maxLifeSec,
      offsetZ: Number(effectRow.OffsetZ ?? baseOffsetZ) * WIZARD_TOWER_ART.altitudeScale,
      isoLayer: baseLayer,
    });
  }
  parsedEffectsCache.set(effect, cached);
  return cached;
}

/** Max visual lifetime of an effect (seconds), used by scene renderers to skip expired events early. */
export function wizardTowerEffectDuration(effect: string): number {
  const rows = parsedEffectRows(effect);
  let max = 0;
  for (let i = 0; i < rows.length; i++) {
    const end = rows[i].delaySec + rows[i].maxAgeSec;
    if (end > max) max = end;
  }
  return max;
}

export function wizardTowerEffectPoses(
  id: number,
  event: string,
  index: number,
  effect: string,
  at: number,
  elapsed: number,
  ground: Point,
  reduced: boolean,
): WizardTowerEffectPose[] {
  const effectRows = WIZARD_TOWER_EFFECTS[effect];
  const parsed = parsedEffectRows(effect);
  let result: WizardTowerEffectPose[] | undefined;
  let ri = 0;
  for (let emitterIndex = 0; emitterIndex < effectRows.length; emitterIndex++) {
    const effectRow = effectRows[emitterIndex];
    if (!effectRow.ParticleEmitter) continue;
    const pr = parsed[ri++];
    const age = elapsed - at - pr.delaySec;
    if (age < 0 || age >= pr.maxAgeSec) continue;
    const point = { x: ground.x, y: ground.y - pr.offsetZ };
    const count = pr.count;
    const step = pr.emissionSec / count;
    for (let i = 0; i < count; i++) {
      const seedBase = 1000000 + emitterIndex * 1000 + i * 16;
      const pose = sample(
        `${id}:${event}:${index}:${emitterIndex}:${i}`,
        pr.emitter,
        age - step * i,
        point,
        (slot) => visualRandom(id, index, seedBase + slot),
        pr.isoLayer,
        reduced,
      );
      if (pose) {
        pose.depth += pr.offsetZ;
        (result ??= []).push(pose);
      }
    }
  }
  return result ?? [];
}
export const wizardTowerHandlingCues = (
  id: number,
  index: number,
  kind: WizardTowerHandling,
  at: number,
) => wizardTowerSoundCues(id, `home-${kind}`, index, handlingEffect(kind), at);
export const wizardTowerHandlingPoses = (
  id: number,
  index: number,
  kind: WizardTowerHandling,
  at: number,
  elapsed: number,
  ground: Point,
  reduced: boolean,
) =>
  wizardTowerEffectPoses(
    id,
    `home-${kind}`,
    index,
    handlingEffect(kind),
    at,
    elapsed,
    ground,
    reduced,
  );

interface ParsedTrailSpec {
  name: string;
  life: number;
  interval: number;
  startOffset: number;
  startHeightPx: number;
}
const trailSpecCache = new Map<number, ParsedTrailSpec>();
function trailSpec(level: number): ParsedTrailSpec {
  let spec = trailSpecCache.get(level);
  if (!spec) {
    const proj = wizardProjectileRow(level);
    const name = proj.ParticleEmitter;
    const row = WIZARD_TOWER_EMITTERS[name][0];
    spec = {
      name,
      life: n(row, 'MaxLife') / 1000,
      interval: n(row, 'EmissionTime') / 1000 / n(row, 'ParticleCount'),
      startOffset: Number(proj.StartOffset) / 100,
      startHeightPx: Number(proj.StartHeight) * WIZARD_TOWER_ART.altitudeScale,
    };
    trailSpecCache.set(level, spec);
  }
  return spec;
}

/** Max lifetime (seconds) of trail particles emitted for a wizard tower level. */
export function wizardTowerTrailLife(level: number): number {
  return trailSpec(level).life;
}

/** Only sample births still alive; each stays at its original point after impact. */
export function wizardTowerTrailPoses(
  id: number,
  level: number,
  shot: WizardTowerShot,
  elapsed: number,
  iso: (x: number, y: number) => Point,
  airLift: number,
): WizardTowerEffectPose[] {
  const spec = trailSpec(level);
  const { name, life, interval } = spec;
  if (elapsed < shot.at || elapsed >= shot.impact + life) return [];
  const startI = Math.max(0, Math.ceil((elapsed - life - shot.at) / interval));
  const limit = Math.min(elapsed + 1e-9, shot.impact);
  if (shot.at + startI * interval >= limit) return [];
  // Hoist endpoints once per shot instead of calling wizardFlightPoint / Math.hypot / iso per particle.
  const dx = shot.x - shot.fromX,
    dy = shot.y - shot.fromY,
    length = Math.hypot(dx, dy) || 1;
  const origin = iso(
    shot.fromX + (dx / length) * spec.startOffset,
    shot.fromY + (dy / length) * spec.startOffset,
  );
  const fromX = origin.x,
    fromY = origin.y - spec.startHeightPx;
  const ground = iso(shot.x, shot.y);
  const toX = ground.x,
    toY = ground.y - (shot.toAir ? airLift : 0) - 16;
  const invSpan = 1 / Math.max(0.01, shot.impact - shot.at);
  const result: WizardTowerEffectPose[] = [];
  const point = { x: 0, y: 0 };
  for (let i = startI; shot.at + i * interval < limit; i++) {
    const at = shot.at + i * interval;
    const t = Math.max(0, Math.min(1, (at - shot.at) * invSpan));
    point.x = fromX + (toX - fromX) * t;
    point.y = fromY + (toY - fromY) * t;
    const seedBase = 200000 + i * 16;
    const pose = sample(
      `${id}:trail:${shot.index}:${i}`,
      name,
      elapsed - at,
      point,
      (slot) => visualRandom(id, shot.index, seedBase + slot),
      'Top',
      false,
    );
    if (pose) result.push(pose);
  }
  return result;
}
