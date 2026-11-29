import { describe, expect, it } from 'vitest';
import { GameModel } from '../src/game/model';
import { emptyArmy, emptySpells } from '../src/game/army';
import {
  freshNativeCampaign,
  NATIVE_CAMPAIGN,
  nativeCampaignPending,
  nativeUnlocked,
} from '../src/game/native-campaign';
import { practiceLevelAt } from '../src/game/practice-mode';
import {
  CAMPAIGN_FILTERS,
  CAMPAIGN_RANGES,
  campaignGate,
  campaignStageView,
  campaignView,
} from '../src/ui/campaign-view';

function village(th = 18, ready = true) {
  const m = new GameModel();
  m.townhall!.level = th;
  m.state.nativeCampaign = freshNativeCampaign();
  m.state.army = emptyArmy();
  m.state.spells = emptySpells();
  m.state.queue = [];
  m.state.spellQueue = [];
  m.state.king = undefined;
  m.state.heroes = {};
  m.state.heroLineup = [];
  if (ready) m.state.army.swordsman = 1;
  return m;
}
describe('campaign catalog and navigation', () => {
  it('covers every stage in consecutive ranges, including the practice levels after the forged tail', () => {
    const m = village(),
      v = campaignView(m);
    expect(v.familyCounts).toEqual({ goblin: 90, challenge: 17, forged: 47 });
    expect(v.total).toBe(154);
    expect(v.maxStars).toBe(462);
    expect(CAMPAIGN_RANGES).toEqual([
      { family: 'goblin', first: 0, last: 89 },
      { family: 'challenge', first: 90, last: 102 },
      { family: 'forged', first: 103, last: 149 },
      { family: 'challenge', first: 150, last: 153 },
    ]);
    expect(
      CAMPAIGN_RANGES.flatMap((r) =>
        Array.from({ length: r.last - r.first + 1 }, (_, i) => r.first + i),
      ),
    ).toEqual(NATIVE_CAMPAIGN.map((_, i) => i));
  });
  for (let th = 1; th <= 18; th++)
    it(`TH${th}: every stage's path and provided-army gate is the model's`, () => {
      const m = village(th, false);
      for (const profile of ['empty', 'mixed', 'open', 'complete']) {
        m.state.nativeCampaign!.stars = NATIVE_CAMPAIGN.map((_, i) =>
          profile === 'empty' ? 0 : profile === 'mixed' ? i % 4 : profile === 'open' ? 1 : 3,
        );
        const v = campaignView(m);
        for (const row of v.rows) {
          const drill = practiceLevelAt(row.index),
            pending = nativeCampaignPending(row.index);
          const path = nativeUnlocked(row.index, m.state.nativeCampaign!.stars);
          const open = path && (!drill || th >= drill.townHall) && !pending;
          expect(row.gate.open, `${profile}/${row.index}`).toBe(open);
          expect(row.gate.pending).toBe(pending);
          expect(row.needsArmy).toBe(open && !drill);
          expect(row.score).toBe(m.state.nativeCampaign!.stars[row.index]);
          expect(row.gate.reason === '').toBe(open);
          if (!pending && drill && th < drill.townHall)
            expect(row.gate.reason).toBe(`Opens at Town Hall ${drill.townHall}.`);
        }
        for (const filter of CAMPAIGN_FILTERS) {
          const filtered = campaignView(m, filter);
          expect(filtered.visible.length).toBe(v.counts[filter]);
          expect(filtered.visible.map((r) => r.index)).toEqual(
            v.rows
              .filter(
                (r) =>
                  filter === 'all' ||
                  (filter === 'done'
                    ? r.score === 3
                    : r.gate.open && (filter === 'open' ? !r.score : r.score < 3)),
              )
              .map((r) => r.index),
          );
        }
        const open = v.rows.filter((r) => r.gate.open);
        expect(v.next).toBe(
          (open.find((r) => r.score === 0) ?? open.find((r) => r.score < 3))?.index ?? null,
        );
      }
    });
  it('separates unbeaten, partial, complete, locked and no matching states', () => {
    const m = village(2);
    expect(campaignView(m, 'done').visible).toHaveLength(0);
    expect(campaignView(m).next).toBe(0);
    m.state.nativeCampaign!.stars[0] = 3;
    expect(campaignView(m).next).toBe(1);
    expect(campaignStageView(m, 0).state).toBe('complete');
    m.state.nativeCampaign!.stars[1] = 2;
    expect(campaignStageView(m, 1).state).toBe('partial');
    expect(campaignGate(m, 2).open).toBe(true);
    m.townhall!.level = 18;
    m.state.nativeCampaign!.stars.fill(3);
    expect(campaignView(m).next).toBeNull();
    expect(campaignView(m, 'open').visible).toHaveLength(0);
    expect(campaignView(m, 'stars').visible).toHaveLength(0);
    expect(campaignView(m, 'done').visible).toHaveLength(154);
    expect(campaignGate(m, -1)).toMatchObject({ open: false, pending: true });
  });
});

