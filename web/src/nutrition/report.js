import {
  MEALS,
  SECTORS,
  allowedMeals,
  diseaseById,
  getDailyTargets,
  mealName,
  protocolForProfile,
  sexName,
} from './protocols.js';

export function formatDate(value) {
  if (!value) return '';
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function formatTime(value) {
  return value || '—';
}

function dayTotals(day) {
  const sectorsTotal = Object.fromEntries(SECTORS.map((sector) => [sector.id, 0]));
  let total = 0;
  const meals = day?.meals || {};
  for (const meal of MEALS) {
    for (const entry of meals[meal.id] || []) {
      const grams = Number(entry.grams) || 0;
      total += grams;
      if (entry.category in sectorsTotal) sectorsTotal[entry.category] += grams;
    }
  }
  return { total, sectors: sectorsTotal };
}

export function buildReportData(state, period = 'all') {
  const profile = state.profile || null;
  const protocol = protocolForProfile(profile);
  const targets = getDailyTargets(profile, protocol);
  const allDates = Object.keys(state.days || {}).filter((date) => {
    const day = state.days[date];
    return MEALS.some((meal) => (day.meals?.[meal.id] || []).length > 0 || (day.supplements?.[meal.id] || []).length > 0);
  }).sort();
  let dates = allDates;
  if (period === 'today' && state.currentDate) dates = allDates.filter((date) => date === state.currentDate);
  if (period === '7') {
    const end = new Date(`${state.currentDate || new Date().toISOString().slice(0, 10)}T23:59:59`);
    const start = new Date(end);
    start.setDate(start.getDate() - 6);
    dates = allDates.filter((date) => {
      const current = new Date(`${date}T12:00:00`);
      return current >= start && current <= end;
    });
  }
  const disease = profile ? diseaseById(profile.disease) : null;
  const days = dates.map((date) => {
    const day = state.days[date];
    const totals = dayTotals(day);
    const meals = allowedMeals(protocol).map((meal) => ({
      id: meal.id,
      name: meal.name,
      entries: day.meals?.[meal.id] || [],
      supplements: day.supplements?.[meal.id] || [],
    })).filter((meal) => meal.entries.length > 0 || meal.supplements.length > 0);
    return { date, meals, totals };
  });
  return {
    generatedAt: new Date().toLocaleString('ru-RU'),
    profile,
    disease,
    protocol,
    targets,
    doctor: state.doctor || { name: '', contacts: '' },
    period,
    days,
    labs: profile?.labs || [],
  };
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

export function reportToHtml(data) {
  const p = data.profile;
  const t = data.targets;
  const lines = [];
  lines.push('<article class="report-doc">');
  lines.push('<h2>Отчёт для врача</h2>');
  lines.push(`<p class="report-meta">Период: ${data.period === 'today' ? 'выбранный день' : data.period === '7' ? '7 дней' : 'всё время'} · сформирован ${esc(data.generatedAt)}</p>`);
  lines.push('<h3>Пациент</h3>');
  if (p) {
    lines.push('<dl class="report-dl">');
    lines.push(`<dt>ФИО</dt><dd>${esc(p.name || '—')}</dd>`);
    lines.push(`<dt>Пол</dt><dd>${esc(sexName(p.sex))}</dd>`);
    lines.push(`<dt>Возраст</dt><dd>${esc(p.age || '—')}</dd>`);
    lines.push(`<dt>Рост / вес</dt><dd>${esc(p.heightCm || '—')} см / ${esc(p.weightKg || '—')} кг</dd>`);
    lines.push(`<dt>Заболевание</dt><dd>${esc(data.disease?.name || p.disease || '—')}</dd>`);
    lines.push(`<dt>Протокол</dt><dd>${esc(data.protocol.name)}${data.protocol.status === 'draft' ? ' (черновик)' : ''}</dd>`);
    lines.push('</dl>');
  } else {
    lines.push('<p>Личная карточка не заполнена.</p>');
  }
  if (data.doctor?.name || data.doctor?.contacts) {
    lines.push(`<p class="report-doctor">Врач: ${esc(data.doctor.name || '—')} · ${esc(data.doctor.contacts || '—')}</p>`);
  }
  if (t) {
    lines.push('<h3>Суточная норма (черновой расчёт)</h3>');
    lines.push(`<p>Всего: <strong>${t.total} г</strong> · ${SECTORS.map((sector) => `${esc(sector.name)} — ${t.sectors[sector.id]} г`).join(' · ')}</p>`);
  }
  if (data.days.length === 0) {
    lines.push('<p>За выбранный период записей нет.</p>');
  }
  for (const day of data.days) {
    lines.push(`<h3>${esc(formatDate(day.date))}</h3>`);
    if (day.meals.length === 0) lines.push('<p>Записей нет.</p>');
    for (const meal of day.meals) {
      lines.push(`<h4>${esc(meal.name)}</h4>`);
      if (meal.entries.length > 0) {
        lines.push('<ul>');
        for (const entry of meal.entries) {
          lines.push(`<li>${esc(entry.name)} — ${esc(entry.grams)} г</li>`);
        }
        lines.push('</ul>');
      }
      if (meal.supplements.length > 0) {
        lines.push('<p><strong>БАДы:</strong> ' + meal.supplements.map((item) => `${esc(item.name)}${item.dose ? ' — ' + esc(item.dose) : ''}`).join('; ') + '</p>');
      }
    }
    const tDay = t;
    lines.push(`<p class="report-total">Итого за день: <strong>${day.totals.total} г</strong>${tDay ? ` из ${tDay.total} г` : ''} · ${SECTORS.map((sector) => `${esc(sector.name)}: ${day.totals.sectors[sector.id]} г`).join(' · ')}</p>`);
  }
  if (data.labs.length > 0) {
    lines.push('<h3>Анализы (бета)</h3>');
    lines.push('<table class="report-table"><thead><tr><th>Анализ</th><th>Показатель</th><th>Значение</th><th>Дата</th><th>Комментарий</th></tr></thead><tbody>');
    for (const lab of data.labs) {
      lines.push(`<tr><td>${esc(lab.test || '—')}</td><td>${esc(lab.indicator || '—')}</td><td>${esc(lab.value || '—')} ${esc(lab.unit || '')}</td><td>${esc(lab.date || '—')}</td><td>${esc(lab.note || '')}</td></tr>`);
    }
    lines.push('</tbody></table>');
  }
  lines.push('<p class="report-disclaimer">Дневник питания и напоминания. Не является диагнозом или назначением лечения.</p>');
  lines.push('</article>');
  return lines.join('\n');
}

export function reportToText(data) {
  const parts = [];
  parts.push('ОТЧЁТ ДЛЯ ВРАЧА — Дневник питания');
  parts.push(`Период: ${data.period === 'today' ? 'выбранный день' : data.period === '7' ? '7 дней' : 'всё время'} · ${data.generatedAt}`);
  if (data.profile) {
    const p = data.profile;
    parts.push(`Пациент: ${p.name || '—'}, ${sexName(p.sex)}, ${p.age || '—'} лет, рост ${p.heightCm || '—'} см, вес ${p.weightKg || '—'} кг`);
    parts.push(`Заболевание: ${data.disease?.name || p.disease || '—'}; протокол: ${data.protocol.name}`);
  } else {
    parts.push('Личная карточка не заполнена.');
  }
  if (data.targets) parts.push(`Норма в сутки: ${data.targets.total} г (${SECTORS.map((s) => `${s.name}: ${data.targets.sectors[s.id]} г`).join(', ')})`);
  for (const day of data.days) {
    parts.push('');
    parts.push(formatDate(day.date));
    for (const meal of day.meals) {
      if (meal.entries.length > 0) parts.push(`  ${meal.name}: ${meal.entries.map((e) => `${e.name} ${e.grams} г`).join(', ')}`);
      if (meal.supplements.length > 0) parts.push(`  БАДы (${meal.name}): ${meal.supplements.map((s) => `${s.name}${s.dose ? ' ' + s.dose : ''}`).join(', ')}`);
    }
    parts.push(`  Итого: ${day.totals.total} г`);
  }
  if (data.labs.length > 0) {
    parts.push('');
    parts.push('Анализы (бета):');
    for (const lab of data.labs) parts.push(`  ${lab.date || '—'} · ${lab.test || '—'} · ${lab.indicator || '—'}: ${lab.value || '—'} ${lab.unit || ''} ${lab.note ? '(' + lab.note + ')' : ''}`);
  }
  return parts.join('\n');
}
