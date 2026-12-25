import { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Copy,
  MousePointer2,
  Palette,
  Plus,
  Trash2,
  Wrench,
  Upload,
  X,
} from 'lucide-react';
import { BLOCKS, effectiveStyle } from './blocks';
import { IMAGE_TYPES, readImageBase64 } from './imageFile';
import { KINDS, kindInfo } from './kinds';
import { SCOPES, scopeInfo } from './scopes';
import { BG_OPTIONS, FG_OPTIONS, FONT_OPTIONS, THEME_COLORS, THEME_PRESETS } from './theme';
import { ColorRow, Segmented } from './inspector/controls';
import BlockFields from './inspector/BlockFields';
import InspectorTools from './InspectorTools';

const SIZE_OPTIONS = [
  { value: 's', label: 'S', title: 'Компактный блок' },
  { value: 'm', label: 'M', title: 'Обычный блок' },
  { value: 'l', label: 'L', title: 'Крупный блок' },
];

const WIDTH_OPTIONS = [
  { value: 'full', label: '100%', title: 'На всю ширину' },
  { value: 'half', label: '50%', title: 'Половина ширины' },
  { value: 'third', label: '33%', title: 'Треть ширины' },
];

const ALIGN_OPTIONS = [
  { value: 'left', title: 'По левому краю', icon: <AlignLeft size={16} /> },
  { value: 'center', title: 'По центру', icon: <AlignCenter size={16} /> },
  { value: 'right', title: 'По правому краю', icon: <AlignRight size={16} /> },
];

function BlockPanel({ app, page, block, actions, locked }) {
  const def = BLOCKS[block.type];
  const style = effectiveStyle(block);
  const explicit = block.style || {};
  return (
    <>
      <div className="insp-head">
        <span className="insp-badge">
          <def.Icon size={17} strokeWidth={1.9} />
        </span>
        <div className="insp-head-text">
          <div className="insp-title">{def.label}</div>
          <div className="insp-crumb">Страница «{page.title || 'Без названия'}»</div>
        </div>
        <div className="insp-head-actions">
          <button
            type="button"
            className="icon-btn"
            title="Дублировать блок"
            aria-label="Дублировать блок"
            disabled={locked}
            onClick={() => actions.duplicateBlock(block.id)}
          >
            <Copy size={16} />
          </button>
          <button
            type="button"
            className="icon-btn danger"
            title="Удалить блок"
            aria-label="Удалить блок"
            disabled={locked}
            onClick={() => actions.deleteBlock(block.id)}
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>
      <fieldset className="plain-fieldset insp-fieldset" disabled={locked}>
        <div className="insp-scroll">
          {def.note ? <div className="insp-note">{def.note}</div> : null}
          <BlockFields block={block} app={app} actions={actions} />

          <div className="insp-section-title">Оформление</div>
          <ColorRow
            label="Фон"
            value={style.background || ''}
            tokens={BG_OPTIONS}
            kind="bg"
            theme={app.theme}
            onChange={(value) => actions.patchStyle(block.id, { background: value }, true)}
            onSnapshot={actions.snapshot}
          />
          <ColorRow
            label="Текст"
            value={style.color || ''}
            tokens={FG_OPTIONS}
            kind="fg"
            theme={app.theme}
            onChange={(value) => actions.patchStyle(block.id, { color: value }, true)}
            onSnapshot={actions.snapshot}
          />
          <div className="style-row">
            <div className="style-label">Размер</div>
            <Segmented
              options={SIZE_OPTIONS}
              value={style.size || 'm'}
              onChange={(value) => actions.patchStyle(block.id, { size: value }, true)}
            />
          </div>
          <div className="style-row">
            <div className="style-label">Ширина</div>
            <Segmented
              options={WIDTH_OPTIONS}
              value={style.width || 'full'}
              onChange={(value) => actions.patchStyle(block.id, { width: value }, true)}
            />
          </div>
          <div className="style-row">
            <div className="style-label">Выравнивание</div>
            <Segmented
              options={ALIGN_OPTIONS}
              value={style.align || 'left'}
              onChange={(value) => actions.patchStyle(block.id, { align: value }, true)}
            />
          </div>
          {Object.keys(explicit).length > 0 ? (
            <button type="button" className="ui-btn ui-btn-small ui-btn-ghost insp-reset" onClick={() => actions.resetStyle(block.id)}>
              Сбросить оформление блока
            </button>
          ) : null}
        </div>
      </fieldset>
    </>
  );
}

