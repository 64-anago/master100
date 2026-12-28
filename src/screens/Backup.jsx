import { useState } from 'react'
import { exportData, importData } from '../lib/storage.js'

const button = 'border border-tatami bg-card px-3 py-2 disabled:opacity-40'

export default function Backup({ onImported }) {
  const [text, setText] = useState('')
  const [message, setMessage] = useState('')

  const save = async () => {
    const url = URL.createObjectURL(new Blob([await exportData()], { type: 'application/json' }))
    const a = Object.assign(document.createElement('a'), {
      href: url, download: `hyakunin-backup-${new Date().toLocaleDateString('sv')}.json`,
    })
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMessage('ファイルを書き出しました。')
  }
  const copy = async () => {
    const data = await exportData()
    setText(data)
    try {
      await navigator.clipboard.writeText(data)
      setMessage('コピーしました。')
    } catch {
      setMessage('下の欄の文字を選択してコピーしてください。')
    }
  }
  const restore = async () => {
    if (!confirm('今の学習データを、バックアップの内容に置き換えます。よろしいですか？')) return
    try {
      await importData(text)
      onImported()
      setMessage('復元しました。')
    } catch {
      setMessage('復元できませんでした。バックアップの内容を確認してください。今のデータは変わっていません。')
    }
  }

  return (
    <section id="backup" className="mt-6 space-y-3">
      <h2 className="text-xl">バックアップ</h2>
      <div className="flex gap-2">
        <button className={button} onClick={save}>ファイルに保存</button>
        <button className={button} onClick={copy}>コピー</button>
      </div>
      <h2 className="text-xl">復元</h2>
      <input type="file" accept=".json,application/json"
        onChange={async (e) => e.target.files[0] && setText(await e.target.files[0].text())} />
      <textarea rows="4" aria-label="バックアップの内容" placeholder="またはここに貼り付け"
        className="block w-full border border-tatami p-2" value={text} onChange={(e) => setText(e.target.value)} />
      <button className={button} disabled={!text.trim()} onClick={restore}>この内容で復元する</button>
      <p role="status">{message}</p>
    </section>
  )
}
