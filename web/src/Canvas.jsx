import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Copy, GripVertical, LayoutTemplate, MoveHorizontal, Plus, Trash2 } from 'lucide-react';
import BlockView from './BlockView';
import { BLOCKS, BLOCK_LIST, effectiveStyle } from './blocks';
import { themeVars } from './theme';

const WIDTH_FRACTIONS = [
  ['full', 1],
  ['half', 0.5],
  ['third', 1 / 3],
];

function nearestFraction(value) {
  let best = WIDTH_FRACTIONS[0];
  for (const item of WIDTH_FRACTIONS) {
    if (Math.abs(item[1] - value) < Math.abs(best[1] - value)) best = item;
  }
  return best;
}

function widthFraction(token) {
  const found = WIDTH_FRACTIONS.find((item) => item[0] === token);
  return found ? found[1] : 1;
}

function ResizeHandle({ widthToken, siteRef, onSnapshot, onStyleChange }) {
  const [badge, setBadge] = useState(null);
  const dragRef = useRef(null);
  const currentRef = useRef(widthToken);
  useEffect(() => {
    currentRef.current = widthToken;
  }, [widthToken]);

  const finish = (event) => {
    dragRef.current = null;
    setBadge(null);
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // браузер мог снять захват сам, если указатель уже отпущен
    }
  };

  return (
    <div
      className="resize-handle"
      title="Потяните в сторону, чтобы изменить ширину блока"
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => {
        event.preventDefault();
        event.stopPropagation();
        const site = siteRef.current;
        if (!site) return;
        const rect = site.getBoundingClientRect();
        if (!rect.width) return;
        onSnapshot();
        dragRef.current = {
          startX: event.clientX,
          containerWidth: rect.width,
          startFraction: widthFraction(currentRef.current),
        };
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // без захвата достаточно, пока курсор над ручкой
        }
        setBadge(Math.round(widthFraction(currentRef.current) * 100) + '%');
      }}
      onPointerMove={(event) => {
        const drag = dragRef.current;
        if (!drag) return;
        const raw = Math.min(1, Math.max(0.28, drag.startFraction + (event.clientX - drag.startX) / drag.containerWidth));
        const [token, fraction] = nearestFraction(raw);
        setBadge(Math.round(fraction * 100) + '%');
        if (token !== currentRef.current) {
          currentRef.current = token;
          onStyleChange({ width: token });
        }
      }}
      onPointerUp={finish}
      onPointerCancel={finish}
    >
      <MoveHorizontal size={13} />
      {badge ? <span className="resize-badge">{badge}</span> : null}
    </div>
  );
}

function AddRow({ locked, onOpen, big = false }) {
  return (
    <div className="add-row">
      <button
        type="button"
        className={`add-btn${big ? ' add-btn-main' : ''}`}
        disabled={locked}
        title="Добавить блок сюда"
        onClick={(event) => onOpen(event.currentTarget.getBoundingClientRect())}
      >
        <Plus size={big ? 16 : 14} />
        <span>{big ? 'Добавить блок' : 'Блок'}</span>
      </button>
    </div>
  );
}

function EmptyPage({ locked, onAdd }) {
  return (
    <div className="empty-page">
      <div className="empty-page-mark">
        <LayoutTemplate size={26} strokeWidth={1.6} />
      </div>
      <h3>Страница пока пустая</h3>
      <p>Добавьте первый блок или опишите приложение в чате внизу — агент соберёт его сам.</p>
      <button
        type="button"
        className="ui-btn ui-btn-primary"
        disabled={locked}
        onClick={(event) => onAdd(event.currentTarget.getBoundingClientRect())}
      >
        <Plus size={16} />
        Добавить блок
      </button>
    </div>
  );
}

function SortableBlock({
  block,
  app,
  page,
  selected,
  locked,
  canResize,
  siteRef,
  onSelect,
  onDuplicate,
  onDelete,
  onSnapshot,
  onStyleChange,
  onNavigate,
  onPickImage,
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: block.id,
    disabled: locked,
  });
  const def = BLOCKS[block.type];
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 30 : undefined,
  };
  const widthToken = effectiveStyle(block).width || 'full';
  return (
    <div
      ref={setNodeRef}
      style={style}
      data-block-id={block.id}
      data-block-type={block.type}
      className={`slot${selected ? ' is-selected' : ''}${isDragging ? ' is-dragging' : ''}`}
      onClick={(event) => {
        event.stopPropagation();
        if (!locked) onSelect(block.id);
      }}
    >
      <BlockView block={block} app={app} page={page} mode="edit" onNavigate={onNavigate} onPickImage={onPickImage} />
      <div className="slot-tools" onClick={(event) => event.stopPropagation()}>
        <button
          type="button"
          className="tool-grip"
          title="Потяните, чтобы переставить блок"
          disabled={locked}
          {...attributes}
          {...listeners}
        >
          <GripVertical size={15} />
        </button>
        <span className="tool-name">{def.label}</span>
        <span className="tool-divider" />
        <button type="button" className="tool-btn" title="Дублировать" disabled={locked} onClick={() => onDuplicate(block.id)}>
          <Copy size={14} />
        </button>
        <button type="button" className="tool-btn tool-btn-text danger" title="Удалить блок" disabled={locked} onClick={() => onDelete(block.id)}>
          <Trash2 size={14} />
          <span>Удалить</span>
        </button>
      </div>
      {selected && canResize ? (
        <ResizeHandle
          widthToken={widthToken}
          siteRef={siteRef}
          onSnapshot={onSnapshot}
          onStyleChange={(patch) => onStyleChange(block.id, patch, false)}
        />
      ) : null}
    </div>
  );
}

