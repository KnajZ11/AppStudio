import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export default function FaqBlock({ block, mode }) {
  const props = block.props || {};
  const items = (props.items || []).filter((item) => item && (item.question || item.answer));
  const edit = mode !== 'view';
  const [openIndex, setOpenIndex] = useState(null);

  if (items.length === 0 && !props.title) {
    return null;
  }

  return (
    <div className="blk-inner">
      {props.title ? <h2 className="section-title">{props.title}</h2> : null}
      <div className="faq-list">
        {items.map((item, index) => {
          const isOpen = edit || openIndex === index;
          return (
            <div className={`faq-item${isOpen ? ' is-open' : ''}`} key={index}>
              {edit ? (
                <div className="faq-question is-static">
                  <span>{item.question || 'Вопрос'}</span>
                  {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </div>
              ) : (
                <button
                  type="button"
                  className="faq-question"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                >
                  <span>{item.question || 'Вопрос'}</span>
                  {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>
              )}
              {isOpen ? <div className="faq-answer">{item.answer}</div> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
