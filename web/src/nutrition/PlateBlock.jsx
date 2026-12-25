import { useEffect, useState } from 'react';
import {
  SECTORS,
  allowedMeals,
  getDailyTargets,
  mealName,
} from './protocols.js';
import {
  currentProtocol,
  daySummary,
  ensureDay,
  getDay,
  selectedMealOf,
  sumEntries,
  uid,
  updateNutrition,
  useNutrition,
} from './store.js';
import { DateNav, MealChips, NutritionFrame, PlateSvg, ProfileModal } from './NutritionUI.jsx';

export default function NutritionPlateBlock({ block, app, mode, onNavigate }) {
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
  const supplements = day.supplements?.[selectedMeal] || [];
  const fullDay = daySummary(state, date);

  const [profileModal, setProfileModal] = useState(false);
  const [sectorId, setSectorId] = useState(null);
  const [sectorFood, setSectorFood] = useState('');
  const [sectorGrams, setSectorGrams] = useState('');
  const [sectorError, setSectorError] = useState('');
  const [quickFood, setQuickFood] = useState('');
  const [quickGrams, setQuickGrams] = useState('');
  const [quickError, setQuickError] = useState('');
  const [suppName, setSuppName] = useState('');
  const [suppDose, setSuppDose] = useState('');
  const [suppError, setSuppError] = useState('');
  const [gapText, setGapText] = useState('');

  useEffect(() => {
    if (!edit && !state.profile && !state.profileSkipped) setProfileModal(true);
  }, [edit, state.profile, state.profileSkipped]);

  const setMeal = (id) => {
    if (edit) return;
    updateNutrition((st) => { st.ui.selectedMeal = id; });
    setGapText('');
  };

  const setDate = (next) => {
    if (edit) return;
    updateNutrition((st) => { st.ui.currentDate = next; });
    setSectorId(null);
    setGapText('');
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

  const addQuickFood = (event) => {
    event.preventDefault();
    const food = protocol.foods.find((item) => item.id === quickFood);
    const grams = Math.round(Number(quickGrams) || 0);
    if (!food) { setQuickError('Выберите продукт из разрешённых протоколом.'); return; }
    if (grams <= 0 || grams > 3000) { setQuickError('Укажите граммы от 1 до 3000.'); return; }
    updateNutrition((st) => {
      const d = ensureDay(st, date);
      d.meals[selectedMeal] = d.meals[selectedMeal] || [];
      d.meals[selectedMeal].push({ id: uid(), foodId: food.id, name: food.name, category: food.category, grams });
    });
    setQuickFood('');
    setQuickGrams('');
    setQuickError('');
  };

  const addSupplement = (event) => {
    event.preventDefault();
    const name = suppName.trim();
    const dose = suppDose.trim();
    if (!name) { setSuppError('Укажите название БАДа.'); return; }
    updateNutrition((st) => {
      const d = ensureDay(st, date);
      d.supplements[selectedMeal] = d.supplements[selectedMeal] || [];
      d.supplements[selectedMeal].push({ id: uid(), name, dose });
    });
    setSuppName('');
    setSuppDose('');
    setSuppError('');
  };

  const removeSupplement = (mealId, id) => {
    updateNutrition((st) => {
      const d = ensureDay(st, date);
      d.supplements[mealId] = (d.supplements[mealId] || []).filter((item) => item.id !== id);
    });
  };

  const fillGap = () => {
    if (!mealTargets) {
      setGapText('Норма пока не рассчитана — заполните личную карточку.');
      return;
    }
    const parts = SECTORS.map((sector) => {
      const left = Math.max(0, (mealTargets.sectors?.[sector.id] || 0) - (mealSum.sectors?.[sector.id] || 0));
      return `${sector.name}: ${left} г`;
    });
    setGapText(`Остаток по секторам: ${parts.join(' · ')}`);
  };

  const goToDiary = () => {
    const target = app?.pages?.find((page) => (page.blocks || []).some((item) => item.type === 'nutritionDiary'));
    if (target && onNavigate) onNavigate(target.id);
  };

  const activeSector = SECTORS.find((sector) => sector.id === sectorId) || null;
  const sectorEntries = activeSector ? entries.filter((entry) => entry.category === activeSector.id) : [];
  const sectorFoods = activeSector ? protocol.foods.filter((food) => food.category === activeSector.id) : [];
  const sectorSum = sectorEntries.reduce((total, entry) => total + (Number(entry.grams) || 0), 0);
  const sectorTarget = activeSector ? mealTargets?.sectors?.[activeSector.id] ?? null : null;

  return (
    <NutritionFrame title={props.title} edit={edit} state={state} app={app} onNavigate={onNavigate} activeType="nutritionPlate">
      <div className="nutri-protocol-note">
        {state.profile ? `${protocol.name} · ${state.profile.name || 'пациент'}` : 'Заполните личную карточку — подберётся протокол и норма'}
      </div>
      <DateNav date={date} onChange={setDate} />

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

      <section className="nutri-card">
        <div className="nutri-card-head">
          <h3>Добавить еду</h3>
          <span className="nutri-badge">{protocol.name}</span>
        </div>
        <form className="nutri-food-form" onSubmit={addQuickFood}>
          <label className="nutri-field">
            <span>Продукт (только разрешённые)</span>
            <select className="nutri-input" name="foodId" value={quickFood} onChange={(event) => setQuickFood(event.target.value)}>
              <option value="">— выберите продукт —</option>
              {SECTORS.map((sector) => (
                <optgroup key={sector.id} label={sector.name}>
                  {protocol.foods.filter((food) => food.category === sector.id).map((food) => (
                    <option key={food.id} value={food.id}>{food.name}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <div className="nutri-food-form-row">
            <label className="nutri-field nutri-grams-field">
              <span>Граммы</span>
              <input className="nutri-input" name="grams" type="number" min="1" max="3000" step="1" placeholder="150" value={quickGrams} onChange={(event) => setQuickGrams(event.target.value)} />
            </label>
            <button type="submit" className="nutri-btn nutri-primary">Добавить</button>
          </div>
          {quickError ? <div className="nutri-form-error">{quickError}</div> : null}
        </form>
        <div className="nutri-food-actions">
          <button type="button" className="nutri-link-btn" onClick={fillGap} disabled={entries.length === 0}>Рассчитать остаток по секторам</button>
        </div>
        {gapText ? <p className="nutri-gap-note">{gapText}</p> : null}
        {entries.length > 0 ? (
          <div className="nutri-entry-list">
            {entries.map((entry) => (
              <div className="nutri-entry-row" key={entry.id}>
                <span className="nutri-entry-dot" style={{ background: SECTORS.find((sector) => sector.id === entry.category)?.color || '#999' }} />
                <span className="nutri-entry-name">{entry.name}</span>
                <span className="nutri-entry-grams">{entry.grams} г</span>
                <button type="button" className="nutri-icon-x" aria-label={`Удалить ${entry.name}`} onClick={() => removeFood(selectedMeal, entry.id)}>×</button>
              </div>
            ))}
          </div>
        ) : (
          <p className="nutri-empty-note">В приём «{mealName(selectedMeal)}» пока ничего не добавлено.</p>
        )}
        <details className="nutri-excluded">
          <summary>Что исключено протоколом (черновой список)</summary>
          <ul>
            {protocol.excluded.map((item) => <li key={item}>{item}</li>)}
          </ul>
          <p className="nutri-hint">{protocol.note}</p>
        </details>
      </section>

      <section className="nutri-card">
        <div className="nutri-card-head">
          <h3>БАДы к приёму «{mealName(selectedMeal)}»</h3>
          <span className="nutri-badge nutri-badge-soft">по назначению врача</span>
        </div>
        {supplements.length > 0 ? (
          <div className="nutri-entry-list">
            {supplements.map((item) => (
              <div className="nutri-entry-row" key={item.id}>
                <span className="nutri-entry-name">{item.name}</span>
                <span className="nutri-entry-grams">{item.dose || ''}</span>
                <button type="button" className="nutri-icon-x" aria-label={`Удалить ${item.name}`} onClick={() => removeSupplement(selectedMeal, item.id)}>×</button>
              </div>
            ))}
          </div>
        ) : (
          <p className="nutri-empty-note">БАДы не добавлены.</p>
        )}
        <form className="nutri-food-form nutri-supplement-form" onSubmit={addSupplement}>
          <div className="nutri-form-row">
            <label className="nutri-field">
              <span>Название БАДа</span>
              <input className="nutri-input" name="name" maxLength={80} placeholder="Витамин D" value={suppName} onChange={(event) => setSuppName(event.target.value)} />
            </label>
            <label className="nutri-field">
              <span>Дозировка</span>
              <input className="nutri-input" name="dose" maxLength={40} placeholder="2000 МЕ" value={suppDose} onChange={(event) => setSuppDose(event.target.value)} />
            </label>
          </div>
          {suppError ? <div className="nutri-form-error">{suppError}</div> : null}
          <button type="submit" className="nutri-btn nutri-small">Добавить БАД</button>
        </form>
      </section>

      <section className="nutri-card nutri-day-card">
        <div className="nutri-card-head">
          <h3>За день</h3>
          <button type="button" className="nutri-link-btn" onClick={goToDiary}>Дневник →</button>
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

const SECTOR_LABELS = { salad: 'Салат', grains: 'Каши', other: 'Остальное' };
