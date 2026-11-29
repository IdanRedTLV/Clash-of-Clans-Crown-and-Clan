import { BUILDINGS } from '../game/data';
import { craftedModules, craftedName } from '../game/crafted-defenses';
import {
  alchemistCap,
  alchemistOutput,
  helperLevel,
  type ConvertResource,
  type HelperKind,
  type HelperTarget,
} from '../game/helpers';
import { boostItem, MAGIC_ITEMS } from '../game/magic-items';
import type { GameModel } from '../game/model';
import { GUARDIAN_NAMES } from '../game/native-guardians';

export const conversionResourceName = (r: ConvertResource) =>
  r === 'dark' ? 'Dark Elixir' : r === 'gold' ? 'Gold' : 'Elixir';

/** Present the actual transaction, separating generated, accepted and discarded output. */
export function conversionQuote(
  model: GameModel,
  from: ConvertResource,
  to: ConvertResource,
  amount: number | null,
) {
  const level = model.helper('alchemist')?.level;
  const cap = level ? alchemistCap(level, from) : 0;
  const balance = Math.max(0, Math.floor(model.state[from]));
  const max = Math.min(cap, balance);
  const take = from === to ? 0 : Math.max(0, Math.min(max, Math.floor(amount ?? max)));
  const out = level ? alchemistOutput(level, from, to, take) : 0;
  const room = Math.max(0, Math.floor(model.resourceCap(to) - model.state[to]));
  const kept = Math.min(out, room);
  return { balance, cap, max, take, out, room, kept, lost: out - kept };
}

/** Unique details for the model's target, including upgrades that don't change building level. */
export function helperTargetDetail(model: GameModel, target: HelperTarget): string {
  if ('research' in target) return `Research · Level ${target.level} → ${target.level + 1}`;
  if ('hero' in target) return `Hero upgrade · Level ${target.level} → ${target.level + 1}`;
  const building = model.state.buildings.find((b) => b.id === target.building);
  if (!building) return `Building #${target.building} · Level ${target.level}`;
  const location = `Tile ${building.x}, ${building.y}`;
  if (building.constructing) return `Construction · Level ${building.level} · ${location}`;
  if (building.improving === 'weapon')
    return `Weapon · Level ${building.weaponLevel ?? 1} → ${(building.weaponLevel ?? 1) + 1} · ${location}`;
  if (building.improving === 'guardian')
    return `${GUARDIAN_NAMES[building.guardian ?? 'longshot']} · Level ${building.guardianLevel ?? 1} → ${(building.guardianLevel ?? 1) + 1} · ${location}`;
  if (building.improving === 'supercharge')
    return `Supercharge ${building.supercharge ?? 0} → ${(building.supercharge ?? 0) + 1} · ${location}`;
  if (building.improving === 'gearup') return `Gear-up · Level ${building.level} · ${location}`;
  if (building.improving === 'module' && building.moduleUpgrade) {
    const { kind, module } = building.moduleUpgrade;
    const level = building.craftedModules?.[kind]?.[module] ?? 1;
    return `${craftedName(kind)} · ${craftedModules(kind)[module]?.name ?? 'Module'} · Level ${level} → ${level + 1} · ${location}`;
  }
  return `${BUILDINGS[building.kind].category === 'Defenses' ? 'Defense upgrade' : 'Building upgrade'} · Level ${target.level} → ${target.level + 1} · ${location}`;
}

/** Helper work credited during this session, split at the active potion's expiry. */
export function helperSessionPreview(
  model: GameModel,
  kind: HelperKind,
  end: number,
  window?: number,
) {
  const row = helperLevel(kind, model.helper(kind)?.level ?? 1)!;
  let remaining = Math.max(0, (end - model.clock) / 1000);
  let available = Math.max(0, window ?? row.seconds);
  const boost = kind === 'builder' ? 'builders' : 'laboratory';
  const potion = MAGIC_ITEMS[boostItem(boost)].effect as { multiplier: number };
  let elapsed = 0;
  const potionTime = Math.min(available, model.boostLeft(boost));
  for (const [period, extra] of [
    [potionTime, potion.multiplier - 1],
    [available - potionTime, 0],
  ]) {
    const rate = 1 + row.multiplier + extra;
    const work = Math.min(remaining / rate, period);
    remaining = Math.max(0, remaining - work * rate);
    elapsed += work;
    available -= work;
    if (!remaining || !available) break;
  }
  return { elapsed, saved: elapsed * row.multiplier, finishes: remaining <= 0.000001 };
}
