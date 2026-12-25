import { useState } from 'react';
import { allowedMeals, mealName } from './protocols.js';
import { currentProtocol, uid, updateNutrition, useNutrition } from './store.js';
import { CardHead, NutritionFrame } from './NutritionUI.jsx';

const TYPE_NAMES = { meal: 'Приём пищи', water: 'Вода', supplement: 'БАДы', window: 'Окно голодания' };
const REPEAT_NAMES = { daily: 'каждый день', weekdays: 'будни', weekends: 'выходные', once: 'один раз' };

export function NutritionRemindersFormBlock({ block, mode }) {
  const props = block.props || {};
  const edit = mode !== 'view';
  const state = useNutrition();
  const protocol = currentProtocol(state);
  const meals = allowedMeals(protocol);

  const [type, setType] = useState('meal');
  const [meal, setMeal] = useState(meals[0]?.id || 'breakfast');
  const [time, setTime] = useState('08:00');
  const [modeValue, setModeValue] = useState('notification');
  const [repeat, setRepeat] = useState('daily');
  const [error, setError] = useState('');
  const mealValue = meals.some((item) => item.id === meal) ? meal : meals[0]?.id || '';

  const add = (event) => {
    event.preventDefault();
    if (!time) { setError('Укажите время.'); return; }
    if (type === 'meal' && !meals.some((item) => item.id === mealValue)) {
      setError('Этот приём пищи исключён протоколом — напоминание не создаётся.');
      return;
    }
    updateNutrition((st) => {
      st.reminders = st.reminders || [];
      st.reminders.push({
        id: uid(),
        type,
        meal: type === 'meal' ? mealValue : '',
        time,
        mode: modeValue,
        repeat,
      });
    });
    setError('');
  };

  return (
    <NutritionFrame edit={edit}>
      <section className="nutri-card">
        <CardHead title={props.title || 'Новое напоминание'} />
        <form className="nutri-form-stack" onSubmit={add}>
          <div className="nutri-form-row">
            <label className="nutri-field">
              <span>О чём</span>
              <select className="nutri-input" name="type" value={type} onChange={(event) => setType(event.target.value)}>
                <option value="meal">Приём пищи</option>
                <option value="water">Вода</option>
                <option value="supplement">БАДы</option>
                <option value="window">Окно голодания</option>
              </select>
            </label>
            {type === 'meal' ? (
              <label className="nutri-field">
                <span>Приём</span>
                <select className="nutri-input" name="meal" value={mealValue} onChange={(event) => setMeal(event.target.value)}>
                  {meals.map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>
          <div className="nutri-form-row">
            <label className="nutri-field">
              <span>Время</span>
              <input className="nutri-input" name="time" type="time" value={time} onChange={(event) => setTime(event.target.value)} />
            </label>
            <label className="nutri-field">
              <span>Тип</span>
              <select className="nutri-input" name="mode" value={modeValue} onChange={(event) => setModeValue(event.target.value)}>
                <option value="notification">Уведомление</option>
                <option value="alarm">Будильник</option>
              </select>
            </label>
          </div>
          <label className="nutri-field">
            <span>Повтор</span>
            <select className="nutri-input" name="repeat" value={repeat} onChange={(event) => setRepeat(event.target.value)}>
              <option value="daily">Каждый день</option>
              <option value="weekdays">Будни</option>
              <option value="weekends">Выходные</option>
              <option value="once">Один раз</option>
            </select>
          </label>
          {error ? <div className="nutri-form-error">{error}</div> : null}
          <button type="submit" className="nutri-btn nutri-primary">Добавить напоминание</button>
        </form>
        <p className="nutri-hint">
          В черновике напоминания хранятся на устройстве. Фоновые уведомления и будильник требуют установленного приложения (Android/iOS); в браузере напоминание сработает, пока приложение открыто.
        </p>
      </section>
    </NutritionFrame>
  );
}

export function NutritionRemindersListBlock({ block, mode }) {
  const props = block.props || {};
  const edit = mode !== 'view';
  const state = useNutrition();
  const reminders = [...(state.reminders || [])].sort((a, b) => String(a.time).localeCompare(String(b.time)));

  const remove = (id) => {
    updateNutrition((st) => {
      st.reminders = (st.reminders || []).filter((item) => item.id !== id);
    });
  };

  return (
    <NutritionFrame edit={edit}>
      <section className="nutri-card">
        <CardHead title={props.title || 'Мои напоминания'} badge={String(reminders.length)} badgeSoft />
        {reminders.length === 0 ? (
          <p className="nutri-empty-note">Напоминаний пока нет.</p>
        ) : (
          <div className="nutri-entry-list">
            {reminders.map((item) => (
              <div className="nutri-reminder-row" key={item.id}>
                <div>
                  <strong>{item.time}</strong> · {TYPE_NAMES[item.type] || item.type}
                  {item.type === 'meal' ? ` «${mealName(item.meal)}»` : ''}
                </div>
                <div className="nutri-reminder-meta">
                  {item.mode === 'alarm' ? 'Будильник' : 'Уведомление'} · {REPEAT_NAMES[item.repeat] || item.repeat}
                </div>
                <button type="button" className="nutri-icon-x" aria-label="Удалить напоминание" onClick={() => remove(item.id)}>×</button>
              </div>
            ))}
          </div>
        )}
      </section>
    </NutritionFrame>
  );
}
