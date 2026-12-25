import { useEffect, useState } from 'react';
import { AppWindow, Play, RefreshCw } from 'lucide-react';
import { api } from './api';

const POLL_ATTEMPTS = 12;
const POLL_DELAY_MS = 500;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default function EmbedBlock({ block, app, mode }) {
  const props = block.props || {};
  const baseId = props.baseId || '';
  const explicitUrl = props.url || '';
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(Boolean(baseId) && mode === 'view');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (mode !== 'view' || !baseId) return undefined;
    let cancelled = false;
    setLoading(true);
    setNotice('');
    api
      .getBasePreview(baseId)
      .then((next) => {
        if (!cancelled) setPreview(next);
      })
      .catch((err) => {
        if (!cancelled) setNotice(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, baseId]);

  if (mode !== 'view') {
    return (
      <div className="blk-inner">
        <div className="embed-placeholder">
          <span className="embed-placeholder-icon">
            <AppWindow size={22} />
          </span>
          <span className="embed-placeholder-text">
            <strong>{props.title || app.name || 'Приложение'}</strong>
            <span>{explicitUrl || 'Локальное приложение подключится в режиме «Смотреть».'}</span>
          </span>
        </div>
      </div>
    );
  }

  const frame = props.frame === 'phone' || (preview && preview.frame === 'phone') ? 'phone' : 'wide';
  if (baseId && loading) {
    return (
      <div className="blk-inner">
        <div className="embed-placeholder">
          <span className="embed-placeholder-text">
            <strong>{props.title || app.name || 'Приложение'}</strong>
            <span>Проверяю локальный сервер приложения…</span>
          </span>
        </div>
      </div>
    );
  }

  const url = baseId ? (preview && preview.ready ? preview.url : '') : explicitUrl;
  const ready = Boolean(url);

  const loadPreview = async () => {
    if (!baseId) return null;
    try {
      const next = await api.getBasePreview(baseId);
      setPreview(next);
      return next;
    } catch (err) {
      setNotice(err.message);
      return null;
    }
  };

  const refresh = async () => {
    setBusy(true);
    setNotice('');
    await loadPreview();
    setBusy(false);
  };

  const startAndCheck = async () => {
    if (!baseId || busy) return;
    setBusy(true);
    setNotice('Запускаю приложение…');
    try {
      await api.launchBase(baseId);
      let next = null;
      for (let attempt = 0; attempt < POLL_ATTEMPTS; attempt += 1) {
        await sleep(POLL_DELAY_MS);
        next = await api.getBasePreview(baseId);
        if (next && next.ready) break;
      }
      if (next && next.ready) {
        setPreview(next);
        setNotice('');
      } else {
        setNotice('Приложение запущено, но сервер пока не отвечает. Нажмите «Обновить».');
      }
    } catch (err) {
      setNotice(err.message || 'Не удалось запустить приложение.');
    } finally {
      setBusy(false);
    }
  };

  if (!ready) {
    return (
      <div className="blk-inner">
        <div className="embed-gate">
          <span className="embed-placeholder-icon">
            <AppWindow size={24} />
          </span>
          <strong>{props.title || app.name || 'Приложение'}</strong>
          <p>Приложение не запущено. Нажмите «Запустить и показать» — поднимется локальный сервер, и здесь появится интерфейс.</p>
          <div className="embed-gate-actions">
            {baseId ? (
              <button type="button" className="site-btn" disabled={busy} onClick={startAndCheck}>
                <Play size={15} /> {busy ? 'Запускаю…' : 'Запустить и показать'}
              </button>
            ) : null}
            {baseId ? (
              <button type="button" className="embed-refresh" disabled={busy} onClick={refresh}>
                <RefreshCw size={14} /> Обновить
              </button>
            ) : null}
          </div>
          {notice ? <div className="embed-notice">{notice}</div> : null}
        </div>
      </div>
    );
  }

  return (
    <div className="blk-inner">
      <div className={`embed-box${frame === 'phone' ? ' is-phone' : ''}`}>
        <iframe
          className="embed-frame"
          title={props.title || app.name || 'Приложение'}
          src={url}
          allow="serial; bluetooth; fullscreen"
        />
      </div>
    </div>
  );
}
