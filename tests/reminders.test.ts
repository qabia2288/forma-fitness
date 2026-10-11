import test from 'node:test';
import assert from 'node:assert/strict';
import { codeLoader } from './loadCode.ts';
import type { ReminderSettings } from '../src/domain/reminders.ts';

test('weekly reminders validate input and calculate local next occurrence over DST and week boundaries', async () => {
  const d = await codeLoader()<typeof import('../src/domain/reminders')>('../src/domain/reminders.ts');
  const tz = process.env.TZ;
  try {
    process.env.TZ = 'Europe/Warsaw';
    const settings = {enabled: true, days: [0], time: '18:00'};
    const beforeDST = new Date(2026, 2, 28, 19);
    const next = d.nextReminder(settings, beforeDST)!;
    assert.equal(next.getDate(), 29); assert.equal(next.getHours(), 18); assert.equal(next.getDay(), 0);
    const following = d.nextReminder(settings, new Date(2026, 2, 29, 18))!;
    assert.equal(following.getDate(), 5); assert.equal(following.getMonth(), 3);
    assert.equal(d.nextReminder({...settings, enabled: false}), null);
    for (const corrupt of [{...settings, days: []}, {...settings, days: [1, 1]}, {...settings, days: [7]}, {...settings, time: '24:00'}, {...settings, time: '18:60'}]) assert.throws(() => d.validateReminders(corrupt));
    assert.ok(d.reminderKey(settings, new Date(2026, 2, 29, 18, 1)));
    assert.equal(d.reminderKey(settings, new Date(2026, 2, 29, 19)), null);
    assert.equal(d.reminderKey(settings, new Date(2026, 2, 30, 18)), null);
  } finally { if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz; }
});

test('calendar fallback contains weekly local event, display alarm and valid UTF-8 line folding', async () => {
  const d = await codeLoader()<typeof import('../src/domain/reminders')>('../src/domain/reminders.ts');
  const text = d.reminderCalendar({enabled: false, days: [1, 3, 5], time: '18:00'}, new Date(2026, 9, 9, 12));
  assert.ok(text.includes('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR'));
  assert.ok(text.includes('BEGIN:VALARM\r\nTRIGGER:PT0M\r\nACTION:DISPLAY'));
  assert.match(text, /DTSTART:\d{8}T180000/);
  assert.ok(text.endsWith('END:VCALENDAR\r\n'));
  for (const line of text.split('\r\n')) assert.ok(Buffer.byteLength(line, 'utf8') <= 75);
});

test('reminder controller never prompts during activation and disables delivery after permission revocation', async () => {
  const d = await codeLoader()<typeof import('../src/domain/reminderController')>('../src/domain/reminderController.ts');
  const saved = {enabled: true, days: [1], time: '18:00'};
  const prompts: boolean[] = []; const scheduled: ReminderSettings[] = [];
  const controller = d.reminderController({permission: async request => { prompts.push(request); return 'denied'; }, replace: async (_scope, value) => { scheduled.push(value); }}, {load: async () => saved, save: async () => { throw new Error('should not save'); }}, () => 'guest');
  await controller.activate('guest');
  assert.deepEqual(prompts, [false]); assert.equal(scheduled[0].enabled, false);
  await assert.rejects(controller.save('guest', saved), /запрещены/);
  assert.deepEqual(prompts, [false, true]); assert.equal(scheduled.length, 1);
});

test('reminder controller changes and cancels a schedule, persists per-profile, and rolls back failed settings writes', async () => {
  const d = await codeLoader()<typeof import('../src/domain/reminderController')>('../src/domain/reminderController.ts');
  let value = {enabled: false, days: [1], time: '18:00'}; let fail = false;
  const scheduled: ReminderSettings[] = [];
  const controller = d.reminderController({permission: async () => 'granted', replace: async (_scope, next) => { scheduled.push(next); }}, {load: async () => value, save: async (_scope, next) => { if (fail) throw new Error('storage failed'); value = next; }}, () => 'account-one');
  await controller.save('account-one', {...value, enabled: true});
  assert.equal(value.enabled, true);
  fail = true;
  await assert.rejects(controller.save('account-one', {...value, time: '19:00'}), /storage failed/);
  assert.equal(scheduled.at(-1)?.time, '18:00'); assert.equal(value.time, '18:00');
  fail = false;
  await controller.save('account-one', {...value, enabled: false});
  assert.equal(scheduled.at(-1)?.enabled, false);
  await assert.rejects(controller.save('different-account', {...value, enabled: true}), /Аккаунт изменился/);
});

test('device reminder preferences persist separately from cloud and from other accounts', async () => {
  const load = codeLoader();
  const repository = await load<typeof import('../src/data/reminderRepository')>('../src/data/reminderRepository.ts');
  await repository.saveReminderSettings('one', {enabled: true, days: [1, 3], time: '19:30'});
  await repository.saveReminderSettings('two', {enabled: false, days: [0], time: '10:00'});
  assert.equal((await repository.loadReminderSettings('one')).time, '19:30');
  assert.equal((await repository.loadReminderSettings('two')).enabled, false);
  assert.equal((await repository.loadReminderSettings('guest')).enabled, false);
  await assert.rejects(repository.saveReminderSettings('one', {enabled: true, days: [], time: '19:30'}));
  assert.deepEqual((await repository.loadReminderSettings('one')).days, [1, 3]);
});
