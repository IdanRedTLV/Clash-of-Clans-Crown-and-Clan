import raw from '../../reference/tesla/effects.json' with { type: 'json' };
import {
  nativeScenePosesTransformed,
  type NativeMatrix,
  type NativeScenePose,
} from './native-mesh';
import { teslaGraph } from './tesla-poses';
import { TESLA_ART } from './tesla-art';
import { teslaStats } from './tesla-stats';
import { teslaVariation, type TeslaShot } from './tesla-attack';
import type { SampleCue } from './sample-audio';

type Row = Record<string, string>;
export const TESLA_EFFECTS = raw.effects as Record<string, Row[]>;
export const TESLA_EMITTERS = raw.particles as Record<string, Row[]>;
type Point = { x: number; y: number };
export type TeslaHandling = 'pickup' | 'place';
const handlingEffect = (kind: TeslaHandling) =>
  kind === 'pickup' ? 'Tesla Pickup' : 'Tesla Placing';
export function teslaHandlingCue(
  id: number,
  index: number,
  kind: TeslaHandling,
  at: number,
): SampleCue {
  const row = TESLA_EFFECTS[handlingEffect(kind)][0];
  return {
    key: `tesla:home:${id}:${index}`,
    sample: teslaSample(row.Sound),
    at: at + n(row, 'SoundDelay') / 1000,
    volume: n(row, 'Volume') / 100,
    pitch: n(row, 'MinPitch') / 100,
  };
}
export interface TeslaEffectPose {
  key: string;
  role: 'arc' | 'coil' | 'hit' | 'grass';
  poses: NativeScenePose[];
  x: number;
  y: number;
  /** Grass sorts by its projected ground position while altitude lifts its artwork. */
  depth?: number;
}
const n = (row: Row, field: string) => Number(row[field] ?? 0);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

interface ParsedTeslaRow {
  ParticleCount: number;
  EmissionTime: number;
  MinLife: number;
  MaxLife: number;
  StartScale: number;
  EndScale: number;
  ScaleRandomMin: number;
  ScaleRandomMax: number;
  StartX: number;
  StartY: number;
  StartZ: number;
  MinHorizAngle: number;
  MaxHorizAngle: number;
  MinVertAngle: number;
  MaxVertAngle: number;
  MinSpeed: number;
  MaxSpeed: number;
  StartRadiusMin: number;
  StartRadiusMax: number;
  Gravity: number;
  StartAngleMin: number;
  StartAngleMax: number;
  MinRotate: number;
  MaxRotate: number;
  ParticleFadeOutTime: number;
  Alpha: number;
  bounce: boolean;
  scaleTimeline: boolean;
}
const parsedTeslaRows = new WeakMap<Row, ParsedTeslaRow>();
function parsedTeslaRow(row: Row): ParsedTeslaRow {
  let p = parsedTeslaRows.get(row);
  if (p) return p;
  p = {
    ParticleCount: n(row, 'ParticleCount'),
    EmissionTime: n(row, 'EmissionTime'),
    MinLife: n(row, 'MinLife'),
    MaxLife: n(row, 'MaxLife'),
    StartScale: n(row, 'StartScale'),
    EndScale: n(row, 'EndScale'),
    ScaleRandomMin: n(row, 'ScaleRandomMin'),
    ScaleRandomMax: n(row, 'ScaleRandomMax'),
    StartX: n(row, 'StartX'),
    StartY: n(row, 'StartY'),
    StartZ: n(row, 'StartZ'),
    MinHorizAngle: n(row, 'MinHorizAngle'),
    MaxHorizAngle: n(row, 'MaxHorizAngle'),
    MinVertAngle: n(row, 'MinVertAngle'),
    MaxVertAngle: n(row, 'MaxVertAngle'),
    MinSpeed: n(row, 'MinSpeed'),
    MaxSpeed: n(row, 'MaxSpeed'),
    StartRadiusMin: n(row, 'StartRadiusMin'),
    StartRadiusMax: n(row, 'StartRadiusMax'),
    Gravity: n(row, 'Gravity'),
    StartAngleMin: n(row, 'StartAngleMin'),
    StartAngleMax: n(row, 'StartAngleMax'),
    MinRotate: n(row, 'MinRotate'),
    MaxRotate: n(row, 'MaxRotate'),
    ParticleFadeOutTime: n(row, 'ParticleFadeOutTime'),
    Alpha: n(row, 'Alpha'),
    bounce: row.BounceFromGround === 'TRUE',
    scaleTimeline: row.ScaleTimeline === 'TRUE',
  };
  parsedTeslaRows.set(row, p);
  return p;
}
interface PreparedEffectEmitter {
  delay: number;
  rows: Row[];
  parsed: ParsedTeslaRow;
}
const preparedEmitters = new Map<string, PreparedEffectEmitter[]>();
function emittersFor(effect: string): PreparedEffectEmitter[] {
  let list = preparedEmitters.get(effect);
  if (list) return list;
  list = [];
  const rows = TESLA_EFFECTS[effect];
  for (let i = 0; i < rows.length; i++) {
    const effectRow = rows[i];
    if (!effectRow.ParticleEmitter) continue;
    const emitterRows = TESLA_EMITTERS[effectRow.ParticleEmitter];
    list.push({
      delay: n(effectRow, 'EmitterDelayMs') / 1000,
      rows: emitterRows,
      parsed: parsedTeslaRow(emitterRows[0]),
    });
  }
  preparedEmitters.set(effect, list);
  return list;
}
export const teslaSample = (path: string) => `tesla-${path.split('/').at(-1)!.replace('.ogg', '')}`;

