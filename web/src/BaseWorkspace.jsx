import { useCallback, useEffect, useState } from 'react';
import { FileText, FolderOpen, Lock, Play, RefreshCw, Save, SquarePen } from 'lucide-react';
import { api } from './api';
import BasePreview from './BasePreview';
import { categoryMeta } from './libraryMeta';

export default function BaseWorkspace({ item, onOpenFolder, onLaunch, onOpenEditor }) {
  const meta = categoryMeta(item.category);
  const [files, setFiles] = useState([]);
  const [filesLoading, setFilesLoading] = useState(true);
  const [filesError, setFilesError] = useState('');
  const [currentPath, setCurrentPath] = useState('');
  const [content, setContent] = useState('');
  const [original, setOriginal] = useState('');
  const [fileMeta, setFileMeta] = useState(null);
  const [loadingFile, setLoadingFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const [tab, setTab] = useState(item.preview && item.preview.ready ? 'ui' : item.preview ? 'ui' : 'code');
  const dirty = fileMeta !== null && content !== original;

  const loadFiles = useCallback(async () => {
    setFilesLoading(true);
    setFilesError('');
    try {
      setFiles(await api.getBaseFiles(item.id));
    } catch (err) {
      setFilesError(err.message);
    } finally {
      setFilesLoading(false);
    }
  }, [item.id]);

  useEffect(() => {
    setCurrentPath('');
    setContent('');
    setOriginal('');
    setFileMeta(null);
    setNotice(null);
    setFiles([]);
    setTab(item.preview ? 'ui' : 'code');
    loadFiles();
  }, [item.id, item.preview, loadFiles]);

  const openFile = async (file) => {
    if (dirty) {
      setNotice({ text: 'Есть несохранённые изменения — сохраните или нажмите «Отменить».', kind: 'error' });
      return;
    }
    if (!file.editable) {
      setCurrentPath(file.path);
      setFileMeta(null);
      setContent('');
      setOriginal('');
      setNotice({ text: `Файл «${file.path}» бинарный или больше 400 КБ — редактор его не откроет.`, kind: 'error' });
      return;
    }
    setLoadingFile(true);
    setNotice(null);
    try {
      const data = await api.getBaseFile(item.id, file.path);
      setCurrentPath(data.path);
      setContent(data.content);
      setOriginal(data.content);
      setFileMeta(data);
    } catch (err) {
      setCurrentPath(file.path);
      setFileMeta(null);
      setContent('');
      setOriginal('');
      setNotice({ text: err.message, kind: 'error' });
    } finally {
      setLoadingFile(false);
    }
  };

  const saveFile = async () => {
    if (!fileMeta || !dirty || saving) return;
    setSaving(true);
    setNotice(null);
    try {
      const result = await api.saveBaseFile(item.id, currentPath, content);
      setOriginal(content);
      setNotice({
        text: result.backup ? 'Сохранено. Прежняя версия лежит в backups\\bases.' : 'Сохранено.',
        kind: 'ok',
      });
    } catch (err) {
      setNotice({ text: 'Не сохранено: ' + err.message, kind: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <header className="base-topbar">
        <div className="base-title-wrap">
          <span className="base-title" title={item.name}>{item.name}</span>
          <span className="base-badge"><meta.Icon size={13} /> {meta.label}</span>
          <span className="scope-badge is-project">Моя программа</span>
        </div>
        <div className="seg base-view-tabs" role="tablist" aria-label="Что показать">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'ui'}
            className={tab === 'ui' ? 'is-active' : ''}
            onClick={() => setTab('ui')}
          >
            {item.preview?.label || 'Интерфейс'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'code'}
            className={tab === 'code' ? 'is-active' : ''}
            onClick={() => setTab('code')}
          >
            Код и файлы
          </button>
        </div>
        <div className="base-top-actions">
          <button type="button" className="ui-btn ui-btn-small ui-btn-primary" disabled={!item.exists} onClick={() => onOpenEditor(item)}>
            <SquarePen size={14} /> Открыть в конструкторе
          </button>
          <button type="button" className="ui-btn ui-btn-small" disabled={!item.exists} onClick={() => onOpenFolder(item.id)}>
            <FolderOpen size={14} /> Открыть папку
          </button>
          {item.canLaunch ? (
            <button type="button" className="ui-btn ui-btn-small ui-btn-primary" onClick={() => onLaunch(item.id)}>
              <Play size={14} /> Запустить
            </button>
          ) : null}
        </div>
      </header>

      {tab === 'ui' ? (
        <BasePreview item={item} onLaunch={onLaunch} onOpenFolder={onOpenFolder} />
      ) : (
      <div className="base-body">
        <aside className="base-info">
          <p className="base-summary">{item.summary}</p>
          {item.take ? (
            <div className="base-block">
              <div className="base-block-title">Что взять</div>
              <div className="base-block-text">{item.take}</div>
            </div>
          ) : null}
          <div className="base-block">
            <div className="base-block-title">Стек</div>
            <div className="base-block-text">{item.stack}</div>
          </div>
          {item.source ? (
            <div className="base-block">
              <div className="base-block-title">Источник</div>
              <div className="base-block-text">{item.source}</div>
            </div>
          ) : null}
          <div className="base-block">
            <div className="base-block-title">Папка</div>
            <div className="base-path">{item.path}</div>
          </div>
          {!item.exists ? <div className="base-missing">Папка не найдена на диске — файлы недоступны.</div> : null}
        </aside>

        <section className="base-files">
          <div className="base-pane-head">
            <span>
              Файлы <span className="base-count">{files.length}</span>
            </span>
            <button type="button" className="icon-btn" title="Обновить список файлов" onClick={loadFiles} disabled={filesLoading}>
              <RefreshCw size={14} />
            </button>
          </div>
          <div className="base-file-list">
            {filesLoading ? (
              <div className="base-placeholder">Читаю папку…</div>
            ) : filesError ? (
              <div className="base-error">{filesError}</div>
            ) : files.length === 0 ? (
              <div className="base-placeholder">Файлов нет</div>
            ) : (
              files.map((file) => (
                <button
                  key={file.path}
                  type="button"
                  className={`base-file${currentPath === file.path ? ' is-active' : ''}`}
                  title={`${file.path} · ${file.editable ? 'текст' : 'бинарный / большой'}`}
                  onClick={() => openFile(file)}
                >
                  {file.editable ? <FileText size={13} /> : <Lock size={12} />}
                  <span>{file.path}</span>
                </button>
              ))
            )}
          </div>
        </section>

        <section className="base-editor">
          <div className="base-editor-head">
            <div className="base-editor-name" title={currentPath}>
              {currentPath || 'Файл не выбран'}
            </div>
            {fileMeta && (
              <div className="base-editor-actions">
                {dirty ? (
                  <button
                    type="button"
                    className="ui-btn ui-btn-small ui-btn-ghost"
                    onClick={() => {
                      setContent(original);
                      setNotice(null);
                    }}
                  >
                    Отменить
                  </button>
                ) : null}
                <button type="button" className="ui-btn ui-btn-small ui-btn-primary" disabled={!dirty || saving} onClick={saveFile}>
                  <Save size={14} /> {saving ? 'Сохранение…' : 'Сохранить'}
                </button>
              </div>
            )}
          </div>
          {notice ? <div className={`base-status${notice.kind === 'error' ? ' is-error' : ''}`}>{notice.text}</div> : null}
          {loadingFile ? (
            <div className="base-placeholder">Открываю файл…</div>
          ) : fileMeta ? (
            <textarea
              className="base-textarea"
              spellCheck={false}
              value={content}
              aria-label={`Редактор файла ${currentPath}`}
              onChange={(event) => setContent(event.target.value)}
              onKeyDown={(event) => {
                if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
                  event.preventDefault();
                  saveFile();
                }
              }}
            />
          ) : (
            <div className="base-placeholder base-placeholder-big">
              <FileText size={26} />
              <span>Выберите файл слева, чтобы посмотреть и отредактировать его.</span>
            </div>
          )}
        </section>
      </div>
      )}
    </>
  );
}
