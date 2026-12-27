// VOICEVOX を起動した状態で実行する
//   npm run voices          … 声と番号の一覧
//   npm run audio -- <番号>  … 100首分を public/audio/kami/ と shimo/ に作る
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'

const HOST = process.env.VOICEVOX_URL ?? 'http://127.0.0.1:50021'
const OUT = 'public/audio'

async function call(path, options) {
  const res = await fetch(HOST + path, options).catch(() => {
    throw new Error('VOICEVOX に接続できません。アプリを起動してから、もう一度実行してください。')
  })
  if (!res.ok) throw new Error(`VOICEVOX のエラー: ${res.status} ${path}`)
  return res
}

async function main() {
  const speakers = await (await call('/speakers')).json()
  const styles = speakers.flatMap((s) => s.styles.map((t) => ({ id: t.id, name: s.name, style: t.name })))
  const arg = process.argv[2]
  if (arg === 'list') return console.log(styles.map((t) => `${t.id}\t${t.name}（${t.style}）`).join('\n'))
  const voice = styles.find((t) => String(t.id) === arg)
  if (!voice) throw new Error('声の番号を指定してください（一覧は npm run voices）')

  // afconvert（macOS標準）があれば m4a にして小さくする。なければ wav のまま
  let ext = 'm4a'
  try { execFileSync('which', ['afconvert']) } catch { ext = 'wav' }

  mkdirSync(`${OUT}/kami`, { recursive: true })
  mkdirSync(`${OUT}/shimo`, { recursive: true })
  const yomi = JSON.parse(readFileSync('src/data/yomi.json'))
  for (const [id, text] of Object.entries(yomi)) {
    const [kami, shimo] = text.split('、')
    if (!kami?.trim() || !shimo?.trim()) throw new Error(`${id}番の上の句・下の句を分けられません。`)
    for (const [part, phrase] of [['kami', kami], ['shimo', shimo]]) {
      const query = await (await call(`/audio_query?speaker=${voice.id}&text=${encodeURIComponent(phrase.trim())}`, { method: 'POST' })).json()
      query.speedScale = 0.85 // かるたらしく少しゆっくり
      query.prePhonemeLength = 0.3
      const audio = await call(`/synthesis?speaker=${voice.id}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(query),
      })
      const base = `${OUT}/${part}/${id.padStart(3, '0')}`
      writeFileSync(`${base}.wav`, Buffer.from(await audio.arrayBuffer()))
      if (ext === 'm4a') {
        execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', `${base}.wav`, `${base}.m4a`])
        unlinkSync(`${base}.wav`)
      }
    }
    process.stdout.write(`\r${id}/100`)
  }
  writeFileSync(`${OUT}/meta.json`, JSON.stringify({
    ext, credit: `VOICEVOX:${voice.name}`, separatePhrases: true,
  }))
  console.log(`\n完了しました（VOICEVOX:${voice.name}）`)
}

main().catch((e) => { console.error(e.message); process.exit(1) })