/** Sound rows are treated as alternatives; native row selection/RNG is unverified. */
export function teslaAttackCues(id: number, level: number, shot: TeslaShot): SampleCue[] {
  return [teslaStats(level).attackEffect, 'Tesla Hit'].flatMap((name, group) => {
    const rows = TESLA_EFFECTS[name].filter((r) => r.Sound);
    if (!rows.length) return [];
    const row = rows[Math.floor(teslaVariation(id, shot.index, 9000 + group) * rows.length)];
    return [
      {
        key: `tesla:${id}:${group ? 'hit' : 'shot'}:${shot.index}`,
        sample: teslaSample(row.Sound),
        at: shot.at + n(row, 'SoundDelay') / 1000,
        volume: n(row, 'Volume') / 100,
        pitch:
          mix(
            n(row, 'MinPitch'),
            n(row, 'MaxPitch'),
            teslaVariation(id, shot.index, 9010 + group),
          ) / 100,
      },
    ];
  });
}

function particlePoses(
  name: string,
  age: number,
  life: number,
  p: ParsedTeslaRow,
  variant: Row,
  root: NativeMatrix,
): NativeScenePose[] {
  const graph = teslaGraph();
  const clip = graph.clips[graph.exports[name]];
  // Scaled timelines span the complete nested clip (the arc wrapper is one frame).
  let frames = clip.timeline.length,
    fps = clip.fps;
  if (frames === 1 && clip.children.length === 1) {
    const child = graph.clips[clip.children[0]];
    if (child) {
      frames = child.timeline.length;
      fps = child.fps;
    }
  }
  const seconds = p.scaleTimeline ? ((age / life) * frames) / fps : age;
  const fade = p.ParticleFadeOutTime / 1000;
  const alpha = (p.Alpha / 100) * (fade ? clamp((life - age) / fade) : 1);
  if (alpha <= 0) return [];
  const additive = variant.AdditiveBlend === 'TRUE';
  const poses = nativeScenePosesTransformed(graph, name, seconds, root, additive ? 1 : alpha);
  if (!poses.length) return [];
  if (additive) {
    if (poses.length === 1 && !('group' in poses[0]) && poses[0].blend !== 3) {
      const m = poses[0].multiply;
      poses[0].blend = 8;
      if (alpha !== 1) poses[0].multiply = [m[0], m[1], m[2], m[3] * alpha];
      return poses;
    }
    return [
      {
        key: `${name}:particle`,
        group: poses,
        blend: 8,
        multiply: [1, 1, 1, alpha],
        add: [0, 0, 0, 0],
      },
    ];
  }
  return poses;
}

/** Source art/counts/ranges, with a deterministic local emitter and world projection. */
export function teslaAttackPoses(
  id: number,
  level: number,
  shot: TeslaShot,
  elapsed: number,
  from: Point,
  target: Point,
  impact: Point,
  ground: Point = from,
): TeslaEffectPose[] {
  const config = teslaStats(level);
  const sources: [string, TeslaEffectPose['role']][] = [
    [config.attackEffect, 'arc'],
    ...(config.secondaryEffect ? [[config.secondaryEffect, 'coil'] as [string, 'coil']] : []),
    ['Tesla Hit', 'hit'],
  ];
  return effectPoses(id, shot, elapsed, sources, from, target, impact, ground);
}

/** Original emergence grass shares the attack emitter's deterministic source sampling. */
export function teslaRevealPoses(id: number, at: number, elapsed: number, ground: Point) {
  return effectPoses(
    id,
    { index: 0, at },
    elapsed,
    [['Tesla Appear', 'grass']],
    ground,
    ground,
    ground,
    ground,
  );
}

export function teslaHandlingPoses(
  id: number,
  index: number,
  kind: TeslaHandling,
  at: number,
  elapsed: number,
  ground: Point,
) {
  return effectPoses(
    id,
    { index, at },
    elapsed,
    [[handlingEffect(kind), 'grass']],
    ground,
    ground,
    ground,
    ground,
  );
}

