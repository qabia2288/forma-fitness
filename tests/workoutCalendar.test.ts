import test from 'node:test';
import assert from 'node:assert/strict';
import { codeLoader } from './loadCode.ts';
import type { Workout } from '../src/types/fitness.ts';

test('calendar aligns Monday-first weeks, leap days and month/year boundaries', async () => {
  const d = await codeLoader()<typeof import('../src/domain/workoutCalendar')>('../src/domain/workoutCalendar.ts');
  assert.equal(d.monthStart('2026-01-31'), '2026-01-01');
  assert.equal(d.shiftMonth('2026-01-31', -1), '2025-12-01');
  assert.equal(d.shiftMonth('2025-12-31', 1), '2026-01-01');
  const feb = d.monthCells('2024-02-01');
  assert.deepEqual(feb.slice(0, 4), [null, null, null, '2024-02-01']);
  assert.equal(feb.filter(Boolean).length, 29);
  assert.equal(feb.length % 7, 0);
  assert.equal(d.monthCells('2026-02-01').filter(Boolean).length, 28);
  assert.equal(d.monthCells('2026-06-01')[0], '2026-06-01');
  assert.throws(() => d.monthStart('2026-02-30'));
});

test('calendar keeps local dates across daylight-saving month and counts multiple sessions per day', async () => {
  const d = await codeLoader()<typeof import('../src/domain/workoutCalendar')>('../src/domain/workoutCalendar.ts');
  const originalTZ = process.env.TZ;
  try {
    process.env.TZ = 'Europe/Warsaw';
    for (const month of ['2026-03-01', '2026-10-01']) {
      const cells = d.monthCells(month).filter(Boolean);
      assert.equal(cells.length, 31);
      assert.equal(new Set(cells).size, 31);
      assert.equal(cells[30], month.slice(0, 8) + '31');
    }
  } finally {
    if (originalTZ === undefined) delete process.env.TZ;
    else process.env.TZ = originalTZ;
  }
  const w = (id: string, day: string, time: string, status = 'completed') => ({ id, localDay: day, startedAt: `${day}T${time}:00Z`, status, sets: [{kind: 'working'}, {kind: 'warmup'}] }) as Workout;
  const items = [w('one', '2026-03-29', '10:00'), w('two', '2026-03-29', '18:00'), w('three', '2026-03-30', '10:00'), w('active', '2026-03-31', '10:00', 'active'), w('other', '2026-04-01', '10:00')];
  const stats = d.calendarStats(items, '2026-03-01');
  assert.equal(stats.sessions, 3);
  assert.equal(stats.days, 2);
  assert.equal(stats.workingSets, 3);
  assert.equal(stats.counts.get('2026-03-29'), 2);
  assert.deepEqual(d.calendarWorkouts(items, '2026-03-01', '2026-03-29').map(w => w.id), ['two', 'one']);
  assert.deepEqual(d.calendarWorkouts(items, '2026-03-01', '2026-03-28'), []);
  assert.deepEqual(d.calendarWorkouts(items, '2026-03-01').map(w => w.id), ['three', 'two', 'one']);
  assert.equal(items[0].id, 'one');
});
