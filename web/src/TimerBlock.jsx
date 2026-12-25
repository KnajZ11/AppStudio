import { useEffect, useState } from 'react';

function parseDeadline(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function partsFrom(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

function resolveTarget(target, app) {
  if (!target) return null;
  if (target.kind === 'url' && target.url) return { kind: 'url', url: target.url };
  if (target.kind === 'page' && app.pages.some((page) => page.id === target.pageId)) {
    return { kind: 'page', pageId: target.pageId };
  }
  return null;
}

export default function TimerBlock({ block, app, mode, onNavigate }) {
  const props = block.props || {};
  const target = parseDeadline(props.deadline);
  const [now, setNow] = useState(() => Date.now());
  const edit = mode !== 'view';

  useEffect(() => {
    if (edit || !target) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [edit, target]);

  const remaining = target ? target.getTime() - (edit ? Date.now() : now) : 0;
  const ended = !target || remaining <= 0;
  const parts = partsFrom(remaining);
  const link = resolveTarget(props.buttonTarget, app);
  const showButton = Boolean(props.buttonLabel && props.buttonLabel.trim()) && (edit || Boolean(link));

  const cells = [
    { value: parts.days, label: 'дней' },
    { value: String(parts.hours).padStart(2, '0'), label: 'часов' },
    { value: String(parts.minutes).padStart(2, '0'), label: 'минут' },
    { value: String(parts.seconds).padStart(2, '0'), label: 'секунд' },
  ];

  return (
    <div className="blk-inner">
      {props.title ? <h2 className="section-title">{props.title}</h2> : null}
      {props.subtitle ? <p className="timer-lead">{props.subtitle}</p> : null}
      {!target ? (
        <div className="timer-empty">{edit ? 'Укажите дату окончания в свойствах блока.' : (props.endedText || 'Время вышло')}</div>
      ) : ended ? (
        <div className="timer-ended">{props.endedText || 'Время вышло'}</div>
      ) : (
        <div className="timer-grid" role="timer" aria-live="off">
          {cells.map((cell) => (
            <div className="timer-cell" key={cell.label}>
              <strong>{cell.value}</strong>
              <span>{cell.label}</span>
            </div>
          ))}
        </div>
      )}
      {showButton ? (
        link && link.kind === 'url' ? (
          <a className="site-btn timer-btn" href={link.url} target="_blank" rel="noopener noreferrer">
            {props.buttonLabel}
          </a>
        ) : link && link.kind === 'page' ? (
          <button type="button" className="site-btn timer-btn" onClick={() => onNavigate && onNavigate(link.pageId)}>
            {props.buttonLabel}
          </button>
        ) : (
          <span className="site-btn is-inert timer-btn">{props.buttonLabel}</span>
        )
      ) : null}
    </div>
  );
}
