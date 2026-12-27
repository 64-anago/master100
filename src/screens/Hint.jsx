import { useEffect, useRef, useState } from 'react'
import { getProgress, saveProgress } from '../lib/storage.js'

export default function Hint({ poem, onClose }) {
  const ref = useRef(null)
  const [memo, setMemo] = useState(null) // null は読み込み中
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!ref.current.open) ref.current.showModal()
    getProgress(poem.id)
      .then((p) => setMemo(p.user_memo))
      .catch(() => setMessage('メモを読み込めませんでした。'))
  }, [poem.id])

  const save = async () => {
    try {
      await saveProgress(poem.id, { user_memo: memo })
      setMessage('保存しました')
    } catch {
      setMessage('保存できませんでした。もう一度お試しください。')
    }
  }

  return (
    <dialog ref={ref} onClose={onClose}
      className="m-auto w-[min(90vw,32rem)] border-4 border-tatami bg-washi p-4 text-sumi backdrop:bg-black/50">
      <h2 className="text-lg text-tatami">情景・現代語訳</h2>
      <p className="mb-3 whitespace-pre-wrap">{poem.story || 'まだ登録されていません。'}</p>
      <h2 className="text-lg text-tatami">語呂合わせ</h2>
      <p className="mb-3 whitespace-pre-wrap">{poem.goro || 'まだ登録されていません。'}</p>
      <label className="block">
        自分のメモ
        <textarea rows="4" className="mt-1 block w-full border border-tatami p-2" disabled={memo === null}
          value={memo ?? ''} onChange={(e) => { setMemo(e.target.value); setMessage('') }} />
      </label>
      <div className="mt-3 flex items-center gap-4">
        <button className="bg-tatami px-4 py-2 text-washi" disabled={memo === null} onClick={save}>メモを保存</button>
        <button className="underline" onClick={() => ref.current.close()}>閉じる</button>
        <span role="status">{message}</span>
      </div>
    </dialog>
  )
}