export default function Canvas({
  app,
  page,
  mode,
  device,
  selectedId,
  locked,
  onSelect,
  onReorder,
  onInsert,
  onDelete,
  onDuplicate,
  onStyleChange,
  onSnapshot,
  onNavigate,
  onPickImage,
}) {
  const edit = mode === 'edit';
  const siteRef = useRef(null);
  const [palette, setPalette] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const blocks = page?.blocks || [];

  const openPalette = useCallback((index, rect) => {
    const PANEL_WIDTH = 340;
    const ITEM_HEIGHT = 52;
    const HEADER_HEIGHT = 44;
    const GAP = 8;
    const MARGIN = 12;
    const maxLeft = Math.max(MARGIN, window.innerWidth - PANEL_WIDTH - MARGIN);
    const left = Math.min(maxLeft, Math.max(MARGIN, rect.left + rect.width / 2 - PANEL_WIDTH / 2));
    const fullHeight = window.innerHeight - MARGIN * 2;
    const estimated = Math.min(BLOCK_LIST.length * ITEM_HEIGHT + HEADER_HEIGHT, fullHeight);
    const belowTop = rect.bottom + GAP;
    const belowSpace = window.innerHeight - belowTop - MARGIN;
    const aboveSpace = rect.top - GAP - MARGIN;
    let top;
    let maxHeight;
    if (belowSpace >= estimated) {
      top = belowTop;
      maxHeight = estimated;
    } else if (aboveSpace >= estimated) {
      top = rect.top - GAP - estimated;
      maxHeight = estimated;
    } else {
      top = MARGIN;
      maxHeight = fullHeight;
    }
    setPalette({ index, left, top, maxHeight });
  }, []);

  useEffect(() => {
    if (!palette) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') setPalette(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [palette]);

  const handleDragEnd = (event) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = blocks.findIndex((block) => block.id === active.id);
    const to = blocks.findIndex((block) => block.id === over.id);
    if (from >= 0 && to >= 0) onReorder(from, to);
  };

  const activeBlock = activeId ? blocks.find((block) => block.id === activeId) : null;
  const canResize = edit && !locked && device !== 'phone';

  const deselectOnBackground = (event) => {
    const target = event.target;
    if (target === event.currentTarget || target.classList?.contains('site') || target.classList?.contains('site-edit-list')) {
      onSelect(null);
    }
  };

  return (
    <div className={`stage ${edit ? 'is-edit' : 'is-view'}${locked ? ' is-locked' : ''}`}>
      <div className={`frame frame-${device}`}>
        <div className="frame-scroll" onClick={edit ? deselectOnBackground : undefined}>
          <div className={`site site-${device}${app.theme.backgroundImage ? ' has-site-bg' : ''}`} ref={siteRef} style={themeVars(app.theme)} data-device={device}>
            {edit ? (
              blocks.length === 0 ? (
                <EmptyPage locked={locked} onAdd={(rect) => openPalette(0, rect)} />
              ) : (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragStart={(event) => setActiveId(event.active.id)}
                  onDragEnd={handleDragEnd}
                  onDragCancel={() => setActiveId(null)}
                >
                  <div className="site-edit-list">
                    <SortableContext items={blocks.map((block) => block.id)} strategy={verticalListSortingStrategy}>
                      {blocks.map((block, index) => (
                        <Fragment key={block.id}>
                          <AddRow locked={locked} onOpen={(rect) => openPalette(index, rect)} />
                          <SortableBlock
                            block={block}
                            app={app}
                            page={page}
                            selected={selectedId === block.id}
                            locked={locked}
                            canResize={canResize}
                            siteRef={siteRef}
                            onSelect={onSelect}
                            onDuplicate={onDuplicate}
                            onDelete={onDelete}
                            onSnapshot={onSnapshot}
                            onStyleChange={onStyleChange}
                            onNavigate={onNavigate}
                            onPickImage={onPickImage}
                          />
                        </Fragment>
                      ))}
                    </SortableContext>
                    <AddRow locked={locked} big onOpen={(rect) => openPalette(blocks.length, rect)} />
                  </div>
                  <DragOverlay dropAnimation={null}>
                    {activeBlock ? (
                      <div className="drag-ghost">
                        <GripVertical size={14} />
                        {BLOCKS[activeBlock.type]?.label}
                      </div>
                    ) : null}
                  </DragOverlay>
                </DndContext>
              )
            ) : (
              blocks.map((block) => <BlockView key={block.id} block={block} app={app} page={page} mode="view" onNavigate={onNavigate} />)
            )}
          </div>
        </div>
      </div>

      {palette ? (
        <>
          <div className="palette-backdrop" onMouseDown={() => setPalette(null)} />
          <div className="palette" style={{ left: palette.left, top: palette.top, maxHeight: palette.maxHeight }} role="menu" aria-label="Добавить блок">
            <div className="palette-head">Добавить блок</div>
            {BLOCK_LIST.map((def) => (
              <button
                type="button"
                key={def.type}
                className="palette-item"
                role="menuitem"
                onClick={() => {
                  onInsert(palette.index, def.type);
                  setPalette(null);
                }}
              >
                <span className="palette-icon">
                  <def.Icon size={18} strokeWidth={1.8} />
                </span>
                <span className="palette-text">
                  <span className="palette-name">{def.label}</span>
                  <span className="palette-hint">{def.hint}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
