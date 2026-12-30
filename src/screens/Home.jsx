import { useCallback, useEffect, useState } from 'react'
import { poems, SHEET_IDS } from '../data/poems.js'
import { getAllProgress, isDue, setTag } from '../lib/storage.js'
import { SCREENS } from './list.js'

const chip = 'border border-tatami bg-card px-3 py-1 disabled:opacity-40'
const idsWhere = (test) => poems.filter(test).map((p) => p.id)
const SCREEN_DESCRIPTIONS = {
  flashcard: '上の句と下の句をペアで暗記します',
  speed: '4択で、むすめふさほせなどを早押し練習します',
  oyamafuda: '札を1文字ずつ表示し、紛らわしい札から選びます',
  reading: '読み上げや字幕で練習し、札を実践的に取ります',
  map: '100首の学習状況と選択中の歌を一覧表示します',
  settings: '表示設定、バックアップ、データの復元を行います',
}

export default function Home({ go, settings, onChange, onReview, menu }) {
  const kana = settings.script === 'kana'
  const [progress, setProgress] = useState(null) // Map<歌番号, UserProgress>
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [showSelectedOnly, setShowSelectedOnly] = useState(false)

  const reload = useCallback(
    () => getAllProgress()
      .then((all) => setProgress(new Map(all.map((p) => [p.poem_id, p]))))
      .catch(() => setError('学習データを読み込めませんでした。ページを再読み込みしてください。')),
    [],
  )
  useEffect(() => { reload() }, [reload])

  const selected = new Set(settings.selectedIds ?? SHEET_IDS)
  const picked = idsWhere((p) => selected.has(p.id))
  const matchesSelection = (ids) => ids.length === selected.size && ids.every((id) => selected.has(id))
  const select = (ids) => onChange({ selectedIds: [...ids] })
  const toggle = (id) => {
    const next = new Set(selected)
    if (!next.delete(id)) next.add(id)
    select(next)
  }

  const tagsOf = (id) => progress?.get(id)?.custom_tags ?? []
  const tags = [...new Set(poems.flatMap((p) => tagsOf(p.id)))].sort()

  const editTag = async (ids, tag, add) => {
    try {
      await setTag(ids, tag, add)
      await reload()
      setError('')
    } catch {
      setError('タグを保存できませんでした。もう一度お試しください。')
    }
  }
  const addTag = async () => {
    const tag = name.trim()
    if (!tag || !picked.length) return
    await editTag(picked, tag, true)
    setName('')
  }

  const due = idsWhere((p) => progress?.has(p.id) && isDue(progress.get(p.id)))

  const presets = [
    ['プリントの歌', SHEET_IDS],
    ['むすめふさほせ', idsWhere((p) => p.group.includes('むすめふさほせ'))],
    ['一字決まり', idsWhere((p) => p.kimariji_len === 1)],
    ['大山札', idsWhere((p) => p.kimariji_len === 6)],
    ['未マスターのみ', progress ? idsWhere((p) => progress.get(p.id)?.status !== 2) : []],
    ['全選択', idsWhere(() => true)],
  ]

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <h1 className="whitespace-nowrap text-2xl font-bold text-tatami sm:text-3xl">百人一首マスター</h1>
        {menu}
      </div>
      {due.length > 0 && (
        <button className="mt-4 flex w-full items-center justify-between bg-fuchi px-4 py-3 text-washi" onClick={() => onReview(due)}>
          今日の復習を始める
          <span className="rounded-full bg-washi px-3 text-fuchi">{due.length}首</span>
        </button>
      )}
      <nav className="my-6 grid grid-cols-2 gap-3">
        {['flashcard', 'speed', 'oyamafuda', 'reading', 'map'].map((k, i) => (
          <div key={k} className={`screen-tooltip-wrap ${k === 'map' ? 'col-span-2' : i % 2 ? 'tip-end' : 'tip-start'}`}>
            <button onClick={() => go(k)}
              aria-label={`${SCREENS[k]}: ${SCREEN_DESCRIPTIONS[k]}`}
              className="w-full border-4 border-tatami bg-card p-4 text-lg">
              {SCREENS[k]}
            </button>
            <span className="screen-tooltip" role="tooltip">{SCREEN_DESCRIPTIONS[k]}</span>
          </div>
        ))}
      </nav>

      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-xl">歌を選ぶ（{picked.length}／{poems.length}首）</h2>
        <button
          className={showSelectedOnly ? 'border-2 border-fuchi bg-fuchi px-2 py-1 text-washi' : 'border-2 border-tatami bg-card px-2 py-1'}
          aria-pressed={showSelectedOnly}
          onClick={() => setShowSelectedOnly((visible) => !visible)}
        >
          {showSelectedOnly ? 'すべて表示' : 'チェックした歌だけ'}
        </button>
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        {presets.map(([label, ids]) => (
          <button key={label}
            className={`border-2 px-3 py-1 disabled:opacity-40 ${
              matchesSelection(ids)
                ? 'border-fuchi bg-fuchi/10 font-bold text-fuchi'
                : 'border-tatami bg-card'
            }`}
            aria-pressed={matchesSelection(ids)}
            disabled={!ids.length} onClick={() => select(ids)}>
            {label}（{ids.length}）
          </button>
        ))}
        <button
          className={`border-2 px-3 py-1 ${
            selected.size === 0
              ? 'border-fuchi bg-fuchi/10 font-bold text-fuchi'
              : 'border-tatami bg-card'
          }`}
          aria-pressed={selected.size === 0}
          onClick={() => select([])}
        >
          全解除
        </button>
      </div>

      <section className="mb-4 border-y border-tatami/30 py-3">
        <div className="flex gap-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="タグ名（例：テスト範囲）"
            aria-label="タグ名" className="min-w-0 flex-1 border border-tatami px-2 py-1" />
          <button className={chip} disabled={!name.trim() || !picked.length} onClick={addTag}>
            選択中の歌に付ける
          </button>
        </div>
        {tags.map((tag) => {
          const tagged = idsWhere((p) => tagsOf(p.id).includes(tag))
          return (
            <div key={tag} className="mt-2 flex flex-wrap items-center gap-3">
              <button className={chip} onClick={() => select(tagged)}>{tag}（{tagged.length}）を選ぶ</button>
              <button className="underline disabled:opacity-40" disabled={!tagged.some((id) => selected.has(id))}
                onClick={() => editTag(picked, tag, false)}>選択中の歌から外す</button>
              <button className="underline" onClick={() => confirm(`タグ「${tag}」を削除しますか？`) && editTag(tagged, tag, false)}>削除</button>
            </div>
          )
        })}
        {error && <p role="alert" className="mt-2 text-fuchi">{error}</p>}
      </section>

      <ul className="divide-y divide-tatami/30">
        {poems.filter((p) => !showSelectedOnly || selected.has(p.id)).map((p) => (
          <li key={p.id}>
            <label className={`flex cursor-pointer items-baseline gap-3 border-l-4 px-2 py-2 ${
              selected.has(p.id)
                ? 'border-fuchi bg-fuchi/10 font-bold'
                : 'border-transparent'
            }`}>
              <input type="checkbox" className="accent-tatami" checked={selected.has(p.id)} onChange={() => toggle(p.id)} />
              <span className="w-8 text-right text-fuchi">{p.id}</span>
              <span className="flex-1">
                <span className="block">{kana ? p.kami_kana : p.kami_full}</span>
                <span className="block">{kana ? p.shimo_kana : p.shimo_full}</span>
                {tagsOf(p.id).length > 0 && <span className="text-sm text-tatami">{tagsOf(p.id).join('、')}</span>}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </>
  )
}
