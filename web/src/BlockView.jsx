import { Check, Image as ImageIcon, Upload } from 'lucide-react';
import { BLOCKS } from './blocks';
import CartBlock from './CartBlock';
import EmbedBlock from './EmbedBlock';
import FaqBlock from './FaqBlock';
import { IMAGE_TYPES } from './imageFile';
import {
  BookingBlock,
  BotCommandsBlock,
  CalculatorBlock,
  ChecklistBlock,
  CounterBlock,
  FormBlock,
  NotesBlock,
  PollBlock,
  ReviewsBlock,
  StepsBlock,
} from './ToolBlocks';
import { resolveBlockColors } from './theme';
import TimerBlock from './TimerBlock';
import {
  NutritionDateBlock,
  NutritionDiaryMealsBlock,
  NutritionDoctorBlock,
  NutritionDoctorFooterBlock,
  NutritionDaySummaryBlock,
  NutritionFoodLogBlock,
  NutritionLabsBlock,
  NutritionMealSupplementsBlock,
  NutritionNavBlock,
  NutritionPlateBlock,
  NutritionProfileCardBlock,
  NutritionRemindersFormBlock,
  NutritionRemindersListBlock,
  NutritionReportControlsBlock,
  NutritionReportDocBlock,
  NutritionResetBlock,
  NutritionSupplementsBlock,
  NutritionSupplementsDayBlock,
} from './nutrition';

function targetIsValid(target, app) {
  if (!target) return false;
  if (target.kind === 'page') return app.pages.some((page) => page.id === target.pageId);
  if (target.kind === 'url') return typeof target.url === 'string' && target.url.trim().length > 0;
  return false;
}

export function ActionButton({ label, target, app, mode, onNavigate }) {
  if (!label || !label.trim()) return null;
  const valid = targetIsValid(target, app);
  if (mode === 'view') {
    if (!valid) return null;
    if (target.kind === 'page') {
      return (
        <button type="button" className="site-btn" onClick={() => onNavigate && onNavigate(target.pageId)}>
          {label}
        </button>
      );
    }
    return (
      <a className="site-btn" href={target.url} target="_blank" rel="noopener noreferrer">
        {label}
      </a>
    );
  }
  return (
    <span
      className={`site-btn is-inert${valid ? '' : ' is-unset'}`}
      title={valid ? 'Кнопка работает в режиме «Смотреть»' : 'Укажите, куда ведёт кнопка, в свойствах'}
    >
      {label}
    </span>
  );
}

function EmptyBlock({ image = false }) {
  return (
    <div className="blk-inner">
      <div className="blk-placeholder">
        {image ? <ImageIcon size={20} /> : null}
        <span>{image ? 'Картинка появится здесь — загрузите файл в свойствах' : 'Блок пуст — заполните его в свойствах справа'}</span>
      </div>
    </div>
  );
}

function MediaPickButton({ label, onPick }) {
  return (
    <label className="media-btn" title={label} onClick={(event) => event.stopPropagation()}>
      <Upload size={13} />
      <span>{label}</span>
      <input
        type="file"
        accept={IMAGE_TYPES.join(',')}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onPick(file);
        }}
      />
    </label>
  );
}

