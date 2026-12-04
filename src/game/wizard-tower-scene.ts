import type { AudioManager } from './audio';
import { cueAudible, registerCachedSample, type SampleCue } from './sample-audio';
import { NativeEffectViews } from './native-effect-views';
import { presentationLive, presentationProjectiles, presentationTime } from './presentation-clock';
import { guardRender } from './render-guard';
import {
  WIZARD_TOWER_SOUNDS,
  wizardTowerSample,
  wizardTowerSoundCues,
  wizardTowerEffectDuration,
  wizardTowerTrailLife,
  wizardTowerEffectPoses,
  wizardTowerTrailPoses,
  wizardTowerHitEffect,
  wizardTowerAttackEffect,
  wizardTowerHandlingCues,
  wizardTowerHandlingPoses,
  type WizardTowerHandling,
  type WizardTowerEffectPose,
} from './wizard-tower-effects';
import Phaser from 'phaser';
import type { Battle, Building } from './model';
import { NativeSceneView, effectSceneView, quantizedDensity } from './native-scene-view';
import { nativePoseReady, preloadNativeMeshes } from './native-mesh-scene';
import { WIZARD_TOWER_ART_LEVELS, wizardTowerAsset, wizardTowerTexture } from './wizard-tower-art';
import {
  wizardTowerArtLoaded,
  wizardTowerGraph,
  towerWizardGraph,
  wizardEffectGraph,
  towerWizardPose,
  towerWizardPoses,
  wizardTowerPoses,
  wizardProjectilePose,
  type WizardTowerVisualState,
} from './wizard-tower-poses';
import { battleBuilding } from './battle-index';

