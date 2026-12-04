import { INFERNO_SOUNDS, infernoSample } from './inferno-sounds';
import type { AudioManager } from './audio';
import { infernoImpactPoses } from './inferno-effects';
import {
  INFERNO_DRAGON_SOUNDS,
  infernoDragonSample,
  infernoDragonTransitionPoses,
} from './inferno-dragon-effects';
import { TROOPS } from './data';
import { infernoBeamAlpha, infernoBeamPoses, infernoBeamProfile } from './inferno-beam';
import { infernoDamageStage, infernoStats } from './inferno-weapon';
import type Phaser from 'phaser';
import type { Battle, Building } from './model';
import { NativeSceneView, effectSceneView, quantizedDensity } from './native-scene-view';
import { NativeEffectViews } from './native-effect-views';
import { markSharedPoses } from './native-mesh';
import { preloadNativeMeshes } from './native-mesh-scene';
import { INFERNO_ROOT, infernoAsset, infernoTexture } from './inferno-art';
import { infernoArtLoaded, infernoGraph, infernoPoses } from './inferno-graph';
import { battleUnit } from './battle-index';
import { registerCachedSample } from './sample-audio';
import { presentationLive, presentationTime } from './presentation-clock';
import { guardRender } from './render-guard';
import {
  infernoDragonBeams,
  infernoDragonBeamProfile,
  infernoDragonBeamPoses,
} from './inferno-dragon-beam';

/** Beams span the map between tower and troop: draw them in the effect band, under labels. */
const BEAM_DEPTH = 8000;

export function preloadInfernos(scene: Phaser.Scene) {
  for (const [path, sound] of Object.entries(INFERNO_DRAGON_SOUNDS))
    scene.load.binary(infernoDragonSample(path), '/' + sound.path);
  for (const [path, sound] of Object.entries(INFERNO_SOUNDS))
    scene.load.binary(infernoSample(path), '/' + sound.path);
  preloadNativeMeshes(scene, infernoGraph(), 'inferno');
  for (let level = 1; level <= 12; level++)
    for (const mode of ['single', 'multi'] as const)
      scene.load.image(infernoTexture(level, mode), infernoAsset(level, mode));
}

/** Distinct source clip rates of a level's tower exports (24 and/or 30 fps). */
const levelRates = new Map<number, number[]>();
function infernoRates(level: number) {
  let rates = levelRates.get(level);
  if (!rates) {
    const set = new Set<number>();
    for (const name of Object.values(infernoStats(level).art as Record<string, unknown>)) {
      if (typeof name !== 'string') continue;
      const id = infernoGraph().exports[name];
      const clip = id === undefined ? undefined : infernoGraph().clips[id];
      if (clip) set.add(clip.fps);
    }
    levelRates.set(level, (rates = [...set].sort()));
  }
  return rates;
}

