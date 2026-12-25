import { SECTORS, allowedMeals, getDailyTargets } from './protocols.js';
import {
  currentProtocol,
  daySummary,
  ensureDay,
  getDay,
  updateNutrition,
  useNutrition,
} from './store.js';
import { DateNav, NutritionFrame } from './NutritionUI.jsx';

export default function NutritionDiaryBlock({ block, app, mode, onNavigate }) {
  const props = block.props || {};
  const edit = mode !== 'view';
  const state = useNutrition();
  const protocol = currentProtocol(state);
  const meals = allowedMeals(protocol);
  const date = state.ui.currentDate;
  const day = getDay(state, date);
  const targets = getDailyTargets(state.profile, protocol);
  const fullDay = daySummary(state, date);

  const setDate = (next) => {
    if (edit) return;
    updateNutrition((st) => { st.ui.currentDate = next; });
  };

  const removeFood = (mealId, entryId) => {
    updateNutrition((st) => {
      const d = ensureDay(st, date);
      d.meals[mealId] = (d.meals[mealId] || []).filter((entry) => entry.id !== entryId);
    });
  };

  const removeSupplement = (mealId, entryId) => {
    updateNutrition((st) => {
      const d = ensureDay(st, date);
      d.supplements[mealId] = (d.supplements[mealId] || []).filter((item) => item.id !== entryId);
    });
  };

  const goToPlate = () => {
    const target = app?.pages?.find((page) => (page.blocks || []).some((item) => item.type === 'nutritionPlate'));
    if (target && onNavigate) onNavigate(target.id);
  };

  const blocks = meals.map((meal) => {
    const entries = day.meals?.[meal.id] || [];
    const supplements = day.supplements?.[meal.id] || [];
    if (entries.length === 0 && supplements.length === 0) return null;
    return (
      <div className="nutri-diary-meal" key={meal.id}>
        <h4>{meal.name}</h4>
        {entries.map((entry) => (
          <div className="nutri-entry-row" key={entry.id}>
            <span className="nutri-entry-dot" style={{ background: SECTORS.find((sector) => sector.id === entry.category)?.color || '#999' }} />
            <span className="nutri-entry-name">{entry.name}</span>
            <span className="nutri-entry-grams">{entry.grams} г</span>
            <button type="button" className="nutri-icon-x" aria-label={`Удалить ${entry.name}`} onClick={() => removeFood(meal.id, entry.id)}>×</button>
          </div>
        ))}
        {supplements.map((item) => (
          <div className="nutri-entry-row nutri-supplement-row" key={item.id}>
            <span className="nutri-entry-name">{item.name} {item.dose || ''}</span>
            <button type="button" className="nutri-icon-x" aria-label={`Удалить ${item.name}`} onClick={() => removeSupplement(meal.id, item.id)}>×</button>
          </div>
        ))}
      </div>
    );
  }).filter(Boolean);

  return (
    <NutritionFrame title={props.title} edit={edit} state={state} app={app} onNavigate={onNavigate} activeType="nutritionDiary">
      <DateNav date={date} onChange={setDate} />
      <section className="nutri-card nutri-day-card">
        <div className="nutri-card-head">
          <h3>За день</h3>
          <button type="button" className="nutri-link-btn" onClick={goToPlate}>К тарелке →</button>
        </div>
        <div className="nutri-day-total">
          <strong>{fullDay.total} г</strong>
          <span>{targets ? `из ${targets.total} г` : 'норма не рассчитана'}</span>
        </div>
        <div className="nutri-sector-bar nutri-bar-big">
          <span style={{ width: `${targets ? Math.min(100, Math.round((fullDay.total / targets.total) * 100)) : 0}%`, background: 'var(--nutri-accent)' }} />
        </div>
        <div className="nutri-day-sectors">
          {SECTORS.map((sector) => (
            <span key={sector.id}>{sector.name}: {fullDay.sectors[sector.id]}{targets ? ` / ${targets.sectors[sector.id]}` : ''} г</span>
          ))}
        </div>
      </section>
      <section className="nutri-card">
        <div className="nutri-card-head"><h3>Приёмы пищи</h3></div>
        {blocks.length > 0 ? blocks : (
          <p className="nutri-empty-note">За этот день записей нет. Добавьте еду на странице «Тарелка».</p>
        )}
      </section>
    </NutritionFrame>
  );
}
