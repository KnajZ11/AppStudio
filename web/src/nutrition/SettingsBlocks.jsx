import { useEffect, useState } from 'react';
import { currentProtocol, resetNutrition, updateNutrition, useNutrition } from './store.js';
import {
  CardHead,
  NutritionFrame,
  ProfileFields,
  emptyProfileValues,
  profileFromValues,
  validateProfile,
} from './NutritionUI.jsx';

const EMPTY_LAB = { test: '', date: '', indicator: '', value: '', unit: '', note: '' };

export function NutritionProfileCardBlock({ block, mode }) {
  const props = block.props || {};
  const edit = mode !== 'view';
  const state = useNutrition();
  const profile = state.profile;
  const protocol = currentProtocol(state);
  const [values, setValues] = useState(() => emptyProfileValues(profile));
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setValues(emptyProfileValues(profile));
  }, [profile]);

  const change = (field, value) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setError('');
    setNotice('');
  };

  const save = (event) => {
    event.preventDefault();
    const message = validateProfile(values);
    if (message) { setError(message); setNotice(''); return; }
    updateNutrition((st) => {
      st.profile = profileFromValues(values, st.profile?.labs || []);
      st.profileSkipped = false;
    });
    setError('');
    setNotice('Карточка сохранена.');
  };

  return (
    <NutritionFrame edit={edit}>
      <section className="nutri-card">
        <CardHead title={props.title || 'Личная карточка'} badge={protocol.name} />
        {!profile ? <p className="nutri-hint">Заполните карточку — по заболеванию подберётся протокол, а тарелка начнёт считать норму.</p> : null}
        <form className="nutri-form-stack" onSubmit={save} noValidate>
          <ProfileFields values={values} onChange={change} idPrefix="nutri-settings" />
          {error ? <div className="nutri-form-error">{error}</div> : null}
          {notice ? <div className="nutri-form-ok">{notice}</div> : null}
          <button type="submit" className="nutri-btn nutri-primary">Сохранить карточку</button>
        </form>
      </section>
    </NutritionFrame>
  );
}

export function NutritionLabsBlock({ block, mode }) {
  const props = block.props || {};
  const edit = mode !== 'view';
  const state = useNutrition();
  const profile = state.profile;
  const labs = profile?.labs || [];
  const [lab, setLab] = useState(EMPTY_LAB);
  const [error, setError] = useState('');

  const change = (field, value) => {
    setLab((prev) => ({ ...prev, [field]: value }));
    setError('');
  };

  const add = (event) => {
    event.preventDefault();
    if (!profile) return;
    const test = lab.test.trim();
    const indicator = lab.indicator.trim();
    const value = lab.value.trim();
    if (!test && !indicator && !value) {
      setError('Заполните хотя бы название анализа или показатель.');
      return;
    }
    updateNutrition((st) => {
      if (!st.profile) return;
      st.profile.labs = st.profile.labs || [];
      st.profile.labs.push({
        id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
        test,
        date: lab.date,
        indicator,
        value,
        unit: lab.unit.trim(),
        note: lab.note.trim(),
      });
    });
    setLab(EMPTY_LAB);
    setError('');
  };

  const remove = (index) => {
    updateNutrition((st) => {
      if (!st.profile) return;
      st.profile.labs = (st.profile.labs || []).filter((_, itemIndex) => itemIndex !== index);
    });
  };

  return (
    <NutritionFrame edit={edit}>
      <section className="nutri-card">
        <CardHead title={props.title || 'Анализы'} badge="бета" badgeSoft />
        <p className="nutri-hint">Какие анализы сданы и показатели. Попадут в отчёт врачу. Поля предварительные — врач уточнит состав.</p>
        {labs.length > 0 ? (
          <div className="nutri-entry-list">
            {labs.map((item, index) => (
              <div className="nutri-reminder-row" key={item.id || index}>
                <div>
                  <strong>{item.test || 'Анализ'}</strong>{item.date ? ` · ${item.date}` : ''}
                </div>
                <div className="nutri-reminder-meta">
                  {item.indicator || '—'}{item.value ? `: ${item.value} ${item.unit || ''}` : ''}{item.note ? ` · ${item.note}` : ''}
                </div>
                <button type="button" className="nutri-icon-x" aria-label="Удалить анализ" onClick={() => remove(index)}>×</button>
              </div>
            ))}
          </div>
        ) : (
          <p className="nutri-empty-note">Анализы не добавлены.</p>
        )}
        <form className="nutri-form-stack nutri-lab-form" onSubmit={add}>
          <div className="nutri-form-row">
            <label className="nutri-field">
              <span>Название анализа</span>
              <input className="nutri-input" name="test" maxLength={120} placeholder="Общий анализ крови" value={lab.test} disabled={!profile} onChange={(event) => change('test', event.target.value)} />
            </label>
            <label className="nutri-field">
              <span>Дата</span>
              <input className="nutri-input" name="date" type="date" value={lab.date} disabled={!profile} onChange={(event) => change('date', event.target.value)} />
            </label>
          </div>
          <div className="nutri-form-row nutri-three">
            <label className="nutri-field">
              <span>Показатель</span>
              <input className="nutri-input" name="indicator" maxLength={120} placeholder="Гемоглобин" value={lab.indicator} disabled={!profile} onChange={(event) => change('indicator', event.target.value)} />
            </label>
            <label className="nutri-field">
              <span>Значение</span>
              <input className="nutri-input" name="value" maxLength={40} placeholder="132" value={lab.value} disabled={!profile} onChange={(event) => change('value', event.target.value)} />
            </label>
            <label className="nutri-field">
              <span>Ед.</span>
              <input className="nutri-input" name="unit" maxLength={20} placeholder="г/л" value={lab.unit} disabled={!profile} onChange={(event) => change('unit', event.target.value)} />
            </label>
          </div>
          <label className="nutri-field">
            <span>Комментарий / референс</span>
            <input className="nutri-input" name="note" maxLength={160} placeholder="необязательно" value={lab.note} disabled={!profile} onChange={(event) => change('note', event.target.value)} />
          </label>
          {error ? <div className="nutri-form-error">{error}</div> : null}
          <button type="submit" className="nutri-btn nutri-small" disabled={!profile}>Добавить анализ</button>
          {!profile ? <p className="nutri-hint">Сначала сохраните личную карточку.</p> : null}
        </form>
      </section>
    </NutritionFrame>
  );
}