export class InfernoPresentation {
  private fx: NativeEffectViews;
  /** Live impact/transition particle views by key (pooled; see NativeEffectViews). */
  readonly impacts: Map<string, NativeSceneView>;
  readonly beams = new Map<string, NativeSceneView>();
  private beamSpare: NativeSceneView[] = [];
  readonly troopBeams = new Map<number, NativeSceneView>();
  readonly views = new Map<number, NativeSceneView>();
  private signatures = new Map<number, string>();
  /** Last rendered beam pose sample per active beam key: stationary targets reuse poses & group buffers. */
  private beamCache = new Map<
    string,
    {
      level: number;
      stage: number;
      frame: number;
      fx: number;
      fy: number;
      tx: number;
      ty: number;
      poses: ReturnType<typeof infernoBeamPoses>;
    }
  >();
  /** Tower registration is local: identical bodies can share one immutable sample per pass. */
  private frameSamples = new Map<string, ReturnType<typeof infernoPoses>>();
  private hiddenTowers = new Set<number>();
  private wanted = new Set<number>();
  private wantedBeams = new Set<string>();
  private wantedTroopBeams = new Set<number>();
  private impactInView = (x: number, y: number) => this.fx.inView(x, y, 220);
  constructor(
    private scene: Phaser.Scene,
    audio: AudioManager,
  ) {
    this.fx = new NativeEffectViews(scene, 'inferno', 'nativeInfernoImpact');
    this.impacts = this.fx.views;
    for (const path of Object.keys(INFERNO_SOUNDS))
      registerCachedSample(scene, audio.samples, infernoSample(path));
    for (const path of Object.keys(INFERNO_DRAGON_SOUNDS))
      registerCachedSample(scene, audio.samples, infernoDragonSample(path));
  }
  clear() {
    this.fx.clear();
    for (const view of this.beams.values()) view.destroy();
    this.beams.clear();
    for (const view of this.beamSpare) view.destroy();
    this.beamSpare.length = 0;
    for (const view of this.troopBeams.values()) view.destroy();
    this.troopBeams.clear();
    for (const view of this.views.values()) view.destroy();
    this.views.clear();
    this.signatures.clear();
    this.beamCache.clear();
    this.hiddenTowers.clear();
    this.frameSamples.clear();
  }
  render(
    buildings: Building[],
    seconds: number,
    battle: Battle | null,
    reduced: boolean,
    iso: (x: number, y: number) => { x: number; y: number },
  ) {
    // Nothing draws until the Inferno family (graph first) has loaded.
    if (!infernoArtLoaded()) return;
    // Hit and transition bursts play out on the presentation clock after the finish.
    if (battle && presentationLive(battle)) {
      const now = presentationTime(battle);
      const impacts = infernoImpactPoses(battle, reduced, iso, now, this.impactInView);
      for (let i = 0; i < impacts.length; i++) this.fx.show(impacts[i]);
      const transitions = infernoDragonTransitionPoses(battle, reduced, iso, now);
      for (let i = 0; i < transitions.length; i++) this.fx.show(transitions[i]);
    }
    this.fx.sweep();
    const wanted = this.wanted;
    const wantedBeams = this.wantedBeams;
    wanted.clear();
    wantedBeams.clear();
    const camera = this.scene.cameras.main;
    const zoom = quantizedDensity(Math.max(1, camera.zoomX, camera.zoomY));
    for (const building of buildings) {
      if (building.kind !== 'inferno') continue;
      wanted.add(building.id);
      const point = iso(building.x + 1, building.y + 1);
      const state =
        building.hp <= 0
          ? 'ruin'
          : building.constructing
            ? 'constructing'
            : building.upgradeEnd
              ? 'upgrading'
              : (battle?.infernos?.[building.id]?.ammunition ??
                    (battle?.nativeInfernoAmmo ? building.infernoAmmo : undefined)) === 0
                ? 'empty'
                : 'active';
      // Cull off-screen tower bodies when the camera is settled; keep beams checked below
      // because a beam from an off-screen tower can cross into the viewport.
      if (!this.fx.inView(point.x, point.y, 420)) {
        const existing = this.views.get(building.id);
        if (existing && !this.hiddenTowers.has(building.id)) {
          this.hiddenTowers.add(building.id);
          for (const object of existing.objects) if (object.visible) object.setVisible(false);
          this.signatures.delete(building.id);
        }
      } else {
        this.hiddenTowers.delete(building.id);
        let view = this.views.get(building.id);
        if (!view) {
          view = new NativeSceneView(this.scene, 'inferno');
          // Beam and body colors sit within 0..1: as a GPU tint they need no filter pass, whose
          // pooled framebuffer (created per beam size, dropped when idle) stalled whole frames.
          view.gpuGroupColor = true;
          // A tower body is over a hundred leaves, most sharing one draw state: draw them merged.
          view.mergeLeaves = true;
          view.flattenDisjoint = true;
          this.views.set(building.id, view);
        }
        const mode = building.infernoMode ?? 'single';
        // Source frames of the tower's clips: the body only changes when one of them advances.
        const rates = guardRender(
          `inferno level ${building.level}`,
          () => infernoRates(building.level),
          [],
        );
        let frames = '';
        for (let ri = 0; ri < rates.length; ri++) {
          if (ri) frames += ',';
          frames += Math.floor(seconds * rates[ri] + 1e-9);
        }
        const signature = `${building.level}:${mode}:${state}:${frames}:${point.x}:${point.y}:${zoom}`;
        if (this.signatures.get(building.id) !== signature) {
          const poses = guardRender(
            `inferno level ${building.level}`,
            () => {
              const key = `${building.level}:${mode}:${state}:${frames}`;
              let sample = this.frameSamples.get(key);
              if (!sample) {
                sample = markSharedPoses(infernoPoses(building.level, mode, state, seconds, INFERNO_ROOT));
                if (this.frameSamples.size >= 512)
                  this.frameSamples.delete(this.frameSamples.keys().next().value!);
                this.frameSamples.set(key, sample);
              }
              return sample;
            },
            [],
          );
          view.render(poses, point.x, point.y, point.y);
          const objects = view.objects;
          for (let oi = 0; oi < objects.length; oi++) {
            const object = objects[oi];
            const list = object.data?.list as Record<string, unknown> | undefined;
            if (list) {
              if (list['nativeInferno'] !== building.id) list['nativeInferno'] = building.id;
              if (list['nativeInfernoState'] !== state) list['nativeInfernoState'] = state;
            } else {
              object.setData('nativeInferno', building.id);
              object.setData('nativeInfernoState', state);
            }
          }
          this.signatures.set(building.id, signature);
        }
      }
      const combat = battle?.infernos?.[building.id];
      // Beams are a sustained attack loop: they stop with the battle.
      if (
        state !== 'active' ||
        battle?.finished ||
        !combat ||
        (battle!.defenseStuns[building.id] ?? 0) >= battle!.elapsed
      )
        continue;
      const slots = combat.scheduler.slots;
      for (let index = 0; index < slots.length; index++) {
        const slot = slots[index];
        const target = battleUnit(battle!, slot.targetId);
        if (!target || target.hp <= 0 || target.ejected) continue;
        const stage = infernoDamageStage(combat.scheduler.mode, slot.lockedMs, building.level);
        const profile = infernoBeamProfile(building.level, stage);
        const end = iso(target.x, target.y);
        const fromX = point.x,
          fromY = point.y - profile.startZ * 1.2;
        const toX = end.x,
          toY = end.y - (TROOPS[target.kind].flying ? 46 : 0);
        if (!this.fx.segmentInView(fromX, fromY, toX, toY, 180)) continue;
        const key = `${building.id}:${index}`;
        const drawn = guardRender(
          `inferno beam level ${building.level}`,
          () => {
            // The slot clock includes its acquisition tick; interpolate only the render
            // remainder. Keeping this derived from combat state makes pause/seek independent
            // of view creation.
            const acquiredAt = (combat.nextTick - 1 - slot.lockedMs / 64) * 0.064;
            const alpha = infernoBeamAlpha(building.level, stage, battle!.elapsed - acquiredAt);
            const g = infernoGraph();
            const clipId = g.exports[profile.export];
            const fps = clipId !== undefined ? (g.clips[clipId]?.fps ?? 30) : 30;
            const frame = Math.floor(seconds * fps + 1e-9);
            const cached = this.beamCache.get(key);
            if (
              cached &&
              cached.level === building.level &&
              cached.stage === stage &&
              cached.frame === frame &&
              cached.fx === fromX &&
              cached.fy === fromY &&
              cached.tx === toX &&
              cached.ty === toY
            )
              return { alpha, poses: cached.poses };
            const poses = infernoBeamPoses(
              building.level,
              stage,
              seconds,
              { x: fromX, y: fromY },
              { x: toX, y: toY },
            );
            this.beamCache.set(key, {
              level: building.level,
              stage,
              frame,
              fx: fromX,
              fy: fromY,
              tx: toX,
              ty: toY,
              poses,
            });
            return { alpha, poses };
          },
          null,
        );
        if (!drawn) continue;
        wantedBeams.add(key);
        let beam = this.beams.get(key);
        if (!beam) {
          beam = this.beamSpare.pop() ?? effectSceneView(this.scene, 'inferno');
          beam.flattenDisjoint = true;
          this.beams.set(key, beam);
        }
        beam.render(drawn.poses, 0, 0, BEAM_DEPTH, drawn.alpha);
      }
    }
    for (const [key, view] of this.beams)
      if (!wantedBeams.has(key)) {
        this.beams.delete(key);
        this.beamCache.delete(key);
        if (this.beamSpare.length < 16) {
          view.retire();
          this.beamSpare.push(view);
        } else view.destroy();
      }
    for (const [id, view] of this.views)
      if (!wanted.has(id)) {
        view.destroy();
        this.views.delete(id);
        this.signatures.delete(id);
      }
  }
  /** Runs after troop bodies, so source locators come from the pose actually drawn this frame. */
  renderTroops(
    battle: Battle | null,
    reduced: boolean,
    iso: (x: number, y: number) => { x: number; y: number },
    airLift: number,
    attachment: (id: number, locator: string) => { x: number; y: number } | undefined,
  ) {
    const wanted = this.wantedTroopBeams;
    wanted.clear();
    if (infernoArtLoaded())
      for (const beam of infernoDragonBeams(battle)) {
        const profile = infernoDragonBeamProfile(beam.stage);
        const from = attachment(beam.id, profile.locator);
        if (!from) continue;
        const end = iso(beam.target.x, beam.target.y);
        const to = { x: end.x, y: end.y - (beam.air ? airLift : 0) - profile.endZ * 0.8 };
        const poses = guardRender(
          'Inferno Dragon beam',
          () => infernoDragonBeamPoses(beam.stage, reduced ? 0 : beam.age, from, to),
          [],
        );
        if (!poses.length) continue;
        let view = this.troopBeams.get(beam.id);
        if (!view) this.troopBeams.set(beam.id, (view = effectSceneView(this.scene, 'inferno')));
        wanted.add(beam.id);
        const alpha = profile.fadeIn > 0 ? Math.min(1, beam.age / profile.fadeIn) : 1;
        view.render(poses, 0, 0, BEAM_DEPTH, alpha);
        const objects = view.objects;
        for (let oi = 0; oi < objects.length; oi++) {
          const object = objects[oi];
          const list = object.data?.list as Record<string, unknown> | undefined;
          if (list) {
            if (list['nativeInfernoDragon'] !== beam.id) list['nativeInfernoDragon'] = beam.id;
            if (list['nativeBeamStage'] !== beam.stage) list['nativeBeamStage'] = beam.stage;
          } else {
            object.setData('nativeInfernoDragon', beam.id);
            object.setData('nativeBeamStage', beam.stage);
          }
        }
      }
    for (const [id, view] of this.troopBeams)
      if (!wanted.has(id)) {
        view.destroy();
        this.troopBeams.delete(id);
      }
  }
}
