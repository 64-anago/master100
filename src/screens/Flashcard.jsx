import { useRef, useState } from 'react'
import { poems, SHEET_IDS } from '../data/poems.js'
import { markMastered, markNotYet } from '../lib/storage.js'
import { verseParts } from '../lib/quiz.js'
import VerseText from '../components/VerseText.jsx'
import Hint from './Hint.jsx'

const shuffle = (list) => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export default function Flashcard({ settings, ids, onFinish }) {
  const [deck] = useState(() => {
    const wanted = new Set(ids ?? settings.selectedIds ?? SHEET_IDS)
    return shuffle(poems.filter((p) => wanted.has(p.id)))
  })
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [hint, setHint] = useState(false)
  const [dx, setDx] = useState(0)
  const [error, setError] = useState('')
  const mistakes = useRef([])
  const busy = useRef(false)
  const start = useRef(null)
  const swiped = useRef(false)

  const poem = deck[index]
  if (!poem) return <p>歌が選ばれていません。ホームで歌にチェックを入れてください。</p>

  const kana = settings.script === 'kana'
  const head = (part) => (kana ? poem[`${part}_head`] : poem[`${part}_full`].split(/\s+/)[0])

  const answer = async (known) => {
    if (busy.current) return
    busy.current = true
    try {
      await (known ? markMastered(poem.id) : markNotYet(poem.id))
      setError('')
    } catch {
      setError('学習状態を保存できませんでした。')
    }
    if (!known) mistakes.current.push(poem.id)
    busy.current = false
    if (index + 1 === deck.length) {
      onFinish({ total: deck.length, mistakes: [...mistakes.current] })
    } else {
      setIndex(index + 1)
      setFlipped(false)
      setHint(false)
    }
  }

  const release = (e) => {
    if (start.current === null) return
    const moved = e.clientX - start.current
    start.current = null
    setDx(0)
    swiped.current = Math.abs(moved) > 10
    if (Math.abs(moved) > 80) answer(moved > 0)
  }

  return (
    <>
      <p className="mb-2">{index + 1}／{deck.length}枚目</p>
      <button
        key={poem.id}
        className="card block w-full touch-pan-y select-none"
        style={{ transform: `translateX(${dx}px) rotate(${dx / 30}deg)` }}
        onPointerDown={(e) => { start.current = e.clientX; swiped.current = false; e.currentTarget.setPointerCapture(e.pointerId) }}
        onPointerMove={(e) => start.current !== null && setDx(e.clientX - start.current)}
        onPointerUp={release}
        onPointerCancel={() => { start.current = null; setDx(0) }}
        onClick={() => !swiped.current && setFlipped(!flipped)}
      >
        <span className={`card-inner ${flipped ? 'flipped' : ''}`}>
          <span className={`card-face wagara ${settings.verticalWriting ? 'card-face-vertical' : ''}`} aria-hidden={flipped}>
            <VerseText text={head('kami')} vertical={settings.verticalWriting} className="card-head" />
          </span>
          <span className={`card-face card-back ${settings.verticalWriting ? 'card-face-vertical card-back-vertical' : ''}`} aria-hidden={!flipped}>
            <VerseText text={head('shimo')} vertical={settings.verticalWriting} className="card-head" />
            <VerseText text={kana ? poem.kami_kana : poem.kami_full}
              parts={verseParts(poem, 'kami', kana)} vertical={settings.verticalWriting} />
            <VerseText text={kana ? poem.shimo_kana : poem.shimo_full}
              parts={verseParts(poem, 'shimo', kana)} vertical={settings.verticalWriting} className="verse-shimo" />
            <VerseText text={poem.author} vertical={settings.verticalWriting} className="card-author text-sm" />
          </span>
        </span>
      </button>
      <p className="my-2 text-center text-sm">タップで裏返す<br />右スワイプで覚えた、左でまだ</p>
      <div className="grid grid-cols-2 gap-3">
        <button className="border-2 border-fuchi p-3 text-fuchi" onClick={() => answer(false)}>まだ</button>
        <button className="border-2 border-tatami p-3 text-tatami" onClick={() => answer(true)}>覚えた</button>
      </div>
      <button className="mt-4 underline" onClick={() => setHint(true)}>💡ヒント</button>
      {error && <p role="alert" className="mt-2 text-fuchi">{error}</p>}
      {hint && <Hint poem={poem} onClose={() => setHint(false)} />}
    </>
  )
}
