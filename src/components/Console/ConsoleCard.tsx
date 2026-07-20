import { useEffect, useRef, useState } from 'react';
import type { ConsoleLine } from '../../types';
import './console.css';

/* ── Processing dots: cycles while the PROC line is the latest line ── */
function ProcessingDots() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setCount((c) => (c + 1) % 5), 150);
    return () => window.clearInterval(id);
  }, []);
  return <span>{'.'.repeat(count)}</span>;
}

/* ── Typed answer line: 18ms/char, cursor blinks then disappears 2s after done ── */
function TypedText({ text, msPerChar, accent }: { text: string; msPerChar: number; accent?: 'amber' | 'teal' }) {
  const [visibleChars, setVisibleChars] = useState(0);
  const [showCursor, setShowCursor] = useState(true);
  const doneTimerRef = useRef<number>();
  const spanRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const body = spanRef.current?.closest('.console__body');
    if (body) body.scrollTop = body.scrollHeight;
  }, [visibleChars]);

  useEffect(() => {
    setVisibleChars(0);
    setShowCursor(true);
    if (msPerChar <= 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVisibleChars(text.length);
      doneTimerRef.current = window.setTimeout(() => setShowCursor(false), 2000);
      return () => window.clearTimeout(doneTimerRef.current);
    }
    let i = 0;
    const id = window.setInterval(() => {
      i++;
      setVisibleChars(i);
      if (i >= text.length) {
        window.clearInterval(id);
        doneTimerRef.current = window.setTimeout(() => setShowCursor(false), 2000);
      }
    }, msPerChar);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(doneTimerRef.current);
    };
  }, [text, msPerChar]);

  return (
    <span ref={spanRef} className={`console__answer ${accent === 'teal' ? 'console__answer--teal' : 'console__answer--amber'}`}>
      {text.slice(0, visibleChars)}
      {showCursor && <span className="console__cursor">█</span>}
    </span>
  );
}

function LogLine({ line, isLatest }: { line: ConsoleLine; isLatest: boolean }) {
  const levelClass =
    line.level === 'OK'
      ? 'console__level--ok'
      : line.level === 'WARN'
        ? 'console__level--warn'
        : line.level === 'PROC'
          ? 'console__level--proc'
          : 'console__level--info';

  return (
    <div className="console__line">
      <span className="console__timestamp">[{line.timestamp}]</span>
      <span className={`console__level ${levelClass}`}>{line.level === 'PROC' ? '····' : line.level}</span>
      {line.typingDelay !== undefined ? (
        <TypedText text={line.text} msPerChar={line.typingDelay} accent={line.accent} />
      ) : (
        <span className="console__text">
          {line.text}
          {line.level === 'PROC' && isLatest && <ProcessingDots />}
          {line.level === 'PROC' && !isLatest && '...'}
        </span>
      )}
    </div>
  );
}

export function ConsoleCard({ lines }: { lines: ConsoleLine[] }) {
  const bodyRef = useRef<HTMLDivElement>(null);

  // Keep the newest output in view during typing
  useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  });

  return (
    <div className="console">
      <div className="console__titlebar">
        <span className="console__dot console__dot--red" />
        <span className="console__dot console__dot--yellow" />
        <span className="console__dot console__dot--green" />
        <span className="console__filename">aivy-platform-inference.log</span>
      </div>
      <div className="console__body" ref={bodyRef}>
        {lines.map((line, i) => (
          <LogLine key={line.id} line={line} isLatest={i === lines.length - 1} />
        ))}
        {lines.length === 0 && (
          <div className="console__line">
            <span className="console__cursor">█</span>
          </div>
        )}
      </div>
    </div>
  );
}
