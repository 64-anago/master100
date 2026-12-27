import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import * as s from '../src/lib/storage.js'

const localSettings = new Map()
globalThis.localStorage = {
  getItem: (key) => localSettings.get(key) ?? null,
  setItem: (key, value) => localSettings.set(key, value),
}

assert.equal((await s.getProgress(1)).status, 0)
await Promise.all([s.markNotYet(1), s.markNotYet(1)])
assert.deepEqual([(await s.getProgress(1)).status, (await s.getProgress(1)).mistake_count], [1, 2])
await s.markMastered(1)
const r = await s.markNotYet(1)
assert.deepEqual([r.status, r.attempt_count, r.mistake_count], [1, 4, 3])
assert.equal(s.accuracy(await s.recordAnswer(1, true)), 0.4)
await s.recordTime(1, 900)
assert.equal((await s.recordTime(1, 1200)).best_time_ms, 900)
assert.equal(s.loadSettings().script, 'kanji')
assert.equal(s.loadSettings().readingShimo, true)
assert.equal(s.loadSettings().readingRepeat, 2)
localSettings.set('hyakunin:settings', JSON.stringify({ readingVertical: true }))
assert.equal(s.loadSettings().verticalWriting, true)
localSettings.clear()
s.saveSettings({ readingShimo: false, readingRepeat: 3, verticalWriting: true })
assert.equal(s.loadSettings().readingShimo, false)
assert.equal(s.loadSettings().readingRepeat, 3)
assert.equal(s.loadSettings().verticalWriting, true)
console.log('storage OK')
await s.setTag([1, 2], 'テスト範囲', true)
assert.deepEqual((await s.getProgress(2)).custom_tags, ['テスト範囲'])
await s.setTag([2], 'テスト範囲', false)
assert.deepEqual((await s.getProgress(2)).custom_tags, [])
assert.equal((await s.getProgress(1)).attempt_count, 5)
console.log('tags OK')
const old = { ...(await s.getProgress(5)), status: 2, last_reviewed: '2020-01-01T00:00:00Z' }
assert.ok(s.isDue(old))
assert.ok(!s.isDue({ ...old, last_reviewed: new Date().toISOString() }))
const backup = await s.exportData()
await s.markNotYet(9)
await s.importData(backup)
assert.equal((await s.getProgress(9)).attempt_count, 0)
assert.equal(s.loadSettings().verticalWriting, true)
await assert.rejects(s.importData('{"app":"x"}'))
await assert.rejects(s.importData(JSON.stringify({
  app: 'hyakunin',
  progress: [{ poem_id: 101, status: 0, user_memo: '', custom_tags: [], mistake_count: 0, attempt_count: 0 }],
})))
assert.equal(s.isDue({ status: 2, last_reviewed: null, mistake_count: 0 }), false)
assert.equal((await s.getProgress(1)).attempt_count, 5)
console.log('review / backup OK')
