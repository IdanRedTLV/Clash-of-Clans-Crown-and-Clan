import { campaignStage } from '../game/campaign-catalog';
import { campaignAmount, campaignResourceKeys } from '../game/campaign-loot';
import { SPELLS } from '../game/data';
import { timedBattle, type Battle, type GameModel } from '../game/model';
import { NATIVE_CAMPAIGN } from '../game/native-campaign';
import { battleDefenseInspection } from '../game/battle-inspection';

export function battleModeInfo(battle: Battle) {
  const mode = battle.ladder
    ? 'ladder'
    : battle.practice
      ? battle.siegeCargo
        ? 'cargo'
        : 'own'
      : battle.fixedArmy
        ? 'provided'
        : battle.catalog === 'goblin-v1' && NATIVE_CAMPAIGN[battle.index]?.family === 'forged'
          ? 'fan-made'
          : 'campaign';
  const modeLabel =
    mode === 'ladder'
      ? 'LADDER MATCH'
      : mode === 'own'
        ? 'PRACTICE ATTACK'
        : mode === 'cargo'
          ? 'PRACTICE ATTACK · CARGO'
          : mode === 'provided'
            ? 'PRACTICE · PROVIDED ARMY'
            : mode === 'fan-made'
              ? 'FAN-MADE RAID'
              : 'CAMPAIGN RAID';
  const name = battle.practice ? 'Your village' : campaignStage(battle.index, battle.catalog).name;
  return { mode, modeLabel, name };
}

/** Scout state is distinct from a commenced battle or a replay. */
export function battleScoutView(model: GameModel, artNotice: string | null = null) {
  const battle = model.battle;
  if (!battle || battle.started || battle.finished || model.replay) return null;
  const timed = timedBattle(battle);
  const guided = !!model.practiceGuide;
  const inspection = battleDefenseInspection(
    model,
    battle.buildings.find((b) => b.id === model.selected),
  );
  const { mode, modeLabel, name } = battleModeInfo(battle);
  const loot =
    battle.practice || battle.ladder
      ? []
      : campaignResourceKeys(
          battle.availableLoot ?? campaignStage(battle.index, battle.catalog),
        ).map((kind) => {
          const available = campaignAmount(
            battle.availableLoot ?? campaignStage(battle.index, battle.catalog),
            kind,
          );
          const maxFits = Math.min(
            available,
            campaignAmount(
              battle.lootRoom ??
                battle.availableLoot ??
                campaignStage(battle.index, battle.catalog),
              kind,
            ),
          );
          return { kind, available, maxFits, excess: available - maxFits };
        });
  const inspecting = !model.deploymentSelected;
  const status =
    artNotice ||
    (model.activeSpell
      ? `${SPELLS[model.activeSpell].name} selected · Tap field to cast and start`
      : inspecting
        ? 'Tap a defense to see its range · Select a card to deploy'
        : 'Tap a defense to see its range · Deploy to start');
  return {
    mode,
    modeLabel,
    name,
    loot,
    guided,
    inspecting,
    inspection,
    artNotice,
    status,
    canInspect: !guided,
    timed,
    seconds: timed ? Math.max(0, Math.ceil(battle.prep - 1e-9)) : null,
    clockNote:
      artNotice && timed
        ? 'Countdown paused until art is ready.'
        : timed
          ? 'Combat begins when the countdown reaches zero.'
          : 'No time limit; first deployment begins the attack.',
    speedNote: 'Battle pace applies after scouting. Scouting stays at 1×.',
    exitNote: 'Leave before combat without spending troops, spells or resources.',
  };
}