describe('every stage entry and remaining loot', () => {
  for (const [i, stage] of NATIVE_CAMPAIGN.entries())
    it(`${stage.stage}: exact row, finite remaining loot and attack entry`, () => {
      const m = village();
      m.state.nativeCampaign!.stars.fill(1);
      const orig = m.campaignLoot(i, 'goblin-v1'),
        row = campaignStageView(m, i);
      expect(row.stage).toBe(stage);
      expect(row.loot).toEqual(orig);
      expect(row.hasLoot).toBe(orig.gold + orig.elixir + (orig.dark ?? 0) > 0);
      const remaining = {
        gold: Math.floor(orig.gold / 2),
        elixir: Math.floor(orig.elixir / 2),
        dark: Math.floor((orig.dark ?? 0) / 2),
      };
      m.state.nativeCampaign!.remaining[i] = remaining;
      const updated = campaignStageView(m, i);
      expect(updated.loot).toEqual(m.campaignLoot(i, 'goblin-v1'));
      expect(updated.loot.gold).toBe(remaining.gold);
      expect(updated.loot.elixir).toBe(remaining.elixir);
      if (orig.dark !== undefined) expect(updated.loot.dark).toBe(remaining.dark);
      m.state.nativeCampaign!.remaining[i] = { gold: 0, elixir: 0, dark: 0 };
      expect(campaignStageView(m, i).hasLoot).toBe(false);
      if (!row.gate.open) {
        m.startCampaign(i);
        expect(m.battle).toBeNull();
        return;
      }
      m.state.nativeCampaign!.remaining[i] = remaining;
      m.startCampaign(i);
      expect(m.battle?.index).toBe(i);
      expect(m.battle?.catalog).toBe('goblin-v1');
      expect(!!m.battle?.fixedArmy).toBe(!!practiceLevelAt(i));
      expect(m.battle?.availableLoot).toEqual(updated.loot);
      expect(m.battle?.ladder).toBeUndefined();
    });
});

describe('local Ladder displayed offer', () => {
  it('rejects a stale preview before advancing the match seed and starts the exact reviewed opponent', () => {
    const m = village();
    const first = campaignView(m).ladder;
    m.state.ladderSeed = (m.state.ladderSeed ?? 0) + 1;
    while (
      m.ladderPreview.index === first.index &&
      JSON.stringify(m.ladderPreview.match) === JSON.stringify(first.match)
    )
      m.state.ladderSeed++;
    const seed = m.state.ladderSeed;
    const current = campaignView(m).ladder;
    m.startLadder(first);
    expect(m.battle).toBeNull();
    expect(m.state.ladderSeed).toBe(seed);
    m.startLadder(current);
    expect(m.battle?.index).toBe(current.index);
    expect(m.battle?.ladder).toEqual(current.match);
    expect(m.state.ladderSeed).toBe(seed + 1);
  });
});
