import type { GameModel } from '../game/model';
import { TROOP_KEYS, SPELL_KEYS } from '../game/data';
import { isSiege } from '../game/special-troops';
import { STAR_BONUS_STARS } from '../game/leagues';
import { battleLiveView } from './battle-live-view';

/** Consequences are a live, non-mutating quote of the current attack, never a promise of future damage. */
export function surrenderView(model: GameModel) {
  const battle = model.battle,
    live = battleLiveView(model);
  if (!battle || !live) return null;
  const homeUnchanged = battle.practice || !!battle.fixedArmy;
  const groups = [
    {
      kind: 'troops',
      label: 'Troops',
      carried: TROOP_KEYS.filter((k) => !isSiege(k)).reduce((n, k) => n + battle.carriedArmy[k], 0),
      retained: TROOP_KEYS.filter((k) => !isSiege(k)).reduce((n, k) => n + battle.remaining[k], 0),
      home: TROOP_KEYS.filter((k) => !isSiege(k)).reduce((n, k) => n + model.state.army[k], 0),
    },
    {
      kind: 'siege',
      label: 'Siege machines',
      carried: TROOP_KEYS.filter(isSiege).reduce((n, k) => n + battle.carriedArmy[k], 0),
      retained: TROOP_KEYS.filter(isSiege).reduce((n, k) => n + battle.remaining[k], 0),
      home: model.siegeCount,
    },
    {
      kind: 'spells',
      label: 'Spells',
      carried: SPELL_KEYS.reduce((n, k) => n + battle.carried[k], 0),
      retained: SPELL_KEYS.reduce((n, k) => n + battle.spells[k], 0),
      home: SPELL_KEYS.reduce((n, k) => n + model.state.spells[k], 0),
    },
  ] as const;
  const best =
    !battle.practice && !battle.ladder
      ? battle.catalog === 'goblin-v1'
        ? (model.state.nativeCampaign?.stars[battle.index] ?? 0)
        : (model.state.stars[battle.index] ?? 0)
      : null;
  const bonus = battle.practice
    ? null
    : {
        before: model.starBonus.stars,
        earned: battle.stars,
        full: STAR_BONUS_STARS,
        total: model.starBonus.stars + battle.stars,
        cooldownSeconds: Math.max(0, Math.ceil((model.starBonus.readyAt - model.clock) / 1000)),
        auto:
          !!battle.ladder &&
          battle.stars > 0 &&
          model.starBonus.stars + battle.stars >= STAR_BONUS_STARS &&
          model.clock >= model.starBonus.readyAt,
        destination: model.clanCastle ? 'Treasury and ore storage' : 'village and ore storage',
      };
  const armyNote = battle.practice
    ? 'Practice does not spend your home army or resources.'
    : battle.fixedArmy
      ? 'This lesson supplies its own army. Your home troops and spells are unchanged.'
      : 'Deployment and spell casts have already changed your home army. Ending adds no further army cost; unused and normally recalled troops remain.';
  return {
    ...live,
    homeUnchanged,
    groups,
    splitRetained: Object.values(battle.recalledSplits ?? {}).reduce(
      (n, stock) => n + stock.length,
      0,
    ),
    armyNote,
    guideActive: !!model.practiceGuide,
    outcome: battle.practice
      ? 'Practice result'
      : live.settlement.stars
        ? 'Victory so far'
        : 'Defeat so far',
    best: best === null ? null : { before: best, after: Math.max(best, battle.stars) },
    bonus,
    trophiesBefore: model.state.trophies,
    trophiesAfter: model.state.trophies + live.settlement.trophies,
  };
}
