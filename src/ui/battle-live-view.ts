import { campaignStage } from '../game/campaign-catalog';
import { campaignAmount, campaignResourceKeys } from '../game/campaign-loot';
import { TROOPS, SPELLS, type SpellKind } from '../game/data';
import type { DeployTroopKind } from '../game/recalled-split-troops';
import { isSiege } from '../game/special-troops';
import { timedBattle, type Battle, type GameModel, type Unit } from '../game/model';
import { ladderTrophies } from '../game/ladder';
import { HERO_SOURCE, type HeroKind } from '../game/native-hero-data';
import { heroStatsFor, type NativeBattleHero } from '../game/native-heroes';
import { pendingHeroRevive } from '../game/revive-targets';
import { phoenixLifeFraction } from '../game/native-status';
import { eternalTomeRemaining } from './eternal-tome-feedback';
import { rageVialRemaining } from './rage-vial-feedback';
import { battleModeInfo } from './battle-scout-view';
import { deploymentCardState } from './hud-state';

export function battleLiveView(model: GameModel) {
  const b = model.battle;
  if (!b?.started || b.finished || model.replay) return null;
  const mode = battleModeInfo(b);
  const available = b.availableLoot ?? campaignStage(b.index, b.catalog);
  const loot =
    b.practice || b.ladder
      ? []
      : campaignResourceKeys(available).map((kind) => {
          const total = campaignAmount(available, kind);
          const taken = campaignAmount(b.lootTaken ?? b.loot, kind);
          // Mirrors the actual finishBattle settlement after the earlier entry-room cap.
          const keep = Math.max(
            0,
            Math.min(campaignAmount(b.loot, kind), model.resourceCap(kind) - model.state[kind]),
          );
          return {
            kind,
            total,
            taken,
            remaining: Math.max(0, total - taken),
            keep,
            lost: Math.max(0, taken - keep),
          };
        });
  const ladderDelta = b.ladder
    ? Math.max(0, model.state.trophies + ladderTrophies(b.ladder, b.stars)) - model.state.trophies
    : undefined;
  return {
    ...mode,
    loot,
    ladderDelta,
    elapsed: b.elapsed,
    timed: timedBattle(b),
    lost: loot.some((r) => r.lost > 0),
  };
}