function ThemeBackgroundField({ value, uploadImage, onSnapshot, onChange }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const base64 = await readImageBase64(file);
      const url = await uploadImage(base64);
      onSnapshot();
      onChange(url);
    } catch (err) {
      setError(err.message || 'Не удалось загрузить фон.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="field">
      <span className="field-label">Общий фон сайта / приложения</span>
      <input ref={inputRef} type="file" accept={IMAGE_TYPES.join(',')} hidden onChange={handleFile} />
      {value ? (
        <div className="image-thumb">
          <img src={value} alt="" />
          <div className="image-thumb-actions">
            <button type="button" className="ui-btn ui-btn-small" disabled={busy} onClick={() => inputRef.current?.click()}>
              {busy ? 'Загрузка…' : 'Заменить'}
            </button>
            <button
              type="button"
              className="ui-btn ui-btn-small ui-btn-ghost"
              disabled={busy}
              onClick={() => {
                onSnapshot();
                onChange('');
              }}
            >
              <X size={13} /> Убрать
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="image-drop" disabled={busy} onClick={() => inputRef.current?.click()}>
          <Upload size={16} />
          <span>{busy ? 'Загрузка…' : 'Загрузить общий фон'}</span>
        </button>
      )}
      <div className="field-hint">
        Подкладывается под все страницы и блоки. Прозрачные блоки показывают фон; у карточек и обложек фон свой.
      </div>
      {error ? <div className="field-error">{error}</div> : null}
    </div>
  );
}

