import { BUILDINGS, type TroopKind } from './data';
import { hurtDefender, preferredResource } from './defenders';
import { nativeUnitStats } from './native-units';
import { releaseDragonFlame } from './native-dragon-flame';
import { releaseWizardShot } from './native-wizard-attack';
import {
  advanceNativeAttackWindup,
  beginNativeAttackWindup,
  completeNativeAttackWindup,
} from './native-attack-windup';
import type { ChainTarget } from './chain-targets';
import type { Unit } from './model';
import type { NativeTroopContext } from './native-troops';

const stats = (ctx: NativeTroopContext, unit: Unit) =>
  nativeUnitStats(unit.kind, unit.level ?? ctx.battle.troopLevels?.[unit.kind as TroopKind] ?? 1);
/** Legacy-path troops retain movement, selection and release rules with a shared attack clock. */
export function stepLegacyAttackWindup(
  ctx: NativeTroopContext,
  unit: Unit,
  dt: number,
  actionDt: number,
  damage: number,
) {
  const source = stats(ctx, unit);
  const target = advanceNativeAttackWindup(ctx, unit, source, dt, actionDt);
  if (typeof target === 'boolean') return target;
  if (ctx.battle.nativeDragonWindup && unit.kind === 'dragon') {
    releaseDragonFlame(ctx, unit, source, target, damage);
  } else if (ctx.battle.nativeWizardWindup && unit.kind === 'wizard') {
    releaseWizardShot(ctx, unit, source, target, damage);
  } else {
    let x: number, y: number;
    if ('building' in target) {
      const multiplier =
        ctx.battle.nativeGoblinWindup &&
        unit.kind === 'goblin' &&
        preferredResource(ctx.battle, target.building)
          ? source.preferredMultiplier
          : 1;
      ctx.damageBuilding(target.building, damage * multiplier, ctx.battle.elapsed);
      const half = BUILDINGS[target.building.kind].size / 2;
      x = target.building.x + half;
      y = target.building.y + half;
    } else {
      hurtDefender(ctx.battle, target.defender, damage, ctx.battle.elapsed);
      x = target.defender.x;
      y = target.defender.y;
    }
    const state = (unit.native ??= {});
    state.lastAttackAt = ctx.battle.elapsed;
    state.attacks = (state.attacks ?? 0) + 1;
    ctx.effect({
      type: 'hit',
      sourceId: unit.id,
      targetId: 'building' in target ? target.building.id : target.defender.id,
      targetBuilding: 'building' in target,
      targetDefender: 'defender' in target,
      x: unit.x,
      y: unit.y,
      toX: x,
      toY: y,
    });
  }
  completeNativeAttackWindup(ctx, unit, source);
  return true;
}
export function beginLegacyAttackWindup(ctx: NativeTroopContext, unit: Unit, target: ChainTarget) {
  beginNativeAttackWindup(unit, stats(ctx, unit), target, ctx.battle);
}
