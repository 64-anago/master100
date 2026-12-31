import { openDB } from 'idb'

/**
 * @typedef {Object} UserProgress
 * @property {number} poem_id
 * @property {string} user_memo
 * @property {string[]} custom_tags
 * @property {0|1|2} status 0:未学習 1:学習中 2:マスター
 * @property {string|null} last_reviewed ISO 8601。未復習は null
 * @property {number} attempt_count 出題回数
 * @property {number} mistake_count
 * @property {number|null} best_time_ms
 */

// ---- localStorage（設定） ----
const SETTINGS_KEY = 'hyakunin:settings'
export const DEFAULT_SETTINGS = {
  script: 'kanji', speechRate: 1, theme: 'light', selectedIds: null,
  readingShimo: true, readingRepeat: 2, verticalWriting: false, wideChoices: false, audioVoice: 'random',
}

export function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY))
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return { ...DEFAULT_SETTINGS }
    const next = { ...DEFAULT_SETTINGS }
    if (saved.script === 'kana' || saved.script === 'kanji') next.script = saved.script
    if (typeof saved.speechRate === 'number' && saved.speechRate >= 0.5 && saved.speechRate <= 2) next.speechRate = saved.speechRate
    if (saved.theme === 'light' || saved.theme === 'dark') next.theme = saved.theme
    if (saved.selectedIds === null || (Array.isArray(saved.selectedIds) &&
      saved.selectedIds.every((id) => Number.isInteger(id) && id >= 1 && id <= 100))) {
      next.selectedIds = saved.selectedIds
    }
    if (typeof saved.voice === 'string') next.voice = saved.voice
    if (typeof saved.readingShimo === 'boolean') next.readingShimo = saved.readingShimo
    if (Number.isInteger(saved.readingRepeat) && saved.readingRepeat >= 1 && saved.readingRepeat <= 4) {
      next.readingRepeat = saved.readingRepeat
    }
    if (typeof saved.verticalWriting === 'boolean') next.verticalWriting = saved.verticalWriting
    else if (typeof saved.readingVertical === 'boolean') next.verticalWriting = saved.readingVertical
    if (typeof saved.wideChoices === 'boolean') next.wideChoices = saved.wideChoices
    if (typeof saved.audioVoice === 'string') next.audioVoice = saved.audioVoice
    return next
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(patch) {
  const current = loadSettings()
  const next = { ...current }
  if (patch?.script === 'kana' || patch?.script === 'kanji') next.script = patch.script
  if (typeof patch?.speechRate === 'number' && patch.speechRate >= 0.5 && patch.speechRate <= 2) next.speechRate = patch.speechRate
  if (patch?.theme === 'light' || patch?.theme === 'dark') next.theme = patch.theme
  if (patch?.selectedIds === null || (Array.isArray(patch?.selectedIds) &&
    patch.selectedIds.every((id) => Number.isInteger(id) && id >= 1 && id <= 100))) {
    next.selectedIds = patch.selectedIds
  }
  if (typeof patch?.voice === 'string') next.voice = patch.voice
  if (typeof patch?.readingShimo === 'boolean') next.readingShimo = patch.readingShimo
  if (Number.isInteger(patch?.readingRepeat) && patch.readingRepeat >= 1 && patch.readingRepeat <= 4) {
    next.readingRepeat = patch.readingRepeat
  }
  if (typeof patch?.verticalWriting === 'boolean') next.verticalWriting = patch.verticalWriting
  if (typeof patch?.wideChoices === 'boolean') next.wideChoices = patch.wideChoices
  if (typeof patch?.audioVoice === 'string') next.audioVoice = patch.audioVoice
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next))
  } catch {
    // 保存できない環境でも、画面上の設定は使えるようにする
  }
  return next
}

// ---- IndexedDB（学習データ） ----
const STORE = 'user_progress'
let dbPromise

function db() {
  dbPromise ??= openDB('hyakunin', 1, {
    upgrade(d) {
      d.createObjectStore(STORE, { keyPath: 'poem_id' })
    },
  })
  return dbPromise
}

/** @returns {UserProgress} */
export const emptyProgress = (poem_id) => ({
  poem_id,
  user_memo: '',
  custom_tags: [],
  status: 0,
  last_reviewed: null,
  attempt_count: 0,
  mistake_count: 0,
  best_time_ms: null,
})

export async function getProgress(id) {
  return { ...emptyProgress(id), ...(await (await db()).get(STORE, id)) }
}

