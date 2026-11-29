import { unlockTownHall } from '../game/data';
import {
  TREASURY_RESOURCES,
  treasuryTransfer,
  type TreasuryResource,
  type Treasury,
} from '../game/leagues';
import type { GameModel } from '../game/model';
export const TREASURY_NAMES: Record<TreasuryResource, string> = {
  gold: 'Gold',
  elixir: 'Elixir',
  dark: 'Dark Elixir',
};
export const TREASURY_DARK_TOWN_HALL = 7;
/** Exact current deposit and collection projections, using the model's whole-unit transfer. */
export function treasuryView(m: GameModel) {
  const castle = m.clanCastle,
    building = m.state.buildings.find((b) => b.kind === 'clancastle');
  const gate = castle
    ? 'ready'
    : building?.constructing
      ? 'constructing'
      : m.townhallLevel < unlockTownHall('clancastle')
        ? 'locked'
        : 'missing';
  const held = m.treasury,
    capacity = m.treasuryCapacity;
  const storage: Treasury = {
    gold: m.resourceCap('gold'),
    elixir: m.resourceCap('elixir'),
    dark: m.resourceCap('dark'),
  };
  const quote = treasuryTransfer(held, m.state, storage);
  const deposit = m.starBonusDeposit;
  const reward = deposit.reward;
  const rows = TREASURY_RESOURCES.map((k) => {
    const bankRoom = Math.max(0, capacity[k] - held[k]);
    const bonusFit =
      gate === 'ready' ? deposit.taken[k] : Math.min(reward[k], Math.floor(bankRoom));
    return {
      kind: k,
      name: TREASURY_NAMES[k],
      held: held[k],
      capacity: capacity[k],
      bankRoom,
      over: Math.max(0, held[k] - capacity[k]),
      storage: m.state[k],
      storageCap: storage[k],
      storageRoom: quote.room[k],
      move: gate === 'ready' ? quote.moved[k] : 0,
      remain: gate === 'ready' ? quote.remaining[k] : held[k],
      bonus: reward[k],
      bonusFit,
      bonusLost: reward[k] - bonusFit,
      visible: capacity[k] > 0 || held[k] > 0,
      full: held[k] > 0 && held[k] >= capacity[k],
    };
  });
  const any = rows.some((r) => r.held > 0),
    hasMove = rows.some((r) => r.move > 0),
    remains = rows.some((r) => r.remain > 0);
  const state =
    gate !== 'ready' || m.battle
      ? 'unavailable'
      : !any
        ? 'empty'
        : !hasMove
          ? 'blocked'
          : remains
            ? 'partial'
            : 'ready';
  return {
    castle,
    building,
    gate,
    unlock: unlockTownHall('clancastle'),
    townhall: m.townhallLevel,
    rows,
    any,
    state,
    canCollect: state === 'ready' || state === 'partial',
    full: rows.filter((r) => r.full).length,
    boostLeft: m.starBonusBoosted ? Math.max(0, (m.starBonus.boostUntil ?? 0) - m.clock) / 1000 : 0,
  };
}