export function NutritionDoctorBlock({ block, mode }) {
  const props = block.props || {};
  const edit = mode !== 'view';
  const state = useNutrition();
  const doctor = state.doctor || { name: '', contacts: '' };
  const [values, setValues] = useState({ name: doctor.name || '', contacts: doctor.contacts || '' });
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setValues({ name: doctor.name || '', contacts: doctor.contacts || '' });
  }, [doctor.name, doctor.contacts]);

  const change = (field, value) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setNotice('');
  };

  const save = (event) => {
    event.preventDefault();
    updateNutrition((st) => {
      st.doctor = { name: values.name.trim(), contacts: values.contacts.trim() };
    });
    setNotice('Сохранено.');
  };

  return (
    <NutritionFrame edit={edit}>
      <section className="nutri-card">
        <CardHead title={props.title || 'Врач'} />
        <p className="nutri-hint">Имя и контакты врача показываются в футере приложения и в отчёте.</p>
        <form className="nutri-form-stack" onSubmit={save}>
          <label className="nutri-field">
            <span>ФИО врача</span>
            <input className="nutri-input" name="name" maxLength={120} placeholder="ФИО врача" value={values.name} onChange={(event) => change('name', event.target.value)} />
          </label>
          <label className="nutri-field">
            <span>Контакты</span>
            <input className="nutri-input" name="contacts" maxLength={200} placeholder="телефон, Telegram, почта" value={values.contacts} onChange={(event) => change('contacts', event.target.value)} />
          </label>
          {notice ? <div className="nutri-form-ok">{notice}</div> : null}
          <button type="submit" className="nutri-btn nutri-small">Сохранить врача</button>
        </form>
      </section>
    </NutritionFrame>
  );
}

export function NutritionResetBlock({ block, mode }) {
  const props = block.props || {};
  const edit = mode !== 'view';
  const state = useNutrition();
  const resetAll = () => {
    if (!window.confirm('Удалить все данные дневника на этом устройстве?')) return;
    resetNutrition();
  };
  return (
    <NutritionFrame edit={edit}>
      <section className="nutri-card">
        <CardHead title={props.title || 'Служебное'} />
        <p className="nutri-hint">Данные хранятся только в этом браузере/на устройстве и не отправляются на сервер.</p>
        <div className="nutri-form-ok">Записей за день: {Object.keys(state.days || {}).length} · напоминаний: {(state.reminders || []).length}</div>
        <button type="button" className="nutri-btn nutri-ghost nutri-danger" onClick={resetAll}>Сбросить все данные</button>
      </section>
    </NutritionFrame>
  );
}
