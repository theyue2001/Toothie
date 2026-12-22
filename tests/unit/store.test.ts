import { describe, expect, it } from 'vitest';
import { xpForNext } from '../../src/core/level';
import { BROKEN_KEY, MemoryStorage, SAVE_KEY, cleanName, newSave, parseSave } from '../../src/core/save';
import { GameStore } from '../../src/core/store';
import { HOUR } from '../../src/core/time';
import { TUNING } from '../../src/core/tuning';
import { TASKS } from '../../src/data/tasks';

const at = (hour: number, minute = 0, dayOffset = 0): number =>
  new Date(2026, 0, 5 + dayOffset, hour, minute).getTime();

/** A store with a clock the test moves by hand. */
function setup(start = at(10)) {
  const clock = { t: start };
  const storage = new MemoryStorage();
  const store = new GameStore(storage, () => clock.t);
  return { clock, storage, store };
}

function withPet(start = at(10)) {
  const env = setup(start);
  env.store.adopt('molar', '笑笑');
  return env;
}

describe('save', () => {
  it('round-trips through JSON', () => {
    const save = newSave(at(9), 123);
    save.pet = { hero: 'bigeye', name: '亮亮', adoptedAt: at(9) };
    save.coins = 77;
    save.conditions = ['plaque'];
    save.items = { flower: 2 };
    expect(parseSave(JSON.stringify(save), at(9))).toEqual(save);
  });

  it('rejects text that is not a save', () => {
    expect(parseSave('not json', 0)).toBeNull();
    expect(parseSave('[]', 0)).toBeNull();
    expect(parseSave('{"hello":1}', 0)).toBeNull();
    expect(parseSave(JSON.stringify({ ...newSave(0, 1), version: 99 }), 0)).toBeNull();
  });

  it('repairs damaged fields instead of crashing', () => {
    const raw = JSON.parse(JSON.stringify(newSave(at(9), 5)));
    raw.stats = { health: 999, clean: 'oops', mood: -5 };
    raw.conditions = ['plaque', 'made_up'];
    raw.coins = -3;
    raw.diary = [{ nope: true }, { id: 1, t: 1, kind: 'life', eventId: 'x', title: 't', text: 'ok' }];
    raw.pet = { hero: 'dragon', name: 'x' };
    delete raw.flags;
    const save = parseSave(JSON.stringify(raw), at(9))!;
    expect(save.stats.health).toBe(100);
    expect(save.stats.clean).toBe(TUNING.stats.initial.clean);
    expect(save.stats.mood).toBe(0);
    expect(save.conditions).toEqual(['plaque']);
    expect(save.coins).toBe(0);
    expect(save.diary).toHaveLength(1);
    expect(save.pet).toBeNull();
    expect(save.flags).toEqual({ introSeen: false, tutorialDone: false });
  });

  it('cleans up names', () => {
    expect(cleanName('  小  白 \n')).toBe('小 白');
    expect(cleanName('<b>牙</b>')).toBe('b牙/b');
    expect(cleanName('一二三四五六七八九十')).toBe('一二三四五六七八');
    expect(cleanName('   ')).toBe('');
  });

  it('keeps a broken save aside and starts fresh', () => {
    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, '{broken');
    const store = new GameStore(storage, () => at(10));
    expect(store.hadBrokenSave).toBe(true);
    expect(store.hasPet).toBe(false);
    expect(storage.getItem(BROKEN_KEY)).toBe('{broken');
  });

  it('keeps playing when the browser refuses to store', () => {
    const storage = new MemoryStorage();
    storage.setItem = () => {
      throw new Error('quota');
    };
    const store = new GameStore(storage, () => at(10));
    store.adopt('heart', '圓圓');
    expect(store.storageOk).toBe(false);
    expect(store.hasPet).toBe(true);
  });
});

