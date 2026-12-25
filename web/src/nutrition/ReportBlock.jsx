import { reportToHtml } from './report.js';
import { downloadReport, printReport, reportData, shareReport } from './reportActions.js';
import { updateNutrition, useNutrition } from './store.js';
import { CardHead, NutritionFrame } from './NutritionUI.jsx';

export function NutritionReportControlsBlock({ block, mode }) {
  const props = block.props || {};
  const edit = mode !== 'view';
  const state = useNutrition();
  const period = state.ui.reportPeriod || '7';
  const setPeriod = (value) => {
    if (edit) return;
    updateNutrition((st) => { st.ui.reportPeriod = value; });
  };
  return (
    <NutritionFrame edit={edit}>
      <section className="nutri-card">
        <CardHead title={props.title || 'Отчёт врачу'} />
        <div className="nutri-report-controls">
          <label className="nutri-field">
            <span>Период</span>
            <select className="nutri-input" data-role="report-period" value={period} onChange={(event) => setPeriod(event.target.value)}>
              <option value="today">Выбранный день</option>
              <option value="7">7 дней</option>
              <option value="all">Всё время</option>
            </select>
          </label>
          <div className="nutri-report-actions">
            <button type="button" className="nutri-btn nutri-primary" onClick={() => printReport(state)}>Печать / PDF</button>
            <button type="button" className="nutri-btn" onClick={() => shareReport(state)}>Поделиться</button>
            <button type="button" className="nutri-btn nutri-ghost" onClick={() => downloadReport(state)}>Скачать HTML</button>
          </div>
        </div>
        <p className="nutri-hint">
          Отчёт читаемый: профиль, протокол, приёмы пищи с граммами, БАДы, анализы. «Поделиться» откроет системное меню (Telegram, почта, файл); при отсутствии — скопирует текст или скачает HTML.
        </p>
      </section>
    </NutritionFrame>
  );
}

export function NutritionReportDocBlock({ block, mode }) {
  const props = block.props || {};
  const edit = mode !== 'view';
  const state = useNutrition();
  const html = reportToHtml(reportData(state));
  return (
    <NutritionFrame edit={edit}>
      <section className="nutri-card nutri-report-card">
        {props.title ? (
          <div className="nutri-report-doc-head">
            <CardHead title={props.title} />
          </div>
        ) : null}
        <div dangerouslySetInnerHTML={{ __html: html }} />
      </section>
    </NutritionFrame>
  );
}
