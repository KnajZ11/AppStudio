import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, FolderOpen, Play, SquarePen, Trash2, X } from 'lucide-react';
import { kindInfo } from './kinds';
import { LIBRARY_FILTERS, categoryMeta } from './libraryMeta';

export default function LibraryModal({ items, templates, onClose, onCreateFromTemplate, onOpenFolder, onLaunch, onDeleteBase, onOpenEditor }) {
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const counts = useMemo(() => {
    const map = { all: items.length };
    for (const item of items) map[item.category] = (map[item.category] || 0) + 1;
    return map;
  }, [items]);

  const visible = filter === 'all' ? items : items.filter((item) => item.category === filter);

  return (
    <div
      className="library-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="library" role="dialog" aria-modal="true" aria-label="Мои приложения">
        <div className="library-head">
          <div>
            <div className="library-title">Мои приложения</div>
            <div className="library-sub">
              Готовые основы для заказов. Из них берём только код и проверенные решения — интерфейс и тексты для каждого заказа делаем свои, под желание и задачу заказчика.
            </div>
          </div>
          <button type="button" className="icon-btn" aria-label="Закрыть" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="library-body">
          <section>
            <div className="library-section-head">
              <h3>Сайты, лендинги и веб-программы</h3>
              <span className="library-count">{templates.length}</span>
            </div>
            <p className="library-note">
              Шаблоны Мастерской и ваши сохранённые основы. Нажмите на карточку — откроется создание приложения с готовыми страницами, блоками и картинками.
            </p>
            <div className="template-grid library-templates">
              {templates.map((tpl) => (
                <button
                  key={tpl.slug}
                  type="button"
                  className="template-card library-template-card"
                  title={`${tpl.title} · ${kindInfo(tpl.kind).label}`}
                  onClick={() => onCreateFromTemplate(tpl)}
                >
                  <span className="template-card-head">
                    <span className="template-dot" style={{ background: tpl.accent }} />
                    <span className="template-title">{tpl.title}</span>
                    <span className="template-kind">{tpl.custom ? 'моя' : kindInfo(tpl.kind).short}</span>
                  </span>
                  <span className="template-desc">{tpl.description}</span>
                  <span className="library-template-foot">
                    <span>
                      {tpl.pages} стр. · {tpl.blocks} блоков
                    </span>
                    <span className="library-template-cta">
                      Создать из основы <ArrowRight size={13} />
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section>
            <div className="library-section-head">
              <h3>Мои программы, боты и утилиты</h3>
              <span className="library-count">{items.length}</span>
            </div>
            <div className="library-filters" role="group" aria-label="Категории">
              {LIBRARY_FILTERS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`library-filter${filter === option.id ? ' is-active' : ''}`}
                  aria-pressed={filter === option.id}
                  onClick={() => setFilter(option.id)}
                >
                  {option.label}
                  {counts[option.id] ? <span>{counts[option.id]}</span> : null}
                </button>
              ))}
            </div>
            <div className="library-grid">
              {visible.map((item) => {
                const meta = categoryMeta(item.category);
                const MetaIcon = meta.Icon;
                return (
                  <article className="library-card" key={item.id} data-base-id={item.id}>
                    <div className="library-card-top">
                      <span className="library-badge">
                        <MetaIcon size={13} /> {meta.label}
                      </span>
                      <span className="library-card-top-right">
                        {!item.exists ? <span className="library-missing">папка не найдена</span> : null}
                        <button
                          type="button"
                          className="icon-btn icon-btn-small danger library-del"
                          title={`Убрать «${item.name}» из каталога`}
                          aria-label={`Убрать «${item.name}» из каталога`}
                          onClick={() => onDeleteBase(item)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </span>
                    </div>
                    <div className="library-name">{item.name}</div>
                    <p className="library-desc">{item.summary}</p>
                    {item.take ? (
                      <div className="library-take">
                        <span>Что взять: </span>
                        {item.take}
                      </div>
                    ) : null}
                    <div className="library-stack">{item.stack}</div>
                    <div className="library-path" title={item.path}>
                      {item.path}
                    </div>
                    <div className="library-actions">
                      <button
                        type="button"
                        className="ui-btn ui-btn-small ui-btn-primary"
                        disabled={!item.exists}
                        title="Создать редактируемое приложение Мастерской из этой основы"
                        onClick={() => onOpenEditor(item)}
                      >
                        <SquarePen size={14} /> В конструкторе
                      </button>
                      <button
                        type="button"
                        className="ui-btn ui-btn-small"
                        disabled={!item.exists}
                        title={item.exists ? 'Открыть папку приложения в проводнике' : 'Папка не найдена на диске'}
                        onClick={() => onOpenFolder(item.id)}
                      >
                        <FolderOpen size={14} /> Открыть папку
                      </button>
                      {item.canLaunch ? (
                        <button type="button" className="ui-btn ui-btn-small ui-btn-ghost" onClick={() => onLaunch(item.id)}>
                          <Play size={14} /> Запустить
                        </button>
                      ) : null}
                      {item.source ? <span className="library-source">{item.source}</span> : null}
                    </div>
                  </article>
                );
              })}
            </div>
            {visible.length === 0 ? (
              <div className="library-empty">В этой категории пока пусто. Добавьте приложение в bases\registry.json.</div>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
