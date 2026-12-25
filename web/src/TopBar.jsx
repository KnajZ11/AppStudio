import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, ChevronLeft, ChevronRight, Eye, Loader2, Monitor, Pencil, Plus, Redo2, Save, Smartphone, Trash2, Undo2 } from 'lucide-react';
import { kindInfo } from './kinds';
import { scopeInfo } from './scopes';

export default function TopBar({
  app,
  page,
  mode,
  device,
  canUndo,
  canRedo,
  saveState,
  locked,
  onSelectPage,
  onAddPage,
  onMode,
  onDevice,
  onUndo,
  onRedo,
  onSave,
  onDeleteApp,
}) {
  const kind = kindInfo(app.kind);
  const scope = scopeInfo(app.scope);
  const tabsRef = useRef(null);
  const [tabsScroll, setTabsScroll] = useState({ overflow: false, left: false, right: false });

  useEffect(() => {
    const el = tabsRef.current;
    if (!el) return undefined;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      const next = {
        overflow: max > 2,
        left: el.scrollLeft > 2,
        right: el.scrollLeft < max - 2,
      };
      setTabsScroll((prev) => (prev.overflow === next.overflow && prev.left === next.left && prev.right === next.right ? prev : next));
    };
    const onWheel = (event) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      if (el.scrollWidth - el.clientWidth <= 2) return;
      el.scrollLeft += event.deltaY;
      event.preventDefault();
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    el.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', update);
    let observer;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(update);
      observer.observe(el);
    }
    return () => {
      el.removeEventListener('scroll', update);
      el.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', update);
      if (observer) observer.disconnect();
    };
  }, [app.pages.length]);

  useEffect(() => {
    const el = tabsRef.current;
    if (!el) return;
    const active = el.querySelector('.page-tab.is-active');
    if (!active) return;
    const elRect = el.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    const activeLeft = activeRect.left - elRect.left + el.scrollLeft;
    const left = activeLeft - (el.clientWidth - activeRect.width) / 2;
    const target = Math.max(0, Math.min(el.scrollWidth - el.clientWidth, left));
    if (Math.abs(el.scrollLeft - target) > 0.5) el.scrollTo({ left: target, behavior: 'smooth' });
  }, [page.id, app.pages.length]);

  const scrollTabs = (direction) => {
    const el = tabsRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * Math.max(120, Math.round(el.clientWidth * 0.6)), behavior: 'smooth' });
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        <span className="topbar-app" title={app.name}>
          {app.name}
        </span>
        <span className={`scope-badge is-${scope.id}`} title={`${scope.label}: ${scope.hint}`}>
          {scope.label}
        </span>
        <span className="kind-badge" title={kind.hint}>
          <kind.Icon size={13} />
          {kind.label}
        </span>
        <button
          type="button"
          className="icon-btn app-delete-top"
          title="Удалить приложение"
          aria-label="Удалить приложение"
          disabled={locked}
          onClick={onDeleteApp}
        >
          <Trash2 size={15} />
        </button>
        <span className="topbar-sep" />
        <div className="page-tabs-wrap">
          {tabsScroll.overflow ? (
            <button
              type="button"
              className="page-tabs-arrow"
              title="Пролистать страницы влево"
              aria-label="Пролистать страницы влево"
              disabled={!tabsScroll.left}
              onClick={() => scrollTabs(-1)}
            >
              <ChevronLeft size={15} />
            </button>
          ) : null}
          <div className="page-tabs" role="tablist" aria-label="Страницы" ref={tabsRef}>
            {app.pages.map((item) => (
              <button
                type="button"
                role="tab"
                key={item.id}
                aria-selected={item.id === page.id}
                className={`page-tab${item.id === page.id ? ' is-active' : ''}`}
                title={item.title || 'Без названия'}
                onClick={() => onSelectPage(item.id)}
              >
                {item.title || 'Без названия'}
              </button>
            ))}
            <button
              type="button"
              className="icon-btn page-add"
              title="Добавить страницу"
              aria-label="Добавить страницу"
              disabled={locked || app.pages.length >= 30}
              onClick={onAddPage}
            >
              <Plus size={16} />
            </button>
          </div>
          {tabsScroll.overflow ? (
            <button
              type="button"
              className="page-tabs-arrow"
              title="Пролистать страницы вправо"
              aria-label="Пролистать страницы вправо"
              disabled={!tabsScroll.right}
              onClick={() => scrollTabs(1)}
            >
              <ChevronRight size={15} />
            </button>
          ) : null}
        </div>
      </div>

      <div className="topbar-right">
        <div
          className={`save-state${saveState === 'dirty' ? ' is-dirty' : ''}${saveState === 'error' ? ' is-error' : ''}`}
          title={
            saveState === 'dirty'
              ? 'Есть несохранённые изменения — нажмите «Сохранить» или Ctrl+S'
              : saveState === 'error'
                ? 'Не удалось сохранить — исправьте ошибку и нажмите «Сохранить»'
                : saveState === 'saved'
                  ? 'Изменения сохранены'
                  : ''
          }
        >
          {saveState === 'saving' ? (
            <>
              <Loader2 size={13} className="spin" /> Сохранение…
            </>
          ) : saveState === 'dirty' ? (
            <>
              <AlertCircle size={13} /> Есть изменения
            </>
          ) : saveState === 'error' ? (
            <>
              <AlertCircle size={13} /> Не сохранено
            </>
          ) : (
            <>
              <Check size={13} /> Сохранено
            </>
          )}
        </div>
        <button
          type="button"
          className={`ui-btn ui-btn-small save-btn${saveState === 'dirty' || saveState === 'error' ? ' is-dirty' : ''}`}
          title="Сохранить изменения (Ctrl+S)"
          disabled={locked || saveState === 'saved' || saveState === 'saving'}
          onClick={onSave}
        >
          <Save size={14} /> Сохранить
        </button>

        <div className="topbar-group">
          <button type="button" className="icon-btn" title="Отменить (Ctrl+Z)" aria-label="Отменить" onClick={onUndo} disabled={!canUndo || locked}>
            <Undo2 size={17} />
          </button>
          <button type="button" className="icon-btn" title="Повторить (Ctrl+Shift+Z)" aria-label="Повторить" onClick={onRedo} disabled={!canRedo || locked}>
            <Redo2 size={17} />
          </button>
        </div>

        <div className="seg" role="group" aria-label="Режим">
          <button
            type="button"
            className={mode === 'view' ? 'is-active' : ''}
            aria-pressed={mode === 'view'}
            title="Смотреть: кнопки и ссылки работают"
            onClick={() => onMode('view')}
          >
            <Eye size={15} />
            <span>Смотреть</span>
          </button>
          <button
            type="button"
            className={mode === 'edit' ? 'is-active' : ''}
            aria-pressed={mode === 'edit'}
            title="Править: выделяйте и двигайте блоки"
            onClick={() => onMode('edit')}
          >
            <Pencil size={15} />
            <span>Править</span>
          </button>
        </div>

        <div className="seg seg-icon" role="group" aria-label="Экран">
          <button
            type="button"
            className={device === 'desktop' ? 'is-active' : ''}
            aria-pressed={device === 'desktop'}
            title="Вид на компьютере"
            onClick={() => onDevice('desktop')}
          >
            <Monitor size={16} />
          </button>
          <button
            type="button"
            className={device === 'phone' ? 'is-active' : ''}
            aria-pressed={device === 'phone'}
            title="Вид на телефоне"
            onClick={() => onDevice('phone')}
          >
            <Smartphone size={16} />
          </button>
        </div>
      </div>
    </header>
  );
}
