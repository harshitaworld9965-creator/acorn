// A row of pill buttons where one (or none) can be picked.
export default function Chips({ options, value, onChange, allowNone = false, label }) {
  return (
    <div className="chips" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          className={`chip ${value === o.id ? 'on' : ''}`}
          onClick={() => onChange(allowNone && value === o.id ? null : o.id)}
        >
          {o.emoji && <span aria-hidden="true">{o.emoji} </span>}
          {o.label}
        </button>
      ))}
    </div>
  )
}
