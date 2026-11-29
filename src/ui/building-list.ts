import { BUILDINGS, producedResource } from '../game/data';
import { formatTime, type Building, type GameModel } from '../game/model';
import { requiredTownHall } from '../game/progression';
import { buildingJobDetail } from '../game/builder-menu';
import { GEM_TEXTS, type GemResource } from '../game/gem-costs';

export const BUILDING_LIST_CATEGORIES = ['Army', 'Defenses', 'Resources', 'Traps'] as const;
export type BuildingListCategory = 'All' | (typeof BUILDING_LIST_CATEGORIES)[number];
export type BuildingListStatus = {
  state:
    | 'construction'
    | 'running'
    | 'collect'
    | 'storage'
    | 'maximum'
    | 'townhall'
    | 'prerequisite'
    | 'builders'
    | 'resources'
    | 'upgrade';
  label: string;
  detail: string;
};
const n = (v: number) => Math.floor(v).toLocaleString('en-US');
const need = (resource: GemResource, missing: number) =>
  `Need ${n(missing)} ${GEM_TEXTS[resource]}`;
/** Map cursor labels use one-based tiles; retain a stable identifier for repeated buildings. */
export function buildingListTile(b: Building) {
  return `Tile ${b.x + 1}, ${b.y + 1}`;
}
export const normalizeBuildingSearch = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
export function buildingListSearchText(b: Building) {
  const d = BUILDINGS[b.kind];
  return normalizeBuildingSearch(`${d.name} Level ${b.level} ${buildingListTile(b)} ${d.category}`);
}
export function matchesBuildingSearch(text: string, query: string) {
  let remaining = normalizeBuildingSearch(query);
  // Explicit level and tile expressions are exact, not matches for unrelated digits.
  for (const pattern of [/\btile \d+ \d+\b/, /\blevel \d+\b/]) {
    const term = remaining.match(pattern)?.[0];
    if (!term) continue;
    if (!` ${text} `.includes(` ${term} `)) return false;
    remaining = remaining.replace(term, '').trim();
  }
  return remaining.split(' ').every((word) => text.includes(word));
}
export function sortedVillageBuildings(buildings: readonly Building[]) {
  return [...buildings].sort(
    (a, b) =>
      BUILDINGS[a.kind].category.localeCompare(BUILDINGS[b.kind].category) ||
      BUILDINGS[a.kind].name.localeCompare(BUILDINGS[b.kind].name) ||
      b.level - a.level ||
      a.y - b.y ||
      a.x - b.x ||
      a.id - b.id,
  );
}

/** Read a fresh model snapshot. Identical, idle kinds/levels share their upgrade quote
 * during this one presentation pass, including villages with hundreds of walls. */
export function buildingStatusReader(m: GameModel) {
  const idle = new Map<string, BuildingListStatus>();
  const status = (
    state: BuildingListStatus['state'],
    label: string,
    detail = label,
  ): BuildingListStatus => ({ state, label, detail });
  const upgrade = (b: Building): BuildingListStatus => {
    const issue = m.upgradeIssue(b);
    if (issue?.kind === 'maximum') return status('maximum', 'Max level', issue.reason);
    if (issue?.kind === 'townhall') {
      const hall = requiredTownHall(b.kind, b.level + 1);
      return status(
        'townhall',
        hall ? `Requires Town Hall ${hall}` : 'Town Hall level limit',
        issue.reason,
      );
    }
    if (b.kind === 'wall') {
      const currencies: ('gold' | 'elixir')[] = b.level >= 4 ? ['gold', 'elixir'] : ['gold'];
      const quotes = currencies.map((resource) => ({
        resource,
        ...m.wallUpgradeQuote([b.id], resource),
      }));
      const ready = quotes.filter((q) => !q.issue);
      if (ready.length)
        return status(
          'upgrade',
          'Upgrade available',
          `Instant upgrade with ${ready.map((q) => GEM_TEXTS[q.resource]).join(' or ')}; requires a free builder.`,
        );
      const ring = m.wallRingQuote([b.id]);
      if (ring && m.magicItemCount('wall-ring') >= ring.rings)
        return status(
          'upgrade',
          'Wall Ring available',
          `Use ${ring.rings} Wall ${ring.rings === 1 ? 'Ring' : 'Rings'} to upgrade instantly.`,
        );
      if (m.busy >= m.builders)
        return status(
          'builders',
          'No free builder',
          'A free builder is needed for a resource wall upgrade.',
        );
      const short = quotes.filter((q) => q.short);
      if (short.length)
        return status(
          'resources',
          short.length === 1
            ? need(short[0].resource, short[0].cost - m.state[short[0].resource])
            : 'Need Gold or Elixir',
          short.map((q) => q.issue).join(' '),
        );
      return status(
        'storage',
        'Storage too small',
        quotes
          .map((q) => q.issue)
          .filter(Boolean)
          .join(' '),
      );
    }
    if (!issue) return status('upgrade', 'Upgrade available', `Level ${b.level} → ${b.level + 1}`);
    if (issue.kind === 'prerequisite')
      return status(
        'prerequisite',
        issue.requiredBuilding
          ? `${BUILDINGS[issue.requiredBuilding].name} required`
          : 'Upgrade requirement',
        issue.reason,
      );
    if (issue.kind === 'builders') return status('builders', 'No free builder', issue.reason);
    if (issue.kind === 'resources') {
      const resource = BUILDINGS[b.kind].resource,
        cost = m.upgradeCost(b);
      return cost > m.resourceCap(resource)
        ? status(
            'storage',
            'Storage too small',
            `Upgrade storage to hold ${n(cost)} ${GEM_TEXTS[resource]}.`,
          )
        : status('resources', need(resource, cost - m.state[resource]), issue.reason);
    }
    return status('running', 'Upgrade in progress', issue.reason);
  };
  return (b: Building): BuildingListStatus => {
    if (b.constructing || b.upgradeEnd) {
      const label = b.constructing
        ? 'Construction'
        : b.improving
          ? buildingJobDetail(b)
          : `Upgrade to level ${b.level + 1}`;
      return status(
        b.constructing ? 'construction' : 'running',
        `${label}${b.upgradeEnd ? ` · ${formatTime((b.upgradeEnd - m.clock) / 1000)} left` : ''}`,
        `${label} in progress.`,
      );
    }
    const resource = producedResource(b.kind);
    const stored = Math.floor(b.stored);
    if (resource && stored > 0) {
      const amount = Math.min(stored, Math.max(0, m.resourceCap(resource) - m.state[resource]));
      return amount <= 0
        ? status(
            'storage',
            `Storage full · ${n(stored)} stored`,
            `Storage cannot hold the ${n(stored)} stored ${GEM_TEXTS[resource]}.`,
          )
        : status(
            'collect',
            `${n(amount)} ${GEM_TEXTS[resource]} ready`,
            amount < stored
              ? `${n(stored - amount)} ${GEM_TEXTS[resource]} will remain stored.`
              : 'Resources are ready to collect.',
          );
    }
    const key = `${b.kind}:${b.level}`;
    let value = idle.get(key);
    if (!value) idle.set(key, (value = upgrade(b)));
    return value;
  };
}
