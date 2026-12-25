import { currentProtocol, updateNutrition, useNutrition } from './store.js';
import { DateNav, NutritionFrame } from './NutritionUI.jsx';

export default function NutritionDateBlock({ mode }) {
  const edit = mode !== 'view';
  const state = useNutrition();
  const protocol = currentProtocol(state);
  const setDate = (next) => {
    if (edit) return;
    updateNutrition((st) => { st.ui.currentDate = next; });
  };
  return (
    <NutritionFrame edit={edit}>
      <div className="nutri-date-wrap">
        <div className="nutri-protocol-note">
          {state.profile ? `${protocol.name} · ${state.profile.name || 'пациент'}` : 'Заполните личную карточку — подберётся протокол и норма'}
        </div>
        <DateNav date={state.ui.currentDate} onChange={setDate} />
      </div>
    </NutritionFrame>
  );
}
