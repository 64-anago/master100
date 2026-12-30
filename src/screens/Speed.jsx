import { useEffect, useRef, useState } from 'react'
import { poems } from '../data/poems.js'
import { getProgress, recordAnswer, recordTime } from '../lib/storage.js'
import { distractorPool, shimoHead, shuffle } from '../lib/quiz.js'
import VerseText from '../components/VerseText.jsx'

const POOL = poems.filter((p) => p.group.includes('むすめふさほせ'))
const makeDeck = (settings) => shuffle(POOL).map((p) => ({
  poem: p,
  choices: shuffle([p, ...shuffle(distractorPool(settings, [p], 3)).slice(0, 3)]),
}))

export default function Speed({ settings, onFinish }) {
  const [deck] = useState(() => makeDeck(settings))
  const [index, setIndex] = useState(0)
  const [count, setCount] = useState(3)
  const [result, setResult] = useState(null) // { picked, ms, best }
  const shownAt = useRef(0)
  const mistakes = useRef([])
  const times = useRef([])
  const locked = useRef(false)

  useEffect(() => {
    if (count > 0) {
      const t = setTimeout(() => setCount(count - 1), 700)
      return () => clearTimeout(t)
    }
    const frame = requestAnimationFrame(() => { shownAt.current = performance.now() })
    return () => cancelAnimationFrame(frame)
  }, [count, index])

  if (!deck.length) return <p>「むすめふさほせ」の歌が登録されていません。</p>
  const { poem, choices } = deck[index]

  const pick = async (q) => {
    if (locked.current) return
    locked.current = true
    const ms = Math.round(performance.now() - shownAt.current)
    const correct = q === poem
    let best = false
    try {
      await recordAnswer(poem.id, correct)
      if (correct) {
        const before = (await getProgress(poem.id)).best_time_ms
        best = before === null || ms < before
        await recordTime(poem.id, ms)
      }
    } catch {
      // 保存できなくてもゲームは続ける
    }
    if (correct) times.current.push(ms)
    else mistakes.current.push(poem.id)
    setResult({ picked: q, ms, best })
  }

  const next = () => {
    if (index + 1 === deck.length) {
      const t = times.current
      onFinish({
        total: deck.length,
        mistakes: [...mistakes.current],
        avgMs: t.length ? Math.round(t.reduce((a, b) => a + b, 0) / t.length) : null,
      })
      return
    }
    locked.current = false
    setResult(null)
    setIndex(index + 1)
    setCount(1)
  }

  return (
    <>
      <h1 className="text-2xl">早押し特訓 {index + 1}／{deck.length}</h1>
      <p className={`my-8 text-center text-6xl font-bold ${settings.verticalWriting ? 'vertical-plain' : ''}`}>
        {count > 0 ? count : poem.kimariji_text}
      </p>
      {count === 0 && (
        <div className="grid grid-cols-2 gap-3">
          {choices.map((q) => (
            <button key={q.id} disabled={!!result} onClick={() => pick(q)}
              className={`min-h-24 border-4 bg-card p-3 text-xl ${result && q === poem ? 'border-fuchi text-fuchi' : 'border-tatami'} ${
                settings.verticalWriting ? 'vertical-answer-card' : ''
              }`}>
              <VerseText text={shimoHead(q, settings.script === 'kana')} vertical={settings.verticalWriting} />
            </button>
          ))}
        </div>
      )}
      {result && (
        <div className="mt-4 text-center" role="status">
          <p className="text-xl">{result.picked === poem ? `正解！ ${result.ms}ミリ秒` : '残念。赤い札が正解です'}</p>
          {result.best && <p className="best text-3xl font-bold text-fuchi">自己ベスト更新！</p>}
          <button className="mt-3 bg-tatami px-6 py-2 text-washi" onClick={next}>次へ</button>
        </div>
      )}
    </>
  )
}
