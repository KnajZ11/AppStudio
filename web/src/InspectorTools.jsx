import { useMemo, useState } from 'react';
import { Plus, Search, Wrench } from 'lucide-react';
import { BLOCK_LIST } from './blocks';
import { kindInfo } from './kinds';
import { TOOL_CATEGORIES, TOOL_CATS, isUniversal } from './toolCatalog';

export default function InspectorTools({ app, page, actions, locked, onAdded }) {
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');

  const tools = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return BLOCK_LIST.filter((def) => {
      const cats = TOOL_CATS[def.type] || [];
      if (category !== 'all' && !cats.includes(category)) return false;
      if (!needle) return true;
      return `${def.label} ${def.hint} ${def.type}`.toLowerCase().includes(needle);
    });
  }, [category, query]);

  const add = (def) => {
    if (locked) return;
    actions.insertBlock(page.blocks.length, def.type);
    onAdded?.(def.type);
  };

  return (
    <>
      <div className="insp-head">
        <span className="insp-badge">
          <Wrench size={17} strokeWidth={1.9} />
        </span>
        <div className="insp-head-text">
          <div className="insp-title">Инструменты</div>
          <div className="insp-crumb">{kindInfo(app.kind).label} · {app.pages.length} стр.</div>
        </div>
      </div>
      <div className="tools-panel">
        <label className="tools-search">
          <Search size={14} />
          <input
            className="input"
            type="search"
            value={query}
            placeholder="Найти инструмент…"
            aria-label="Поиск инструмента"
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div className="tools-filters" role="group" aria-label="Категории инструментов">
          {TOOL_CATEGORIES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`tools-filter${category === item.id ? ' is-active' : ''}`}
              aria-pressed={category === item.id}
              onClick={() => setCategory(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="tools-count">Найдено: {tools.length}</div>
        <div className="tools-list">
          {tools.map((def) => {
            const Icon = def.Icon;
            return (
              <button
                key={def.type}
                type="button"
                className="tool-card"
                disabled={locked}
                title={`Добавить «${def.label}» в конец страницы`}
                onClick={() => add(def)}
              >
                <span className="tool-card-icon"><Icon size={17} strokeWidth={1.9} /></span>
                <span className="tool-card-text">
                  <span className="tool-card-title">
                    {def.label}
                    {isUniversal(def.type) ? <span className="tool-card-badge">универсальный</span> : null}
                  </span>
                  <span className="tool-card-hint">{def.hint}</span>
                </span>
                <Plus className="tool-card-plus" size={16} />
              </button>
            );
          })}
        </div>
        {tools.length === 0 ? <div className="tools-empty">Ничего не найдено. Измените запрос или категорию.</div> : null}
      </div>
    </>
  );
}
