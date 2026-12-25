import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Bot, ChevronDown, ChevronUp, Square, SquarePen } from 'lucide-react';

const EXAMPLES = [
  'Сделай лендинг для кофейни: обложка, преимущества, контакты',
  'Добавь страницу «Товары» с карточками и кнопкой возврата',
  'Сделай строгий стиль: светлый фон, тёмный текст, зелёный акцент',
];

function formatCount(value) {
  if (value >= 1000000) return `${(value / 1000000).toFixed(1).replace('.', ',')} млн`;
  if (value >= 1000) return `${(value / 1000).toFixed(1).replace('.', ',')} тыс.`;
  return String(value);
}

function usageSummary(usage) {
  if (!usage) return '';
  const total = (usage.input || 0) + (usage.output || 0);
  if (total <= 0) return '';
  const parts = [`${formatCount(total)} токенов`];
  parts.push(usage.cost > 0 ? `$${usage.cost.toFixed(3)}` : '$0');
  return parts.join(' · ');
}

function usageTitle(usage) {
  if (!usage) return '';
  return `Вход: ${usage.input || 0}, выход: ${usage.output || 0}, кэш: чтение ${usage.cacheRead || 0}, запись ${usage.cacheWrite || 0}`;
}

export default function ChatPanel({ messages, status, error, usage, onSend, onStop, onNewChat }) {
  const [text, setText] = useState('');
  const [collapsed, setCollapsed] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const working = status === 'working';
  const usageText = usageSummary(usage);

  useEffect(() => {
    const list = listRef.current;
    if (list && !collapsed) list.scrollTop = list.scrollHeight;
  }, [messages.length, working, collapsed]);

  const resizeInput = (element) => {
    element.style.height = 'auto';
    element.style.height = `${Math.min(110, element.scrollHeight)}px`;
  };

  const submit = async (value) => {
    const clean = String(value ?? text).trim();
    if (!clean || working) return;
    const accepted = await onSend(clean);
    if (accepted) {
      setText('');
      if (inputRef.current) {
        inputRef.current.style.height = 'auto';
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    }
  };

  return (
    <section className={`chat${collapsed ? ' is-collapsed' : ''}`} aria-label="Чат с агентом">
      <div className="chat-head">
        <div className="chat-title-wrap">
          <span className={`chat-dot${working ? ' is-working' : ''}${error && !working ? ' is-error' : ''}`} />
          <span className="chat-title">Агент</span>
          <span className="chat-status" title={error || ''}>
            {working ? 'работает…' : error ? 'ошибка' : 'готов'}
          </span>
          {usageText ? (
            <span className="chat-usage" title={usageTitle(usage)}>
              {usageText}
            </span>
          ) : null}
        </div>
        <div className="chat-head-actions">
          <button
            type="button"
            className="icon-btn chat-toggle"
            title={working ? 'Новый чат можно начать после ответа агента' : 'Новый чат: контекст очистится, приложение останется'}
            aria-label="Начать новый чат"
            disabled={working}
            onClick={onNewChat}
          >
            <SquarePen size={16} />
          </button>
          <button
            type="button"
            className="icon-btn chat-toggle"
            title={collapsed ? 'Развернуть чат' : 'Свернуть чат'}
            aria-label={collapsed ? 'Развернуть чат' : 'Свернуть чат'}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((value) => !value)}
          >
            {collapsed ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>
        </div>
      </div>

      {collapsed ? null : (
        <>
          <div className="chat-messages" ref={listRef}>
            {messages.length === 0 ? (
              <div className="chat-welcome">
                <p>
                  Опишите словами, каким должно быть приложение или что поменять. Агент соберёт его из блоков — потом их
                  можно двигать, красить и дополнять мышкой.
                </p>
                <div className="chat-examples">
                  {EXAMPLES.map((example) => (
                    <button
                      type="button"
                      key={example}
                      className="chat-example"
                      onClick={() => {
                        setText(example);
                        requestAnimationFrame(() => {
                          inputRef.current?.focus();
                          if (inputRef.current) resizeInput(inputRef.current);
                        });
                      }}
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((message, index) =>
                message.role === 'user' ? (
                  <div className="msg msg-user" key={`${message.at}-${index}`}>
                    <div className="msg-bubble">{message.text}</div>
                  </div>
                ) : (
                  <div className="msg msg-agent" key={`${message.at}-${index}`}>
                    <span className="msg-avatar" aria-hidden="true">
                      <Bot size={14} />
                    </span>
                    <div className="msg-text">{message.text}</div>
                  </div>
                ),
              )
            )}
            {working ? (
              <div className="msg msg-agent msg-pending">
                <span className="msg-avatar" aria-hidden="true">
                  <Bot size={14} />
                </span>
                <span className="typing" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="msg-pending-label">Агент работает…</span>
              </div>
            ) : null}
          </div>

          <div className="chat-composer">
            <textarea
              ref={inputRef}
              className="chat-input"
              rows={1}
              value={text}
              disabled={working}
              placeholder={working ? 'Агент работает…' : 'Опишите, что сделать…'}
              aria-label="Сообщение агенту"
              onChange={(event) => {
                setText(event.target.value);
                resizeInput(event.target);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  submit();
                }
              }}
            />
            {working ? (
              <button type="button" className="chat-send chat-stop" title="Остановить агента" aria-label="Остановить агента" onClick={onStop}>
                <Square size={13} fill="currentColor" />
              </button>
            ) : (
              <button
                type="button"
                className="chat-send"
                title="Отправить (Enter)"
                aria-label="Отправить сообщение"
                disabled={!text.trim()}
                onClick={() => submit()}
              >
                <ArrowUp size={18} />
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
