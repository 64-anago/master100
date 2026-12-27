import sheet from './sheet.json'

// poems.json はあれば読み込む（同じ歌番号は poems.json を優先）
const own = Object.values(import.meta.glob('./poems.json', { eager: true, import: 'default' })).flat()

/**
 * @typedef {Object} Poem
 * @property {number} id 歌番号 (1〜100)
 * @property {string} author
 * @property {number} kimariji_len
 * @property {string} kimariji_text
 * @property {string[]} group
 * @property {string} kami_head
 * @property {string} shimo_head
 * @property {string} kami_full
 * @property {string} shimo_full
 * @property {string} kami_kana
 * @property {string} shimo_kana
 * @property {string} goro
 * @property {string} story
 */

const REQUIRED = ['author', 'kimariji_text', 'kami_head', 'shimo_head', 'kami_full', 'shimo_full', 'kami_kana', 'shimo_kana']

/** 必須項目がそろった歌だけを使う（goro / story は空でも可） @type {Poem[]} */
const isComplete = (p) => Number.isInteger(p.id) && REQUIRED.every((k) => p[k])

export const poems = [...new Map([...sheet, ...own].filter(isComplete).map((p) => [p.id, p])).values()]
  .sort((a, b) => a.id - b.id)

/** 配布プリント「百人一首これだけは！」の17首（初期チェック） */
export const SHEET_IDS = sheet.map((p) => p.id)
