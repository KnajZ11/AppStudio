import { useState } from 'react';

function parsePrice(value) {
  const number = Number(String(value || '').replace(',', '.').replace(/[^\d.]/g, ''));
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function formatMoney(value) {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace('.', ',');
}

function plural(count, one, few, many) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

function resolveTarget(target, app) {
  if (!target) return null;
  if (target.kind === 'url' && target.url) return { kind: 'url', url: target.url };
  if (target.kind === 'page' && app.pages.some((page) => page.id === target.pageId)) {
    return { kind: 'page', pageId: target.pageId };
  }
  return null;
}

export default function CartBlock({ block, app, mode, onNavigate }) {
  const props = block.props || {};
  const items = (props.items || []).filter((item) => item && (item.title || item.note));
  const currency = props.currency || 'BYN';
  const [counts, setCounts] = useState({});
  const edit = mode !== 'view';

  const change = (index, delta) => {
    setCounts((prev) => {
      const next = Math.max(0, (prev[index] || 0) + delta);
      return { ...prev, [index]: next };
    });
  };

  let count = 0;
  let total = 0;
  if (!edit) {
    items.forEach((item, index) => {
      const qty = counts[index] || 0;
      count += qty;
      total += qty * parsePrice(item.price);
    });
  }

  const link = resolveTarget(props.buttonTarget, app);
  const showButton = Boolean(props.buttonLabel && props.buttonLabel.trim()) && (edit || Boolean(link));

  return (
    <div className="blk-inner">
      {props.title ? <h2 className="section-title">{props.title}</h2> : null}
      {items.length === 0 ? (
        <div className="cart-empty">{props.emptyText || 'Добавьте товары в свойствах блока.'}</div>
      ) : (
        <div className="cart-grid">
          {items.map((item, index) => {
            const qty = !edit ? counts[index] || 0 : 0;
            return (
              <article className="cart-item" key={index}>
                <div className="cart-item-info">
                  <strong>{item.title || 'Товар'}</strong>
                  {item.note ? <span>{item.note}</span> : null}
                </div>
                <div className="cart-item-side">
                  <span className="cart-price">
                    {item.price ? `${item.price} ${currency}` : '—'}
                  </span>
                  {edit ? (
                    <span className="cart-add is-inert">В корзину</span>
                  ) : qty > 0 ? (
                    <div className="cart-qty">
                      <button type="button" aria-label="Убрать одну штуку" onClick={() => change(index, -1)}>−</button>
                      <span>{qty}</span>
                      <button type="button" aria-label="Добавить ещё одну" onClick={() => change(index, 1)}>+</button>
                    </div>
                  ) : (
                    <button type="button" className="cart-add" onClick={() => change(index, 1)}>В корзину</button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
      {items.length > 0 ? (
        <div className="cart-summary">
          <span>
            В корзине: <strong>{count}</strong> {plural(count, 'товар', 'товара', 'товаров')}
          </span>
          <span className="cart-total">{formatMoney(total)} {currency}</span>
          {showButton ? (
            link && link.kind === 'url' ? (
              <a className="site-btn cart-checkout" href={link.url} target="_blank" rel="noopener noreferrer">
                {props.buttonLabel}
              </a>
            ) : link && link.kind === 'page' ? (
              <button type="button" className="site-btn cart-checkout" onClick={() => onNavigate && onNavigate(link.pageId)}>
                {props.buttonLabel}
              </button>
            ) : (
              <span className="site-btn is-inert cart-checkout">{props.buttonLabel}</span>
            )
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
