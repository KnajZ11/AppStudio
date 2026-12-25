import { useEffect, useState } from 'react';
import { resetNutrition, updateNutrition, useNutrition } from './store.js';
import {
  NutritionFrame,
  ProfileFields,
  emptyProfileValues,
  profileFromValues,
  validateProfile,
} from './NutritionUI.jsx';

const EMPTY_LAB = { test: '', date: '', indicator: '', value: '', unit: '', note: '' };

export default function NutritionProfileBlock({ block, app, mode, onNavigate }) {
  const props = block.props || {};
  const edit = mode !== 'view';
  const state = useNutrition();
  const profile = state.profile;
  const doctor = state.doctor || { name: '', contacts: '' };
  const labs = profile?.labs || [];

  const [values, setValues] = useState(() => emptyProfileValues(profile));
  const [profileError, setProfileError] = useState('');
  const [profileNotice, setProfileNotice] = useState('');
  const [lab, setLab] = useState(EMPTY_LAB);
  const [labError, setLabError] = useState('');
  const [doctorValues, setDoctorValues] = useState({ name: doctor.name || '', contacts: doctor.contacts || '' });
  const [doctorNotice, setDoctorNotice] = useState('');

  useEffect(() => {
    setValues(emptyProfileValues(profile));
  }, [profile]);

  useEffect(() => {
    setDoctorValues({ name: doctor.name || '', contacts: doctor.contacts || '' });
  }, [doctor.name, doctor.contacts]);

  const changeProfile = (field, value) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setProfileError('');
    setProfileNotice('');
  };

  const saveProfile = (event) => {
    event.preventDefault();
    const message = validateProfile(values);
    if (message) { setProfileError(message); setProfileNotice(''); return; }
    updateNutrition((st) => {
      st.profile = profileFromValues(values, st.profile?.labs || []);
      st.profileSkipped = false;
    });
    setProfileError('');
    setProfileNotice('Карточка сохранена.');
  };

  const changeLab = (field, value) => {
    setLab((prev) => ({ ...prev, [field]: value }));
    setLabError('');
  };

  const addLab = (event) => {
    event.preventDefault();
    if (!profile) return;
    const test = lab.test.trim();
    const indicator = lab.indicator.trim();
    const value = lab.value.trim();
    if (!test && !indicator && !value) {
      setLabError('Заполните хотя бы название анализа или показатель.');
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
    setLabError('');
  };

  const removeLab = (index) => {
    updateNutrition((st) => {
      if (!st.profile) return;
      st.profile.labs = (st.profile.labs || []).filter((_, itemIndex) => itemIndex !== index);
    });
  };

  const saveDoctor = (event) => {
    event.preventDefault();
    updateNutrition((st) => {
      st.doctor = { name: doctorValues.name.trim(), contacts: doctorValues.contacts.trim() };
    });
    setDoctorNotice('Сохранено.');
  };

  const resetAll = () => {
    if (!window.confirm('Удалить все данные дневника на этом устройстве?')) return;
    resetNutrition();
    setProfileError('');
    setProfileNotice('');
    setLab(EMPTY_LAB);
    setLabError('');
    setDoctorNotice('');
  };

  return (
    <NutritionFrame title={props.title} edit={edit} state={state} app={app} onNavigate={onNavigate} activeType="nutritionProfile">
      <section className="nutri-card">
        <div className="nutri-card-head">
          <h3>Личная карточка</h3>
          <span className="nutri-badge">Аутоиммунный протокол</span>
        </div>
        {!profile ? <p className="nutri-hint">Заполните карточку — по заболеванию подберётся протокол, а тарелка начнёт считать норму.</p> : null}
        <form className="nutri-form-stack" onSubmit={saveProfile}>
          <ProfileFields values={values} onChange={changeProfile} idPrefix="nutri-settings" />
          {profileError ? <div className="nutri-form-error">{profileError}</div> : null}
          {profileNotice ? <div className="nutri-form-ok">{profileNotice}</div> : null}
          <button type="submit" className="nutri-btn nutri-primary">Сохранить карточку</button>
        </form>
      </section>

      <section className="nutri-card">
        <div className="nutri-card-head">
          <h3>Анализы</h3>
          <span className="nutri-badge nutri-badge-soft">бета</span>
        </div>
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
                <button type="button" className="nutri-icon-x" aria-label="Удалить анализ" onClick={() => removeLab(index)}>×</button>
              </div>
            ))}
          </div>
        ) : (
          <p className="nutri-empty-note">Анализы не добавлены.</p>
        )}
        <form className="nutri-form-stack nutri-lab-form" onSubmit={addLab}>
          <div className="nutri-form-row">
            <label className="nutri-field">
              <span>Название анализа</span>
              <input className="nutri-input" name="test" maxLength={120} placeholder="Общий анализ крови" value={lab.test} disabled={!profile} onChange={(event) => changeLab('test', event.target.value)} />
            </label>
            <label className="nutri-field">
              <span>Дата</span>
              <input className="nutri-input" name="date" type="date" value={lab.date} disabled={!profile} onChange={(event) => changeLab('date', event.target.value)} />
            </label>
          </div>
          <div className="nutri-form-row nutri-three">
            <label className="nutri-field">
              <span>Показатель</span>
              <input className="nutri-input" name="indicator" maxLength={120} placeholder="Гемоглобин" value={lab.indicator} disabled={!profile} onChange={(event) => changeLab('indicator', event.target.value)} />
            </label>
            <label className="nutri-field">
              <span>Значение</span>
              <input className="nutri-input" name="value" maxLength={40} placeholder="132" value={lab.value} disabled={!profile} onChange={(event) => changeLab('value', event.target.value)} />
            </label>
            <label className="nutri-field">
              <span>Ед.</span>
              <input className="nutri-input" name="unit" maxLength={20} placeholder="г/л" value={lab.unit} disabled={!profile} onChange={(event) => changeLab('unit', event.target.value)} />
            </label>
          </div>
          <label className="nutri-field">
            <span>Комментарий / референс</span>
            <input className="nutri-input" name="note" maxLength={160} placeholder="необязательно" value={lab.note} disabled={!profile} onChange={(event) => changeLab('note', event.target.value)} />
          </label>
          {labError ? <div className="nutri-form-error">{labError}</div> : null}
          <button type="submit" className="nutri-btn nutri-small" disabled={!profile}>Добавить анализ</button>
          {!profile ? <p className="nutri-hint">Сначала сохраните личную карточку.</p> : null}
        </form>
      </section>

      <section className="nutri-card">
        <div className="nutri-card-head"><h3>Врач</h3></div>
        <p className="nutri-hint">Имя и контакты врача показываются в футере приложения и в отчёте.</p>
        <form className="nutri-form-stack" onSubmit={saveDoctor}>
          <label className="nutri-field">
            <span>ФИО врача</span>
            <input className="nutri-input" name="name" maxLength={120} placeholder="ФИО врача" value={doctorValues.name} onChange={(event) => { setDoctorValues((prev) => ({ ...prev, name: event.target.value })); setDoctorNotice(''); }} />
          </label>
          <label className="nutri-field">
            <span>Контакты</span>
            <input className="nutri-input" name="contacts" maxLength={200} placeholder="телефон, Telegram, почта" value={doctorValues.contacts} onChange={(event) => { setDoctorValues((prev) => ({ ...prev, contacts: event.target.value })); setDoctorNotice(''); }} />
          </label>
          {doctorNotice ? <div className="nutri-form-ok">{doctorNotice}</div> : null}
          <button type="submit" className="nutri-btn nutri-small">Сохранить врача</button>
        </form>
      </section>

      <section className="nutri-card">
        <div className="nutri-card-head"><h3>Служебное</h3></div>
        <p className="nutri-hint">Данные хранятся только в этом браузере/на устройстве и не отправляются на сервер.</p>
        <button type="button" className="nutri-btn nutri-ghost nutri-danger" onClick={resetAll}>Сбросить все данные</button>
      </section>
    </NutritionFrame>
  );
}
