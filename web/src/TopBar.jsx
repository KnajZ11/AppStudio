import { AlertCircle, Check, Eye, Loader2, Monitor, Pencil, Plus, Redo2, Save, Smartphone, Trash2, Undo2 } from 'lucide-react';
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
        <div className="page-tabs" role="tablist" aria-label="Страницы">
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
