const NAV_ITEMS = [
  { type: 'nutritionPlate', label: 'Тарелка' },
  { type: 'nutritionDiaryMeals', label: 'Дневник' },
  { type: 'nutritionSupplements', label: 'БАДы' },
  { type: 'nutritionRemindersForm', label: 'Напоминания' },
  { type: 'nutritionReportControls', label: 'Отчёт' },
  { type: 'nutritionProfileCard', label: 'Настройки' },
];

export default function NutritionNavBlock({ app, page, mode, onNavigate }) {
  const edit = mode !== 'view';
  const items = NAV_ITEMS.map((item) => ({
    ...item,
    target: app?.pages?.find((candidate) => (candidate.blocks || []).some((block) => block.type === item.type)),
  })).filter((item) => item.target);
  if (items.length === 0) return null;
  return (
    <div className={`nutri nutri-nav-block${edit ? ' is-edit' : ''}`}>
      <nav className="nutri-nav" aria-label="Разделы дневника питания">
        {items.map((item) => {
          const active = page?.id === item.target.id;
          return (
            <button
              key={item.type}
              type="button"
              className={`nutri-nav-btn${active ? ' is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => { if (!active && onNavigate) onNavigate(item.target.id); }}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