export async function getAllProgress() {
  return (await (await db()).getAll(STORE)).map((p) => ({ ...emptyProgress(p.poem_id), ...p }))
}

export async function deleteProgress(id) {
  await (await db()).delete(STORE, id)
}

/** 読み込みと書き込みを1つのトランザクションで行い、連打しても数え漏れないようにする */
async function update(id, change) {
  const tx = (await db()).transaction(STORE, 'readwrite')
  const current = { ...emptyProgress(id), ...(await tx.store.get(id)) }
  const next = { ...current, ...change(current), poem_id: id }
  await tx.store.put(next)
  await tx.done
  return next
}

export const saveProgress = (id, patch) => update(id, () => patch)

export const markMastered = (id, now = new Date()) =>
  update(id, (p) => ({ status: 2, last_reviewed: now.toISOString(), attempt_count: p.attempt_count + 1 }))

// 「まだ」はマスター済みでも学習中(1)に戻し、復習対象にする
export const markNotYet = (id) =>
  update(id, (p) => ({ status: 1, attempt_count: p.attempt_count + 1, mistake_count: p.mistake_count + 1 }))

/** クイズ系モードの回答を記録する */
export const recordAnswer = (id, correct) =>
  update(id, (p) => ({
    attempt_count: p.attempt_count + 1,
    mistake_count: p.mistake_count + (correct ? 0 : 1),
  }))

export const recordTime = (id, ms) =>
  update(id, (p) => ({ best_time_ms: p.best_time_ms === null ? ms : Math.min(p.best_time_ms, ms) }))

/** 正答率(0〜1)。未出題は null */
export const accuracy = (p) => (p.attempt_count ? (p.attempt_count - p.mistake_count) / p.attempt_count : null)

/** 複数の歌にタグを付ける(add=true)／外す(add=false)。1つのトランザクションで保存 */
export async function setTag(ids, tag, add) {
  const tx = (await db()).transaction(STORE, 'readwrite')
  for (const id of ids) {
    const p = { ...emptyProgress(id), ...(await tx.store.get(id)) }
    const rest = p.custom_tags.filter((t) => t !== tag)
    await tx.store.put({ ...p, custom_tags: add ? [...rest, tag] : rest })
  }
  await tx.done
}

/** 「今日の復習」: マスター後72時間以上、または間違い3回以上 */
export const isDue = (p, now = Date.now()) =>
  (p.status === 2 &&
    typeof p.last_reviewed === 'string' &&
    Number.isFinite(Date.parse(p.last_reviewed)) &&
    now - Date.parse(p.last_reviewed) >= 72 * 3600 * 1000) ||
  p.mistake_count >= 3

// ---- バックアップ ----
export async function exportData() {
  return JSON.stringify({ app: 'hyakunin', version: 1, settings: loadSettings(), progress: await getAllProgress() })
}

const count = (n) => Number.isInteger(n) && n >= 0
const isRecord = (p) =>
  p && count(p.poem_id) && p.poem_id >= 1 && p.poem_id <= 100 && [0, 1, 2].includes(p.status) &&
  typeof p.user_memo === 'string' && Array.isArray(p.custom_tags) && p.custom_tags.every((t) => typeof t === 'string') &&
  count(p.mistake_count) && count(p.attempt_count ?? 0) &&
  (p.last_reviewed === null || (typeof p.last_reviewed === 'string' && Number.isFinite(Date.parse(p.last_reviewed)))) &&
  (p.best_time_ms === null || p.best_time_ms === undefined || (count(p.best_time_ms) && p.best_time_ms > 0))

/** 全部を確認してから置き換える。形式が違えば何も変えずに例外 */
export async function importData(text) {
  const data = JSON.parse(text)
  if (data?.app !== 'hyakunin' || !Array.isArray(data.progress) || !data.progress.every(isRecord)) {
    throw new Error('invalid backup')
  }
  const tx = (await db()).transaction(STORE, 'readwrite')
  await tx.store.clear()
  for (const p of data.progress) await tx.store.put({ ...emptyProgress(p.poem_id), ...p })
  await tx.done
  const s = data.settings ?? {}
  const settings = Object.fromEntries(Object.keys(DEFAULT_SETTINGS).concat('voice', 'readingVertical')
    .filter((k) => k in s).map((k) => [k, s[k]]))
  if (!('verticalWriting' in settings) && typeof settings.readingVertical === 'boolean') {
    settings.verticalWriting = settings.readingVertical
    delete settings.readingVertical
  }
  saveSettings(settings)
}
