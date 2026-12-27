import { poems } from '../data/poems.js'

export function Result({ session, kana, onReview }) {
  if (!session) return <p>まだ結果がありません。ホームからモードを選んでください。</p>
  const { total, mistakes } = session
  const missed = poems.filter((p) => mistakes.includes(p.id))
  return (
    <>
      <h1 className="mb-4 text-2xl">リザルト</h1>
      <p className="text-3xl text-tatami">正答率 {Math.round(((total - mistakes.length) / total) * 100)}%</p>
      <p>{total}首中 {total - mistakes.length}首正解</p>
      {session.avgMs != null && <p>平均反応速度 {session.avgMs}ミリ秒</p>}
      {missed.length === 0 ? (
        <p className="mt-4">間違えた歌はありません。</p>
      ) : (
        <>
          <button className="my-4 bg-fuchi px-4 py-3 text-washi" onClick={onReview}>間違えた札だけ即復習</button>
          <h2 className="text-xl">間違えた歌</h2>
          <ul className="divide-y divide-tatami/30">
            {missed.map((p) => (
              <li key={p.id} className="py-2">
                <span className="block">{kana ? p.kami_kana : p.kami_full}</span>
                <span className="block">{kana ? p.shimo_kana : p.shimo_full}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