describe('store', () => {
  it('adopts a pet, writes the first diary entry and saves', () => {
    const { store, storage } = withPet();
    expect(store.save.pet).toMatchObject({ hero: 'molar', name: '笑笑' });
    expect(store.save.diary[0]!.eventId).toBe('adopted');
    expect(store.petState()).toBe('happy');
    const reloaded = new GameStore(storage, () => at(10));
    expect(reloaded.save).toEqual(store.save);
  });

  it('delivers the welcome gift a little after adoption', () => {
    const { store, clock } = withPet();
    clock.t += 30_000;
    expect(store.tick().entries).toHaveLength(0);
    clock.t += 60_000;
    const r = store.tick();
    expect(r.entries.map((e) => e.eventId)).toEqual(['gift']);
    expect(r.offline).toBe(false);
    expect(store.save.items.mystery_box).toBe(1);
  });

  it('brushing cleans, pays, clears plaque and completes the daily task', () => {
    const { store } = withPet();
    store.debugSetStats({ clean: 30 });
    store.save.conditions = ['plaque'];
    const coins = store.save.coins;

    const r = store.finishBrush(1);
    expect(r.stars).toBe(3);
    expect(r.cleanGain).toBe(TUNING.care.brush.cleanGain);
    expect(store.save.stats.clean).toBe(30 + TUNING.care.brush.cleanGain);
    expect(r.curedPlaque).toBe(true);
    expect(store.save.conditions).toEqual([]);
    expect(store.save.coins).toBe(coins + TUNING.care.brush.coins);
    expect(r.tip.title.length).toBeGreaterThan(0);

    const task = store.tasks().find((t) => t.def.id === 'daily_brush')!;
    expect(task.done).toBe(true);
    expect(store.claimableTasks()).toBe(1);
    const claim = store.claimTask('daily_brush')!;
    expect(claim.granted.coins).toBe(20);
    expect(store.claimTask('daily_brush')).toBeNull();
    expect(store.claimableTasks()).toBe(0);
  });

  it('a sloppy brushing cleans less and leaves the plaque', () => {
    const { store } = withPet();
    store.debugSetStats({ clean: 30 });
    store.save.conditions = ['plaque'];
    const r = store.finishBrush(0.3);
    expect(r.stars).toBe(1);
    expect(r.curedPlaque).toBe(false);
    expect(store.save.conditions).toEqual(['plaque']);
    expect(r.cleanGain).toBeLessThan(TUNING.care.brush.cleanGain / 2);
  });

  it('stops paying after the daily brushing limit, but still cleans', () => {
    const { store } = withPet();
    for (let i = 0; i < TUNING.care.brush.rewardedPerDay; i++) expect(store.finishBrush(1).rewarded).toBe(true);
    const coins = store.save.coins;
    store.debugSetStats({ clean: 20 });
    const extra = store.finishBrush(1);
    expect(extra.rewarded).toBe(false);
    expect(store.save.coins).toBe(coins);
    expect(store.save.stats.clean).toBeGreaterThan(20);
  });

  it('shows a different tip after each brushing', () => {
    const { store } = withPet();
    expect(store.finishBrush(1).tip.id).not.toBe(store.finishBrush(1).tip.id);
  });

  it('floss removes stuck food; the clinic fixes what only a dentist can', () => {
    const { store } = withPet();
    store.save.conditions = ['food_stuck', 'crack', 'plaque'];
    expect(store.need()).toEqual({ care: 'clinic', condition: 'crack' });

    const floss = store.floss();
    expect(floss.cured).toEqual(['food_stuck']);
    expect(floss.remaining).toEqual(['crack', 'plaque']);

    store.debugSetStats({ health: 50 });
    const clinic = store.clinic();
    expect(clinic.cured).toEqual(['crack']);
    expect(clinic.remaining).toEqual(['plaque']);
    expect(store.save.stats.health).toBe(50 + TUNING.care.clinic.healthGainCured);
    expect(store.petState()).not.toBe('sick');
  });

  it('a routine check-up counts for the weekly task and gives the badge', () => {
    const { store } = withPet();
    const r = store.clinic();
    expect(r.cured).toEqual([]);
    expect(r.rewarded).toBe(true);
    expect(store.clinic().rewarded).toBe(false);
    const claim = store.claimTask('weekly_checkup')!;
    expect(claim.granted.item).toBe('badge_checkup');
    expect(store.save.items.badge_checkup).toBe(1);
  });

  it('feeding costs coins; sweets cheer up but dirty the teeth', () => {
    const { store } = withPet();
    store.debugSetStats({ mood: 50, clean: 80 });
    const coins = store.save.coins;
    const r = store.feed('candy');
    expect(r.ok).toBe(true);
    expect(store.save.coins).toBe(coins - 8);
    expect(store.save.stats.mood).toBe(62);
    expect(store.save.stats.clean).toBe(68);
  });

  it('refuses food when there are not enough coins or the pet is full', () => {
    const { store, clock } = withPet();
    store.save.coins = 3;
    expect(store.feed('bubble_tea')).toMatchObject({ ok: false, reason: 'coins' });
    expect(store.feed('nothing')).toMatchObject({ ok: false, reason: 'unknown' });

    for (let i = 0; i < TUNING.care.feed.fullAfter; i++) expect(store.feed('water').ok).toBe(true);
    expect(store.feedsLeft()).toBe(0);
    expect(store.feed('water')).toMatchObject({ ok: false, reason: 'full' });
    clock.t += TUNING.care.feed.fullWindowMs + 1000;
    expect(store.feed('water').ok).toBe(true);
  });

  it('petting raises the bond a little each day, with a cap', () => {
    const { store, clock } = withPet();
    const bond = store.save.stats.bond;
    for (let i = 0; i < 20; i++) {
      clock.t += 1500; // slow, friendly taps
      expect(store.pet().kind).toBe('petted');
    }
    expect(store.save.stats.bond).toBe(bond + TUNING.care.pet.bondPerDay);
  });

  it('gets cross when poked too fast, then calms down', () => {
    const { store, clock } = withPet();
    let last = 'petted';
    for (let i = 0; i < TUNING.care.pet.pokeLimit; i++) {
      clock.t += 100;
      last = store.pet().kind;
    }
    expect(last).toBe('poked');
    expect(store.petState()).toBe('angry');
    // while it is still cross, a tap is not a friendly pat
    const bond = store.save.stats.bond;
    clock.t += 1500;
    expect(store.pet().kind).toBe('poked');
    expect(store.save.stats.bond).toBe(bond);
    clock.t += TUNING.care.pet.angryMs + 10;
    expect(store.petState()).not.toBe('angry');
    expect(store.pet().kind).toBe('petted');
  });

  it('sleeps at night and wakes for a while when touched', () => {
    const { store, clock } = withPet(at(23));
    clock.t += TUNING.sleep.awakeMs + 1000; // the "just moved in" excitement wears off
    expect(store.petState()).toBe('sleeping');
    expect(store.feed('water')).toMatchObject({ ok: false, reason: 'sleeping' });
    expect(store.pet().kind).toBe('woke');
    expect(store.petState()).not.toBe('sleeping');
    clock.t += TUNING.sleep.awakeMs + 1000;
    expect(store.petState()).toBe('sleeping');
  });

  it('cannot be cared for while out of the house', () => {
    const { store } = withPet();
    store.setTransient('out', 10_000);
    expect(store.petState()).toBe('out');
    expect(store.floss()).toMatchObject({ ok: false, reason: 'out' });
    expect(store.clinic()).toMatchObject({ ok: false, reason: 'out' });
    expect(store.feed('water')).toMatchObject({ ok: false, reason: 'out' });
    expect(store.pet().kind).toBe('ignored');
    store.setTransient('happy', 1000);
    expect(store.petState()).toBe('out');
  });

  it('levels up and pays a bonus', () => {
    const { store } = withPet();
    const levels: number[] = [];
    store.bus.on('levelup', (e) => levels.push(e.level));
    store.save.xp = xpForNext(1) - 1;
    const coins = store.save.coins;
    store.finishBrush(1);
    expect(levels).toEqual([2]);
    expect(store.level().level).toBe(2);
    expect(store.save.coins).toBe(coins + TUNING.care.brush.coins + TUNING.level.coinsPerLevelUp);
  });

  it('celebrates each bond stage once', () => {
    const { store } = withPet();
    const stages: string[] = [];
    store.bus.on('bondstage', (e) => stages.push(e.title));
    store.debugSetStats({ bond: 24 });
    store.finishBrush(1);
    expect(stages).toEqual(['朋友']);
    store.finishBrush(1);
    expect(stages).toEqual(['朋友']);
    expect(store.save.diary.some((e) => e.eventId === 'bond_stage')).toBe(true);
  });

  it('reading the news completes its task once a day', () => {
    const { store, clock } = withPet();
    expect(store.newsReadToday()).toBe(false);
    expect(store.readNews()).toBe(true);
    expect(store.readNews()).toBe(false);
    expect(store.claimTask('daily_news')!.granted.xp).toBe(15);
    const tip = store.todayTip();
    expect(store.todayTip()).toBe(tip);
    clock.t += 24 * HOUR;
    store.tick();
    expect(store.newsReadToday()).toBe(false);
    expect(store.tasks().find((t) => t.def.id === 'daily_news')!.claimed).toBe(false);
  });

  it('gives a new collectible for the weekly collecting task', () => {
    const { store } = withPet();
    store.save.weekly.counts.items = 3;
    const claim = store.claimTask('weekly_collect')!;
    expect(claim.granted.item).toBeDefined();
    expect(claim.granted.item).not.toBe('badge_checkup');
    expect(store.save.items[claim.granted.item!]).toBe(1);
  });

  it('pays mini-games a limited number of times a day', () => {
    const { store } = withPet();
    for (let i = 0; i < TUNING.miniGames.memory.rewardedPerDay; i++) {
      expect(store.finishMiniGame('memory').rewarded).toBe(true);
    }
    expect(store.finishMiniGame('memory').rewarded).toBe(false);
    expect(store.finishMiniGame('spot').rewarded).toBe(true);
  });

  it('fast-forward shows what happened while away, and survives a reload', () => {
    const { store, storage, clock } = withPet();
    const seen: number[] = [];
    store.bus.on('entries', (r) => seen.push(r.entries.length));
    const r = store.debugFastForward(10);
    expect(r.offline).toBe(true);
    expect(r.entries.length).toBeGreaterThan(0);
    expect(seen).toEqual([r.entries.length]);
    expect(store.unreadDiary()).toBe(r.entries.length);
    store.markDiaryRead();
    expect(store.unreadDiary()).toBe(0);

    // after a reload the skipped time is still skipped: nothing happens twice
    const reloaded = new GameStore(storage, () => clock.t);
    expect(reloaded.now()).toBe(store.now());
    expect(reloaded.tick().entries).toHaveLength(0);
  });

  it('resets to a clean slate', () => {
    const { store, storage } = withPet();
    let resets = 0;
    store.bus.on('reset', () => resets++);
    store.resetAll();
    expect(resets).toBe(1);
    expect(store.hasPet).toBe(false);
    expect(new GameStore(storage, () => at(10)).hasPet).toBe(false);
  });

  it('has a reward for every task', () => {
    for (const def of TASKS) {
      const r = def.reward;
      expect(Boolean(r.coins || r.xp || r.item || r.newItem), def.id).toBe(true);
    }
  });
});
