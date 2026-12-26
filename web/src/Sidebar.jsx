import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookmarkPlus,
  ChevronDown,
  ChevronRight,
  Copy,
  LayoutGrid,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { kindInfo } from './kinds';
import { categoryMeta } from './libraryMeta';
import { scopeInfo } from './scopes';
import { APP_VERSION, DEVELOPER_NAME, INSTAGRAM_PERSONAL, INSTAGRAM_WORKS } from './version';

const SCOPE_FILTERS = [
  { id: 'all', label: 'Все' },
  { id: 'project', label: 'Проекты' },
  { id: 'order', label: 'Заказы' },
];

const TILE_TONES = ['#E7D8C9', '#D6E2D9', '#E3DBD2', '#DAD8E6', '#D7E1E8', '#EADFC8'];

function toneFor(id) {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash * 31 + id.charCodeAt(index)) >>> 0;
  }
  return TILE_TONES[hash % TILE_TONES.length];
}

export default function Sidebar({
  apps,
  activeId,
  scopeFilter = 'all',
  onScopeFilter,
  onSelect,
  onNew,
  onOpenLibrary,
  library = [],
  selectedBaseId = null,
  onSelectBase,
  onDeleteBase,
  onRename,
  onDuplicate,
  onSaveTemplate,
  onDelete,
}) {
  const [menu, setMenu] = useState(null);
  const [catalogOpen, setCatalogOpen] = useState(true);
  const [aboutOpen, setAboutOpen] = useState(false);
  const scopeOf = (app) => (app.scope === 'order' ? 'order' : 'project');
  const counts = { all: apps.length, project: 0, order: 0 };
  for (const app of apps) counts[scopeOf(app)] += 1;
  const visibleApps = scopeFilter === 'all' ? apps : apps.filter((app) => scopeOf(app) === scopeFilter);

  useEffect(() => {
    if (!menu) return undefined;
    const onDown = (event) => {
      if (event.target.closest && (event.target.closest('.app-menu') || event.target.closest('.app-more'))) return;
      setMenu(null);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') setMenu(null);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [menu]);

  useEffect(() => {
    if (!aboutOpen) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') setAboutOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [aboutOpen]);

  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        <div className="brand-text">
          <div className="brand-name">AppStudio</div>
          <div className="brand-sub">сборка приложений</div>
        </div>
      </div>

      <div className="side-head">
        <span>Проекты и заказы</span>
        {apps.length > 0 ? <span className="side-count">{apps.length}</span> : null}
      </div>

      {apps.length > 0 ? (
        <div className="scope-filter" role="group" aria-label="Показать проекты и заказы">
          {SCOPE_FILTERS.map((option) => (
            <button
              key={option.id}
              type="button"
              className={scopeFilter === option.id ? 'is-active' : ''}
              aria-pressed={scopeFilter === option.id}
              onClick={() => onScopeFilter(option.id)}
            >
              {option.label}
              <span>{counts[option.id]}</span>
            </button>
          ))}
        </div>
      ) : null}

      <nav className="app-list" aria-label="Проекты и заказы">
        {apps.length === 0 ? (
          <div className="side-empty">Пока пусто. Создайте первое приложение — его соберёт агент или вы мышкой.</div>
        ) : visibleApps.length === 0 ? (
          <div className="side-empty">В этой группе пока пусто.</div>
        ) : (
          visibleApps.map((app) => {
            const active = app.id === activeId;
            const initial = (app.name || '?').trim().charAt(0).toUpperCase() || '?';
            const scope = scopeInfo(app.scope);
            return (
              <div key={app.id} className={`app-item is-scope-${scope.id}${active ? ' is-active' : ''}`}>
                <button
                  type="button"
                  className="app-select"
                  onClick={() => onSelect(app.id)}
                  title={`${app.name} · ${scope.label}`}
                >
                  <span className="app-tile" style={{ background: toneFor(app.id) }}>
                    {initial}
                  </span>
                  <span className="app-text">
                    <span className="app-name">{app.name}</span>
                    <span className="app-sub">
                      <span className={`scope-pill is-${scope.id}`} title={scope.hint}>{scope.label}</span>
                      <span className="app-sub-rest">
                        {kindInfo(app.kind).label}
                        {app.pages ? ` · ${app.pages} стр.` : ''}
                      </span>
                    </span>
                  </span>
                  {!app.valid ? (
                    <span className="app-warn" title="app.json повреждён — откройте приложение и посмотрите ошибку">
                      !
                    </span>
                  ) : null}
                </button>
                <button
                  type="button"
                  className="icon-btn app-more"
                  title="Действия с приложением"
                  aria-label={`Действия с приложением ${app.name}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    if (menu && menu.app.id === app.id) {
                      setMenu(null);
                      return;
                    }
                    const rect = event.currentTarget.getBoundingClientRect();
                    setMenu({
                      app,
                      x: Math.max(8, Math.min(window.innerWidth - 184, rect.right - 176)),
                      y: Math.min(window.innerHeight - 100, rect.bottom + 4),
                    });
                  }}
                >
                  <MoreHorizontal size={16} />
                </button>
              </div>
            );
          })
        )}
      </nav>

      <div className="side-head catalog-head">
        <button
          type="button"
          className="catalog-title-btn"
          title={catalogOpen ? 'Свернуть каталог' : 'Развернуть каталог'}
          aria-expanded={catalogOpen}
          onClick={() => setCatalogOpen((value) => !value)}
        >
          {catalogOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          <span>Мои приложения</span>
        </button>
        <span className="catalog-head-actions">
          {library.length > 0 ? <span className="side-count">{library.length}</span> : null}
          <button
            type="button"
            className="catalog-modal-btn"
            title="Открыть каталог карточками"
            aria-label="Открыть каталог карточками"
            onClick={onOpenLibrary}
          >
            <LayoutGrid size={13} />
          </button>
        </span>
      </div>

      {catalogOpen ? (
        <div className="catalog-list" aria-label="Мои приложения">
          {library.length === 0 ? (
            <div className="side-empty">Каталог пуст — добавьте проекты в bases\registry.json.</div>
          ) : (
            library.map((item) => {
              const meta = categoryMeta(item.category);
              const MetaIcon = meta.Icon;
              return (
                <div key={item.id} className={`catalog-row${selectedBaseId === item.id ? ' is-active' : ''}`}>
                  <button
                    type="button"
                    className={`catalog-item${selectedBaseId === item.id ? ' is-active' : ''}`}
                    title={`${item.name} · ${meta.label}${item.exists ? '' : ' · папка не найдена'}`}
                    onClick={() => onSelectBase(item.id)}
                  >
                    <span className="catalog-icon">
                      <MetaIcon size={14} />
                    </span>
                    <span className="catalog-name">{item.name}</span>
                    {!item.exists ? (
                      <span className="catalog-missing" title="Папка не найдена на диске">
                        !
                      </span>
                    ) : null}
                  </button>
                  <button
                    type="button"
                    className="catalog-del"
                    title={`Убрать «${item.name}» из каталога`}
                    aria-label={`Убрать «${item.name}» из каталога`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onDeleteBase(item);
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              );
            })
          )}
        </div>
      ) : null}

      <div className="side-foot">
        <button type="button" className="new-app-btn" onClick={onNew}>
          <Plus size={16} /> Новое приложение
        </button>
        <button type="button" className="side-about-btn" onClick={() => setAboutOpen(true)}>
          О приложении · v{APP_VERSION}
        </button>
        <div className="side-credit">
          Разработчик:{' '}
          <a href={INSTAGRAM_PERSONAL} target="_blank" rel="noopener noreferrer">{DEVELOPER_NAME}</a>
          {' · '}
          <a href={INSTAGRAM_WORKS} target="_blank" rel="noopener noreferrer">@wild_cat_works</a>
        </div>
        <div className="side-note">Работает локально · агент на OpenCode</div>
      </div>

      {menu ? (
        <div className="app-menu" style={{ left: menu.x, top: menu.y }} role="menu">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const target = menu.app;
              setMenu(null);
              onRename(target);
            }}
          >
            <Pencil size={14} /> Переименовать
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const target = menu.app;
              setMenu(null);
              onDuplicate(target);
            }}
          >
            <Copy size={14} /> Дублировать
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const target = menu.app;
              setMenu(null);
              onSaveTemplate(target);
            }}
          >
            <BookmarkPlus size={14} /> Сохранить как основу
          </button>
          <button
            type="button"
            role="menuitem"
            className="danger"
            onClick={() => {
              const target = menu.app;
              setMenu(null);
              onDelete(target);
            }}
          >
            <Trash2 size={14} /> Удалить
          </button>
        </div>
      ) : null}

      {aboutOpen ? createPortal(
        <div
          className="about-backdrop"
          role="presentation"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setAboutOpen(false); }}
        >
          <div className="about-card" role="dialog" aria-modal="true" aria-label="О приложении AppStudio">
            <div className="about-head">
              <div>
                <div className="about-kicker">О ПРИЛОЖЕНИИ</div>
                <h2>AppStudio</h2>
              </div>
              <button type="button" className="about-close" aria-label="Закрыть" onClick={() => setAboutOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <span className="about-version">Версия {APP_VERSION}</span>
            <p className="about-lead">Локальная сборка приложений из блоков: страницы, темы, инструменты и помощник-агент.</p>
            <div className="about-dev">
              Разработчик:{' '}
              <a href={INSTAGRAM_PERSONAL} target="_blank" rel="noopener noreferrer">{DEVELOPER_NAME}</a>
              <span> · </span>
              <a href={INSTAGRAM_WORKS} target="_blank" rel="noopener noreferrer">@wild_cat_works</a>
            </div>
            <div className="about-tiles">
              <a className="about-tile" href={INSTAGRAM_PERSONAL} target="_blank" rel="noopener noreferrer">
                <span className="about-tile-icon">A</span>
                <strong>{DEVELOPER_NAME}</strong>
                <small>@andreiradivilko · Instagram</small>
              </a>
              <a className="about-tile" href={INSTAGRAM_WORKS} target="_blank" rel="noopener noreferrer">
                <span className="about-tile-icon">W</span>
                <strong>@wild_cat_works</strong>
                <small>Работы и проекты · Instagram</small>
              </a>
            </div>
            <div className="about-foot">Работает локально на этом компьютере</div>
          </div>
        </div>,
        document.body,
      ) : null}
    </aside>
  );
}
