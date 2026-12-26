import test from 'node:test';
import assert from 'node:assert/strict';
import { sortByWatchStatus, watchStatusRank, WATCH_STATUS_ORDER } from '../src/list-order.js';

const entry = (mediaId, status, format, extra = {}) => ({
  mediaId,
  status,
  progress: 0,
  updatedAt: mediaId,
  media: { id: mediaId, title: { english: `Title ${mediaId}` }, format },
  ...extra,
});

const statusesOf = (list) => list.map((e) => e.status);

test('watch status order is Upcoming/Plan, Watching, On Hold, Dropped, Completed', () => {
  assert.deepEqual(WATCH_STATUS_ORDER, ['plan', 'watching', 'hold', 'dropped', 'completed']);
  assert.ok(watchStatusRank('plan') < watchStatusRank('watching'));
  assert.ok(watchStatusRank('watching') < watchStatusRank('hold'));
  assert.ok(watchStatusRank('hold') < watchStatusRank('dropped'));
  assert.ok(watchStatusRank('dropped') < watchStatusRank('completed'));
});

test('anime entries sort automatically in the required order', () => {
  const entries = [
    entry(1, 'completed', 'TV'),
    entry(2, 'dropped', 'TV'),
    entry(3, 'plan', 'TV'),
    entry(4, 'watching', 'TV'),
    entry(5, 'hold', 'TV'),
  ];
  const sorted = sortByWatchStatus(entries);
  assert.deepEqual(statusesOf(sorted), ['plan', 'watching', 'hold', 'dropped', 'completed']);
});

test('movie entries sort in the same order without breaking anime sorting', () => {
  const entries = [
    entry(10, 'completed', 'TV'),
    entry(11, 'completed', 'MOVIE'),
    entry(12, 'dropped', 'MOVIE'),
    entry(13, 'plan', 'MOVIE'),
    entry(14, 'watching', 'TV'),
    entry(15, 'watching', 'MOVIE'),
    entry(16, 'hold', 'MOVIE'),
  ];
  const anime = entries.filter((e) => e.media.format !== 'MOVIE');
  const movies = entries.filter((e) => e.media.format === 'MOVIE');

  assert.deepEqual(statusesOf(sortByWatchStatus(anime)), ['watching', 'completed']);
  assert.deepEqual(statusesOf(sortByWatchStatus(movies)), ['plan', 'watching', 'hold', 'dropped', 'completed']);
});

test('changing an entry status changes its sorted position', () => {
  const entries = [
    entry(1, 'plan', 'TV'),
    entry(2, 'watching', 'TV'),
    entry(3, 'completed', 'TV'),
  ];
  assert.deepEqual(sortByWatchStatus(entries).map((e) => e.mediaId), [1, 2, 3]);

  entries[2].status = 'plan'; // completed -> plan
  assert.deepEqual(sortByWatchStatus(entries).map((e) => e.mediaId), [1, 3, 2]);

  entries[0].status = 'completed'; // plan -> completed
  assert.deepEqual(sortByWatchStatus(entries).map((e) => e.mediaId), [3, 2, 1]);
});

test('sorting does not mutate entries, statuses, or the input array', () => {
  const entries = [
    entry(1, 'completed', 'TV', { progress: 12, updatedAt: 50, listId: 99 }),
    entry(2, 'plan', 'MOVIE', { progress: 0, updatedAt: 20, listId: null }),
    entry(3, 'watching', 'TV', { progress: 3, updatedAt: 40 }),
  ];
  const snapshot = JSON.parse(JSON.stringify(entries));
  const originalOrder = entries.map((e) => e.mediaId);

  const sorted = sortByWatchStatus(entries);
  assert.deepEqual(entries, snapshot);
  assert.deepEqual(entries.map((e) => e.mediaId), originalOrder);
  assert.notEqual(sorted, entries);
  assert.equal(sorted.length, entries.length);
  assert.deepEqual(sorted.map((e) => e.mediaId), [2, 3, 1]);
});

test('unknown or missing statuses sort safely after known statuses', () => {
  const entries = [
    entry(1, 'mystery', 'TV'),
    entry(2, 'plan', 'TV'),
    entry(3, undefined, 'TV'),
    entry(4, 'completed', 'TV'),
  ];
  assert.deepEqual(sortByWatchStatus(entries).map((e) => e.mediaId), [2, 4, 1, 3]);
});

test('tie-break orders entries inside one status group and stays deterministic', () => {
  const entries = [
    entry(5, 'watching', 'TV', { updatedAt: 10 }),
    entry(2, 'watching', 'TV', { updatedAt: 30 }),
    entry(9, 'watching', 'TV', { updatedAt: 20 }),
  ];
  const byUpdated = (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0);
  assert.deepEqual(sortByWatchStatus(entries, byUpdated).map((e) => e.mediaId), [2, 9, 5]);

  const equalUpdated = [
    entry(7, 'plan', 'TV', { updatedAt: 1 }),
    entry(3, 'plan', 'TV', { updatedAt: 1 }),
  ];
  assert.deepEqual(sortByWatchStatus(equalUpdated).map((e) => e.mediaId), [3, 7]);
  assert.deepEqual(sortByWatchStatus(equalUpdated.slice().reverse()).map((e) => e.mediaId), [3, 7]);
});
