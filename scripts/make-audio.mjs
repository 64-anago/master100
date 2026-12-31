// VOICEVOX を起動した状態で実行する
//   npm run voices          … 声と番号の一覧
//   npm run audio -- <番号>  … その声で100首分を public/audio/voice-<番号>/ に作り、voices.json に加える
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'

const HOST = process.env.VOICEVOX_URL ?? 'http://127.0.0.1:50021'
const AUDIO = 'public/audio'
const LIST = `${AUDIO}/voices.json`

async function call(path, options) {
  const res = await fetch(HOST + path, options).catch(() => {
    throw new Error('VOICEVOX に接続できません。アプリを起動してから、もう一度実行してください。')
  })
  if (!res.ok) throw new Error(`VOICEVOX のエラー: ${res.status} ${path}`)
  return res
}

// 既存の一覧。以前の1声の形式（meta.json）があれば、それも一覧に含める
function readVoices() {
  if (existsSync(LIST)) return JSON.parse(readFileSync(LIST, 'utf8')).voices
  if (existsSync(`${AUDIO}/meta.json`)) {
    const old = JSON.parse(readFileSync(`${AUDIO}/meta.json`, 'utf8'))
    return [{ dir: '', name: old.credit.replace('VOICEVOX:', ''), credit: old.credit, ext: old.ext, separatePhrases: true }]
  }
  return []
}

// 以前の形式（public/audio 直下の kami/ shimo/ meta.json と 001.m4a など）を、
// 声のフォルダ（voice-legacy/）へ一度だけ移し、一覧の dir も書き換える
function moveLegacyIntoFolder() {
  if (!existsSync(`${AUDIO}/meta.json`)) return
  const dest = `${AUDIO}/voice-legacy`
  mkdirSync(dest, { recursive: true })
  const voices = readVoices().map((v) => (v.dir === '' ? { ...v, dir: 'voice-legacy' } : v))
  for (const name of readdirSync(AUDIO)) {
    const isLegacy = ['kami', 'shimo', 'meta.json'].includes(name) || /^\d{3}\.(m4a|wav)$/.test(name)
    if (isLegacy) renameSync(`${AUDIO}/${name}`, `${dest}/${name}`)
  }
  writeFileSync(LIST, JSON.stringify({ voices }, null, 1))
  console.log('以前の音声を public/audio/voice-legacy/ に移しました。')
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

  moveLegacyIntoFolder()
  const dir = `voice-${voice.id}`
  const OUT = `${AUDIO}/${dir}`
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
  // 一覧は最後に書く（途中で失敗した声は一覧に出ない）。同じ声は作り直すと置き換わる
  const entry = { dir, name: `${voice.name}（${voice.style}）`, credit: `VOICEVOX:${voice.name}`, ext, separatePhrases: true }
  const voices = [...readVoices().filter((v) => v.dir !== dir), entry]
  writeFileSync(LIST, JSON.stringify({ voices }, null, 1))
  console.log(`\n完了しました（${entry.name}）`)
}

main().catch((e) => { console.error(e.message); process.exit(1) })
