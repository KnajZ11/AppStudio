import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { createBlock, newId } from './blocks';
import { readImageBase64 } from './imageFile';

const CHAT_POLL_MS = 1200;
const HISTORY_LIMIT = 30;
const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
const LAST_APP_KEY = 'appstudio:lastApp';
const EMPTY_CHAT = { messages: [], status: 'idle', error: null, usage: null };

function findBlock(app, blockId) {
  for (const page of app.pages) {
    const found = page.blocks.find((block) => block.id === blockId);
    if (found) return found;
  }
  return null;
}

function replacePage(app, pageId, updater) {
  return { ...app, pages: app.pages.map((page) => (page.id === pageId ? updater(page) : page)) };
}

function replaceBlock(app, pageId, blockId, updater) {
  return replacePage(app, pageId, (page) => ({
    ...page,
    blocks: page.blocks.map((block) => (block.id === blockId ? updater(block) : block)),
  }));
}

export function useStudio() {
  const [apps, setApps] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [library, setLibrary] = useState([]);
  const [boot, setBoot] = useState({ phase: 'loading', error: '' });
  const [doc, setDoc] = useState({ app: null, past: [], future: [] });
  const [currentId, setCurrentId] = useState(null);
  const [pageId, setPageId] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [mode, setMode] = useState('edit');
  const [device, setDevice] = useState('desktop');
  const [saveState, setSaveState] = useState('saved');
  const [chat, setChat] = useState(EMPTY_CHAT);
  const [toast, setToast] = useState(null);

  const docRef = useRef(doc);
  const currentIdRef = useRef(null);
  const pageIdRef = useRef(null);
  const selectedIdRef = useRef(null);
  const chatRef = useRef(chat);
  const saveStateRef = useRef('saved');
  const toastTimerRef = useRef(null);
  const loadSeqRef = useRef(0);

  const putDoc = useCallback((next) => {
    docRef.current = next;
    setDoc(next);
  }, []);
  const putSaveState = useCallback((next) => {
    saveStateRef.current = next;
    setSaveState(next);
  }, []);
  const putChat = useCallback((next) => {
    chatRef.current = next;
    setChat(next);
  }, []);
  const putCurrentId = useCallback((id) => {
    currentIdRef.current = id;
    setCurrentId(id);
  }, []);
  const putPageId = useCallback((id) => {
    pageIdRef.current = id;
    setPageId(id);
  }, []);
  const putSelectedId = useCallback((id) => {
    selectedIdRef.current = id;
    setSelectedId(id);
  }, []);

  const showToast = useCallback((text, kind = 'error') => {
    setToast({ text, kind, id: Date.now() });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 5000);
  }, []);

  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  // --- сохранение: только по кнопке или Ctrl+S; перед переходом — досохраняем ---

  const saveAppToServer = useCallback(async (id, app) => {
    if (!id || !app) return true;
    if (app.pages.some((page) => !String(page.title || '').trim())) {
      if (currentIdRef.current === id) putSaveState('error');
      return false;
    }
    if (currentIdRef.current === id) putSaveState('saving');
    try {
      await api.saveApp(id, app);
      if (currentIdRef.current === id) {
        putSaveState(docRef.current.app === app ? 'saved' : 'dirty');
      }
      return true;
    } catch (err) {
      if (currentIdRef.current === id) {
        putSaveState('error');
        showToast('Не удалось сохранить: ' + err.message, 'error');
      }
      return false;
    }
  }, [putSaveState, showToast]);

  const markDirty = useCallback(() => putSaveState('dirty'), [putSaveState]);

  const flushSave = useCallback(async () => {
    const id = currentIdRef.current;
    const app = docRef.current.app;
    if (!id || !app) return true;
    if (saveStateRef.current === 'saved') return true;
    return saveAppToServer(id, app);
  }, [saveAppToServer]);

  const saveNow = useCallback(async () => {
    const id = currentIdRef.current;
    const app = docRef.current.app;
    if (!id || !app) return false;
    if (chatRef.current.status === 'working') {
      showToast('Агент работает — сохраните изменения после ответа.', 'info');
      return false;
    }
    if (saveStateRef.current === 'saved' || saveStateRef.current === 'saving') return true;
    return saveAppToServer(id, app);
  }, [saveAppToServer, showToast]);

  useEffect(() => {
    const onBeforeUnload = (event) => {
      const state = saveStateRef.current;
      if (state !== 'dirty' && state !== 'error') return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  // --- история правок ---

  const applyDoc = useCallback((nextApp, { snapshot = false } = {}) => {
    const cur = docRef.current;
    if (!cur.app || !nextApp) return;
    putDoc({
      app: nextApp,
      past: snapshot ? [...cur.past.slice(-(HISTORY_LIMIT - 1)), cur.app] : cur.past,
      future: snapshot ? [] : cur.future,
    });
    markDirty();
  }, [markDirty, putDoc]);

  const snapshot = useCallback(() => {
    const cur = docRef.current;
    if (!cur.app) return;
    putDoc({ ...cur, past: [...cur.past.slice(-(HISTORY_LIMIT - 1)), cur.app], future: [] });
  }, [putDoc]);

  const undo = useCallback(() => {
    const cur = docRef.current;
    if (!cur.app || cur.past.length === 0) return;
    const prev = cur.past[cur.past.length - 1];
    putDoc({
      app: prev,
      past: cur.past.slice(0, -1),
      future: [cur.app, ...cur.future].slice(0, HISTORY_LIMIT),
    });
    markDirty();
    if (pageIdRef.current && !prev.pages.some((page) => page.id === pageIdRef.current)) putPageId(prev.pages[0]?.id || null);
    if (selectedIdRef.current && !findBlock(prev, selectedIdRef.current)) putSelectedId(null);
  }, [markDirty, putDoc, putPageId, putSelectedId]);

  const redo = useCallback(() => {
    const cur = docRef.current;
    if (!cur.app || cur.future.length === 0) return;
    const next = cur.future[0];
    putDoc({
      app: next,
      past: [...cur.past.slice(-(HISTORY_LIMIT - 1)), cur.app],
      future: cur.future.slice(1),
    });
    markDirty();
    if (pageIdRef.current && !next.pages.some((page) => page.id === pageIdRef.current)) putPageId(next.pages[0]?.id || null);
    if (selectedIdRef.current && !findBlock(next, selectedIdRef.current)) putSelectedId(null);
  }, [markDirty, putDoc, putPageId, putSelectedId]);

  // --- приложения ---

  const selectApp = useCallback(async (id) => {
    if (!id || id === currentIdRef.current) return true;
    const seq = ++loadSeqRef.current;
    if (currentIdRef.current && chatRef.current.status !== 'working') {
      // При переходе несохранённые правки досохраняются, чтобы не потерять работу.
      // Пока агент работает, не сохраняем: наше сохранение перезаписало бы его правки.
      const saved = await flushSave();
      if (!saved) {
        showToast('Изменения не сохранились — исправьте ошибку, потом переключайте приложение.', 'error');
        return false;
      }
    }
    try {
      const [app, chatData] = await Promise.all([api.getApp(id), api.getChat(id)]);
      if (seq !== loadSeqRef.current) return false;
      putCurrentId(id);
      putDoc({ app, past: [], future: [] });
      putChat({
        messages: chatData.messages || [],
        status: chatData.status || 'idle',
        error: chatData.error || null,
        usage: chatData.usage || null,
      });
      putPageId(app.pages[0]?.id || null);
      putSelectedId(null);
      putSaveState('saved');
      document.title = `${app.name} — Мастерская`;
      try {
        localStorage.setItem(LAST_APP_KEY, id);
      } catch {
        // localStorage может быть недоступен — запоминание последнего приложения не обязательно
      }
      setApps((prev) => prev.map((a) => (a.id === id ? { ...a, name: app.name, kind: app.kind, scope: app.scope, pages: app.pages.length, valid: true } : a)));
      return true;
    } catch (err) {
      if (seq === loadSeqRef.current) showToast('Не удалось открыть приложение: ' + err.message, 'error');
      return false;
    }
  }, [flushSave, putChat, putCurrentId, putDoc, putPageId, putSaveState, putSelectedId, showToast]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [list, templateList, libraryItems] = await Promise.all([api.listApps(), api.listTemplates(), api.getLibrary()]);
        if (cancelled) return;
        setApps(list);
        setTemplates(templateList);
        setLibrary(libraryItems);
        setBoot({ phase: 'ready', error: '' });
        if (list.length > 0) {
          let stored = null;
          try {
            stored = localStorage.getItem(LAST_APP_KEY);
          } catch {
            stored = null;
          }
          const pick = list.find((a) => a.id === stored) || list[0];
          await selectApp(pick.id);
        }
      } catch (err) {
        if (!cancelled) setBoot({ phase: 'error', error: err.message });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectApp]);

  const createApp = useCallback(async (name, template = 'blank', kind = 'site', scope = 'project') => {
    const created = await api.createApp(String(name || '').trim(), template, kind, scope);
    setApps((prev) => [
      { id: created.id, name: created.app.name, kind: created.app.kind, scope: created.app.scope || 'project', pages: created.app.pages.length, valid: true, updatedAt: Date.now() },
      ...prev,
    ]);
    await selectApp(created.id);
    return created.id;
  }, [selectApp]);

  const duplicateApp = useCallback(async (id) => {
    if (id === currentIdRef.current) {
      const saved = await flushSave();
      if (!saved) return null;
    }
    const created = await api.duplicateApp(id);
    setApps((prev) => [
      { id: created.id, name: created.app.name, kind: created.app.kind, scope: created.app.scope || 'project', pages: created.app.pages.length, valid: true, updatedAt: Date.now() },
      ...prev,
    ]);
    await selectApp(created.id);
    return created.id;
  }, [flushSave, selectApp]);

  const saveAsTemplate = useCallback(async (id, title) => {
    if (chatRef.current.status === 'working') {
      showToast('Агент работает — сохраните основу после ответа.', 'info');
      return null;
    }
    if (id === currentIdRef.current) {
      const saved = await flushSave();
      if (!saved) return null;
    }
    const created = await api.saveAsTemplate(id, title, '');
    try {
      setTemplates(await api.listTemplates());
    } catch (err) {
      showToast('Основа сохранена, но список основ не обновился: ' + err.message, 'error');
    }
    return created.template;
  }, [flushSave, showToast]);

  const renameApp = useCallback(async (id, name) => {
    const saved = await api.renameApp(id, String(name || '').trim());
    setApps((prev) => prev.map((a) => (a.id === id ? { ...a, name: saved.name } : a)));
    if (currentIdRef.current === id && docRef.current.app) {
      putDoc({ ...docRef.current, app: { ...docRef.current.app, name: saved.name } });
      document.title = `${saved.name} — Мастерская`;
    }
    return saved;
  }, [putDoc]);

  const deleteApp = useCallback(async (id) => {
    await api.deleteApp(id);
    if (currentIdRef.current === id) {
      loadSeqRef.current += 1;
      putCurrentId(null);
      putDoc({ app: null, past: [], future: [] });
      putPageId(null);
      putSelectedId(null);
      putChat(EMPTY_CHAT);
      putSaveState('saved');
      document.title = 'Мастерская';
      try {
        localStorage.removeItem(LAST_APP_KEY);
      } catch {
        // не критично
      }
      const list = await api.listApps();
      setApps(list);
      if (list.length > 0) await selectApp(list[0].id);
    } else {
      setApps((prev) => prev.filter((a) => a.id !== id));
    }
  }, [putChat, putCurrentId, putDoc, putPageId, putSaveState, putSelectedId, selectApp]);

  // --- страницы ---

  const selectPage = useCallback((id) => {
    putPageId(id);
    putSelectedId(null);
  }, [putPageId, putSelectedId]);

  const addPage = useCallback(() => {
    const app = docRef.current.app;
    if (!app) return;
    if (app.pages.length >= 30) {
      showToast('Больше 30 страниц не нужно — лучше разбить на отдельные приложения.', 'info');
      return;
    }
    const titles = new Set(app.pages.map((page) => page.title));
    let number = app.pages.length + 1;
    let title = `Страница ${number}`;
    while (titles.has(title)) {
      number += 1;
      title = `Страница ${number}`;
    }
    const page = { id: newId('p_'), title, blocks: [] };
    applyDoc({ ...app, pages: [...app.pages, page] }, { snapshot: true });
    putPageId(page.id);
    putSelectedId(null);
  }, [applyDoc, putPageId, putSelectedId, showToast]);

  const renamePage = useCallback((id, title) => {
    const app = docRef.current.app;
    if (!app) return;
    applyDoc(replacePage(app, id, (page) => ({ ...page, title })), { snapshot: false });
  }, [applyDoc]);

  const deletePage = useCallback((id) => {
    const app = docRef.current.app;
    if (!app || app.pages.length <= 1) return;
    const index = app.pages.findIndex((page) => page.id === id);
    if (index < 0) return;
    const pages = app.pages.filter((page) => page.id !== id);
    applyDoc({ ...app, pages }, { snapshot: true });
    if (pageIdRef.current === id) {
      const next = pages[Math.min(index, pages.length - 1)];
      putPageId(next.id);
      putSelectedId(null);
    }
  }, [applyDoc, putPageId, putSelectedId]);

  // --- блоки ---

  const patchProps = useCallback((blockId, patch) => {
    const app = docRef.current.app;
    const pid = pageIdRef.current;
    if (!app || !pid) return;
    applyDoc(replaceBlock(app, pid, blockId, (block) => ({ ...block, props: { ...block.props, ...patch } })), { snapshot: false });
  }, [applyDoc]);

  const patchStyle = useCallback((blockId, patch, withSnapshot = true) => {
    const app = docRef.current.app;
    const pid = pageIdRef.current;
    if (!app || !pid) return;
    applyDoc(replaceBlock(app, pid, blockId, (block) => {
      const style = { ...(block.style || {}) };
      for (const [key, value] of Object.entries(patch)) {
        if (value === '' || value === null || value === undefined) delete style[key];
        else style[key] = value;
      }
      return { ...block, style };
    }), { snapshot: withSnapshot });
  }, [applyDoc]);

  const resetStyle = useCallback((blockId) => {
    const app = docRef.current.app;
    const pid = pageIdRef.current;
    if (!app || !pid) return;
    applyDoc(replaceBlock(app, pid, blockId, (block) => ({ ...block, style: {} })), { snapshot: true });
  }, [applyDoc]);

  const insertBlock = useCallback((index, type) => {
    const app = docRef.current.app;
    const pid = pageIdRef.current;
    if (!app || !pid) return;
    const block = createBlock(type);
    applyDoc(replacePage(app, pid, (page) => {
      const blocks = [...page.blocks];
      blocks.splice(Math.min(Math.max(0, index), blocks.length), 0, block);
      return { ...page, blocks };
    }), { snapshot: true });
    putSelectedId(block.id);
  }, [applyDoc, putSelectedId]);

  const reorderBlocks = useCallback((from, to) => {
    const app = docRef.current.app;
    const pid = pageIdRef.current;
    if (!app || !pid) return;
    applyDoc(replacePage(app, pid, (page) => {
      if (from < 0 || to < 0 || from >= page.blocks.length || to >= page.blocks.length) return page;
      const blocks = [...page.blocks];
      const [moved] = blocks.splice(from, 1);
      blocks.splice(to, 0, moved);
      return { ...page, blocks };
    }), { snapshot: true });
  }, [applyDoc]);

  const deleteBlock = useCallback((blockId) => {
    const app = docRef.current.app;
    const pid = pageIdRef.current;
    if (!app || !pid) return;
    applyDoc(replacePage(app, pid, (page) => ({ ...page, blocks: page.blocks.filter((block) => block.id !== blockId) })), { snapshot: true });
    if (selectedIdRef.current === blockId) putSelectedId(null);
  }, [applyDoc, putSelectedId]);

  const duplicateBlock = useCallback((blockId) => {
    const app = docRef.current.app;
    const pid = pageIdRef.current;
    if (!app || !pid) return;
    let copy = null;
    applyDoc(replacePage(app, pid, (page) => {
      const index = page.blocks.findIndex((block) => block.id === blockId);
      if (index < 0) return page;
      copy = { ...structuredClone(page.blocks[index]), id: newId('b_') };
      const blocks = [...page.blocks];
      blocks.splice(index + 1, 0, copy);
      return { ...page, blocks };
    }), { snapshot: true });
    if (copy) putSelectedId(copy.id);
  }, [applyDoc, putSelectedId]);

  const patchTheme = useCallback((patch) => {
    const app = docRef.current.app;
    if (!app) return;
    applyDoc({ ...app, theme: { ...app.theme, ...patch } }, { snapshot: false });
  }, [applyDoc]);

  const applyThemePreset = useCallback((presetTheme) => {
    const app = docRef.current.app;
    if (!app) return;
    snapshot();
    applyDoc({ ...app, theme: { ...app.theme, ...presetTheme } }, { snapshot: false });
  }, [applyDoc, snapshot]);

  const patchKind = useCallback((kind) => {
    const app = docRef.current.app;
    const id = currentIdRef.current;
    if (!app || !kind || app.kind === kind) return;
    applyDoc({ ...app, kind }, { snapshot: true });
    if (id) setApps((prev) => prev.map((a) => (a.id === id ? { ...a, kind } : a)));
  }, [applyDoc]);

  const patchScope = useCallback((scope) => {
    const app = docRef.current.app;
    const id = currentIdRef.current;
    if (!app || !scope || app.scope === scope) return;
    applyDoc({ ...app, scope }, { snapshot: true });
    if (id) setApps((prev) => prev.map((a) => (a.id === id ? { ...a, scope } : a)));
  }, [applyDoc]);

  const uploadImage = useCallback(async (dataBase64) => {
    const id = currentIdRef.current;
    if (!id) throw new Error('Нет открытого приложения.');
    const raw = String(dataBase64 || '');
    if (!raw) throw new Error('Пустой файл.');
    if (Math.floor((raw.length * 3) / 4) > MAX_IMAGE_BYTES) throw new Error('Картинка больше 6 МБ — сожмите её.');
    return api.uploadAsset(id, raw);
  }, []);

  const replaceImage = useCallback(async (blockId, field, file) => {
    const startId = currentIdRef.current;
    if (!startId || !docRef.current.app) return;
    try {
      const base64 = await readImageBase64(file);
      const url = await uploadImage(base64);
      const current = docRef.current.app;
      const pid = pageIdRef.current;
      if (currentIdRef.current !== startId || !current || !pid) return;
      if (!findBlock(current, blockId)) return;
      applyDoc(
        replaceBlock(current, pid, blockId, (block) => ({ ...block, props: { ...block.props, [field]: url } })),
        { snapshot: true },
      );
    } catch (err) {
      showToast(err.message || 'Не удалось загрузить картинку.', 'error');
    }
  }, [applyDoc, showToast, uploadImage]);

  // --- чат ---

  const reloadAfterAgent = useCallback(async (id) => {
    if (currentIdRef.current !== id) return;
    try {
      const app = await api.getApp(id);
      if (currentIdRef.current !== id) return;
      putDoc({ app, past: [], future: [] });
      putSaveState('saved');
      if (!app.pages.some((page) => page.id === pageIdRef.current)) putPageId(app.pages[0]?.id || null);
      if (selectedIdRef.current && !findBlock(app, selectedIdRef.current)) putSelectedId(null);
      setApps((prev) => prev.map((a) => (a.id === id ? { ...a, name: app.name, kind: app.kind, scope: app.scope, pages: app.pages.length, valid: true } : a)));
      document.title = `${app.name} — Мастерская`;
    } catch (err) {
      showToast('Агент оставил некорректный app.json: ' + err.message, 'error');
    }
  }, [putDoc, putPageId, putSaveState, putSelectedId, showToast]);

  useEffect(() => {
    const id = currentId;
    if (!id || chat.status !== 'working') return undefined;
    let cancelled = false;
    let timer = null;
    let failures = 0;
    const tick = async () => {
      try {
        const data = await api.getChat(id);
        if (cancelled) return;
        putChat({
          messages: data.messages || [],
          status: data.status || 'idle',
          error: data.error || null,
          usage: data.usage || null,
        });
        if (data.status !== 'working') {
          await reloadAfterAgent(id);
          return;
        }
      } catch (err) {
        if (cancelled) return;
        failures += 1;
        if (failures >= 4) {
          putChat({ ...chatRef.current, status: 'idle', error: err.message });
          showToast('Не удалось получить ответ агента: ' + err.message, 'error');
          return;
        }
      }
      timer = setTimeout(tick, CHAT_POLL_MS);
    };
    timer = setTimeout(tick, CHAT_POLL_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [currentId, chat.status, putChat, reloadAfterAgent, showToast]);

  const sendChat = useCallback(async (text) => {
    const id = currentIdRef.current;
    const clean = String(text || '').trim();
    if (!id || !clean || chatRef.current.status === 'working') return false;
    const saved = await flushSave();
    if (!saved) {
      showToast('Изменения не сохранились — агент их не увидит. Исправьте ошибку и повторите.', 'error');
      return false;
    }
    const previous = chatRef.current;
    putChat({
      messages: [...previous.messages, { role: 'user', text: clean, at: Date.now() }],
      status: 'working',
      error: null,
      usage: previous.usage || null,
    });
    try {
      await api.sendChat(id, clean);
      return true;
    } catch (err) {
      if (currentIdRef.current === id) putChat({ ...previous, error: err.message });
      showToast(err.message, 'error');
      return false;
    }
  }, [flushSave, putChat, showToast]);

  const stopChat = useCallback(async () => {
    const id = currentIdRef.current;
    if (!id) return;
    try {
      await api.stopChat(id);
    } catch (err) {
      showToast('Не удалось остановить агента: ' + err.message, 'error');
    }
  }, [showToast]);

  const newChat = useCallback(async () => {
    const id = currentIdRef.current;
    if (!id) return;
    try {
      await api.newChat(id);
      if (currentIdRef.current === id) putChat({ ...EMPTY_CHAT });
    } catch (err) {
      showToast('Не удалось начать новый чат: ' + err.message, 'error');
    }
  }, [putChat, showToast]);

  const openBaseFolder = useCallback(async (id) => {
    try {
      await api.openBaseFolder(id);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  const launchBase = useCallback(async (id) => {
    try {
      await api.launchBase(id);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  const removeBase = useCallback(async (id) => {
    const result = await api.removeBase(id);
    setLibrary((prev) => prev.filter((item) => item.id !== id));
    return result;
  }, []);

  const openBaseInEditor = useCallback(async (id) => {
    const result = await api.openBaseInEditor(id);
    setApps(await api.listApps());
    await selectApp(result.appId);
    return result;
  }, [selectApp]);

  // --- горячие клавиши ---

  useEffect(() => {
    const onKey = (event) => {
      const target = event.target;
      const tag = target && target.tagName ? target.tagName.toLowerCase() : '';
      const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable;
      if (event.ctrlKey || event.metaKey) {
        const key = event.key.toLowerCase();
        if (key === 's') {
          event.preventDefault();
          saveNow();
          return;
        }
        if (key !== 'z' && key !== 'y') return;
        if (typing || chatRef.current.status === 'working') return;
        event.preventDefault();
        if (key === 'y' || (key === 'z' && event.shiftKey)) redo();
        else undo();
        return;
      }
      if (typing || chatRef.current.status === 'working' || !docRef.current.app) return;
      if (event.key === 'Escape' && selectedIdRef.current) {
        putSelectedId(null);
        return;
      }
      const selected = selectedIdRef.current;
      if (selected && (event.key === 'Delete' || event.key === 'Backspace') && findBlock(docRef.current.app, selected)) {
        event.preventDefault();
        deleteBlock(selected);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deleteBlock, putSelectedId, redo, saveNow, undo]);

  return {
    apps,
    templates,
    library,
    boot,
    doc,
    currentId,
    pageId,
    selectedId,
    mode,
    device,
    saveState,
    chat,
    toast,
    showToast,
    setMode,
    setDevice,
    actions: {
      showToast,
      saveNow,
      selectApp,
      createApp,
      duplicateApp,
      saveAsTemplate,
      renameApp,
      deleteApp,
      selectPage,
      addPage,
      renamePage,
      deletePage,
      setSelectedId: putSelectedId,
      snapshot,
      undo,
      redo,
      insertBlock,
      reorderBlocks,
      deleteBlock,
      duplicateBlock,
      patchProps,
      patchStyle,
      resetStyle,
      patchTheme,
      applyThemePreset,
      patchKind,
      patchScope,
      uploadImage,
      replaceImage,
      sendChat,
      stopChat,
      newChat,
      openBaseFolder,
      launchBase,
      removeBase,
      openBaseInEditor,
    },
  };
}
