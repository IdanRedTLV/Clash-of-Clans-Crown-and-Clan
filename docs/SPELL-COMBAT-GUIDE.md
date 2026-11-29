# Spell combat guide

The Army catalog's **Info** buttons explain each spell's targets, current effects
and tactical use. The nine newer spells now have their own facts and advice.
Previously they inherited Rage's damage/movement rows, lingering boost, Hero
effectiveness and advice, even when they summoned troops or harmed defenders.
Poison, for example, displayed a negative movement increase and Rage instructions.

The [guide adapter](../src/ui/spell-combat-guide.ts) reads inherited rows from the
pinned client [combat tables](../reference/full-client/combat.json). It uses the
same spell/ability tiers, summoned-unit target flags and Haste movement adapter as
combat. The [information panel](../src/ui/hud.ts) supplies the effective army tier:
an active Power Potion previews its boosted facts while identifying permanent
research; battle and replay panels retain recorded tiers. Research and combat rules
are unchanged.

| Spell | Facts and advice |
| --- | --- |
| Poison | Maximum DPS, movement/attack slows and reduced Hero damage; keep defenders in the ramping cloud. |
| Earthquake | First-cast damage as a share of maximum building HP, tier-dependent ground-defender damage, diminishing building damage and increasing effectiveness against walls. |
| Haste | Full movement boost for ordinary and favorite-target troops, no damage boost, pulse window and one-second linger; heroes use half the ordinary movement boost. |
| Skeleton | Summon count, first group, spawn duration, ground attack targets, shield-break replacement, each body's HP and DPS; protect the arriving squad from area damage. |
| Bat | Summon count, first group, spawn duration, ground/air attack targets, HP, DPS, hit damage and attack interval; protect the defense-seeking swarm from area defenses. |
| Totem | Chained summon HP and initial stun; a stationary decoy draws fire while losing health. |
| Overgrowth | Root duration, no damage, building-only targets and the rooted buildings' temporary immunity. |
| Ice Block | Freeze duration and ability-tier damage protection; friendly troops pause and take reduced damage. Enemy buildings stay active from replay version 297 onward. |
| Angry | Ability-tier Defense priority duration; redirect troops toward defenses without changing wall movement. |

Haste's pulse window is the span between its first and last pulse, excluding cast
startup and the final lingering boost. Its ordinary movement increase rises from
3.5 to 7 tiles/s. For current rules (replay version 275 onward) troops with
a favorite target receive the same full increase. Older replay inspection
retains their 1.75 to 3.5 tiles/s through the shared `rageModifiers` adapter.
Rage still distinguishes its ordinary and favorite-target movement values.
Poison's movement-slow fact describes ordinary
defending troops; defending Heroes retain their existing movement scaling and take
5% of the ordinary damage rate. Earthquake's first-cast percentage does not promise
the same damage from later casts or substitute the distinct Wall curve.

Summon movement and attack targets are separate facts. The source `Spell Bat` row
flies and declares both ground and air targets. `Spell Shielded Skeleton` moves
and attacks on the ground. Neither panel inherits the generic troop-target row
previously shown for all spells.

Each shielded Skeleton is replaced by one unshielded Skeleton when its shield
breaks. Both source bodies have 30 HP and 25 DPS. Bats have 20 HP, 30 DPS and
60 damage per hit at a two-second interval. Every spell research tier creates
the same tier-one bodies; the increased spell count and spawn duration remain
separate from those child stats. Base and maximum research checks cover these
facts in each viewport.

Both kinds of summon deal 15% of their normal damage to resource buildings,
matching their existing 85% reduction. The panels show that rate separately
from the ordinary DPS and hit damage, including at maximum spell research.

`tests/browser/spell-combat-guide.spec.ts` opens all nine real Info buttons at base
and maximum research tiers, across 390×844, 844×390 and 1440×960 viewports. It checks
targets, tier-specific facts, advice, text fit, horizontal overflow, the research
button's touch target and scrolling, dialog closing and browser errors. Original
spell art remains visible in screenshots under ignored `output/playtest/`.
These DOM checks pause the village animation loop after boot and Army opening;
existing spell-combat and production checks retain real gameplay.


The [Spell details UI follow-up](UI-PAGE-ITERATIONS.md#15--spell-details)
checks all eighteen spell families and five village states. It adds the
real completed-factory and spell-housing status, prepared count, permanent
research quote and running research timer; the separate Power Potion
preview continues to show effective combat stats. Brew returns to the
inspected Army tile, and Research opens the matching Laboratory entry.
These two actions stay reachable beneath the scrolling facts. Current
Clone and Recall eligibility, Invisibility targeting, Ice Block's
building immunity and Haste's full troop speed are described using the
combat rules rather than obsolete text. Archived Haste and Ice Block
inspection retains its appropriate rule-specific facts.