export function battleTroopView(model: GameModel, kind: DeployTroopKind) {
  const b = model.battle;
  const count = model.troopRemaining(kind);
  const restricted = !!b?.siegeDeployed && isSiege(kind);
  const selected =
    model.troopSelected &&
    !model.activeHero &&
    !model.activeHeroKind &&
    !model.activeSpell &&
    model.activeTroop === kind;
  const canSelect = !!b && !b.finished && !model.replay && count > 0 && !restricted;
  return {
    kind,
    count,
    restricted,
    selected,
    canSelect,
    state: deploymentCardState(count, restricted, selected),
    level: model.troopDisplayLevel(kind),
    reason: restricted
      ? 'Only one siege machine per attack'
      : count <= 0
        ? 'All deployed'
        : `Select ${TROOPS[kind].name} to deploy`,
  };
}
export function battleSpellView(model: GameModel, kind: SpellKind) {
  const b = model.battle;
  const count = b?.spells[kind] ?? 0,
    selected = model.activeSpell === kind;
  return {
    kind,
    count,
    selected,
    canSelect: !!b && !b.finished && !model.replay && count > 0,
    state: deploymentCardState(count, false, selected),
    level: model.spellLevel(kind),
    reason: count <= 0 ? 'All spells cast' : `Select ${SPELLS[kind].name} to cast`,
  };
}
export function heroRevivalPending(battle: Battle, hero: NativeBattleHero, unit?: Unit) {
  return !!hero.phoenix?.pending || (!!unit && unit.hp <= 0 && pendingHeroRevive(battle, unit.id));
}
export function shortHeroName(kind: HeroKind) {
  return HERO_SOURCE[kind].replace(/^(Barbarian|Archer|Grand|Royal|Minion|Dragon) /, '');
}
export function battleHeroView(model: GameModel, kind: HeroKind) {
  const b = model.battle,
    hero = b?.nativeHeroes?.find((h) => h.kind === kind);
  if (!b || !hero) return null;
  const unit = b.units.find((u) => u.id === hero.unitId),
    pending = heroRevivalPending(b, hero, unit);
  const phoenixLife = unit
    ? phoenixLifeFraction(unit, b.elapsed)
    : hero.phoenix?.pausedRevive
      ? hero.phoenix.pausedRevive / hero.phoenix.reviveDuration!
      : undefined;
  const defeated = !!unit && unit.hp <= 0 && !pending,
    ready = hero.unitId === null,
    recalled = ready && hero.recalledHp !== undefined;
  const health = unit
    ? unit.hp / unit.maxHp
    : recalled
      ? hero.recalledHp! / heroStatsFor(hero, b.townhall ?? model.townhallLevel).hp
      : 1;
  const fraction = Math.max(0, Math.min(1, phoenixLife ?? health));
  const revive =
    model.activeSpell === 'revive' && b.nativeReviveTargets
      ? model.canReviveHero(kind)
        ? 'eligible'
        : 'ineligible'
      : 'off';
  const guideIssue = !ready && !hero.abilityUsed ? model.guideAbilityIssue({ hero: kind }) : null;
  const tome = eternalTomeRemaining(b, hero, unit),
    vial = rageVialRemaining(b, unit);
  const vialActive = !!vial && revive === 'off' && phoenixLife === undefined;
  const selected = model.activeHeroKind === kind,
    name = HERO_SOURCE[kind],
    short = shortHeroName(kind);
  const state =
    revive === 'eligible'
      ? 'revive-eligible'
      : pending
        ? 'reviving'
        : revive === 'ineligible'
          ? 'revive-ineligible'
          : ready
            ? recalled
              ? 'recalled'
              : 'ready'
            : defeated
              ? 'defeated'
              : !unit || unit.spent
                ? 'unavailable'
                : hero.abilityUsed
                  ? phoenixLife !== undefined
                    ? 'phoenix'
                    : tome
                      ? 'tome'
                      : vial
                        ? 'vial'
                        : 'ability-used'
                  : guideIssue
                    ? 'guide-locked'
                    : 'ability-ready';
  const label =
    state === 'revive-eligible'
      ? `Revive ${short}`
      : state === 'reviving'
        ? 'Reviving'
        : state === 'revive-ineligible'
          ? 'Cannot revive'
          : state === 'ready'
            ? `Deploy ${short}`
            : state === 'recalled'
              ? `Redeploy ${short}`
              : state === 'defeated'
                ? 'Defeated'
                : state === 'unavailable'
                  ? 'Unavailable'
                  : state === 'phoenix'
                    ? 'Phoenix revival'
                    : state === 'tome'
                      ? `Tome ${tome}s`
                      : state === 'vial'
                        ? `Vial ${vial}s`
                        : state === 'ability-used'
                          ? 'Ability used'
                          : state === 'guide-locked'
                            ? 'Follow guide'
                            : 'Activate ability';
  const intent =
    state === 'revive-eligible'
      ? 'revive'
      : state === 'ready' || state === 'recalled'
        ? 'deploy'
        : state === 'ability-ready'
          ? 'ability'
          : 'none';
  const enabled = intent !== 'none' && !b.finished && !model.replay;
  const accessibleLabel =
    tome && revive === 'off'
      ? `Eternal Tome active, ${tome} seconds remaining`
      : vialActive
        ? `Rage Vial active, ${vial} seconds remaining`
        : label;
  return {
    kind,
    name,
    short,
    level: hero.level,
    fraction,
    phoenix: phoenixLife !== undefined,
    tome,
    vialActive,
    selected,
    state,
    label,
    accessibleLabel,
    intent,
    enabled,
    reason: guideIssue ?? label,
  };
}
/** The badge and H dispatch both resolve the actual next actionable hero. */
export function battleHeroHotkey(model: GameModel): HeroKind | null {
  const views = (model.battle?.nativeHeroes ?? [])
    .map((h) => battleHeroView(model, h.kind)!)
    .filter((v) => v.enabled);
  if (!views.length) return null;
  if (model.activeSpell === 'revive' && model.battle?.nativeReviveTargets)
    return views.find((v) => v.intent === 'revive')?.kind ?? null;
  const at = views.findIndex((v) => v.kind === model.activeHeroKind);
  if (at >= 0 && views[at].intent === 'ability') return views[at].kind;
  return views[(at + 1) % views.length].kind;
}
export function battleLegacyHeroView(model: GameModel) {
  const b = model.battle,
    h = b?.hero;
  if (!b || !h) return null;
  const unit = b.units.find((u) => u.id === h.unitId),
    ready = h.unitId === null,
    defeated = !!unit && unit.hp <= 0;
  const state = ready
    ? 'ready'
    : defeated
      ? 'defeated'
      : !unit || unit.spent
        ? 'unavailable'
        : h.abilityUsed
          ? 'ability-used'
          : 'ability-ready';
  const label =
    state === 'ready'
      ? 'Deploy King'
      : state === 'defeated'
        ? 'Defeated'
        : state === 'unavailable'
          ? 'Unavailable'
          : state === 'ability-used'
            ? 'Ability used'
            : 'Activate ability';
  const intent = state === 'ready' ? 'deploy' : state === 'ability-ready' ? 'ability' : 'none';
  return {
    kind: 'king' as const,
    name: 'Barbarian King',
    short: 'King',
    level: h.level,
    selected: model.activeHero,
    state,
    label,
    accessibleLabel: label,
    intent,
    enabled: intent !== 'none' && !model.replay && !b.finished,
    fraction: Math.max(0, Math.min(1, unit ? unit.hp / unit.maxHp : 1)),
    phoenix: false,
    tome: 0,
    vialActive: false,
    reason: label,
  };
}
