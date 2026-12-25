import { useState } from 'react';
import { FolderOpen, MonitorPlay, Play, RefreshCw } from 'lucide-react';
import { api } from './api';

export default function BasePreview({ item, onLaunch, onOpenFolder }) {
  const [preview, setPreview] = useState(item.preview || null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const refresh = async () => {
    setBusy(true);
    setNotice('');
    try {
      setPreview(await api.getBasePreview(item.id));
    } catch (err) {
      setNotice(err.message);
    } finally {
      setBusy(false);
    }
  };

  const startAndCheck = async () => {
    setBusy(true);
    setNotice('Запускаю приложение…');
    try {
      await onLaunch(item.id);
      let next = null;
      for (let attempt = 0; attempt < 12; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        next = await api.getBasePreview(item.id);
        if (next && next.ready) break;
      }
      if (next && next.ready) {
        setPreview(next);
        setNotice('');
      } else {
        setNotice('Приложение запущено, но сервер пока не отвечает. Нажмите «Обновить превью».');
      }
    } catch (err) {
      setNotice(err.message || 'Не удалось запустить приложение.');
    } finally {
      setBusy(false);
    }
  };

  if (!preview || !preview.ready) {
    const waitingForServer = item.preview && item.preview.kind === 'url';
    return (
      <div className="base-body base-preview-body">
        <div className="base-preview-empty">
          <div className="base-preview-empty-icon">
            <MonitorPlay size={26} />
          </div>
          <h3>{waitingForServer ? 'Интерфейс пока не открыт' : 'Собранного интерфейса для показа нет'}</h3>
          <p>{item.summary}</p>
          {waitingForServer ? (
            <>
              <p className="base-preview-hint">
                Это локальное веб-приложение. Нажмите «Запустить и показать» — оно поднимется, и здесь появится его окно.
              </p>
              <div className="base-preview-actions">
                {item.canLaunch ? (
                  <button type="button" className="ui-btn ui-btn-primary" disabled={busy} onClick={startAndCheck}>
                    <Play size={15} /> Запустить и показать
                  </button>
                ) : null}
                <button type="button" className="ui-btn" disabled={busy} onClick={refresh}>
                  <RefreshCw size={15} /> Обновить превью
                </button>
                <button type="button" className="ui-btn ui-btn-ghost" disabled={!item.exists} onClick={() => onOpenFolder(item.id)}>
                  <FolderOpen size={15} /> Открыть папку
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="base-preview-hint">
                У этого приложения нет веб-версии или скриншотов для встроенного показа. Откройте вкладку «Код и файлы» или папку проекта.
              </p>
              <div className="base-preview-actions">
                <button type="button" className="ui-btn" disabled={!item.exists} onClick={() => onOpenFolder(item.id)}>
                  <FolderOpen size={15} /> Открыть папку
                </button>
              </div>
            </>
          )}
          {notice ? <div className="base-preview-notice">{notice}</div> : null}
        </div>
      </div>
    );
  }

  if (preview.kind === 'url' || preview.kind === 'static') {
    return (
      <div className="base-body base-preview-body">
        <div className={`base-preview-frame-wrap${preview.frame === 'phone' ? ' is-phone' : ''}`}>
          <iframe className="base-preview-frame" title={`Интерфейс: ${item.name}`} src={preview.url} allow="serial; bluetooth; fullscreen" />
        </div>
      </div>
    );
  }

  if (preview.kind === 'images') {
    return (
      <div className="base-body base-preview-body">
        <div className="base-preview-gallery">
          {preview.images.map((image) => (
            <figure className="base-preview-shot" key={image.url}>
              <img src={image.url} alt={`Интерфейс ${item.name}`} loading="lazy" />
            </figure>
          ))}
        </div>
      </div>
    );
  }

  return null;
}
