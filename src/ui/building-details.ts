import { BUILDINGS } from '../game/data';
import type { Building } from '../game/model';
import type { ModuleLevels } from '../game/crafted-defenses';

/** Compare by stat identity: new weapon/facility rows need not exist at the current level. */
export type BuildingStat = [icon: string, label: string, value: string];
export type StatChange = 'same' | 'better' | 'lower' | 'changed';
function numericChange(before: string, after: string): StatChange {
  if (before === after) return 'same';
  const parse = (value: string) => {
    const numbers: number[] = [];
    const shape = value.replace(/\d[\d,]*(?:\.\d+)?/g, (part) => {
      numbers.push(Number(part.replaceAll(',', '')));
      return '#';
    });
    return { numbers, shape };
  };
  const a = parse(before),
    b = parse(after);
  if (!a.numbers.length || a.shape !== b.shape) return 'changed';
  if (a.numbers.every((v, i) => v === b.numbers[i])) return 'changed';
  if (a.numbers.every((v, i) => v <= b.numbers[i])) return 'better';
  if (a.numbers.every((v, i) => v >= b.numbers[i])) return 'lower';
  return 'changed';
}
export function compareBuildingStats(
  current: BuildingStat[],
  next: BuildingStat[],
  capped = false,
) {
  const before = new Map(current.map((row) => [row[1], row]));
  const after = new Map(next.map((row) => [row[1], row]));
  return [...new Set([...before.keys(), ...after.keys()])].map((label) => {
    const a = before.get(label),
      b = after.get(label);
    const current = a?.[2] ?? '—',
      next = b?.[2] ?? '—';
    return {
      icon: (a ?? b)![0],
      label,
      current,
      next,
      change: capped ? ('same' as const) : numericChange(current, next),
    };
  });
}

/** A preview of the building state a currently running job actually produces. */
export function buildingDetailDestination(
  b: Building,
): { building: Building; heading: string } | null {
  if (b.constructing) return null;
  if (b.upgradeEnd && b.improving) {
    const next = { ...b };
    switch (b.improving) {
      case 'gearup':
        next.geared = true;
        break;
      case 'weapon':
        next.weaponLevel = (b.weaponLevel ?? 1) + 1;
        break;
      case 'supercharge':
        next.supercharge = (b.supercharge ?? 0) + 1;
        break;
      case 'guardian':
        next.guardianLevel = (b.guardianLevel ?? 1) + 1;
        break;
      case 'module': {
        if (!b.moduleUpgrade) return null;
        const { kind, module } = b.moduleUpgrade;
        const levels = [...(b.craftedModules?.[kind] ?? [1, 1, 1])] as ModuleLevels;
        levels[module]++;
        next.craftedModules = { ...b.craftedModules, [kind]: levels };
        break;
      }
    }
    return { building: next, heading: 'After job' };
  }
  return b.level >= BUILDINGS[b.kind].maxLevel
    ? null
    : {
        building: { ...b, level: b.level + 1 },
        heading: `Level ${b.level + 1}`,
      };
}