function AppNameField({ app, actions, locked }) {
  const [value, setValue] = useState(app.name || '');
  useEffect(() => {
    setValue(app.name || '');
  }, [app.id, app.name]);

  const commit = async () => {
    const clean = value.trim();
    if (!clean || clean === app.name) {
      setValue(app.name || '');
      return;
    }
    try {
      await actions.renameApp(app.id, clean);
    } catch (err) {
      actions.showToast(err.message, 'error');
      setValue(app.name || '');
    }
  };

  return (
    <label className="field">
      <span className="field-label">Название приложения</span>
      <input
        className="input"
        type="text"
        value={value}
        maxLength={60}
        disabled={locked}
        onFocus={() => actions.snapshot()}
        onChange={(event) => setValue(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
      />
    </label>
  );
}

function EmptyBlockPanel({ onTools, onApp }) {
  return (
    <>
      <div className="insp-head">
        <span className="insp-badge"><MousePointer2 size={17} strokeWidth={1.9} /></span>
        <div className="insp-head-text">
          <div className="insp-title">Блок</div>
          <div className="insp-crumb">Ничего не выбрано</div>
        </div>
      </div>
      <fieldset className="plain-fieldset insp-fieldset">
        <div className="insp-scroll">
          <div className="insp-empty">
            <span className="insp-empty-icon"><MousePointer2 size={22} /></span>
            <strong>Выберите блок на холсте</strong>
            <p>Нажмите на блок, чтобы изменить текст, цвет, размер и порядок. Или добавьте новый инструмент из библиотеки.</p>
            <div className="insp-empty-actions">
              <button type="button" className="ui-btn ui-btn-small ui-btn-primary" onClick={onTools}>
                <Wrench size={14} /> Инструменты
              </button>
              <button type="button" className="ui-btn ui-btn-small" onClick={onApp}>
                <Palette size={14} /> Оформление
              </button>
            </div>
          </div>
        </div>
      </fieldset>
    </>
  );
}

function ThemePanel({ app, page, actions, locked }) {
  const kind = kindInfo(app.kind);
  const scope = scopeInfo(app.scope);
  const themeIs = (preset) =>
    ['bg', 'text', 'surface', 'accent', 'font'].every((key) => app.theme[key] === preset.theme[key]);
  const kindOptions = KINDS.map((item) => ({
    value: item.id,
    label: item.short,
    title: item.hint,
    icon: <item.Icon size={15} />,
  }));
  const scopeOptions = SCOPES.map((item) => ({
    value: item.id,
    label: item.label,
    title: item.hint,
  }));
  return (
    <>
      <div className="insp-head">
        <span className="insp-badge">
          <Palette size={17} strokeWidth={1.9} />
        </span>
        <div className="insp-head-text">
          <div className="insp-title">Приложение</div>
          <div className="insp-crumb">{app.name}</div>
        </div>
      </div>
      <fieldset className="plain-fieldset insp-fieldset" disabled={locked}>
        <div className="insp-scroll">
          <div className="insp-section-title first">Приложение</div>
          <AppNameField app={app} actions={actions} locked={locked} />

          <div className="insp-section-title">Назначение</div>
          <Segmented
            options={scopeOptions}
            value={app.scope || 'project'}
            onChange={(value) => actions.patchScope(value)}
          />
          <div className="field-hint kind-hint">{scope.hint}</div>

          <div className="insp-section-title">Тип приложения</div>
          <Segmented options={kindOptions} value={app.kind || 'site'} onChange={(value) => actions.patchKind(value)} />
          <div className="field-hint kind-hint">{kind.hint}</div>

          <div className="insp-section-title">Готовые темы</div>
          <div className="theme-presets">
            {THEME_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`theme-preset${themeIs(preset) ? ' is-active' : ''}`}
                title={`Тема «${preset.title}»`}
                aria-pressed={themeIs(preset)}
                onClick={() => actions.applyThemePreset(preset.theme)}
              >
                <span className="theme-preset-chip" style={{ background: preset.theme.bg, color: preset.theme.text }}>
                  <span className="theme-preset-aa">Aa</span>
                  <span className="theme-preset-dots">
                    <i style={{ background: preset.theme.accent }} />
                    <i style={{ background: preset.theme.surface }} />
                  </span>
                </span>
                <span className="theme-preset-name">{preset.title}</span>
              </button>
            ))}
          </div>

          <div className="insp-section-title">Свои цвета</div>
          {THEME_COLORS.map((item) => (
            <div className="style-row theme-row" key={item.key}>
              <div className="style-label">{item.label}</div>
              <label className="theme-color">
                <span className="theme-hex">{String(app.theme[item.key]).toUpperCase()}</span>
                <span className="theme-dot" style={{ background: app.theme[item.key] }}>
                  <input
                    type="color"
                    value={app.theme[item.key]}
                    aria-label={item.label}
                    onFocus={() => actions.snapshot()}
                    onChange={(event) => actions.patchTheme({ [item.key]: event.target.value })}
                  />
                </span>
              </label>
            </div>
          ))}
          <div className="style-row">
            <div className="style-label">Шрифт</div>
            <select
              className="input theme-font"
              value={app.theme.font || 'sans'}
              onFocus={() => actions.snapshot()}
              onChange={(event) => actions.patchTheme({ font: event.target.value })}
            >
              {FONT_OPTIONS.map((font) => (
                <option key={font.value} value={font.value}>
                  {font.label}
                </option>
              ))}
            </select>
          </div>

          <div className="insp-section-title">Общий фон</div>
          <ThemeBackgroundField
            value={app.theme.backgroundImage || ''}
            uploadImage={actions.uploadImage}
            onSnapshot={actions.snapshot}
            onChange={(value) => actions.patchTheme({ backgroundImage: value })}
          />

          <div className="insp-section-title">Страницы</div>
          <div className="pages-list">
            {app.pages.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className={`pages-select${item.id === page.id ? ' is-active' : ''}`}
                onClick={() => actions.selectPage(item.id)}
              >
                <span className="pages-num">{index + 1}</span>
                <span>{item.title || 'Без названия'}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            className="ui-btn ui-btn-small"
            disabled={locked || app.pages.length >= 30}
            onClick={() => actions.addPage()}
          >
            <Plus size={14} /> Добавить страницу
          </button>

          <div className="insp-section-title">Текущая страница</div>
          <label className="field">
            <span className="field-label">Название вкладки</span>
            <input
              className="input"
              type="text"
              value={page.title}
              maxLength={40}
              onFocus={() => actions.snapshot()}
              onChange={(event) => actions.renamePage(page.id, event.target.value)}
            />
          </label>
          {app.pages.length > 1 ? (
            <button
              type="button"
              className="ui-btn ui-btn-small ui-btn-ghost ui-btn-danger-text"
              onClick={() => actions.requestDeletePage(page.id)}
            >
              <Trash2 size={14} /> Удалить страницу
            </button>
          ) : (
            <div className="field-hint">В приложении всегда остаётся хотя бы одна страница.</div>
          )}

          <div className="insp-hint">
            <MousePointer2 size={16} />
            <p>
              Нажмите на блок на холсте, чтобы изменить текст, цвет и размер. Переставляйте блоки за ручку
              слева вверху рамки, ширину меняйте за синюю ручку у правого края.
            </p>
          </div>

          <div className="insp-section-title">Приложение</div>
          <button
            type="button"
            className="ui-btn ui-btn-small ui-btn-ghost ui-btn-danger-text"
            title="Удалить приложение и перенести его папку в корзину"
            onClick={() => actions.requestDeleteApp()}
          >
            <Trash2 size={14} /> Удалить приложение
          </button>
          <div className="field-hint insp-delete-hint">
            Приложение переедет в projects\_удалённые — оттуда его можно вернуть вручную.
          </div>
        </div>
      </fieldset>
    </>
  );
}

const INSPECTOR_TABS = [
  { id: 'block', label: 'Блок' },
  { id: 'app', label: 'Приложение' },
  { id: 'tools', label: 'Инструменты' },
];

export default function Inspector({ app, page, block, actions, locked }) {
  const [tab, setTab] = useState(block ? 'block' : 'app');

  useEffect(() => {
    if (!block?.id) return;
    setTab((prev) => (prev === 'app' ? 'block' : prev));
  }, [block?.id]);

  return (
    <aside className="inspector" aria-label="Панель приложения">
      <div className="insp-tabs" role="tablist" aria-label="Разделы правой панели">
        {INSPECTOR_TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={tab === item.id ? 'is-active' : ''}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {tab === 'block' ? (
        block ? (
          <BlockPanel app={app} page={page} block={block} actions={actions} locked={locked} />
        ) : (
          <EmptyBlockPanel onTools={() => setTab('tools')} onApp={() => setTab('app')} />
        )
      ) : tab === 'app' ? (
        <ThemePanel app={app} page={page} actions={actions} locked={locked} />
      ) : (
        <InspectorTools
          app={app}
          page={page}
          actions={actions}
          locked={locked}
          onAdded={() => setTab('block')}
        />
      )}
    </aside>
  );
}
