import { useEffect, useRef, useState } from 'react'
import { poems, SHEET_IDS } from '../data/poems.js'
import { accuracy, emptyProgress, getAllProgress } from '../lib/storage.js'
import { verseParts } from '../lib/quiz.js'
import VerseText from '../components/VerseText.jsx'

const STATUS = [
  ['未学習', 'bg-gray-300 text-black'],
  ['学習中', 'bg-yellow-300 text-black'],
  ['マスター', 'bg-green-700 text-white'],
]

export default function Map({ settings }) {
  const [progress, setProgress] = useState(null)
  const [open, setOpen] = useState(null)
  const [error, setError] = useState('')
  const dialog = useRef(null)

  useEffect(() => {
    getAllProgress()
      .then((all) => setProgress(Object.fromEntries(all.map((p) => [p.poem_id, p]))))
      .catch(() => setError('学習データを読み込めませんでした。'))
  }, [])
  useEffect(() => { if (open && !dialog.current.open) dialog.current.showModal() }, [open])

  if (error) return <p role="alert">{error}</p>
  if (!progress) return <p>読み込み中…</p>
  const of = (id) => progress[id] ?? emptyProgress(id)
  const kana = settings.script === 'kana'
  const rate = open && accuracy(of(open.id))
  const selected = new Set(settings.selectedIds ?? SHEET_IDS)

  return (
    <>
      <h1 className="mb-3 text-2xl">百人一首マップ</h1>
      <ul className="mb-3 flex gap-3">
        {STATUS.map(([label, color], i) => (
          <li key={label} className={`px-2 ${color}`}>{label} {poems.filter((p) => of(p.id).status === i).length}</li>
        ))}
        <li className="border-2 border-fuchi px-2 font-bold">
          選択中 {poems.filter((p) => selected.has(p.id)).length}
        </li>
      </ul>
      <div className="grid grid-cols-10 gap-1">
        {poems.map((p) => (
          <button key={p.id} onClick={() => setOpen(p)}
            aria-label={`${p.id}番 ${STATUS[of(p.id).status][0]}${selected.has(p.id) ? '、選択中' : ''}`}
            aria-pressed={selected.has(p.id)}
            className={`aspect-square text-sm ${STATUS[of(p.id).status][1]} ${
              selected.has(p.id) ? 'map-cell-selected font-bold' : ''
            }`}>
            {p.id}
          </button>
        ))}
      </div>
      {open && (
        <dialog ref={dialog} onClose={() => setOpen(null)}
          onClick={(e) => { if (e.target === e.currentTarget) dialog.current.close() }}
          className="m-auto w-[min(90vw,32rem)] border-4 border-tatami bg-washi p-4 text-sumi backdrop:bg-black/50">
          <h2 className="text-lg">{open.id}番　{open.author}</h2>
          {settings.verticalWriting ? (
            <div className="map-vertical-verse">
              <VerseText
                text={kana ? open.kami_kana : open.kami_full}
                parts={verseParts(open, 'kami', kana)}
                vertical
                className="map-vertical-text"
              />
              <VerseText
                text={kana ? open.shimo_kana : open.shimo_full}
                parts={verseParts(open, 'shimo', kana)}
                vertical
                className="map-vertical-text map-verse-shimo"
              />
            </div>
          ) : (
            <p className="my-2">{kana ? open.kami_kana : open.kami_full}<br />{kana ? open.shimo_kana : open.shimo_full}</p>
          )}
          <p>語呂：{open.goro || '未登録'}</p>
          <p className="my-2">{open.story}</p>
          <p>正答率：{rate === null ? 'まだ出題されていません' : `${Math.round(rate * 100)}%（${of(open.id).attempt_count}回中）`}</p>
          <button className="mt-3 underline" onClick={() => dialog.current.close()}>閉じる</button>
        </dialog>
      )}
    </>
  )
}
