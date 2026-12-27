import Backup from './Backup.jsx'

export default function Settings({ settings, onChange, onImported }) {
  return (
    <>
      <h1 className="mb-4 text-2xl">設定・バックアップ</h1>
      <label className="block">
        読み上げ速度：{settings.speechRate.toFixed(1)}倍
        <input type="range" min="0.5" max="2" step="0.1" className="block w-full accent-tatami"
          value={settings.speechRate} onChange={(e) => onChange({ speechRate: Number(e.target.value) })} />
      </label>
      <Backup onImported={onImported} />
    </>
  )
}
