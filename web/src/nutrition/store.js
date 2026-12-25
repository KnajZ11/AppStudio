import { useSyncExternalStore } from 'react';
import { MEALS, SECTORS, allowedMeals, protocolForProfile } from './protocols.js';

const STORAGE_KEY = 'appstudio:nutrition:v1';

export function dateStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function emptyState() {
  return {
    profile: null,
    profileSkipped: false,
    doctor: { name: '', contacts: '' },
    days: {},
    reminders: [],
    ui: { currentDate: dateStr(), selectedMeal: null, reportPeriod: '7' },
  };
}

function normalize(raw) {
  const base = emptyState();
  if (!raw || typeof raw !== 'object') return base;
  const ui = raw.ui && typeof raw.ui === 'object' ? raw.ui : {};
  const profile = raw.profile && typeof raw.profile === 'object' ? raw.profile : null;
  return {
    ...base,
    ...raw,
    profile: profile ? { ...profile, labs: Array.isArray(profile.labs) ? profile.labs : [] } : null,
    doctor: { ...base.doctor, ...(raw.doctor || {}) },
    days: raw.days && typeof raw.days === 'object' ? raw.days : {},
    reminders: Array.isArray(raw.reminders) ? raw.reminders : [],
    profileSkipped: Boolean(raw.profileSkipped),
    ui: {
      currentDate: typeof ui.currentDate === 'string' && ui.currentDate ? ui.currentDate : base.ui.currentDate,
      selectedMeal: typeof ui.selectedMeal === 'string' && ui.selectedMeal ? ui.selectedMeal : null,
      reportPeriod: ['today', '7', 'all'].includes(ui.reportPeriod) ? ui.reportPeriod : '7',
    },
  };
}

function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const parsed = normalize(JSON.parse(raw));
    parsed.ui.selectedMeal = null;
    return parsed;
  } catch (err) {
    console.warn('Чтение localStorage дневника питания:', err.message);
    return emptyState();
  }
}

let state = loadState();
const listeners = new Set();

function saveState() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Запись localStorage дневника питания:', err.message);
  }
}

function emit() {
  saveState();
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useNutrition() {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

export function updateNutrition(mutator) {
  const draft = structuredClone(state);
  mutator(draft);
  state = normalize(draft);
  emit();
}

export function resetNutrition() {
  state = emptyState();
  emit();
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

export function getDay(st, date) {
  return st.days?.[date] || { meals: {}, supplements: {} };
}

export function ensureDay(st, date) {
  if (!st.days[date]) st.days[date] = { meals: {}, supplements: {} };
  const day = st.days[date];
  day.meals = day.meals || {};
  day.supplements = day.supplements || {};
  return day;
}

export function sumEntries(entries) {
  const sectors = Object.fromEntries(SECTORS.map((sector) => [sector.id, 0]));
  let total = 0;
  for (const entry of entries || []) {
    const grams = Number(entry.grams) || 0;
    total += grams;
    if (entry.category in sectors) sectors[entry.category] += grams;
  }
  return { total, sectors };
}

export function daySummary(st, date) {
  const day = getDay(st, date);
  const all = [];
  for (const meal of MEALS) all.push(...(day.meals?.[meal.id] || []));
  return sumEntries(all);
}

export function currentProtocol(st) {
  return protocolForProfile(st.profile);
}

export function selectedMealOf(st, protocol) {
  const meals = allowedMeals(protocol);
  const current = st.ui?.selectedMeal;
  if (current && meals.some((meal) => meal.id === current)) return current;
  return meals[0]?.id || null;
}

export function shiftDate(date, delta) {
  const next = new Date(`${date}T12:00:00`);
  next.setDate(next.getDate() + delta);
  return dateStr(next);
}