function effectPoses(
  id: number,
  shot: Pick<TeslaShot, 'index' | 'at'>,
  elapsed: number,
  sources: [string, TeslaEffectPose['role']][],
  from: Point,
  target: Point,
  impact: Point,
  ground: Point,
): TeslaEffectPose[] {
  const age = elapsed - shot.at;
  if (age < 0 || age > 1) return [];
  const result: TeslaEffectPose[] = [];
  for (let group = 0; group < sources.length; group++) {
    const effect = sources[group][0];
    const role = sources[group][1];
    const emitters = emittersFor(effect);
    for (let emitter = 0; emitter < emitters.length; emitter++) {
      const prepared = emitters[emitter];
      const rows = prepared.rows;
      const p = prepared.parsed;
      const count = p.ParticleCount;
      const delay = prepared.delay;
      const emissionStep = count > 0 ? p.EmissionTime / 1000 / count : 0;
      for (let i = 0; i < count; i++) {
        const slot = group * 1000 + emitter * 100 + i * 10;
        const born = delay + emissionStep * i;
        const t = age - born;
        const life = mix(p.MinLife, p.MaxLife, teslaVariation(id, shot.index, slot)) / 1000;
        if (t < 0 || t >= life) continue;
        const variant = rows[Math.floor(teslaVariation(id, shot.index, slot + 1) * rows.length)];
        const exportName = variant.ParticleExportName;
        const scale =
          ((mix(p.StartScale, p.EndScale, clamp(t / life)) / 100) *
            mix(p.ScaleRandomMin, p.ScaleRandomMax, teslaVariation(id, shot.index, slot + 2))) /
          100;
        let root: NativeMatrix,
          px: number,
          py: number,
          depth: number | undefined;
        if (role === 'arc') {
          // The source arc occupies x=0..128. Stretch its longitudinal axis
          // between endpoints; the source frames provide the electrical shape.
          const dx = target.x - from.x,
            dy = target.y - from.y,
            length = Math.hypot(dx, dy);
          if (length < 1e-6) continue;
          const width = TESLA_ART.scale * scale;
          root = [dx / 128, (-dy / length) * width, 0, dy / 128, (dx / length) * width, 0];
          px = from.x;
          py = from.y;
        } else if (role === 'coil') {
          const s = TESLA_ART.scale * scale;
          root = [s, 0, 0, 0, s, 0];
          px = ground.x + (p.StartX - p.StartY) * 0.32;
          py = ground.y + (p.StartX + p.StartY) * 0.16 - p.StartZ * 0.8;
        } else {
          // Local isometric projection: horizontal source units are 1/100 tile;
          // altitude is 0.8 screen units, shared with native projectile calibration.
          const angle =
            (mix(p.MinHorizAngle, p.MaxHorizAngle, teslaVariation(id, shot.index, slot + 3)) *
              Math.PI) /
            180;
          const vertical =
            (mix(p.MinVertAngle, p.MaxVertAngle, teslaVariation(id, shot.index, slot + 4)) *
              Math.PI) /
            180;
          const speed = mix(p.MinSpeed, p.MaxSpeed, teslaVariation(id, shot.index, slot + 5));
          const radius = mix(
            p.StartRadiusMin,
            p.StartRadiusMax,
            teslaVariation(id, shot.index, slot + 6),
          );
          const radiusAngle = teslaVariation(id, shot.index, slot + 7) * Math.PI * 2;
          const distance = speed * Math.cos(vertical) * t;
          const x =
            p.StartX +
            (radius ? Math.cos(radiusAngle) * radius : 0) +
            Math.cos(angle) * distance;
          const y =
            p.StartY +
            (radius ? Math.sin(radiusAngle) * radius : 0) +
            Math.sin(angle) * distance;
          const gravity = p.Gravity,
            vz = speed * Math.sin(vertical),
            z0 = p.StartZ;
          let z = z0 + vz * t - (gravity * t * t) / 2;
          if (p.bounce && z < 0 && gravity > 0) {
            // One damped bounce then settle; native collision restitution is not in the CSV.
            const hit = (vz + Math.sqrt(vz * vz + 2 * gravity * z0)) / gravity;
            const after = t - hit,
              rebound = (gravity * hit - vz) * 0.35;
            z = Math.max(0, rebound * after - (gravity * after * after) / 2);
          }
          const rotation =
            ((mix(p.StartAngleMin, p.StartAngleMax, teslaVariation(id, shot.index, slot + 8)) +
              mix(p.MinRotate, p.MaxRotate, teslaVariation(id, shot.index, slot + 9)) * t) *
              Math.PI) /
            180;
          const s = TESLA_ART.scale * scale,
            c = Math.cos(rotation) * s,
            sn = Math.sin(rotation) * s;
          root = [c, -sn, 0, sn, c, 0];
          px = impact.x + (x - y) * 0.32;
          const isoY = impact.y + (x + y) * 0.16;
          py = isoY - z * 0.8;
          if (role === 'grass') depth = isoY;
        }
        const poses = particlePoses(exportName, t, life, p, variant, root);
        if (poses.length) {
          const entry: TeslaEffectPose = {
            key: `${id}:${shot.index}:${group}:${emitter}:${i}`,
            role,
            poses,
            x: px,
            y: py,
          };
          if (depth !== undefined) entry.depth = depth;
          result.push(entry);
        }
      }
    }
  }
  return result;
}
