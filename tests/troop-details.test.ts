import { describe, expect, it } from 'vitest';
import { GameModel, makeBuilding } from '../src/game/model';
import { TROOP_KEYS, TROOPS, maxTroopLevel } from '../src/game/data';
import { isSiege, superOriginal } from '../src/game/special-troops';
import { emptyArmy } from '../src/game/army';
import { troopDetailAvailability, troopDetailDescription } from '../src/ui/troop-details';

function village() {
  const model = new GameModel();
  model.state.buildings = [makeBuilding(1, 'townhall', 20, 20, 18)];
  for (const [i, kind] of (
    ['barracks', 'darkbarracks', 'workshop', 'laboratory', 'camp'] as const
  ).entries())
    model.state.buildings.push(makeBuilding(i + 2, kind, 6 + i * 3, 6, model.maxLevel(kind)));
  model.state.army = emptyArmy();
  model.state.troopLevels = Object.fromEntries(
    TROOP_KEYS.map((k) => [k, maxTroopLevel(k)]),
  ) as NonNullable<typeof model.state.troopLevels>;
  return model;
}

describe('troop details', () => {
  it.each(TROOP_KEYS)('uses distinct descriptions and model training state for %s', (kind) => {
    const model = village();
    const text = troopDetailDescription(kind, TROOPS[kind].description);
    expect(text.length).toBeGreaterThan(20);
    expect(text).not.toMatch(/ · (Barracks|Dark Barracks|Siege Workshop) level \d+\./);
    if (superOriginal(kind)) {
      expect(text).toContain('Super Troop boost');
      const locked = troopDetailAvailability(model, kind);
      expect(locked.detail).toBe(model.troopTrainingIssue(kind)?.message);
      model.state.superBoosts = { [kind]: model.clock + 60_000 };
    }
    const ready = troopDetailAvailability(model, kind);
    expect(ready.state).toBe('ready');
    expect(ready.room).toBe(model.troopRoom(kind));
    expect(ready.prepared).toBe(0);
    if (isSiege(kind)) model.state.army.wallwrecker = model.siegeCapacity;
    else model.state.army.swordsman = model.capacity;
    expect(troopDetailAvailability(model, kind).state).toBe('full');
    model.state.buildings = model.state.buildings.filter((b) => b.kind !== 'barracks');
    const issue = model.troopTrainingIssue(kind);
    if (issue) expect(troopDetailAvailability(model, kind).detail).toBe(issue.message);
  });

  it('reports missing Army Camp instead of suggesting to remove nonexistent troops', () => {
    const model = village();
    model.state.buildings = model.state.buildings.filter((b) => b.kind !== 'camp');
    const availability = troopDetailAvailability(model, 'swordsman');
    expect(availability).toMatchObject({ state: 'full', room: 0, label: 'No completed Army Camp' });
    expect(availability.detail).toContain('Build or finish an Army Camp');
  });

  it('reports the live boost deadline and locks expired boosts', () => {
    const model = village();
    model.state.superBoosts = { superminion: model.clock + 60_000 };
    expect(troopDetailAvailability(model, 'superminion').boostEnd).toBe(model.clock + 60_000);
    model.state.superBoosts.superminion = model.clock;
    const expired = troopDetailAvailability(model, 'superminion');
    expect(expired.state).toBe('locked');
    expect(expired.boostEnd).toBe(0);
  });
});
