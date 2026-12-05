import { findUnitById } from './friendly-unit';
import { infernoDamageStage, infernoStats } from './inferno-weapon';
import { lateDefenseBoost } from './late-campaign';
import type { Battle } from './model';
import {
  createInfernoScheduler,
  tickInfernoScheduler,
  type InfernoScheduler,
} from './inferno-scheduler';
import { tickInfernoCombat, type InfernoHit } from './inferno-combat';
import { buildingsOfKind } from './building-lists';

export interface InfernoBattleState {
  scheduler: InfernoScheduler;
  nextTick: number;
  /** Recent pulse records for presentation; old records are deterministically retired. */
  hits: InfernoHit[];
  ammunition?: number;
  ammoChargeMs?: number;
  emptyAt?: number;
  transitions?: { at: number; stage: 1 | 2; x: number; y: number; slot: number }[];
}

export function stepInfernos(battle: Battle, dt: number) {
  const towers = buildingsOfKind(battle, 'inferno');
  if (!towers.length) return;
  const states = (battle.infernos ??= {});
  for (let ti = 0; ti < towers.length; ti++) {
    const tower = towers[ti];
    const state = (states[tower.id] ??= {
      scheduler: createInfernoScheduler(tower.level, tower.infernoMode ?? 'single'),
      nextTick: Math.floor((Math.max(0, battle.elapsed - dt) * 1000) / 64 + 1e-9) + 1,
      hits: [],
      ...(battle.nativeInfernoAmmo
        ? {
            ammunition: tower.infernoAmmo ?? infernoStats(tower.level).weapon.ammoCount,
            ammoChargeMs: 0,
          }
        : {}),
    });
    if (
      state.scheduler.mode !== (tower.infernoMode ?? 'single') ||
      state.scheduler.level !== tower.level
    ) {
      state.scheduler = createInfernoScheduler(tower.level, tower.infernoMode ?? 'single');
      state.hits = [];
    }
    const slots = state.scheduler.slots;
    if (tower.hp <= 0) {
      let cleared = true;
      for (let i = 0; i < slots.length; i++)
        if (slots[i].targetId !== null) {
          cleared = false;
          break;
        }
      if (cleared) {
        const targetNext = Math.floor((battle.elapsed * 1000) / 64 + 1e-9) + 1;
        if (targetNext > state.nextTick) state.nextTick = targetNext;
        if (state.transitions?.length && state.transitions[0].at < battle.elapsed - 2)
          state.transitions = state.transitions.filter((event) => event.at >= battle.elapsed - 2);
        if (state.hits.length && state.hits[0].at < battle.elapsed - 2)
          state.hits = state.hits.filter((hit) => hit.at >= battle.elapsed - 2);
        continue;
      }
    }
    const nativeBattle = battle.nativeRoster && battle.catalog !== 'goblin-v1' ? battle : undefined;
    const lateRage = battle.late && battle.catalog === 'goblin-v1';
    const protection = battle.nativeCampaignInfernoProtection ? battle : nativeBattle;
    const stunEnd = battle.defenseStuns[tower.id] ?? 0;
    const prevStages: number[] = [];
    while (state.nextTick * 0.064 <= battle.elapsed + 1e-9) {
      const at = state.nextTick * 0.064;
      const enabled =
        (state.ammunition === undefined || state.ammunition > 0) &&
        tower.hp > 0 &&
        !tower.constructing &&
        !tower.upgradeEnd &&
        at > stunEnd;
      const curSlots = state.scheduler.slots;
      prevStages.length = curSlots.length;
      for (let i = 0; i < curSlots.length; i++)
        prevStages[i] = infernoDamageStage(state.scheduler.mode, curSlots[i].lockedMs, tower.level);
      const hits = tickInfernoCombat(
        state.scheduler,
        tower,
        battle.units,
        at,
        enabled,
        nativeBattle,
        // Defensive Rage exists only in version 44 late campaign battles.
        lateRage ? lateDefenseBoost(battle, tower, at).damage : 1,
        protection,
        (id) => findUnitById(battle, id),
      );
      if (hits.length) state.hits.push(...hits);
      const nextSlots = state.scheduler.slots;
      for (let index = 0; index < nextSlots.length; index++) {
        let hitStage: 0 | 1 | 2 | undefined;
        for (let h = 0; h < hits.length; h++)
          if (hits[h].slot === index) {
            hitStage = hits[h].stage;
            break;
          }
        const stage =
          hitStage ??
          infernoDamageStage(state.scheduler.mode, nextSlots[index].lockedMs, tower.level);
        if (stage > prevStages[index] && stage !== 0)
          (state.transitions ??= []).push({
            at,
            stage,
            x: tower.x + 1,
            y: tower.y + 1,
            slot: index,
          });
      }
      // One shared 128-ms active-time budget, independent of occupied beam count.
      // This consumption policy is local; source data specifies capacity and interval only.
      if (state.ammunition !== undefined && enabled) {
        let activeBeam = hits.length > 0;
        if (!activeBeam)
          for (let i = 0; i < nextSlots.length; i++)
            if (nextSlots[i].targetId !== null) {
              activeBeam = true;
              break;
            }
        if (activeBeam) {
          state.ammoChargeMs = (state.ammoChargeMs ?? 0) + 64;
          const interval = infernoStats(tower.level).weapon.intervalMs;
          if (state.ammoChargeMs >= interval) {
            state.ammoChargeMs -= interval;
            state.ammunition--;
            if (state.ammunition === 0) {
              state.emptyAt = at;
              tickInfernoScheduler(state.scheduler, [], false);
            }
          }
        }
      }
      state.nextTick++;
    }
    if (state.transitions?.length && state.transitions[0].at < battle.elapsed - 2)
      state.transitions = state.transitions.filter((event) => event.at >= battle.elapsed - 2);
    if (state.hits.length && state.hits[0].at < battle.elapsed - 2)
      state.hits = state.hits.filter((hit) => hit.at >= battle.elapsed - 2);
  }
}
