import { buildReportData, reportToHtml, reportToText } from './report.js';

const DOC_STYLE = 'body{font:15px/1.55 Georgia,serif;max-width:760px;margin:30px auto;padding:0 20px;color:#222}h2{margin:0 0 6px}h3{border-bottom:1px solid #999;padding-bottom:4px;margin-top:22px}h4{margin:14px 0 4px}.report-meta{color:#666}.report-dl{display:grid;grid-template-columns:170px 1fr;gap:4px 12px}.report-dl dt{color:#666}.report-dl dd{margin:0}ul{margin:4px 0 8px}.report-total{background:#f4f1ea;padding:8px 10px;border-radius:6px}.report-table{border-collapse:collapse;width:100%;font-size:13px}.report-table th,.report-table td{border:1px solid #ccc;padding:5px 7px;text-align:left}.report-disclaimer{margin-top:24px;color:#666;font-size:12px;border-top:1px solid #ccc;padding-top:8px}';

export function reportData(state) {
  return buildReportData({ ...state, currentDate: state.ui.currentDate }, state.ui.reportPeriod || '7');
}

export function reportDocument(data) {
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Отчёт для врача — Дневник питания</title><style>${DOC_STYLE}</style></head><body>${reportToHtml(data)}</body></html>`;
}

export function downloadReport(state) {
  const blob = new Blob([reportDocument(reportData(state))], { type: 'text/html;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `отчёт-врачу-${state.ui.currentDate}.html`;
  link.click();
  URL.revokeObjectURL(link.href);
}

export async function shareReport(state) {
  const text = reportToText(reportData(state));
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Отчёт для врача — Дневник питания', text });
    } catch (err) {
      console.warn('Поделиться:', err.message);
    }
    return;
  }
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      window.alert('Текст отчёта скопирован в буфер обмена.');
      return;
    } catch (err) {
      window.alert('Не удалось скопировать: ' + err.message);
      return;
    }
  }
  window.print();
}

export function printReport(state) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
  frame.srcdoc = reportDocument(reportData(state));
  frame.onload = () => {
    try {
      frame.contentWindow.focus();
      frame.contentWindow.print();
    } catch (err) {
      console.warn('Печать отчёта:', err.message);
    }
    window.setTimeout(() => frame.remove(), 60000);
  };
  document.body.appendChild(frame);
}
