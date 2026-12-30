import { useEffect, useRef, useState } from 'react'

// 右上の機能メニュー（表示切替・設定・バックアップ）
export default function Menu({ settings, onChange, go }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const dark = settings.theme === 'dark'
  const kana = settings.script === 'kana'

  useEffect(() => {
    if (!open) return
    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !ref.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  const items = [
    { icon: dark ? '☀️' : '🌙', label: dark ? 'ライトにする' : 'ダークにする',
      run: () => onChange({ theme: dark ? 'light' : 'dark' }) },
    { icon: '縦', label: '縦書き', checked: settings.verticalWriting, keepOpen: true,
      run: () => onChange({ verticalWriting: !settings.verticalWriting }) },
    { icon: '🎲', label: '選択肢を100首から出す', checked: settings.wideChoices, keepOpen: true,
      run: () => onChange({ wideChoices: !settings.wideChoices }) },
    { icon: 'あ', label: kana ? '漢字で表示' : 'ひらがなで表示',
      run: () => onChange({ script: kana ? 'kanji' : 'kana' }) },
    { icon: '⚙️', label: '設定・バックアップ', run: () => go('settings') },
  ]

  const choose = (item) => {
    item.run()
    if (!item.keepOpen) setOpen(false)
  }

  return (
    <div ref={ref} className="menu">
      <button className="menu-trigger shrink-0 whitespace-nowrap" aria-haspopup="menu" aria-expanded={open}
        onClick={() => setOpen(!open)}>
        <span aria-hidden="true">☰</span> メニュー
      </button>
      {open && (
        <div role="menu" className="menu-panel">
          {items.map((item) => (
            <button key={item.label} role={item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
              aria-checked={item.checked} onClick={() => choose(item)}>
              <span className="menu-icon" aria-hidden="true">{item.icon}</span>
              <span className="flex-1 sm:whitespace-nowrap">{item.label}</span>
              {item.checked && <span aria-hidden="true">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
