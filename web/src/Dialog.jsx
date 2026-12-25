import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export default function Dialog({
  title,
  text,
  input,
  children,
  wide = false,
  confirmLabel = 'Готово',
  danger = false,
  busy = false,
  confirmDisabled = false,
  onConfirm,
  onCancel,
}) {
  const inputRef = useRef(null);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, []);

  const onKeyDown = (event) => {
    if (busy) return;
    if (event.key === 'Escape') {
      event.stopPropagation();
      onCancel();
      return;
    }
    if (event.key === 'Enter' && !event.nativeEvent.isComposing && !confirmDisabled) {
      event.preventDefault();
      onConfirm();
    }
  };

  return (
    <div
      className="dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
    >
      <div className={`dialog${wide ? ' dialog-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} onKeyDown={onKeyDown}>
        <div className="dialog-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Закрыть" onClick={onCancel} disabled={busy}>
            <X size={17} />
          </button>
        </div>
        {text ? <p className="dialog-text">{text}</p> : null}
        {input ? (
          <input
            ref={inputRef}
            className="input dialog-input"
            type="text"
            value={input.value}
            onChange={(event) => input.onChange(event.target.value)}
            placeholder={input.placeholder || ''}
            maxLength={input.maxLength || 60}
            disabled={busy}
          />
        ) : null}
        {children || null}
        <div className="dialog-actions">
          <button type="button" className="ui-btn ui-btn-ghost" onClick={onCancel} disabled={busy}>
            Отмена
          </button>
          <button
            type="button"
            className={`ui-btn ${danger ? 'ui-btn-danger' : 'ui-btn-primary'}`}
            onClick={onConfirm}
            disabled={busy || confirmDisabled}
          >
            {busy ? '…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