function paragraphs(text) {
  return String(text || '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function contactsRows(props, mode) {
  const rows = [];
  if (props.phone) {
    const digits = props.phone.replace(/[^\d+]/g, '');
    rows.push({ label: 'Телефон', value: props.phone, href: mode === 'view' && digits.length > 3 ? `tel:${digits}` : null });
  }
  if (props.telegram) {
    let url = null;
    const raw = props.telegram.trim();
    if (/^https?:\/\//i.test(raw)) url = raw;
    else {
      const handle = raw.replace(/^@/, '');
      if (/^[A-Za-z0-9_]{3,40}$/.test(handle)) url = `https://t.me/${handle}`;
    }
    rows.push({ label: 'Telegram', value: props.telegram, href: mode === 'view' ? url : null });
  }
  if (props.email) rows.push({ label: 'Почта', value: props.email, href: mode === 'view' ? `mailto:${props.email}` : null });
  if (props.address) rows.push({ label: 'Адрес', value: props.address, href: null });
  return rows;
}

/**
 * Отрисовка одного блока. Один и тот же компонент рисует холст в правке и предпросмотр.
 * mode: 'edit' | 'view'. В view кнопки/ссылки кликабельны, в edit — нет.
 */
export default function BlockView({ block, app, page, mode = 'view', onNavigate, onPickImage }) {
  const def = BLOCKS[block.type];
  if (!def) return null;
  const props = block.props || {};
  const colors = resolveBlockColors(block, app.theme);
  const st = colors.style;
  const edit = mode === 'edit';
  let content = null;

  if (block.type === 'hero') {
    const hasImage = Boolean(props.image);
    const hasButton = Boolean(props.buttonLabel && props.buttonLabel.trim());
    const trulyEmpty = !props.eyebrow && !props.title && !props.subtitle && !hasImage && !hasButton;
    const pickPhoto = (file) => onPickImage && onPickImage(block.id, 'image', file);
    if (trulyEmpty && !edit) return null;
    if (trulyEmpty) {
      content = (
        <>
          <EmptyBlock />
          {edit && onPickImage ? <MediaPickButton label="Добавить фото" onPick={pickPhoto} /> : null}
        </>
      );
    } else {
      content = (
        <>
          {hasImage ? <div className="hero-media" style={{ backgroundImage: `url(${props.image})` }} aria-hidden="true" /> : null}
          <div className="blk-inner">
            {props.eyebrow ? <div className="hero-eyebrow">{props.eyebrow}</div> : null}
            {props.title ? <h1>{props.title}</h1> : null}
            {props.subtitle ? <p className="hero-lead">{props.subtitle}</p> : null}
            {hasButton ? (
              <div className="hero-actions">
                <ActionButton label={props.buttonLabel} target={props.buttonTarget} app={app} mode={mode} onNavigate={onNavigate} />
              </div>
            ) : null}
          </div>
          {edit && onPickImage ? (
            <MediaPickButton label={hasImage ? 'Заменить фото' : 'Добавить фото'} onPick={pickPhoto} />
          ) : null}
        </>
      );
    }
  } else if (block.type === 'heading') {
    if (!props.text) {
      if (!edit) return null;
      content = <EmptyBlock />;
    } else {
      content = (
        <div className="blk-inner">
          <h2 className="section-title">{props.text}</h2>
        </div>
      );
    }
  } else if (block.type === 'text') {
    const lines = paragraphs(props.text);
    if (lines.length === 0) {
      if (!edit) return null;
      content = <EmptyBlock />;
    } else {
      content = (
        <div className="blk-inner text-copy">
          {lines.map((line, index) => (
            <p key={index}>{line}</p>
          ))}
        </div>
      );
    }
  } else if (block.type === 'image') {
    const pick = (file) => onPickImage && onPickImage(block.id, 'src', file);
    if (!props.src) {
      if (!edit) return null;
      content = edit && onPickImage ? (
        <div className="blk-inner">
          <label className="blk-image-drop" onClick={(event) => event.stopPropagation()}>
            <Upload size={20} />
            <span>Загрузить картинку</span>
            <input
              type="file"
              accept={IMAGE_TYPES.join(',')}
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) pick(file);
              }}
            />
          </label>
        </div>
      ) : (
        <EmptyBlock image />
      );
    } else {
      content = (
        <figure className="blk-inner img-figure">
          <img src={props.src} alt={props.alt || ''} draggable={false} />
          {edit && onPickImage ? <MediaPickButton label="Заменить" onPick={pick} /> : null}
          {props.caption ? <figcaption>{props.caption}</figcaption> : null}
        </figure>
      );
    }
  } else if (block.type === 'button') {
    const valid = targetIsValid(props.target, app);
    if (!props.label || !props.label.trim()) {
      if (!edit) return null;
      content = <EmptyBlock />;
    } else if (!edit && !valid) {
      return null;
    } else {
      content = (
        <div className="blk-inner">
          <ActionButton label={props.label} target={props.target} app={app} mode={mode} onNavigate={onNavigate} />
        </div>
      );
    }
  } else if (block.type === 'cards') {
    const items = (props.items || []).filter((item) => item.title || item.text || item.meta || item.image);
    if (items.length === 0 && !props.title && !props.image) {
      if (!edit) return null;
      content = <EmptyBlock />;
    } else {
      const cols = props.columns === '2' ? 2 : 3;
      content = (
        <>
          {props.image ? <div className="cards-media" style={{ backgroundImage: `url(${props.image})` }} aria-hidden="true" /> : null}
          <div className="blk-inner">
            {props.title ? <h2 className="section-title">{props.title}</h2> : null}
            {items.length > 0 ? (
              <div className="cards-grid" style={{ '--cols': cols }}>
                {items.map((item, index) => (
                  <article
                    className={`site-card${item.image ? ' has-image' : ''}`}
                    key={index}
                    style={item.image ? { backgroundImage: `url(${item.image})` } : undefined}
                  >
                    {item.meta ? <div className="site-card-meta">{item.meta}</div> : null}
                    {item.title ? <h3>{item.title}</h3> : null}
                    {item.text ? <p>{item.text}</p> : null}
                  </article>
                ))}
              </div>
            ) : null}
          </div>
        </>
      );
    }
  } else if (block.type === 'cart') {
    content = <CartBlock block={block} app={app} mode={mode} onNavigate={onNavigate} />;
  } else if (block.type === 'timer') {
    content = <TimerBlock block={block} app={app} mode={mode} onNavigate={onNavigate} />;
  } else if (block.type === 'faq') {
    if ((props.items || []).length === 0 && !props.title) {
      if (!edit) return null;
      content = <EmptyBlock />;
    } else {
      content = <FaqBlock block={block} mode={mode} />;
    }
  } else if (block.type === 'form') {
    content = <FormBlock block={block} app={app} mode={mode} onNavigate={onNavigate} />;
  } else if (block.type === 'booking') {
    content = <BookingBlock block={block} app={app} mode={mode} onNavigate={onNavigate} />;
  } else if (block.type === 'calculator') {
    content = <CalculatorBlock block={block} app={app} mode={mode} onNavigate={onNavigate} />;
  } else if (block.type === 'checklist') {
    content = <ChecklistBlock block={block} app={app} mode={mode} />;
  } else if (block.type === 'poll') {
    content = <PollBlock block={block} app={app} mode={mode} />;
  } else if (block.type === 'counter') {
    content = <CounterBlock block={block} app={app} mode={mode} />;
  } else if (block.type === 'notes') {
    content = <NotesBlock block={block} app={app} mode={mode} />;
  } else if (block.type === 'steps') {
    content = <StepsBlock block={block} />;
  } else if (block.type === 'reviews') {
    content = <ReviewsBlock block={block} />;
  } else if (block.type === 'botCommands') {
    content = <BotCommandsBlock block={block} />;
  } else if (block.type === 'list') {
    const items = (props.items || []).filter((item) => String(item || '').trim());
    if (items.length === 0 && !props.title) {
      if (!edit) return null;
      content = <EmptyBlock />;
    } else {
      content = (
        <div className="blk-inner">
          {props.title ? <h2 className="section-title">{props.title}</h2> : null}
          {items.length > 0 ? (
            <ul className="site-list">
              {items.map((item, index) => (
                <li key={index}>
                  <Check size={18} strokeWidth={2.4} aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      );
    }
  } else if (block.type === 'contacts') {
    const rows = contactsRows(props, mode);
    const empty = !props.title && !props.text && rows.length === 0;
    if (empty) {
      if (!edit) return null;
      content = <EmptyBlock />;
    } else {
      content = (
        <div className="blk-inner">
          <div className="contact-card">
            {props.title ? <h2 className="section-title">{props.title}</h2> : null}
            {props.text ? <p className="contact-text">{props.text}</p> : null}
            {rows.length > 0 ? (
              <dl className="contact-rows">
                {rows.map((row) => (
                  <div className="contact-row" key={row.label}>
                    <dt>{row.label}</dt>
                    <dd>{row.href ? <a href={row.href}>{row.value}</a> : row.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </div>
        </div>
      );
    }
  } else if (block.type === 'embed') {
    content = <EmbedBlock block={block} app={app} mode={mode} />;
  } else if (block.type === 'shortcuts') {
    const all = (props.items || []).filter((item) => item && (item.label || item.hint));
    const items = edit ? all : all.filter((item) => targetIsValid(item.target, app));
    if (items.length === 0 && !props.title) {
      if (!edit) return null;
      content = <EmptyBlock />;
    } else {
      const cols = props.columns === '2' ? 2 : props.columns === '4' ? 4 : 3;
      content = (
        <div className="blk-inner">
          {props.title ? <h2 className="section-title">{props.title}</h2> : null}
          <div className="shortcuts-grid" style={{ '--cols': cols }}>
            {items.map((item, index) => {
              const valid = targetIsValid(item.target, app);
              const inner = (
                <>
                  <span className="shortcut-icon">{(item.label || '?').trim().charAt(0).toUpperCase() || '?'}</span>
                  <span className="shortcut-text">
                    <span className="shortcut-label">{item.label || 'Ярлык'}</span>
                    {item.hint ? <span className="shortcut-hint">{item.hint}</span> : null}
                  </span>
                </>
              );
              if (mode === 'view' && valid) {
                return item.target.kind === 'url' ? (
                  <a className="shortcut-tile" href={item.target.url} target="_blank" rel="noopener noreferrer" key={index}>
                    {inner}
                  </a>
                ) : (
                  <button type="button" className="shortcut-tile" key={index} onClick={() => onNavigate && onNavigate(item.target.pageId)}>
                    {inner}
                  </button>
                );
              }
              return (
                <div className={`shortcut-tile is-inert${edit && !valid ? ' is-unset' : ''}`} key={index} title={edit && !valid ? 'Укажите, куда ведёт ярлык, в свойствах' : undefined}>
                  {inner}
                </div>
              );
            })}
          </div>
        </div>
      );
    }
  } else if (block.type === 'chat') {
    const replies = (props.replies || []).filter((item) => String(item || '').trim());
    const empty = !props.title && !props.botName && !props.greeting && replies.length === 0 && !props.buttonLabel;
    if (empty) {
      if (!edit) return null;
      content = <EmptyBlock />;
    } else {
      const showButton = Boolean(props.buttonLabel && props.buttonLabel.trim()) && (edit || targetIsValid(props.buttonTarget, app));
      content = (
        <div className="blk-inner">
          {props.title ? <h2 className="section-title">{props.title}</h2> : null}
          <div className="chat-mock">
            <div className="chat-mock-head">
              <span className="chat-avatar">{(props.botName || 'Б').trim().charAt(0).toUpperCase() || 'Б'}</span>
              <span className="chat-bot-name">{props.botName || 'Чат-бот'}</span>
              <span className="chat-status">онлайн</span>
            </div>
            <div className="chat-bubbles">
              {props.greeting ? <div className="chat-bubble is-bot">{props.greeting}</div> : null}
              {replies.length > 0 ? (
                <div className="chat-replies">
                  {replies.map((reply, index) => (
                    <span className="chat-chip" key={index}>{reply}</span>
                  ))}
                </div>
              ) : null}
            </div>
            {showButton ? (
              <div className="chat-mock-foot">
                <ActionButton label={props.buttonLabel} target={props.buttonTarget} app={app} mode={mode} onNavigate={onNavigate} />
              </div>
            ) : null}
          </div>
        </div>
      );
    }
  } else if (block.type === 'nutritionNav') {
    content = <NutritionNavBlock block={block} app={app} page={page} mode={mode} onNavigate={onNavigate} />;
  } else if (block.type === 'nutritionDate') {
    content = <NutritionDateBlock block={block} mode={mode} />;
  } else if (block.type === 'nutritionPlate') {
    content = <NutritionPlateBlock block={block} mode={mode} />;
  } else if (block.type === 'nutritionFoodLog') {
    content = <NutritionFoodLogBlock block={block} mode={mode} />;
  } else if (block.type === 'nutritionMealSupplements') {
    content = <NutritionMealSupplementsBlock block={block} mode={mode} />;
  } else if (block.type === 'nutritionDaySummary') {
    content = <NutritionDaySummaryBlock block={block} app={app} page={page} mode={mode} onNavigate={onNavigate} />;
  } else if (block.type === 'nutritionDiaryMeals') {
    content = <NutritionDiaryMealsBlock block={block} app={app} page={page} mode={mode} onNavigate={onNavigate} />;
  } else if (block.type === 'nutritionSupplements') {
    content = <NutritionSupplementsBlock block={block} mode={mode} />;
  } else if (block.type === 'nutritionSupplementsDay') {
    content = <NutritionSupplementsDayBlock block={block} mode={mode} />;
  } else if (block.type === 'nutritionRemindersForm') {
    content = <NutritionRemindersFormBlock block={block} mode={mode} />;
  } else if (block.type === 'nutritionRemindersList') {
    content = <NutritionRemindersListBlock block={block} mode={mode} />;
  } else if (block.type === 'nutritionReportControls') {
    content = <NutritionReportControlsBlock block={block} mode={mode} />;
  } else if (block.type === 'nutritionReportDoc') {
    content = <NutritionReportDocBlock block={block} mode={mode} />;
  } else if (block.type === 'nutritionProfileCard') {
    content = <NutritionProfileCardBlock block={block} mode={mode} />;
  } else if (block.type === 'nutritionLabs') {
    content = <NutritionLabsBlock block={block} mode={mode} />;
  } else if (block.type === 'nutritionDoctor') {
    content = <NutritionDoctorBlock block={block} mode={mode} />;
  } else if (block.type === 'nutritionReset') {
    content = <NutritionResetBlock block={block} mode={mode} />;
  } else if (block.type === 'nutritionDoctorFooter') {
    content = <NutritionDoctorFooterBlock block={block} mode={mode} />;
  } else if (block.type === 'divider') {
    content = (
      <div className="blk-inner">
        <div className="site-divider" />
      </div>
    );
  }

  if (!content) return null;
  const classes = [
    'blk',
    `blk-${block.type}`,
    `align-${st.align || 'left'}`,
    `width-${st.width || 'full'}`,
    `size-${st.size || 'm'}`,
  ];
  if (block.type === 'hero' && props.image) classes.push('hero-has-media');
  if (block.type === 'cards' && props.image) classes.push('cards-has-media');
  const style = { color: colors.color };
  if (colors.background) style.background = colors.background;
  return (
    <section className={classes.join(' ')} style={style} data-block-type={block.type}>
      {content}
    </section>
  );
}
