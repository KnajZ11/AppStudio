import { useState } from 'react';
import { RotateCcw } from 'lucide-react';

function readStore(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (err) {
    console.warn('localStorage чтение:', err.message);
    return fallback;
  }
}

function writeStore(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('localStorage запись:', err.message);
  }
}

function saveLead(key, app, record) {
  const list = readStore(key, []);
  list.unshift({ ...record, app: app?.name || '', at: new Date().toISOString() });
  writeStore(key, list.slice(0, 100));
}

function parsePrice(value) {
  const number = Number(String(value || '').replace(',', '.').replace(/[^\d.]/g, ''));
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function formatNumber(value) {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace('.', ',');
}

function resolveTarget(target, app) {
  if (!target) return null;
  if (target.kind === 'url' && target.url) return { kind: 'url', url: target.url };
  if (target.kind === 'page' && app.pages.some((page) => page.id === target.pageId)) return { kind: 'page', pageId: target.pageId };
  return null;
}

function FollowLink({ label, target, app, mode, onNavigate }) {
  if (!label || !label.trim()) return null;
  const link = resolveTarget(target, app);
  if (mode === 'view' && link) {
    return link.kind === 'url' ? (
      <a className="site-btn tool-follow" href={link.url} target="_blank" rel="noopener noreferrer">{label}</a>
    ) : (
      <button type="button" className="site-btn tool-follow" onClick={() => onNavigate && onNavigate(link.pageId)}>{label}</button>
    );
  }
  return <span className="site-btn is-inert tool-follow">{label}</span>;
}

export function FormBlock({ block, app, mode, onNavigate }) {
  const props = block.props || {};
  const edit = mode !== 'view';
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const submit = (event) => {
    event.preventDefault();
    if (edit) return;
    if (!name.trim() || !phone.trim()) {
      setError('Укажите имя и способ связи.');
      return;
    }
    saveLead('appstudio:leads', app, { kind: 'form', name: name.trim(), phone: phone.trim(), comment: comment.trim() });
    setError('');
    setSent(true);
  };

  return (
    <div className="blk-inner">
      {props.title ? <h2 className="section-title">{props.title}</h2> : null}
      {props.text ? <p className="tool-lead">{props.text}</p> : null}
      {sent ? (
        <div className="tool-success">
          <div className="form-success">{props.successText || 'Заявка сохранена. Спасибо!'}</div>
          <FollowLink label={props.buttonLabel} target={props.buttonTarget} app={app} mode={mode} onNavigate={onNavigate} />
        </div>
      ) : (
        <form className={`lead-form${edit ? ' tool-static' : ''}`} onSubmit={submit}>
          <label className="field">
            <span className="field-label">{props.nameLabel || 'Как вас зовут'}</span>
            <input className="input" value={name} maxLength={80} readOnly={edit} onChange={(event) => setName(event.target.value)} placeholder="Имя" required />
          </label>
          <label className="field">
            <span className="field-label">{props.phoneLabel || 'Телефон или Telegram'}</span>
            <input className="input" value={phone} maxLength={80} readOnly={edit} onChange={(event) => setPhone(event.target.value)} placeholder="+375… или @ник" required />
          </label>
          {props.commentLabel ? (
            <label className="field">
              <span className="field-label">{props.commentLabel}</span>
              <textarea className="input" rows={3} value={comment} maxLength={500} readOnly={edit} onChange={(event) => setComment(event.target.value)} placeholder="Комментарий" />
            </label>
          ) : null}
          <div className="tool-actions">
            <button type="submit" className={`site-btn${edit ? ' is-inert' : ''}`}>{props.buttonLabel || 'Отправить'}</button>
          </div>
          {error ? <div className="tool-error">{error}</div> : null}
        </form>
      )}
    </div>
  );
}

export function BookingBlock({ block, app, mode, onNavigate }) {
  const props = block.props || {};
  const edit = mode !== 'view';
  const services = (props.services || []).filter((item) => String(item || '').trim());
  const [service, setService] = useState(services[0] || '');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const submit = (event) => {
    event.preventDefault();
    if (edit) return;
    if ((services.length > 0 && !service) || !date || !time || !name.trim() || !phone.trim()) {
      setError('Заполните услугу, дату, время, имя и способ связи.');
      return;
    }
    saveLead('appstudio:bookings', app, { kind: 'booking', service, date, time, name: name.trim(), phone: phone.trim() });
    setError('');
    setSent(true);
  };

  return (
    <div className="blk-inner">
      {props.title ? <h2 className="section-title">{props.title}</h2> : null}
      {props.text ? <p className="tool-lead">{props.text}</p> : null}
      {sent ? (
        <div className="tool-success">
          <div className="form-success">{props.successText || 'Заявка на запись сохранена. Спасибо!'}</div>
          <FollowLink label={props.buttonLabel} target={props.buttonTarget} app={app} mode={mode} onNavigate={onNavigate} />
        </div>
      ) : (
        <form className={`booking-form${edit ? ' tool-static' : ''}`} onSubmit={submit}>
          {services.length > 0 ? (
            <label className="field">
              <span className="field-label">Услуга</span>
              <select className="input" value={service} disabled={edit} onChange={(event) => setService(event.target.value)}>
                {services.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
          ) : null}
          <div className="tool-two">
            <label className="field">
              <span className="field-label">Дата</span>
              <input className="input" type="date" value={date} readOnly={edit} onChange={(event) => setDate(event.target.value)} required />
            </label>
            <label className="field">
              <span className="field-label">Время</span>
              <input className="input" type="time" value={time} readOnly={edit} onChange={(event) => setTime(event.target.value)} required />
            </label>
          </div>
          <label className="field">
            <span className="field-label">Как вас зовут</span>
            <input className="input" value={name} maxLength={80} readOnly={edit} onChange={(event) => setName(event.target.value)} placeholder="Имя" required />
          </label>
          <label className="field">
            <span className="field-label">Телефон или Telegram</span>
            <input className="input" value={phone} maxLength={80} readOnly={edit} onChange={(event) => setPhone(event.target.value)} placeholder="+375… или @ник" required />
          </label>
          <div className="tool-actions">
            <button type="submit" className={`site-btn${edit ? ' is-inert' : ''}`}>{props.buttonLabel || 'Записаться'}</button>
          </div>
          {error ? <div className="tool-error">{error}</div> : null}
        </form>
      )}
    </div>
  );
}

export function CalculatorBlock({ block, app, mode, onNavigate }) {
  const props = block.props || {};
  const edit = mode !== 'view';
  const price = parsePrice(props.price);
  const [qty, setQty] = useState(1);
  const quantity = Number.isFinite(qty) && qty > 0 ? qty : 0;
  const total = price * quantity;

  return (
    <div className="blk-inner">
      {props.title ? <h2 className="section-title">{props.title}</h2> : null}
      {props.text ? <p className="tool-lead">{props.text}</p> : null}
      <div className={`calc-card${edit ? ' tool-static' : ''}`}>
        <div className="calc-row">
          <span>{props.priceLabel || 'Цена за единицу'}</span>
          <strong>{formatNumber(price)} {props.currency || 'BYN'}</strong>
        </div>
        <label className="field">
          <span className="field-label">{props.quantityLabel || 'Количество'}</span>
          <input
            className="input"
            type="number"
            min="1"
            step="1"
            value={qty}
            readOnly={edit}
            onChange={(event) => setQty(Math.max(0, Number(event.target.value) || 0))}
          />
        </label>
        <div className="calc-total">
          <span>Итого</span>
          <strong>{formatNumber(total)} {props.currency || 'BYN'}</strong>
        </div>
      </div>
      {props.buttonLabel ? (
        <div className="tool-actions">
          <FollowLink label={props.buttonLabel} target={props.buttonTarget} app={app} mode={mode} onNavigate={onNavigate} />
        </div>
      ) : null}
    </div>
  );
}

export function ChecklistBlock({ block, app, mode }) {
  const props = block.props || {};
  const edit = mode !== 'view';
  const items = (props.items || []).filter((item) => String(item || '').trim());
  const key = `appstudio:checklist:${app?.name || ''}:${block.id}`;
  const [checked, setChecked] = useState(() => (edit ? items.map(() => false) : readStore(key, items.map(() => false))));
  const done = checked.filter(Boolean).length;
  const percent = items.length > 0 ? Math.round((done / items.length) * 100) : 0;

  const toggle = (index) => {
    if (edit) return;
    setChecked((prev) => {
      const next = prev.map((value, i) => (i === index ? !value : value));
      writeStore(key, next);
      return next;
    });
  };
  const reset = () => {
    if (edit) return;
    const next = items.map(() => false);
    setChecked(next);
    writeStore(key, next);
  };

  return (
    <div className="blk-inner">
      {props.title ? <h2 className="section-title">{props.title}</h2> : null}
      {props.text ? <p className="tool-lead">{props.text}</p> : null}
      {items.length === 0 ? <div className="tool-empty">Добавьте пункты в свойствах блока.</div> : (
        <>
          <div className="check-progress">
            <div className="check-bar"><span style={{ width: `${percent}%` }} /></div>
            <span>{done} из {items.length} · {percent}%</span>
          </div>
          <div className="check-list">
            {items.map((item, index) => (
              <label className={`check-item${checked[index] ? ' is-done' : ''}`} key={index}>
                <input type="checkbox" checked={Boolean(checked[index])} readOnly={edit} onChange={() => toggle(index)} />
                <span>{item}</span>
              </label>
            ))}
          </div>
          {!edit ? <button type="button" className="btn-ghost tool-reset" onClick={reset}><RotateCcw size={13} /> Сбросить</button> : null}
        </>
      )}
    </div>
  );
}

export function PollBlock({ block, app, mode }) {
  const props = block.props || {};
  const edit = mode !== 'view';
  const options = (props.options || []).filter((item) => String(item || '').trim());
  const countsKey = `appstudio:poll:${app?.name || ''}:${block.id}`;
  const voteKey = `${countsKey}:voted`;
  const [counts, setCounts] = useState(() => readStore(countsKey, options.map(() => 0)));
  const [voted, setVoted] = useState(() => (edit ? null : readStore(voteKey, null)));
  const totalVotes = counts.reduce((sum, value) => sum + (Number(value) || 0), 0);

  const vote = (index) => {
    if (edit || voted !== null) return;
    const next = options.map((_, i) => (i === index ? 1 : 0));
    setCounts(next);
    setVoted(index);
    writeStore(countsKey, next);
    writeStore(voteKey, index);
  };

  return (
    <div className="blk-inner">
      {props.title ? <h2 className="section-title">{props.title}</h2> : null}
      {props.question ? <div className="poll-question">{props.question}</div> : null}
      <div className="poll-list">
        {options.map((option, index) => {
          const value = Number(counts[index]) || 0;
          const percent = totalVotes > 0 ? Math.round((value / totalVotes) * 100) : 0;
          return (
            <button
              type="button"
              className={`poll-option${voted === index ? ' is-voted' : ''}${edit ? ' tool-static' : ''}`}
              key={index}
              disabled={edit || (voted !== null && voted !== index)}
              onClick={() => vote(index)}
            >
              <span className="poll-option-row">
                <span>{option}</span>
                {voted !== null ? <strong>{percent}% · {value}</strong> : null}
              </span>
              {voted !== null ? <span className="poll-bar"><i style={{ width: `${percent}%` }} /></span> : null}
            </button>
          );
        })}
      </div>
      {props.note ? <div className="tool-note">{props.note}</div> : null}
    </div>
  );
}

export function CounterBlock({ block, app, mode }) {
  const props = block.props || {};
  const edit = mode !== 'view';
  const step = Math.max(1, Math.abs(Number(String(props.step || '1').replace(',', '.')) || 1));
  const key = `appstudio:counter:${app?.name || ''}:${block.id}`;
  const [value, setValue] = useState(() => (edit ? 0 : Number(readStore(key, 0)) || 0));

  const change = (delta) => {
    if (edit) return;
    const next = Math.max(0, value + delta);
    setValue(next);
    writeStore(key, next);
  };

  return (
    <div className="blk-inner">
      {props.title ? <h2 className="section-title">{props.title}</h2> : null}
      {props.text ? <p className="tool-lead">{props.text}</p> : null}
      <div className="counter-box">
        <button type="button" className="counter-btn" disabled={edit} onClick={() => change(-step)} aria-label="Уменьшить">−</button>
        <div className="counter-value">
          <strong>{value}</strong>
          {props.unit ? <span>{props.unit}</span> : null}
        </div>
        <button type="button" className="counter-btn" disabled={edit} onClick={() => change(step)} aria-label="Увеличить">+</button>
      </div>
    </div>
  );
}

export function NotesBlock({ block, app, mode }) {
  const props = block.props || {};
  const edit = mode !== 'view';
  const key = `appstudio:notes:${app?.name || ''}:${block.id}`;
  const [text, setText] = useState(() => (edit ? '' : readStore(key, '')));

  const change = (value) => {
    setText(value);
    if (!edit) writeStore(key, value);
  };

  return (
    <div className="blk-inner">
      {props.title ? <h2 className="section-title">{props.title}</h2> : null}
      {props.text ? <p className="tool-lead">{props.text}</p> : null}
      <textarea
        className="input notes-area"
        rows={5}
        value={text}
        readOnly={edit}
        placeholder={props.placeholder || 'Запишите мысль…'}
        onChange={(event) => change(event.target.value)}
      />
      {!edit ? <div className="tool-note">Сохранено в этом браузере</div> : null}
    </div>
  );
}

export function StepsBlock({ block }) {
  const props = block.props || {};
  const items = (props.items || []).filter((item) => item && (item.title || item.text));
  if (items.length === 0 && !props.title) return <div className="blk-inner"><div className="tool-empty">Добавьте шаги в свойствах.</div></div>;
  return (
    <div className="blk-inner">
      {props.title ? <h2 className="section-title">{props.title}</h2> : null}
      <div className="steps-list">
        {items.map((item, index) => (
          <div className="step-item" key={index}>
            <span className="step-num">{index + 1}</span>
            <div>
              {item.title ? <strong>{item.title}</strong> : null}
              {item.text ? <p>{item.text}</p> : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ReviewsBlock({ block }) {
  const props = block.props || {};
  const items = (props.items || []).filter((item) => item && (item.name || item.text));
  if (items.length === 0 && !props.title) return <div className="blk-inner"><div className="tool-empty">Добавьте отзывы в свойствах.</div></div>;
  return (
    <div className="blk-inner">
      {props.title ? <h2 className="section-title">{props.title}</h2> : null}
      <div className="reviews-grid">
        {items.map((item, index) => (
          <article className="review-card" key={index}>
            <div className="review-mark" aria-hidden="true">“</div>
            {item.text ? <p>{item.text}</p> : null}
            <div className="review-author">
              <strong>{item.name || 'Клиент'}</strong>
              {item.meta ? <span>{item.meta}</span> : null}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function BotCommandsBlock({ block }) {
  const props = block.props || {};
  const items = (props.items || []).filter((item) => String(item || '').trim());
  if (items.length === 0 && !props.title) return <div className="blk-inner"><div className="tool-empty">Добавьте команды в свойствах.</div></div>;
  return (
    <div className="blk-inner">
      {props.title ? <h2 className="section-title">{props.title}</h2> : null}
      <div className="bot-command-list">
        {items.map((line, index) => {
          const [command, ...rest] = String(line).split(/\s+[—–-]\s+/);
          return (
            <div className="bot-command-row" key={index}>
              <code>{command.trim()}</code>
              <span>{rest.join(' — ').trim() || '—'}</span>
            </div>
          );
        })}
      </div>
      {props.botName ? <div className="tool-note">{props.botName}</div> : null}
    </div>
  );
}
