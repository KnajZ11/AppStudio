import { useEffect, useState } from 'react';
import { SECTORS, allowedMeals, getDailyTargets, mealName } from './protocols.js';
import {
  currentProtocol,
  ensureDay,
  getDay,
  selectedMealOf,
  sumEntries,
  uid,
  updateNutrition,
  useNutrition,
} from './store.js';
import { CardHead, MealChips, NutritionFrame, PlateSvg, ProfileModal } from './NutritionUI.jsx';

const SECTOR_LABELS = { salad: 'Салат', grains: 'Каши', other: 'Остальное' };

export default function NutritionPlateBlock({ block, mode }) {
  const props = block.props || {};
  const edit = mode !== 'view';
  const state = useNutrition();
  const protocol = currentProtocol(state);
  const meals = allowedMeals(protocol);
  const selectedMeal = selectedMealOf(state, protocol);
  const targets = getDailyTargets(state.profile, protocol);
  const date = state.ui.currentDate;
  const day = getDay(state, date);
  const entries = day.meals?.[selectedMeal] || [];
  const mealSum = sumEntries(entries);
  const mealTargets = targets?.perMeal?.[selectedMeal] || null;

  const [profileModal, setProfileModal] = useState(false);
  const [sectorId, setSectorId] = useState(null);
  const [sectorFood, setSectorFood] = useState('');
  const [sectorGrams, setSectorGrams] = useState('');
  const [sectorError, setSectorError] = useState('');

  useEffect(() => {
    if (!edit && !state.profile && !state.profileSkipped) setProfileModal(true);
  }, [edit, state.profile, state.profileSkipped]);

  const setMeal = (id) => {
    if (edit) return;
    updateNutrition((st) => { st.ui.selectedMeal = id; });
  };

  const saveProfile = (profile) => {
    updateNutrition((st) => {
      st.profile = profile;
      st.profileSkipped = false;
    });
    setProfileModal(false);
  };

  const skipProfile = () => {
    updateNutrition((st) => { st.profileSkipped = true; });
    setProfileModal(false);
  };

  const openSector = (id) => {
    if (edit) return;
    setSectorId(id);
    setSectorFood('');
    setSectorGrams('');
    setSectorError('');
  };

  const switchSector = (id) => {
    setSectorId(id);
    setSectorFood('');
    setSectorGrams('');
    setSectorError('');
  };

  const closeSector = () => {
    setSectorId(null);
    setSectorError('');
  };

  const removeFood = (mealId, entryId) => {
    updateNutrition((st) => {
      const d = ensureDay(st, date);
      d.meals[mealId] = (d.meals[mealId] || []).filter((entry) => entry.id !== entryId);
    });
  };

  const addSectorFood = (event) => {
    event.preventDefault();
    const food = protocol.foods.find((item) => item.id === sectorFood);
    const grams = Math.round(Number(sectorGrams) || 0);
    if (!food) { setSectorError('Выберите продукт из разрешённых протоколом.'); return; }
    if (food.category !== sectorId) { setSectorError('Этот продукт не из выбранного сектора.'); return; }
    if (grams <= 0 || grams > 3000) { setSectorError('Укажите граммы от 1 до 3000.'); return; }
    updateNutrition((st) => {
      const d = ensureDay(st, date);
      d.meals[selectedMeal] = d.meals[selectedMeal] || [];
      d.meals[selectedMeal].push({ id: uid(), foodId: food.id, name: food.name, category: food.category, grams });
    });
    setSectorFood('');
    setSectorGrams('');
    setSectorError('');
  };

  const activeSector = SECTORS.find((sector) => sector.id === sectorId) || null;
  const sectorEntries = activeSector ? entries.filter((entry) => entry.category === activeSector.id) : [];
  const sectorFoods = activeSector ? protocol.foods.filter((food) => food.category === activeSector.id) : [];
  const sectorSum = sectorEntries.reduce((total, entry) => total + (Number(entry.grams) || 0), 0);
  const sectorTarget = activeSector ? mealTargets?.sectors?.[activeSector.id] ?? null : null;

  return (
    <NutritionFrame edit={edit}>
      {!state.profile ? (
        <div className="nutri-notice">
          <div>
            <strong>Личная карточка не заполнена.</strong>
            <p>Протокол и норма не рассчитаны. Заполните карточку, чтобы тарелка считала граммы.</p>
          </div>
          <button type="button" className="nutri-btn nutri-small nutri-primary" onClick={() => setProfileModal(true)}>Заполнить</button>
        </div>
      ) : null}

      <section className="nutri-card">
        <CardHead title={props.title || 'Тарелка'} badge={protocol.name} />
        <MealChips meals={meals} value={selectedMeal} onChange={setMeal} />
        <div className="nutri-plate-wrap">
          <PlateSvg protocol={protocol} mealSum={mealSum} mealTargets={mealTargets} onSelect={openSector} interactive={!edit} />
          <div className="nutri-plate-caption">
            {mealName(selectedMeal)} · <strong>{mealSum.total} г</strong>
            {mealTargets ? ` из ${mealTargets.total} г` : ' · норма не рассчитана'}
          </div>
          <div className="nutri-meal-share-note">
            Нажмите на часть тарелки, чтобы добавить или изменить еду
            {protocol.mealShares[selectedMeal] ? ` · ${Math.round(protocol.mealShares[selectedMeal] * 100)}% дневной нормы` : ''}
          </div>
        </div>
        <div className="nutri-sector-list">
          {SECTORS.map((sector) => {
            const current = mealSum.sectors[sector.id] || 0;
            const target = mealTargets?.sectors?.[sector.id] ?? null;
            const percent = target ? Math.min(100, Math.round((current / target) * 100)) : 0;
            const share = Math.round((protocol.plateShares[sector.id] || 0) * 100);
            return (
              <button
                key={sector.id}
                type="button"
                className="nutri-sector-row"
                onClick={() => openSector(sector.id)}
                title={`Изменить еду в секторе «${sector.name}»`}
              >
                <div className="nutri-sector-top">
                  <span className="nutri-sector-name"><i style={{ background: sector.color }} />{sector.name} <small>{share}%</small></span>
                  <span className="nutri-sector-grams">{current} г{target ? ` / ${target} г` : ''}</span>
                </div>
                <div className="nutri-sector-bar"><span style={{ width: `${percent}%`, background: sector.color }} /></div>
              </button>
            );
          })}
        </div>
      </section>

      {activeSector && !edit ? (
        <div className="nutri-modal-backdrop">
          <div className="nutri-modal-card nutri-sector-modal" role="dialog" aria-modal="true" aria-label={activeSector.name}>
            <div className="nutri-modal-head">
              <div>
                <div className="nutri-eyebrow">{mealName(selectedMeal).toUpperCase()}</div>
                <h2><span className="nutri-sector-modal-dot" style={{ background: activeSector.color }} />{activeSector.name}</h2>
              </div>
              <button type="button" className="nutri-btn nutri-small nutri-ghost" onClick={closeSector}>Готово</button>
            </div>
            <p className="nutri-modal-lead">
              {sectorSum} г{sectorTarget ? ` из ${sectorTarget} г` : ''}{state.profile ? '' : ' · норма не рассчитана'}
            </p>
            <div className="nutri-meal-tabs nutri-sector-switch">
              {SECTORS.map((sector) => (
                <button
                  key={sector.id}
                  type="button"
                  className={`nutri-meal-chip${sector.id === activeSector.id ? ' is-active' : ''}`}
                  onClick={() => switchSector(sector.id)}
                >
                  <i style={{ background: sector.color }} />{SECTOR_LABELS[sector.id] || sector.name}
                </button>
              ))}
            </div>
            {sectorEntries.length > 0 ? (
              <div className="nutri-entry-list">
                {sectorEntries.map((entry) => (
                  <div className="nutri-entry-row" key={entry.id}>
                    <span className="nutri-entry-dot" style={{ background: activeSector.color }} />
                    <span className="nutri-entry-name">{entry.name}</span>
                    <span className="nutri-entry-grams">{entry.grams} г</span>
                    <button type="button" className="nutri-icon-x" aria-label={`Удалить ${entry.name}`} onClick={() => removeFood(selectedMeal, entry.id)}>×</button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="nutri-empty-note">В этом секторе пока пусто. Добавьте продукт в граммах.</p>
            )}
            <form className="nutri-food-form nutri-sector-form" onSubmit={addSectorFood}>
              <label className="nutri-field">
                <span>Продукт в «{activeSector.name}»</span>
                <select className="nutri-input" name="foodId" value={sectorFood} onChange={(event) => setSectorFood(event.target.value)}>
                  <option value="">— выберите продукт —</option>
                  {sectorFoods.map((food) => (
                    <option key={food.id} value={food.id}>{food.name}</option>
                  ))}
                </select>
              </label>
              <div className="nutri-food-form-row">
                <label className="nutri-field nutri-grams-field">
                  <span>Граммы</span>
                  <input className="nutri-input" name="grams" type="number" min="1" max="3000" step="1" placeholder="150" value={sectorGrams} onChange={(event) => setSectorGrams(event.target.value)} />
                </label>
                <button type="submit" className="nutri-btn nutri-primary">Добавить</button>
              </div>
              {sectorError ? <div className="nutri-form-error">{sectorError}</div> : null}
            </form>
            <p className="nutri-hint">Нажмите на другую часть тарелки или переключите сектор кнопками выше, чтобы изменить его состав.</p>
          </div>
        </div>
      ) : null}

      {profileModal && !edit ? (
        <ProfileModal
          profile={state.profile}
          firstRun={!state.profile && !state.profileSkipped}
          onSave={saveProfile}
          onSkip={skipProfile}
        />
      ) : null}
    </NutritionFrame>
  );
}
