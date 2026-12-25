import { useRef, useState } from 'react';
import { Plus, Trash2, Upload, X } from 'lucide-react';
import { BLOCKS, EMPTY_TARGET } from '../blocks';
import { IMAGE_TYPES, readImageBase64 } from '../imageFile';

function ImageField({ label, value, onChange, onSnapshot, uploadImage }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const pick = () => {
    if (uploading) return;
    setError('');
    inputRef.current?.click();
  };

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const base64 = await readImageBase64(file);
      const url = await uploadImage(base64);
      onSnapshot();
      onChange(url);
    } catch (err) {
      setError(err.message || 'Не удалось загрузить картинку.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <input ref={inputRef} type="file" accept={IMAGE_TYPES.join(',')} hidden onChange={handleFile} />
      {value ? (
        <div className="image-thumb">
          <img src={value} alt="" />
          <div className="image-thumb-actions">
            <button type="button" className="ui-btn ui-btn-small" onClick={pick} disabled={uploading}>
              {uploading ? 'Загрузка…' : 'Заменить'}
            </button>
            <button
              type="button"
              className="ui-btn ui-btn-small ui-btn-ghost"
              disabled={uploading}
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
        <button type="button" className="image-drop" onClick={pick} disabled={uploading}>
          <Upload size={16} />
          <span>{uploading ? 'Загрузка…' : 'Загрузить картинку'}</span>
        </button>
      )}
      <div className="field-hint">PNG, JPG, WebP или GIF, до 6 МБ</div>
      {error ? <div className="field-error">{error}</div> : null}
    </div>
  );
}

function TargetField({ label, value, app, onChange, onSnapshot }) {
  const target = value || EMPTY_TARGET;
  const kind = target.kind || '';
  const hasCurrentPage = app.pages.some((page) => page.id === target.pageId);
  const changeKind = (nextKind) => {
    onSnapshot();
    onChange({
      kind: nextKind,
      pageId: nextKind === 'page' ? target.pageId || app.pages[0]?.id || '' : '',
      url: nextKind === 'url' ? target.url || '' : '',
    });
  };
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <select className="input" value={kind} onFocus={onSnapshot} onChange={(event) => changeKind(event.target.value)}>
        <option value="">Не выбрано — кнопка скрыта в просмотре</option>
        <option value="page">Страница приложения</option>
        <option value="url">Ссылка</option>
      </select>
      {kind === 'page' ? (
        <select
          className="input"
          value={hasCurrentPage ? target.pageId : ''}
          onFocus={onSnapshot}
          onChange={(event) => onChange({ ...target, kind: 'page', pageId: event.target.value, url: '' })}
        >
          {hasCurrentPage ? null : <option value="">— выберите страницу —</option>}
          {app.pages.map((page) => (
            <option key={page.id} value={page.id}>
              {page.title || 'Без названия'}
            </option>
          ))}
        </select>
      ) : null}
      {kind === 'url' ? (
        <input
          className="input"
          type="text"
          value={target.url || ''}
          placeholder="https://…"
          onFocus={onSnapshot}
          onChange={(event) => onChange({ ...target, kind: 'url', pageId: '', url: event.target.value })}
        />
      ) : null}
    </div>
  );
}

