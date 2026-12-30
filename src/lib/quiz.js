import { poems, SHEET_IDS } from '../data/poems.js'

export const shuffle = (list) => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// 読みが同じになる表記をそろえる（文字数は変えない）
export const sound = (s) => s.replaceAll('を', 'お').replaceAll('ゐ', 'い')

export const selectedPoems = (settings) => {
  const ids = new Set(settings.selectedIds ?? SHEET_IDS)
  return poems.filter((p) => ids.has(p.id))
}

/** 下の句の出だし／全文（表示設定に合わせる） */
export const shimoHead = (p, kana) => (kana ? p.shimo_head : p.shimo_full.split(/\s+/)[0])
export const shimo = (p, kana) => (kana ? p.shimo_kana : p.shimo_full)

/** 歌句を縦書きする際の改行単位 */
export const verseParts = (poem, part, kana) => {
  if (!kana) return poem[`${part}_full`].trim().split(/\s+/)
  const text = poem[`${part}_kana`]
  const head = poem[`${part}_head`]
  return text.startsWith(head) ? [head, text.slice(head.length)].filter(Boolean) : [text]
}

const same = (a, b, n) => sound(a.kami_kana).slice(0, n) === sound(b.kami_kana).slice(0, n)

/** 頭の文字が共通する歌（自分は除く） */
export const rivals = (p, n, pool = poems) => pool.filter((q) => q.id !== p.id && same(p, q, n))

/**
 * 選択肢に使う歌。「選択肢を100首から出す」がオンなら全部、
 * オフなら選択中の歌。選択中の歌が足りないときは全部から選ぶ
 */
export const distractorPool = (settings, exclude, need) => {
  const pick = (list) => list.filter((q) => !exclude.includes(q))
  const narrow = pick(selectedPoems(settings))
  return settings.wideChoices || narrow.length < need ? pick(poems) : narrow
}

/** 大山札特訓の出題。紛らわしい歌が4首未満なら関連する歌を補う */
export function confusingDeck(selected) {
  let deck = selected.filter((p) => rivals(p, 1).length)
  if (deck.length < 4) {
    const base = deck.length ? deck : poems.filter((p) => p.kimariji_len === 6)
    const extra = base.flatMap((p) => [p, ...shuffle(rivals(p, 1)).slice(0, 2)])
    deck = [...new Map([...deck, ...extra].map((p) => [p.id, p])).values()]
  }
  return shuffle(deck)
}

/** 選択肢: 正解 + 2文字共通 + 1文字共通（最大6枚）。候補が足りなければ100首から補う */
export function confusingChoices(p, settings) {
  const build = (pool) => {
    const two = shuffle(rivals(p, 2, pool))
    const one = shuffle(rivals(p, 1, pool).filter((q) => !two.includes(q)))
    return [...two, ...one]
  }
  let picks = build(distractorPool(settings, [p], 5))
  if (picks.length < 5) picks = build(poems)
  return shuffle([p, ...picks.slice(0, 5)])
}

/** 2首の読みが分かれる文字の位置 */
export function branchAt(a, b) {
  const x = sound(a.kami_kana)
  const y = sound(b.kami_kana)
  let i = 0
  while (i < x.length && x[i] === y[i]) i++
  return i
}
