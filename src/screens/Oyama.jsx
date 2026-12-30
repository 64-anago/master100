import { useEffect, useRef, useState } from 'react'
import { recordAnswer } from '../lib/storage.js'
import { branchAt, confusingChoices, confusingDeck, selectedPoems, shimoHead, verseParts } from '../lib/quiz.js'
import VerseText from '../components/VerseText.jsx'

const Marked = ({ text, at, parts, vertical }) => {
  if (!vertical) {
    return <p>{text.slice(0, at)}<mark className="bg-transparent text-2xl font-bold text-fuchi underline">{text[at]}</mark>{text.slice(at + 1)}</p>
  }
  let start = 0
  return (
    <p className="verse-vertical">
      {parts.map((part, index) => {
        const offset = start
        start += part.length
        return (
          <span className="verse-vertical-part" key={`${index}-${part}`}>
            {at >= offset && at < start
              ? <>{part.slice(0, at - offset)}<mark className="bg-transparent font-bold text-fuchi underline">{text[at]}</mark>{part.slice(at - offset + 1)}</>
              : part}
          </span>
        )
      })}
    </p>
  )
}

export default function Oyama({ settings, onFinish }) {
  const [deck] = useState(() => confusingDeck(selectedPoems(settings)).map((poem) => ({ poem, choices: confusingChoices(poem, settings) })))
  const [index, setIndex] = useState(0)
  const [shown, setShown] = useState(1)
  const [picked, setPicked] = useState(null)
  const mistakes = useRef([])
  const locked = useRef(false)
  const current = deck[index]

  useEffect(() => {
    if (picked || !current || shown >= current.poem.kami_kana.length) return
    const t = setTimeout(() => setShown(shown + 1), 700)
    return () => clearTimeout(t)
  }, [shown, picked, current])

  if (!current) return <p>出題できる歌がありません。ホームで歌を選んでください。</p>
  const { poem, choices } = current
  const wrong = picked && picked !== poem

  const pick = (q) => {
    if (locked.current) return
    locked.current = true
    setPicked(q)
    if (q !== poem) mistakes.current.push(poem.id)
    recordAnswer(poem.id, q === poem).catch(() => {})
  }
  const next = () => {
    if (index + 1 === deck.length) return onFinish({ total: deck.length, mistakes: [...mistakes.current] })
    locked.current = false
    setIndex(index + 1)
    setShown(1)
    setPicked(null)
  }

  return (
    <>
      <h1 className="text-2xl">大山札特訓 {index + 1}／{deck.length}</h1>
      <p className="my-6 min-h-24 text-3xl">
        {poem.kami_kana.slice(0, shown)}
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {choices.map((q) => (
          <button key={q.id} disabled={!!picked} onClick={() => pick(q)}
            className={`min-h-28 border-4 bg-card p-2 text-lg ${picked && q === poem ? 'border-fuchi text-fuchi' : 'border-tatami'} ${
              settings.verticalWriting ? 'vertical-answer-card' : ''
            }`}>
            <VerseText text={shimoHead(q, settings.script === 'kana')} vertical={settings.verticalWriting} />
          </button>
        ))}
      </div>
      {picked && (
        <div className="mt-4" role="status">
          <p className="text-xl">{wrong ? '分かれ目は赤い文字です' : '正解！'}</p>
          {wrong && (
            <>
              <p className="mt-2 text-sm">正解の歌</p>
              <Marked text={poem.kami_kana} at={branchAt(poem, picked)}
                parts={verseParts(poem, 'kami', true)} vertical={settings.verticalWriting} />
              <p className="mt-2 text-sm">選んだ歌</p>
              <Marked text={picked.kami_kana} at={branchAt(poem, picked)}
                parts={verseParts(picked, 'kami', true)} vertical={settings.verticalWriting} />
            </>
          )}
          <button className="mt-3 bg-tatami px-6 py-2 text-washi" onClick={next}>次へ</button>
        </div>
      )}
    </>
  )
}
