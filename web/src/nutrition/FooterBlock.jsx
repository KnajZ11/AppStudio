import { useNutrition } from './store.js';
import { NutritionFrame } from './NutritionUI.jsx';
import { APP_VERSION } from './version.js';

export default function NutritionDoctorFooterBlock({ mode }) {
  const edit = mode !== 'view';
  const state = useNutrition();
  const doctor = state.doctor || {};
  const hasDoctor = Boolean(doctor.name || doctor.contacts);
  return (
    <NutritionFrame edit={edit}>
      <div className="nutri-doctor-footer">
        {hasDoctor ? (
          <>
            <span>Врач:</span> <strong>{doctor.name || '—'}</strong>
            {doctor.contacts ? ` · ${doctor.contacts}` : ''}
          </>
        ) : (
          'Врач: контакты появятся позже'
        )}
      </div>
      <div className="nutri-version-row">Дневник питания · v{APP_VERSION}</div>
    </NutritionFrame>
  );
}
