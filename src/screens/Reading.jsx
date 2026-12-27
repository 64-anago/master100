import { useEffect, useRef, useState } from 'react'
import yomi from '../data/yomi.json'
import { poems } from '../data/poems.js'
import { recordAnswer } from '../lib/storage.js'
import { selectedPoems, shimo, shuffle, verseParts } from '../lib/quiz.js'
import VerseText from '../components/VerseText.jsx'

const REPEAT_GAP_MS = 1500

const readingParts = (poem, includeShimo, repeatCount) => {
  const [kami, ...shimoParts] = (yomi[poem.id] ?? poem.kami_kana).split('、')
  const phrases = Array.from({ length: repeatCount }, () => ({ part: 'kami', text: kami.trim() }))
  const shimo = shimoParts.join('、').trim()
  if (includeShimo && shimo) phrases.push({ part: 'shimo', text: shimo })
  return phrases
}
const readingText = (poem, includeShimo, repeatCount) =>
  readingParts(poem, includeShimo, repeatCount).map(({ text }) => text).join('。')

export default function Reading({ settings, onChange, onFinish }) {
  const [deck] = useState(() => {
    const selected = selectedPoems(settings)
    return shuffle(selected).map((poem) => {
      // 取り札は選択中の歌を優先し、足りなければ他の歌で9枚にする
      const others = [
        ...shuffle(selected.filter((q) => q !== poem)),
        ...shuffle(poems.filter((q) => !selected.includes(q))),
      ].slice(0, 8)
      return { poem, board: shuffle([poem, ...others]) }
    })
  })
  const [index, setIndex] = useState(-1) // -1 は開始前
  const [subtitle, setSubtitle] = useState(false)
  const [shown, setShown] = useState(0)
  const [wrong, setWrong] = useState(null)
  const [notice, setNotice] = useState('')
  const [meta, setMeta] = useState(null)
  const [audioError, setAudioError] = useState('')
  const [player] = useState(() => new Audio())
  const mistakes = useRef([])
  const timer = useRef(null)
  const playbackTimer = useRef(null)
  const playbackId = useRef(0)
  const current = deck[index]

  useEffect(() => {
    let active = true
    fetch('./audio/meta.json')
      .then((response) => {
        if (!response.ok) throw new Error(`Audio metadata request failed: ${response.status}`)
        return response.json()
      })
      .then((audioMeta) => {
        if (!audioMeta?.ext || !audioMeta?.credit) throw new Error('Invalid audio metadata')
        if (active) setMeta(audioMeta)
      })
      .catch(() => {
        if (active) setAudioError('VOICEVOX音声の情報を読み込めませんでした。ページを再読み込みしてください。')
      })
    return () => { active = false }
  }, [])

  const stop = () => {
    playbackId.current++
    clearTimeout(playbackTimer.current)
    player.onended = null
    player.onerror = null
    player.pause()
  }

  useEffect(() => () => {
    clearTimeout(timer.current)
    stop()
  }, [])

  useEffect(() => {
    if (!subtitle || !current ||
      shown >= readingText(current.poem, settings.readingShimo, settings.readingRepeat).length) return
    const t = setTimeout(() => setShown((n) => n + 1), 300 / settings.speechRate)
    return () => clearTimeout(t)
  }, [subtitle, current, shown, settings.speechRate, settings.readingShimo, settings.readingRepeat])

  const speakRecorded = (poem, phrases) => {
    const id = playbackId.current
    let index = 0
    const playNext = () => {
      if (id !== playbackId.current || index >= phrases.length) return
      player.src = `./audio/${phrases[index].part}/${String(poem.id).padStart(3, '0')}.${meta.ext}`
      player.defaultPlaybackRate = player.playbackRate = settings.speechRate
      player.onended = () => {
        index++
        if (index < phrases.length) playbackTimer.current = setTimeout(playNext, REPEAT_GAP_MS)
        else {
          player.onended = null
          player.onerror = null
        }
      }
      const fallback = () => {
        if (id !== playbackId.current) return
        stop()
        setNotice('VOICEVOX音声を再生できませんでした。ページを再読み込みしてください。')
      }
      player.onerror = fallback
      player.play().catch((e) => {
        if (e.name !== 'AbortError') fallback()
      })
    }
    playNext()
  }

  const speak = (poem) => {
    stop()
    setNotice('')
    const phrases = readingParts(poem, settings.readingShimo, settings.readingRepeat)
    if (meta?.separatePhrases) {
      speakRecorded(poem, phrases)
    } else if (meta && settings.readingShimo && settings.readingRepeat === 1) {
      player.src = `./audio/${String(poem.id).padStart(3, '0')}.${meta.ext}`
      player.defaultPlaybackRate = player.playbackRate = settings.speechRate
      player.onerror = () => setNotice('VOICEVOX音声を再生できませんでした。ページを再読み込みしてください。')
      player.play().catch((e) => {
        if (e.name !== 'AbortError') setNotice('VOICEVOX音声を再生できませんでした。ページを再読み込みしてください。')
      })
    } else if (!meta) {
      setNotice(audioError || 'VOICEVOX音声を読み込み中です。')
    } else {
      setNotice('この設定のVOICEVOX音声がありません。音声データを更新してください。')
    }
  }

  const open = (i) => {
    setIndex(i)
    setShown(0)
    setWrong(null)
    if (!subtitle) speak(deck[i].poem)
  }

  const pick = (q) => {
    const { poem } = current
    if (wrong) return
    if (q !== poem) {
      if (!mistakes.current.includes(poem.id)) mistakes.current.push(poem.id)
      setWrong(q.id)
      timer.current = setTimeout(() => setWrong(null), 1500)
      return
    }
    recordAnswer(poem.id, !mistakes.current.includes(poem.id)).catch(() => {})
    if (index + 1 < deck.length) return open(index + 1)
    stop()
    onFinish({ total: deck.length, mistakes: [...mistakes.current] })
  }

  if (!deck.length) return <p>歌が選ばれていません。ホームで歌にチェックを入れてください。</p>

  return (
    <>
      <h1 className="text-2xl">実践読み上げ {current && `${index + 1}／${deck.length}`}</h1>
      <div className="my-3 space-y-2">
        <label className="block">
          読み上げ速度：{settings.speechRate.toFixed(1)}倍
          <input type="range" min="0.5" max="2" step="0.1" className="block w-full accent-tatami"
            value={settings.speechRate} onChange={(e) => onChange({ speechRate: Number(e.target.value) })} />
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={settings.readingShimo}
            onChange={(e) => onChange({ readingShimo: e.target.checked })} />
          下の句も読む
        </label>
        <label className="block">
          上の句のリピート（間隔1.5秒）：
          <select className="ml-2 border border-tatami bg-card p-1" value={settings.readingRepeat}
            onChange={(e) => onChange({ readingRepeat: Number(e.target.value) })}>
            <option value="1">なし（合計1回）</option>
            <option value="2">1回（合計2回）</option>
            <option value="3">2回（合計3回）</option>
            <option value="4">3回（合計4回）</option>
          </select>
        </label>
        <label className="flex gap-2">
          <input type="checkbox" checked={subtitle}
            onChange={(e) => {
              setSubtitle(e.target.checked)
              if (e.target.checked) stop()
              else if (current) speak(current.poem)
            }} />
          字幕モード（音を出さない）
        </label>
        {!meta && !audioError && <p className="text-sm">VOICEVOX音声を読み込み中…</p>}
        {audioError && <p role="alert" className="text-fuchi">{audioError}</p>}
        {meta && <p className="text-sm">
          音声: {meta.credit}
        </p>}
        {notice && <p role="alert" className="text-fuchi">{notice}</p>}
      </div>
      {!current ? (
        <button className="bg-tatami px-6 py-3 text-washi" disabled={!meta}
          onClick={() => open(0)}>読み上げを始める</button>
      ) : (
        <>
          <p className={`min-h-16 text-xl ${settings.verticalWriting && subtitle ? 'reading-vertical-subtitle-area' : ''}`}>
            {subtitle
              ? <VerseText
                text={readingText(current.poem, settings.readingShimo, settings.readingRepeat).slice(0, shown)}
                vertical={settings.verticalWriting}
                className="reading-vertical-subtitle"
              />
              : '読み上げを聞いて札を取ってください'}
          </p>
          {!subtitle && <button className="mb-2 underline" onClick={() => speak(current.poem)}>もう一度読む</button>}
          <p role="status" className="h-7 font-bold text-fuchi">{wrong && 'お手つき！'}</p>
          <div className={`grid grid-cols-3 gap-2 ${wrong ? 'shake' : ''}`}>
            {current.board.map((q) => (
              <button key={`${index}-${q.id}`} disabled={!!wrong} onClick={() => pick(q)}
                className={`min-h-32 border-4 bg-card p-1 text-base ${wrong === q.id ? 'border-fuchi text-fuchi' : 'border-tatami'} ${
                  settings.verticalWriting ? 'reading-vertical-card vertical-answer-card' : ''
                }`}>
                <VerseText text={shimo(q, settings.script === 'kana')}
                  parts={verseParts(q, 'shimo', settings.script === 'kana')}
                  vertical={settings.verticalWriting} />
              </button>
            ))}
          </div>
        </>
      )}
    </>
  )
}
