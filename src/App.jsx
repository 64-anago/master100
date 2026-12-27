import { useEffect, useState } from 'react'
import Home from './screens/Home.jsx'
import { Result } from './screens/Others.jsx'
import Flashcard from './screens/Flashcard.jsx'
import Speed from './screens/Speed.jsx'
import Oyama from './screens/Oyama.jsx'
import Reading from './screens/Reading.jsx'
import Map from './screens/Map.jsx'
import Settings from './screens/Settings.jsx'
import { loadSettings, saveSettings } from './lib/storage.js'
import { SCREENS } from './screens/list.js'

// URLのハッシュで画面を切り替える（ブラウザの「戻る」が効く）
const current = () => {
  const name = location.hash.slice(1)
  return name in SCREENS ? name : 'home'
}

export default function App() {
  const [screen, setScreen] = useState(current)
  const [settings, setSettings] = useState(loadSettings)
  const [session, setSession] = useState(null) // { total, mistakes: number[] }

  const [review, setReview] = useState(null) // 即復習する歌番号。null は選択中の歌

  useEffect(() => {
    if (screen === 'home') setReview(null)
  }, [screen])

  useEffect(() => {
    const onChange = () => setScreen(current())
    addEventListener('hashchange', onChange)
    return () => removeEventListener('hashchange', onChange)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme
  }, [settings.theme])

  const go = (name) => { location.hash = name }
  const changeSettings = (patch) => setSettings(saveSettings(patch))

  const finish = (r) => { setSession(r); go('result') }

  let body
  if (screen === 'home') body = <Home go={go} settings={settings} onChange={changeSettings} onReview={(ids) => { setReview(ids); go('flashcard') }} />
  else if (screen === 'settings') body = <Settings settings={settings} onChange={changeSettings} onImported={() => setSettings(loadSettings())} />
  else if (screen === 'result') body = <Result session={session} kana={settings.script === 'kana'} onReview={() => { setReview(session.mistakes); go('flashcard') }} />
  else if (screen === 'flashcard') body = <Flashcard settings={settings} ids={review} onFinish={finish} />
  else if (screen === 'speed') body = <Speed settings={settings} onFinish={finish} />
  else if (screen === 'oyamafuda') body = <Oyama settings={settings} onFinish={finish} />
  else if (screen === 'reading') body = <Reading settings={settings} onChange={changeSettings} onFinish={finish} />
  else body = <Map settings={settings} />

  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
      <button className="float-right underline" onClick={() => changeSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}>
        {settings.theme === 'dark' ? 'ライトにする' : 'ダークにする'}
      </button>
      <label className="float-right mr-4 flex cursor-pointer items-center gap-1">
        <input type="checkbox" checked={settings.verticalWriting}
          onChange={(e) => changeSettings({ verticalWriting: e.target.checked })} />
        縦書き
      </label>
      <button className="float-right mr-4 underline" onClick={() => changeSettings({ script: settings.script === 'kana' ? 'kanji' : 'kana' })}>
        {settings.script === 'kana' ? '漢字で表示' : 'ひらがなで表示'}
      </button>
      {screen !== 'home' && (
        <button className="mb-4 underline" onClick={() => go('home')}>ホームへ戻る</button>
      )}
      {body}
    </main>
  )
}