function CardsField({ items, uploadImage, onChange, onSnapshot }) {
  const list = Array.isArray(items) ? items : [];
  const update = (index, patch) => onChange(list.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  return (
    <div className="field">
      <span className="field-label">Карточки</span>
      <div className="repeat-list">
        {list.map((item, index) => (
          <div className="repeat-item" key={index}>
            <div className="repeat-item-head">
              <span>Карточка {index + 1}</span>
              <button
                type="button"
                className="icon-btn icon-btn-small danger"
                title="Убрать карточку"
                onClick={() => {
                  onSnapshot();
                  onChange(list.filter((_, i) => i !== index));
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
            <input
              className="input"
              placeholder="Заголовок"
              maxLength={80}
              value={item.title || ''}
              onFocus={onSnapshot}
              onChange={(event) => update(index, { title: event.target.value })}
            />
            <textarea
              className="input"
              rows={2}
              placeholder="Описание"
              maxLength={300}
              value={item.text || ''}
              onFocus={onSnapshot}
              onChange={(event) => update(index, { text: event.target.value })}
            />
            <input
              className="input"
              placeholder="Приписка: цена или метка"
              maxLength={30}
              value={item.meta || ''}
              onFocus={onSnapshot}
              onChange={(event) => update(index, { meta: event.target.value })}
            />
            <ImageField
              label="Фон карточки"
              value={item.image || ''}
              onChange={(value) => update(index, { image: value })}
              onSnapshot={onSnapshot}
              uploadImage={uploadImage}
            />
          </div>
        ))}
      </div>
      {list.length < 8 ? (
        <button
          type="button"
          className="ui-btn ui-btn-small ui-btn-ghost add-item-btn"
          onClick={() => {
            onSnapshot();
            onChange([...list, { title: '', text: '', meta: '', image: '' }]);
          }}
        >
          <Plus size={14} /> Добавить карточку
        </button>
      ) : (
        <div className="field-hint">Больше 8 карточек не поместится — добавьте ещё один блок «Карточки».</div>
      )}
    </div>
  );
}

function ShortcutsField({ items, app, onChange, onSnapshot }) {
  const list = Array.isArray(items) ? items : [];
  const update = (index, patch) => onChange(list.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  return (
    <div className="field">
      <span className="field-label">Ярлыки</span>
      <div className="repeat-list">
        {list.map((item, index) => (
          <div className="repeat-item" key={index}>
            <div className="repeat-item-head">
              <span>Ярлык {index + 1}</span>
              <button
                type="button"
                className="icon-btn icon-btn-small danger"
                title="Убрать ярлык"
                onClick={() => {
                  onSnapshot();
                  onChange(list.filter((_, i) => i !== index));
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
            <input
              className="input"
              placeholder="Название"
              maxLength={60}
              value={item.label || ''}
              onFocus={onSnapshot}
              onChange={(event) => update(index, { label: event.target.value })}
            />
            <input
              className="input"
              placeholder="Подпись под названием"
              maxLength={120}
              value={item.hint || ''}
              onFocus={onSnapshot}
              onChange={(event) => update(index, { hint: event.target.value })}
            />
            <TargetField
              label="Куда ведёт"
              value={item.target}
              app={app}
              onChange={(value) => update(index, { target: value })}
              onSnapshot={onSnapshot}
            />
          </div>
        ))}
      </div>
      {list.length < 8 ? (
        <button
          type="button"
          className="ui-btn ui-btn-small ui-btn-ghost add-item-btn"
          onClick={() => {
            onSnapshot();
            onChange([...list, { label: '', hint: '', target: { ...EMPTY_TARGET } }]);
          }}
        >
          <Plus size={14} /> Добавить ярлык
        </button>
      ) : (
        <div className="field-hint">Больше 8 ярлыков не поместится — добавьте ещё один блок «Ярлыки».</div>
      )}
    </div>
  );
}

function CartItemsField({ items, onChange, onSnapshot }) {
  const list = Array.isArray(items) ? items : [];
  const update = (index, patch) => onChange(list.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  return (
    <div className="field">
      <span className="field-label">Товары</span>
      <div className="repeat-list">
        {list.map((item, index) => (
          <div className="repeat-item" key={index}>
            <div className="repeat-item-head">
              <span>Товар {index + 1}</span>
              <button
                type="button"
                className="icon-btn icon-btn-small danger"
                title="Убрать товар"
                onClick={() => {
                  onSnapshot();
                  onChange(list.filter((_, i) => i !== index));
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
            <input
              className="input"
              placeholder="Название"
              maxLength={80}
              value={item.title || ''}
              onFocus={onSnapshot}
              onChange={(event) => update(index, { title: event.target.value })}
            />
            <input
              className="input"
              placeholder="Цена (число)"
              maxLength={20}
              value={item.price || ''}
              onFocus={onSnapshot}
              onChange={(event) => update(index, { price: event.target.value })}
            />
            <input
              className="input"
              placeholder="Подпись (необязательно)"
              maxLength={80}
              value={item.note || ''}
              onFocus={onSnapshot}
              onChange={(event) => update(index, { note: event.target.value })}
            />
          </div>
        ))}
      </div>
      {list.length < 12 ? (
        <button
          type="button"
          className="ui-btn ui-btn-small ui-btn-ghost add-item-btn"
          onClick={() => {
            onSnapshot();
            onChange([...list, { title: '', price: '', note: '' }]);
          }}
        >
          <Plus size={14} /> Добавить товар
        </button>
      ) : (
        <div className="field-hint">В корзине не больше 12 товаров.</div>
      )}
    </div>
  );
}

function FaqItemsField({ items, onChange, onSnapshot }) {
  const list = Array.isArray(items) ? items : [];
  const update = (index, patch) => onChange(list.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  return (
    <div className="field">
      <span className="field-label">Вопросы</span>
      <div className="repeat-list">
        {list.map((item, index) => (
          <div className="repeat-item" key={index}>
            <div className="repeat-item-head">
              <span>Вопрос {index + 1}</span>
              <button
                type="button"
                className="icon-btn icon-btn-small danger"
                title="Убрать вопрос"
                onClick={() => {
                  onSnapshot();
                  onChange(list.filter((_, i) => i !== index));
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
            <input
              className="input"
              placeholder="Вопрос"
              maxLength={160}
              value={item.question || ''}
              onFocus={onSnapshot}
              onChange={(event) => update(index, { question: event.target.value })}
            />
            <textarea
              className="input"
              rows={2}
              placeholder="Ответ"
              maxLength={600}
              value={item.answer || ''}
              onFocus={onSnapshot}
              onChange={(event) => update(index, { answer: event.target.value })}
            />
          </div>
        ))}
      </div>
      {list.length < 10 ? (
        <button
          type="button"
          className="ui-btn ui-btn-small ui-btn-ghost add-item-btn"
          onClick={() => {
            onSnapshot();
            onChange([...list, { question: '', answer: '' }]);
          }}
        >
          <Plus size={14} /> Добавить вопрос
        </button>
      ) : (
        <div className="field-hint">Не больше 10 вопросов — добавьте ещё один блок.</div>
      )}
    </div>
  );
}

function ListField({ items, label = 'Пункты', placeholder = 'Пункт списка', max = 12, onChange, onSnapshot }) {
  const list = Array.isArray(items) ? items : [];
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="repeat-list">
        {list.map((item, index) => (
          <div className="repeat-item repeat-item-row" key={index}>
            <input
              className="input"
              placeholder={placeholder}
              maxLength={200}
              value={item}
              onFocus={onSnapshot}
              onChange={(event) => onChange(list.map((value, i) => (i === index ? event.target.value : value)))}
            />
            <button
              type="button"
              className="icon-btn icon-btn-small danger"
              title="Убрать пункт"
              onClick={() => {
                onSnapshot();
                onChange(list.filter((_, i) => i !== index));
              }}
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>
      {list.length < max ? (
        <button
          type="button"
          className="ui-btn ui-btn-small ui-btn-ghost add-item-btn"
          onClick={() => {
            onSnapshot();
            onChange([...list, '']);
          }}
        >
          <Plus size={14} /> Добавить пункт
        </button>
      ) : (
        <div className="field-hint">В списке не больше {max} пунктов.</div>
      )}
    </div>
  );
}

function StepsItemsField({ items, onChange, onSnapshot }) {
  const list = Array.isArray(items) ? items : [];
  const update = (index, patch) => onChange(list.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  return (
    <div className="field">
      <span className="field-label">Шаги</span>
      <div className="repeat-list">
        {list.map((item, index) => (
          <div className="repeat-item" key={index}>
            <div className="repeat-item-head">
              <span>Шаг {index + 1}</span>
              <button
                type="button"
                className="icon-btn icon-btn-small danger"
                title="Убрать шаг"
                onClick={() => {
                  onSnapshot();
                  onChange(list.filter((_, i) => i !== index));
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
            <input
              className="input"
              placeholder="Название шага"
              maxLength={80}
              value={item.title || ''}
              onFocus={onSnapshot}
              onChange={(event) => update(index, { title: event.target.value })}
            />
            <textarea
              className="input"
              rows={2}
              placeholder="Описание"
              maxLength={300}
              value={item.text || ''}
              onFocus={onSnapshot}
              onChange={(event) => update(index, { text: event.target.value })}
            />
          </div>
        ))}
      </div>
      {list.length < 8 ? (
        <button
          type="button"
          className="ui-btn ui-btn-small ui-btn-ghost add-item-btn"
          onClick={() => {
            onSnapshot();
            onChange([...list, { title: '', text: '' }]);
          }}
        >
          <Plus size={14} /> Добавить шаг
        </button>
      ) : (
        <div className="field-hint">Не больше 8 шагов.</div>
      )}
    </div>
  );
}

function ReviewsItemsField({ items, onChange, onSnapshot }) {
  const list = Array.isArray(items) ? items : [];
  const update = (index, patch) => onChange(list.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  return (
    <div className="field">
      <span className="field-label">Отзывы</span>
      <div className="repeat-list">
        {list.map((item, index) => (
          <div className="repeat-item" key={index}>
            <div className="repeat-item-head">
              <span>Отзыв {index + 1}</span>
              <button
                type="button"
                className="icon-btn icon-btn-small danger"
                title="Убрать отзыв"
                onClick={() => {
                  onSnapshot();
                  onChange(list.filter((_, i) => i !== index));
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
            <input
              className="input"
              placeholder="Имя клиента"
              maxLength={60}
              value={item.name || ''}
              onFocus={onSnapshot}
              onChange={(event) => update(index, { name: event.target.value })}
            />
            <textarea
              className="input"
              rows={2}
              placeholder="Текст отзыва"
              maxLength={300}
              value={item.text || ''}
              onFocus={onSnapshot}
              onChange={(event) => update(index, { text: event.target.value })}
            />
            <input
              className="input"
              placeholder="Роль или город"
              maxLength={40}
              value={item.meta || ''}
              onFocus={onSnapshot}
              onChange={(event) => update(index, { meta: event.target.value })}
            />
          </div>
        ))}
      </div>
      {list.length < 8 ? (
        <button
          type="button"
          className="ui-btn ui-btn-small ui-btn-ghost add-item-btn"
          onClick={() => {
            onSnapshot();
            onChange([...list, { name: '', text: '', meta: '' }]);
          }}
        >
          <Plus size={14} /> Добавить отзыв
        </button>
      ) : (
        <div className="field-hint">Не больше 8 отзывов.</div>
      )}
    </div>
  );
}

export default function BlockFields({ block, app, actions }) {
  const def = BLOCKS[block.type];
  const props = block.props || {};
  const patch = (key, value) => actions.patchProps(block.id, { [key]: value });
  const common = { onSnapshot: actions.snapshot };

  return def.fields.map((field) => {
    if (field.type === 'text') {
      return (
        <label className="field" key={field.key}>
          <span className="field-label">{field.label}</span>
          <input
            className="input"
            type="text"
            value={props[field.key] ?? ''}
            placeholder={field.placeholder || ''}
            maxLength={field.max || 200}
            onFocus={actions.snapshot}
            onChange={(event) => patch(field.key, event.target.value)}
          />
        </label>
      );
    }
    if (field.type === 'textarea') {
      return (
        <label className="field" key={field.key}>
          <span className="field-label">{field.label}</span>
          <textarea
            className="input"
            rows={field.rows || 3}
            value={props[field.key] ?? ''}
            placeholder={field.placeholder || ''}
            maxLength={field.max || 1000}
            onFocus={actions.snapshot}
            onChange={(event) => patch(field.key, event.target.value)}
          />
        </label>
      );
    }
    if (field.type === 'datetime') {
      return (
        <label className="field" key={field.key}>
          <span className="field-label">{field.label}</span>
          <input
            className="input"
            type="datetime-local"
            value={props[field.key] ?? ''}
            onFocus={actions.snapshot}
            onChange={(event) => patch(field.key, event.target.value)}
          />
        </label>
      );
    }
    if (field.type === 'select') {
      return (
        <label className="field" key={field.key}>
          <span className="field-label">{field.label}</span>
          <select
            className="input"
            value={props[field.key] ?? ''}
            onFocus={actions.snapshot}
            onChange={(event) => patch(field.key, event.target.value)}
          >
            {field.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      );
    }
    if (field.type === 'image') {
      return (
        <ImageField
          key={field.key}
          label={field.label}
          value={props[field.key] ?? ''}
          onChange={(value) => patch(field.key, value)}
          uploadImage={actions.uploadImage}
          {...common}
        />
      );
    }
    if (field.type === 'target') {
      return (
        <TargetField
          key={field.key}
          label={field.label}
          value={props[field.key]}
          app={app}
          onChange={(value) => patch(field.key, value)}
          {...common}
        />
      );
    }
    if (field.type === 'cards') {
      return (
        <CardsField
          key={field.key}
          items={props[field.key]}
          onChange={(value) => patch(field.key, value)}
          uploadImage={actions.uploadImage}
          {...common}
        />
      );
    }
    if (field.type === 'cartItems') {
      return (
        <CartItemsField key={field.key} items={props[field.key]} onChange={(value) => patch(field.key, value)} {...common} />
      );
    }
    if (field.type === 'faqItems') {
      return (
        <FaqItemsField key={field.key} items={props[field.key]} onChange={(value) => patch(field.key, value)} {...common} />
      );
    }
    if (field.type === 'list') {
      return (
        <ListField
          key={field.key}
          items={props[field.key]}
          label={field.label}
          placeholder={field.placeholder}
          max={field.max}
          onChange={(value) => patch(field.key, value)}
          {...common}
        />
      );
    }
    if (field.type === 'stepsItems') {
      return <StepsItemsField key={field.key} items={props[field.key]} onChange={(value) => patch(field.key, value)} {...common} />;
    }
    if (field.type === 'reviewsItems') {
      return <ReviewsItemsField key={field.key} items={props[field.key]} onChange={(value) => patch(field.key, value)} {...common} />;
    }
    if (field.type === 'shortcuts') {
      return (
        <ShortcutsField
          key={field.key}
          items={props[field.key]}
          app={app}
          onChange={(value) => patch(field.key, value)}
          {...common}
        />
      );
    }
    return null;
  });
}