export function preloadWizardTowers(
  scene: Phaser.Scene,
  levels: readonly number[] = WIZARD_TOWER_ART_LEVELS,
) {
  preloadNativeMeshes(scene, wizardTowerGraph(), 'wizardtower');
  preloadNativeMeshes(scene, towerWizardGraph(), 'tower-wizard');
  preloadNativeMeshes(scene, wizardEffectGraph(), 'wizardtower-effects');
  for (const [path, sound] of Object.entries(WIZARD_TOWER_SOUNDS))
    scene.load.binary(wizardTowerSample(path), '/' + sound.path);
  for (const level of new Set(levels))
    if (level > 1) scene.load.image(wizardTowerTexture(level), wizardTowerAsset(level));
}
export class WizardTowerPresentation {
  readonly towers = new Map<number, NativeSceneView>();
  readonly defenders = new Map<number, NativeSceneView>();
  readonly projectiles = new Map<string, NativeSceneView>();
  private projectileSpare: NativeSceneView[] = [];
  private fx: NativeEffectViews;
  /** Live effect views by key (pooled; see NativeEffectViews). */
  readonly effects: Map<string, NativeSceneView>;
  private signatures = new Map<string, string>();
  private hiddenTowers = new Set<number>();
  private wanted = new Set<number>();
  private defending = new Set<number>();
  private flying = new Set<string>();
  private homeSequence = 0;
  private homeEffects: {
    id: number;
    index: number;
    kind: WizardTowerHandling;
    at: number;
    x: number;
    y: number;
  }[] = [];
  constructor(
    private scene: Phaser.Scene,
    audio: AudioManager,
  ) {
    this.fx = new NativeEffectViews(scene, 'wizardtower-effects', 'nativeWizardTowerEffect');
    this.effects = this.fx.views;
    for (const path of Object.keys(WIZARD_TOWER_SOUNDS))
      registerCachedSample(scene, audio.samples, wizardTowerSample(path));
  }
  handling(id: number, kind: WizardTowerHandling | 'cancel', at: number, x: number, y: number) {
    if (kind === 'cancel') this.homeEffects = this.homeEffects.filter((v) => v.id !== id);
    else {
      this.homeEffects.push({ id, index: ++this.homeSequence, kind, at, x, y });
      if (this.homeEffects.length > 16) this.homeEffects.shift();
    }
  }
  drawsRuin(level: number) {
    return (
      wizardTowerArtLoaded() &&
      nativePoseReady(
        this.scene,
        'wizardtower',
        guardRender('wizardtower ruin', () => wizardTowerPoses(level, 'ruin'), []),
      )
    );
  }
  clear() {
    this.fx.clear();
    for (const map of [this.towers, this.defenders, this.projectiles]) {
      for (const view of map.values()) view.destroy();
      map.clear();
    }
    for (const view of this.projectileSpare) view.destroy();
    this.projectileSpare.length = 0;
    this.signatures.clear();
    this.hiddenTowers.clear();
    this.homeEffects = [];
  }
  destroy() {
    this.clear();
  }
  render(
    buildings: Building[],
    battle: Battle | null,
    elapsed: number,
    reduced: boolean,
    iso: (x: number, y: number) => { x: number; y: number },
    airLift: number,
  ) {
    // Nothing draws until the Wizard Tower family (graphs first) has loaded.
    if (!wizardTowerArtLoaded()) return [];
    const live = presentationLive(battle);
    // After the finish, bolts in flight and bursts keep sampling on the presentation clock.
    if (battle) elapsed = presentationTime(battle);
    const wanted = this.wanted,
      defending = this.defending,
      flying = this.flying;
    wanted.clear();
    defending.clear();
    flying.clear();
    const cues: SampleCue[] = [];
    const drawEffects = (poses: WizardTowerEffectPose[]) => {
      for (let i = 0; i < poses.length; i++) this.fx.show(poses[i], undefined, poses[i].graph);
    };
    const sound = (id: number, event: string, index: number, effect: string, at: number) => {
      if (cueAudible(at, elapsed)) cues.push(...wizardTowerSoundCues(id, event, index, effect, at));
    };
    const camera = this.scene.cameras.main;
    const zoom = quantizedDensity(Math.max(1, camera.zoomX, camera.zoomY));
    for (const tower of buildings) {
      if (tower.kind !== 'wizardtower') continue;
      wanted.add(tower.id);
      const p = iso(tower.x + 1.5, tower.y + 1.5);
      const state: WizardTowerVisualState =
        tower.hp <= 0
          ? 'ruin'
          : tower.constructing
            ? 'constructing'
            : tower.upgradeEnd
              ? 'upgrading'
              : 'setup';
      const towerVisible = this.fx.inView(p.x, p.y, 420);
      if (!towerVisible) {
        if (state === 'setup' || state === 'upgrading') defending.add(tower.id);
        if (!this.hiddenTowers.has(tower.id)) {
          this.hiddenTowers.add(tower.id);
          const existing = this.towers.get(tower.id);
          if (existing) {
            for (const object of existing.objects) if (object.visible) object.setVisible(false);
            this.signatures.delete(`tower:${tower.id}`);
          }
          const actor = this.defenders.get(tower.id);
          if (actor) {
            for (const object of actor.objects) if (object.visible) object.setVisible(false);
            this.signatures.delete(`defender:${tower.id}`);
          }
        }
      } else {
        this.hiddenTowers.delete(tower.id);
        let view = this.towers.get(tower.id);
        if (!view) {
          view = new NativeSceneView(this.scene, 'wizardtower');
          view.mergeLeaves = true;
          this.towers.set(tower.id, view);
        }
        const key = `tower:${tower.id}`,
          signature = `${tower.level}:${state}:${p.x}:${p.y}:${zoom}`;
        if (this.signatures.get(key) !== signature) {
          const poses = guardRender(
            `Wizard Tower level ${tower.level}`,
            () => wizardTowerPoses(tower.level, state),
            [],
          );
          view.render(
            state === 'ruin' && !nativePoseReady(this.scene, 'wizardtower', poses) ? [] : poses,
            p.x,
            p.y,
            p.y + (state === 'ruin' ? -2 : 0),
          );
          for (const object of view.objects) {
            const list = object.data?.list as Record<string, unknown> | undefined;
            const existing = list?.nativeWizardTower as
              | { id?: number; state?: WizardTowerVisualState; level?: number }
              | undefined;
            if (
              existing?.id !== tower.id ||
              existing.state !== state ||
              existing.level !== tower.level
            ) {
              const tag = { id: tower.id, state, level: tower.level };
              if (list) list.nativeWizardTower = tag;
              else object.setData('nativeWizardTower', tag);
            }
          }
          this.signatures.set(key, signature);
        }
        if (state === 'setup' || state === 'upgrading') {
          defending.add(tower.id);
          const pose = towerWizardPose(tower, battle, elapsed, reduced);
          let actor = this.defenders.get(tower.id);
          if (!actor) {
            actor = new NativeSceneView(this.scene, 'tower-wizard');
            actor.mergeLeaves = true;
            this.defenders.set(tower.id, actor);
          }
          const frame = Math.floor(pose.time * 24 + 1e-9);
          const key = `defender:${tower.id}`,
            signature = `${tower.level}:${pose.action}:${pose.direction}:${pose.flip}:${frame}:${p.x}:${p.y}:${reduced}:${zoom}`;
          if (this.signatures.get(key) !== signature) {
            const poses = towerWizardPoses(tower.level, pose, reduced);
            actor.render(poses, p.x, p.y, p.y + 0.1);
            const tag = { id: tower.id, ...pose };
            for (let oi = 0; oi < actor.objects.length; oi++) {
              const object = actor.objects[oi];
              const list = object.data?.list as Record<string, unknown> | undefined;
              if (list) list.nativeTowerWizard = tag;
              else object.setData('nativeTowerWizard', tag);
            }
            this.signatures.set(key, signature);
          }
        }
      }
      if (battle && live) {
        const history = battle.wizardTowers?.[tower.id];
        if (history) {
          const shots = history.shots;
          const attackEffect = wizardTowerAttackEffect(tower.level);
          const attackDur = wizardTowerEffectDuration(attackEffect);
          const trailLife = reduced ? 0 : wizardTowerTrailLife(tower.level);
          for (let si = 0; si < shots.length; si++) {
            const shot = shots[si];
            sound(tower.id, 'attack', shot.index, attackEffect, shot.at);
            const attackAlive = elapsed >= shot.at && elapsed < shot.at + attackDur;
            const trailAlive = !reduced && elapsed >= shot.at && elapsed < shot.impact + trailLife;
            if (!attackAlive && !trailAlive) continue;
            const from = iso(shot.fromX, shot.fromY);
            if (attackAlive && this.fx.inView(from.x, from.y, 240)) {
              const poses = wizardTowerEffectPoses(
                tower.id,
                'attack',
                shot.index,
                attackEffect,
                shot.at,
                elapsed,
                from,
                reduced,
              );
              drawEffects(poses);
            }
            if (trailAlive) {
              const to = iso(shot.x, shot.y);
              if (this.fx.segmentInView(from.x, from.y, to.x, to.y, 260))
                drawEffects(wizardTowerTrailPoses(tower.id, tower.level, shot, elapsed, iso, airLift));
            }
          }
          const hits = history.hits;
          const hitEffect = wizardTowerHitEffect(tower.level);
          const hitDur = wizardTowerEffectDuration(hitEffect);
          for (let hi = 0; hi < hits.length; hi++) {
            const hit = hits[hi];
            sound(tower.id, 'hit', hit.index, hitEffect, hit.at);
            if (elapsed < hit.at || elapsed >= hit.at + hitDur) continue;
            const ground = iso(hit.x, hit.y);
            const hy = ground.y - (hit.toAir ? airLift : 0) - 16;
            if (!this.fx.inView(ground.x, hy, 240)) continue;
            const poses = wizardTowerEffectPoses(
              tower.id,
              'hit',
              hit.index,
              hitEffect,
              hit.at,
              elapsed,
              { x: ground.x, y: hy },
              reduced,
            );
            for (let pi = 0; pi < poses.length; pi++)
              poses[pi].depth = hit.toAir ? 8000 : poses[pi].depth + 16;
            drawEffects(poses);
          }
          if (history.destroyedAt !== undefined) {
            sound(tower.id, 'destroy', 0, 'Building Destroyed', history.destroyedAt);
            if (this.fx.inView(p.x, p.y, 260))
              drawEffects(
                wizardTowerEffectPoses(
                  tower.id,
                  'destroy',
                  0,
                  'Building Destroyed',
                  history.destroyedAt,
                  elapsed,
                  p,
                  reduced,
                ),
              );
          }
        }
      }
    }
    if (battle) this.homeEffects = [];
    else {
      this.homeEffects = this.homeEffects.filter((v) => elapsed - v.at < 1 && wanted.has(v.id));
      for (const event of this.homeEffects) {
        cues.push(...wizardTowerHandlingCues(event.id, event.index, event.kind, event.at));
        drawEffects(
          wizardTowerHandlingPoses(
            event.id,
            event.index,
            event.kind,
            event.at,
            elapsed,
            iso(event.x, event.y),
            reduced,
          ),
        );
      }
    }
    if (battle && live && !reduced)
      for (const shot of presentationProjectiles(battle)) {
        if (shot.weapon !== 'arcane') continue;
        const tower = battleBuilding(battle, shot.sourceId);
        if (!tower) continue;
        const pose = wizardProjectilePose(tower.level, shot, elapsed, iso, airLift);
        if (!this.fx.inView(pose.x, pose.y, 180)) continue;
        flying.add(shot.id);
        let view = this.projectiles.get(shot.id);
        if (!view) {
          view = this.projectileSpare.pop() ?? effectSceneView(this.scene, 'wizardtower-effects');
          this.projectiles.set(shot.id, view);
        }
        view.render(pose.poses, pose.x, pose.y, 8000);
        const tag = {
          id: shot.id,
          progress: pose.t,
          export: pose.export,
        };
        for (let oi = 0; oi < view.objects.length; oi++) {
          const object = view.objects[oi];
          const list = object.data?.list as Record<string, unknown> | undefined;
          if (list) list.nativeWizardProjectile = tag;
          else object.setData('nativeWizardProjectile', tag);
        }
      }
    for (const [map, ids, prefix] of [
      [this.towers, wanted, 'tower'],
      [this.defenders, defending, 'defender'],
    ] as const)
      for (const [id, view] of map)
        if (!ids.has(id)) {
          view.destroy();
          map.delete(id);
          this.signatures.delete(`${prefix}:${id}`);
        }
    this.fx.sweep();
    for (const [id, view] of this.projectiles)
      if (!flying.has(id)) {
        this.projectiles.delete(id);
        if (this.projectileSpare.length < 16) {
          view.retire();
          this.projectileSpare.push(view);
        } else view.destroy();
      }
    return cues;
  }
}
