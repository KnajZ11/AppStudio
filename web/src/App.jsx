import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import BaseWorkspace from './BaseWorkspace';
import Canvas from './Canvas';
import ChatPanel from './ChatPanel';
import Dialog from './Dialog';
import Inspector from './Inspector';
import LibraryModal from './LibraryModal';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import { KINDS, kindInfo } from './kinds';
import { SCOPES, scopeInfo } from './scopes';
import { useStudio } from './useStudio';

export default function App() {
  const { apps, templates, library, boot, doc, currentId, pageId, selectedId, mode, device, saveState, chat, toast, actions, setMode, setDevice } = useStudio();
  const [dialog, setDialog] = useState(null);
  const [dialogBusy, setDialogBusy] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [scopeFilter, setScopeFilter] = useState('all');
  const [selectedBaseId, setSelectedBaseId] = useState(null);

  const app = doc.app;
  const page = app ? app.pages.find((item) => item.id === pageId) || app.pages[0] : null;
  const block = page && selectedId ? page.blocks.find((item) => item.id === selectedId) || null : null;
  const locked = chat.status === 'working';
  const selectedBase = selectedBaseId ? library.find((item) => item.id === selectedBaseId) || null : null;

  const openNewDialog = () => {
    setSelectedBaseId(null);
    setDialog({ kind: 'new', value: '', appKind: 'site', appScope: 'project', template: 'blank' });
  };

  const openDeleteBase = (target) => {
    setLibraryOpen(false);
    setDialog({ kind: 'deleteBase', baseId: target.id, name: target.name });
  };

  const openBaseEditor = async (target) => {
    try {
      const result = await actions.openBaseInEditor(target.id);
      setSelectedBaseId(null);
      setLibraryOpen(false);
      if (result?.created) actions.showToast(`«${target.name}» открыто в конструкторе`, 'info');
    } catch (err) {
      actions.showToast(err.message, 'error');
    }
  };

  const inspectorActions = useMemo(() => ({
    ...actions,
    requestDeleteApp: () => {
      if (locked || !currentId) return;
      setDialog({ kind: 'deleteApp', appId: currentId, name: app?.name || 'Приложение' });
    },
    requestDeletePage: (id) => {
      const target = app?.pages.find((item) => item.id === id);
      const count = target?.blocks?.length || 0;
      setDialog({
        kind: 'deletePage',
        pageId: id,
        pageTitle: target?.title || 'Без названия',
        blocksNote: count > 0 ? `На странице ${count} ${count === 1 ? 'блок' : count < 5 ? 'блока' : 'блоков'} — они тоже удалятся.` : '',
      });
    },
  }), [actions, app, currentId, locked]);

  const closeDialog = () => {
    if (!dialogBusy) setDialog(null);
  };

  const submitDialog = async () => {
    if (!dialog || dialogBusy) return;
    if (dialog.kind === 'deletePage') {
      actions.deletePage(dialog.pageId);
      setDialog(null);
      return;
    }
    if (dialog.kind === 'new') {
      const value = (dialog.value || '').trim();
      if (!value) return;
      setDialogBusy(true);
      try {
        await actions.createApp(value, dialog.template, dialog.appKind, dialog.appScope || 'project');
        setScopeFilter('all');
        setDialog(null);
      } catch (err) {
        actions.showToast(err.message, 'error');
      } finally {
        setDialogBusy(false);
      }
      return;
    }
    if (dialog.kind === 'rename') {
      const value = (dialog.value || '').trim();
      if (!value) return;
      setDialogBusy(true);
      try {
        await actions.renameApp(dialog.appId, value);
        setDialog(null);
      } catch (err) {
        actions.showToast(err.message, 'error');
      } finally {
        setDialogBusy(false);
      }
      return;
    }
    if (dialog.kind === 'saveTemplate') {
      const value = (dialog.value || '').trim();
      if (!value) return;
      setDialogBusy(true);
      try {
        const meta = await actions.saveAsTemplate(dialog.appId, value);
        setDialog(null);
        if (meta) actions.showToast(`Основа «${meta.title}» сохранена — она есть в «Новом приложении».`, 'info');
      } catch (err) {
        actions.showToast(err.message, 'error');
      } finally {
        setDialogBusy(false);
      }
      return;
    }
    if (dialog.kind === 'deleteApp') {
      setDialogBusy(true);
      try {
        await actions.deleteApp(dialog.appId);
        setDialog(null);
      } catch (err) {
        actions.showToast(err.message, 'error');
      } finally {
        setDialogBusy(false);
      }
      return;
    }
    if (dialog.kind === 'deleteBase') {
      setDialogBusy(true);
      try {
        const result = await actions.removeBase(dialog.baseId);
        if (selectedBaseId === dialog.baseId) setSelectedBaseId(null);
        setDialog(null);
        actions.showToast(`«${dialog.name}» убрано из «Моих приложений». Папка проекта не тронута.`, 'info');
      } catch (err) {
        actions.showToast(err.message, 'error');
      } finally {
        setDialogBusy(false);
      }
      return;
    }
    if (dialog.kind === 'newChat') {
      setDialogBusy(true);
      try {
        await actions.newChat();
        setDialog(null);
      } finally {
        setDialogBusy(false);
      }
    }
  };

  if (boot.phase === 'loading') {
    return (
      <div className="boot">
        <div className="boot-card">
          <span className="spinner" />
          <span>Загружаем Мастерскую…</span>
        </div>
      </div>
    );
  }

  if (boot.phase === 'error') {
    return (
      <div className="boot">
        <div className="boot-card boot-error">
          <h1>Не удалось открыть Мастерскую</h1>
          <p>{boot.error}</p>
          <button type="button" className="ui-btn ui-btn-primary" onClick={() => window.location.reload()}>
            Повторить
          </button>
        </div>
      </div>
    );
  }

  const dialogNode = !dialog ? null
    : dialog.kind === 'new' ? (
      <Dialog
        title="Новое приложение"
        wide
        input={{
          value: dialog.value,
          onChange: (value) => setDialog({ ...dialog, value }),
          placeholder: 'Например, «Кофейня»',
          maxLength: 60,
        }}
        confirmLabel="Создать"
        confirmDisabled={!dialog.value.trim()}
        busy={dialogBusy}
        onConfirm={submitDialog}
        onCancel={closeDialog}
      >
        <div className="dialog-label">Назначение</div>
        <div className="kind-picker" role="group" aria-label="Назначение приложения">
          {SCOPES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`kind-option${dialog.appScope === item.id ? ' is-active' : ''}`}
              title={item.hint}
              aria-pressed={dialog.appScope === item.id}
              onClick={() => setDialog({ ...dialog, appScope: item.id })}
            >
              <span>{item.label}</span>
            </button>
          ))}
        </div>
        <div className="dialog-hint">{scopeInfo(dialog.appScope || 'project').hint}</div>
        <div className="dialog-label">Что это будет</div>
        <div className="kind-picker" role="group" aria-label="Тип приложения">
          {KINDS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`kind-option${dialog.appKind === item.id ? ' is-active' : ''}`}
              title={item.hint}
              aria-pressed={dialog.appKind === item.id}
              onClick={() => setDialog({ ...dialog, appKind: item.id })}
            >
              <item.Icon size={16} />
              <span>{item.short}</span>
            </button>
          ))}
        </div>
        <div className="dialog-label">Начать с шаблона</div>
        <div className="template-grid">
          <button
            type="button"
            className={`template-card${dialog.template === 'blank' ? ' is-active' : ''}`}
            aria-pressed={dialog.template === 'blank'}
            onClick={() => setDialog({ ...dialog, template: 'blank' })}
          >
            <span className="template-card-head">
              <span className="template-dot template-dot-blank" />
              <span className="template-title">Пустое</span>
            </span>
            <span className="template-desc">Одна пустая страница — соберёте вручную или через агента</span>
          </button>
          {templates.map((tpl) => (
            <button
              key={tpl.slug}
              type="button"
              className={`template-card${dialog.template === tpl.slug ? ' is-active' : ''}`}
              aria-pressed={dialog.template === tpl.slug}
              title={`${tpl.title} · ${kindInfo(tpl.kind).label}${tpl.custom ? ' · моя основа' : ''}`}
              onClick={() => setDialog({ ...dialog, template: tpl.slug, appKind: tpl.kind || dialog.appKind })}
            >
              <span className="template-card-head">
                <span className="template-dot" style={{ background: tpl.accent }} />
                <span className="template-title">{tpl.title}</span>
                <span className="template-kind">{tpl.custom ? 'моя' : kindInfo(tpl.kind).short}</span>
              </span>
              <span className="template-desc">{tpl.description}</span>
            </button>
          ))}
        </div>
      </Dialog>
    ) : dialog.kind === 'rename' ? (
      <Dialog
        title="Переименовать приложение"
        input={{
          value: dialog.value,
          onChange: (value) => setDialog({ ...dialog, value }),
          placeholder: 'Название',
          maxLength: 60,
        }}
        confirmLabel="Сохранить"
        confirmDisabled={!dialog.value.trim()}
        busy={dialogBusy}
        onConfirm={submitDialog}
        onCancel={closeDialog}
      />
    ) : dialog.kind === 'saveTemplate' ? (
      <Dialog
        title="Сохранить как основу"
        text="Приложение попадёт в список основ при создании нового приложения — со страницами, блоками и картинками. Чат не переносится."
        input={{
          value: dialog.value,
          onChange: (value) => setDialog({ ...dialog, value }),
          placeholder: 'Название основы',
          maxLength: 60,
        }}
        confirmLabel="Сохранить основу"
        confirmDisabled={!dialog.value.trim()}
        busy={dialogBusy}
        onConfirm={submitDialog}
        onCancel={closeDialog}
      />
    ) : dialog.kind === 'deleteApp' ? (
      <Dialog
        title={`Удалить «${dialog.name}»?`}
        text="Папка приложения переедет в projects\_удалённые — оттуда её можно вернуть вручную. На холсте это действие отменить нельзя."
        confirmLabel="Удалить"
        danger
        busy={dialogBusy}
        onConfirm={submitDialog}
        onCancel={closeDialog}
      />
    ) : dialog.kind === 'deletePage' ? (
      <Dialog
        title={`Удалить страницу «${dialog.pageTitle}»?`}
        text={`${dialog.blocksNote} Кнопки, которые вели на эту страницу, перестанут работать. Действие можно отменить через Ctrl+Z, пока приложение открыто.`}
        confirmLabel="Удалить"
        danger
        onConfirm={submitDialog}
        onCancel={closeDialog}
      />
    ) : dialog.kind === 'deleteBase' ? (
      <Dialog
        title={`Убрать «${dialog.name}» из «Моих приложений»?`}
        text="Исчезнет только карточка в каталоге (bases\registry.json). Папка проекта и файлы на диске останутся; копия реестра сохранится в backups\registry. Вернуть можно, добавив запись обратно."
        confirmLabel="Убрать из каталога"
        danger
        busy={dialogBusy}
        onConfirm={submitDialog}
        onCancel={closeDialog}
      />
    ) : dialog.kind === 'newChat' ? (
      <Dialog
        title="Начать новый чат?"
        text="Прошлая переписка уедет в архив (chat-archive-…json в папке приложения), агент начнёт с чистого контекста — каждый следующий запрос будет дешевле. Приложение и его страницы останутся как есть."
        confirmLabel="Начать новый чат"
        busy={dialogBusy}
        onConfirm={submitDialog}
        onCancel={closeDialog}
      />
    ) : null;

  return (
    <div className="shell">
      <Sidebar
        apps={apps}
        activeId={currentId}
        scopeFilter={scopeFilter}
        onScopeFilter={setScopeFilter}
        onSelect={(id) => {
          setSelectedBaseId(null);
          actions.selectApp(id);
        }}
        onNew={openNewDialog}
        onOpenLibrary={() => setLibraryOpen(true)}
        library={library}
        selectedBaseId={selectedBaseId}
        onSelectBase={(id) => {
          setLibraryOpen(false);
          setSelectedBaseId(id);
        }}
        onDeleteBase={openDeleteBase}
        onRename={(target) => setDialog({ kind: 'rename', appId: target.id, value: target.name })}
        onDuplicate={(target) => actions.duplicateApp(target.id).catch((err) => actions.showToast(err.message, 'error'))}
        onSaveTemplate={(target) => {
          if (locked) {
            actions.showToast('Агент работает — сохраните основу после ответа.', 'info');
            return;
          }
          setDialog({ kind: 'saveTemplate', appId: target.id, value: target.name });
        }}
        onDelete={(target) => setDialog({ kind: 'deleteApp', appId: target.id, name: target.name })}
      />
      <main className="main">
        {selectedBase ? (
          <BaseWorkspace key={selectedBase.id} item={selectedBase} onOpenFolder={actions.openBaseFolder} onLaunch={actions.launchBase} onOpenEditor={openBaseEditor} />
        ) : app && page ? (
          <>
            <TopBar
              app={app}
              page={page}
              mode={mode}
              device={device}
              canUndo={doc.past.length > 0}
              canRedo={doc.future.length > 0}
              saveState={saveState}
              locked={locked}
              onSelectPage={actions.selectPage}
              onAddPage={actions.addPage}
              onMode={setMode}
              onDevice={setDevice}
              onUndo={actions.undo}
              onRedo={actions.redo}
              onSave={actions.saveNow}
              onDeleteApp={() => {
                if (locked) {
                  actions.showToast('Агент работает — удалить приложение можно после ответа.', 'info');
                  return;
                }
                setDialog({ kind: 'deleteApp', appId: currentId, name: app.name });
              }}
            />
            <div className="workspace">
              <Canvas
                app={app}
                page={page}
                mode={mode}
                device={device}
                selectedId={selectedId}
                locked={locked}
                onSelect={actions.setSelectedId}
                onReorder={actions.reorderBlocks}
                onInsert={actions.insertBlock}
                onDelete={actions.deleteBlock}
                onDuplicate={actions.duplicateBlock}
                onStyleChange={(blockId, patch, snapshot) => actions.patchStyle(blockId, patch, snapshot !== false)}
                onSnapshot={actions.snapshot}
                onNavigate={actions.selectPage}
                onPickImage={actions.replaceImage}
              />
              <Inspector app={app} page={page} block={block} actions={inspectorActions} locked={locked} />
            </div>
            <ChatPanel
              messages={chat.messages}
              status={chat.status}
              error={chat.error}
              usage={chat.usage}
              onSend={actions.sendChat}
              onStop={actions.stopChat}
              onNewChat={() => setDialog({ kind: 'newChat' })}
            />
          </>
        ) : (
          <div className="welcome">
            <div className="welcome-card">
              <div className="welcome-mark" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </div>
              <h1>Соберите приложение словами или мышкой</h1>
              <p>
                Опишите в чате, что нужно, — агент соберёт экраны из блоков. Потом перетаскивайте блоки, меняйте цвет и
                размер, добавляйте новые.
              </p>
              <button type="button" className="ui-btn ui-btn-primary ui-btn-large" onClick={openNewDialog}>
                <Plus size={18} /> Создать приложение
              </button>
            </div>
          </div>
        )}
      </main>

      {toast ? (
        <div className={`toast${toast.kind === 'error' ? ' toast-error' : ''}`} role="status">
          {toast.text}
        </div>
      ) : null}

      {dialogNode}

      {libraryOpen ? (
        <LibraryModal
          items={library}
          templates={templates}
          onClose={() => setLibraryOpen(false)}
          onCreateFromTemplate={(tpl) => {
            setLibraryOpen(false);
            setSelectedBaseId(null);
            setDialog({ kind: 'new', value: '', appKind: tpl.kind || 'site', appScope: 'project', template: tpl.slug });
          }}
          onOpenFolder={actions.openBaseFolder}
          onLaunch={actions.launchBase}
          onDeleteBase={openDeleteBase}
          onOpenEditor={openBaseEditor}
        />
      ) : null}
    </div>
  );
}
