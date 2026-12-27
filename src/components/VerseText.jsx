export default function VerseText({ text, parts, vertical, className = '' }) {
  if (!vertical) return <span className={className}>{text}</span>

  const columns = (parts ?? text.trim().split(/\s+/)).filter(Boolean)
  return (
    <span className={`verse-vertical ${className}`}>
      {columns.map((part, index) => (
        <span className="verse-vertical-part" key={`${index}-${part}`}>{part}</span>
      ))}
    </span>
  )
}
