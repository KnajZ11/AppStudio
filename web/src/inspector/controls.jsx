import { bgHex, fgHex, isHex } from '../theme';

export function Segmented({ options, value, onChange }) {
  return (
    <div className="seg seg-block" role="group">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className={value === opt.value ? 'is-active' : ''}
          title={opt.title || opt.label}
          aria-label={opt.title || opt.label}
          aria-pressed={value === opt.value}
          onClick={() => onChange(opt.value)}
        >
          {opt.icon || null}
          {opt.label ? <span>{opt.label}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function ColorRow({ label, value, tokens, kind, theme, onChange, onSnapshot }) {
  const resolved = kind === 'bg' ? bgHex(value, theme) : fgHex(value, theme);
  const pickerValue = resolved || (kind === 'bg' ? theme.bg : theme.text);
  const isCustom = isHex(value);
  return (
    <div className="style-row">
      <div className="style-label">{label}</div>
      <div className="swatch-row">
        {tokens.map((token) => {
          const preview = kind === 'bg' ? bgHex(token.value, theme) : fgHex(token.value, theme);
          const active = value === token.value;
          return (
            <button
              key={token.value}
              type="button"
              className={`swatch${active ? ' is-active' : ''}`}
              style={{ background: preview || '#ffffff' }}
              title={token.label}
              aria-label={`${label}: ${token.label}`}
              aria-pressed={active}
              onClick={() => onChange(token.value)}
            />
          );
        })}
        <label
          className={`swatch swatch-custom${isCustom ? ' is-active' : ''}`}
          title="Свой цвет"
        >
          <input
            type="color"
            value={pickerValue}
            aria-label={`${label}: свой цвет`}
            onFocus={() => onSnapshot && onSnapshot()}
            onChange={(event) => onChange(event.target.value)}
          />
        </label>
      </div>
    </div>
  );
}
