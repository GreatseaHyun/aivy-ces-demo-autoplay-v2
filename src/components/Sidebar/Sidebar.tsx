import type { Question } from '../../types';
import { QUESTIONS } from '../../data/questions';
import './sidebar.css';

function QuestionCard({
  question,
  selected,
  onSelect,
}: {
  question: Question;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      className={`question-card ${selected ? 'question-card--selected' : ''}`}
      onClick={onSelect}
    >
      <span className="question-card__text">{question.text}</span>
      <span className={`question-card__badge question-card__badge--${question.complexity}`}>
        {question.complexity === 'simple' ? 'ON-DEVICE' : 'CLOUD'}
      </span>
    </button>
  );
}

interface Props {
  selectedIndex: number | null;
  onSelect: (index: number) => void;
  onSubmit: () => void;
  isRunning: boolean;
}

export function Sidebar({ selectedIndex, onSelect, onSubmit, isRunning }: Props) {
  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <div className="sidebar__brand-title">Worker Query Console</div>
        <div className="sidebar__device-chip">
          <span className="sidebar__device-dot" />
          aivy echo — connected
        </div>
      </div>

      <div className="sidebar__eyebrow">Select a worker query</div>

      <div className="sidebar__list">
        {QUESTIONS.map((q, i) => (
          <QuestionCard key={q.id} question={q} selected={selectedIndex === i} onSelect={() => onSelect(i)} />
        ))}
      </div>

      <button
        type="button"
        className="sidebar__submit"
        disabled={selectedIndex === null}
        onClick={onSubmit}
      >
        {isRunning ? 'RE-RUN QUERY' : 'SUBMIT QUERY'}
      </button>
    </aside>
  );
}
