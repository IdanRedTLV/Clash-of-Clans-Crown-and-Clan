import { BUILDINGS, isSpellKind, SPELLS, TROOPS } from '../game/data';
import { buildingJobDetail } from '../game/builder-menu';
import { craftedName } from '../game/crafted-defenses';
import {
  MAGIC_ITEMS,
  MAGIC_ITEM_KINDS,
  type MagicItemKind,
  type MagicTarget,
} from '../game/magic-items';
import type { BookTarget, GameModel } from '../game/model';
import { HERO_KINDS, HERO_SOURCE, PET_DISPLAY } from '../game/native-hero-data';

export type InventoryBookTarget = {
  target: BookTarget;
  category: MagicTarget;
  action: string;
  key: string;
  name: string;
  detail: string;
  end: number;
};

/** All live Book destinations, with a stable identity and the actual pending level/job. */
export function magicBookTargets(m: GameModel): InventoryBookTarget[] {
  const targets: InventoryBookTarget[] = [];
  for (const b of m.state.buildings) {
    if (!b.upgradeEnd || b.upgradeEnd <= m.clock) continue;
    const module = b.moduleUpgrade;
    const moduleLevel = module ? (b.craftedModules?.[module.kind]?.[module.module] ?? 1) : '';
    targets.push({
      target: { building: b.id },
      category: 'building',
      action: `book-building:${b.id}`,
      key: `building.${b.id}.${b.level}.${b.improving ?? (b.constructing ? 'construct' : 'upgrade')}.${module?.kind ?? ''}.${module?.module ?? ''}.${moduleLevel}.${b.weaponLevel ?? ''}.${b.guardianLevel ?? ''}.${b.supercharge ?? ''}`,
      name: BUILDINGS[b.kind].name,
      detail: `${module ? `${craftedName(module.kind)} · ` : ''}${buildingJobDetail(b)}${b.constructing ? ` · Level ${b.level}` : ''} · Tile ${b.x}, ${b.y}`,
      end: b.upgradeEnd,
    });
  }
  const research = m.state.research;
  if (research && research.end > m.clock) {
    const spell = isSpellKind(research.kind),
      level = m.researchLevel(research.kind);
    targets.push({
      target: { research: true },
      category: spell ? 'spell' : 'troop',
      action: 'book-research',
      key: `research.${research.kind}.${level}`,
      name: isSpellKind(research.kind) ? SPELLS[research.kind].name : TROOPS[research.kind].name,
      detail: `Research · Level ${level} → ${level + 1}`,
      end: research.end,
    });
  }
  for (const kind of HERO_KINDS) {
    const h = m.heroProgress(kind);
    if (h?.upgradeEnd && h.upgradeEnd > m.clock)
      targets.push({
        target: { hero: kind },
        category: 'hero',
        action: `book-hero:${kind}`,
        key: `hero.${kind}.${h.level}`,
        name: HERO_SOURCE[kind],
        detail: `Hero upgrade · Level ${h.level} → ${h.level + 1}`,
        end: h.upgradeEnd,
      });
  }
  const pet = m.state.pets?.research;
  if (pet && pet.end > m.clock) {
    const level = m.state.pets?.levels[pet.kind] ?? 1;
    targets.push({
      target: { pet: true },
      category: 'hero',
      action: 'book-pet',
      key: `pet.${pet.kind}.${level}`,
      name: PET_DISPLAY[pet.kind],
      detail: `Pet upgrade · Level ${level} → ${level + 1}`,
      end: pet.end,
    });
  }
  return targets.sort((a, b) => a.end - b.end);
}

export function magicInventoryView(m: GameModel, kind: MagicItemKind, jobs = magicBookTargets(m)) {
  const definition = MAGIC_ITEMS[kind],
    effect = definition.effect;
  const held = m.magicItemCount(kind);
  const rune =
    'fill' in effect
      ? {
          resource: effect.fill,
          balance: m.state[effect.fill],
          capacity: m.resourceCap(effect.fill),
          added: Math.max(0, m.resourceCap(effect.fill) - m.state[effect.fill]),
        }
      : null;
  const boost =
    'boost' in effect
      ? {
          kind: effect.boost,
          seconds: effect.seconds,
          multiplier: effect.multiplier,
          left: m.boostLeft(effect.boost),
          end: m.state.boosts?.[effect.boost]?.end,
          issue: m.potionUseIssue(kind),
        }
      : null;
  const matching =
    'finish' in effect ? jobs.filter((job) => effect.finish.includes(job.category)) : [];
  const books = matching.filter((job) => m.booksFor(job.target)[0] === kind);
  return {
    definition,
    held,
    space: Math.max(0, definition.max - held),
    surplus: Math.max(0, held - definition.max),
    rune,
    boost,
    books,
    reserved: kind === 'book-of-everything' ? matching.length - books.length : 0,
  };
}

export function magicInventorySummary(m: GameModel) {
  return {
    held: MAGIC_ITEM_KINDS.reduce((n, k) => n + m.magicItemCount(k), 0),
    owned: MAGIC_ITEM_KINDS.filter((k) => m.magicItemCount(k) > 0).length,
    active: MAGIC_ITEM_KINDS.filter((k) => {
      const e = MAGIC_ITEMS[k].effect;
      return 'boost' in e && m.boostLeft(e.boost) > 0;
    }).length,
  };
}
