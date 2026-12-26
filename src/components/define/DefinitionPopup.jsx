import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, X } from 'lucide-react';
import { cn } from '../../lib/utils';

const MOBILE_QUERY = '(max-width: 767px)';

function isMobile() {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia(MOBILE_QUERY).matches;
}

function ExternalLinks({ result }) {
  return (
    <div className="define-links">
      <a href={result.translateUrl} target="_blank" rel="noopener noreferrer">
        Translate this sentence
        <ExternalLink className="i12" aria-hidden="true" />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
      <a href={result.wiktionaryUrl} target="_blank" rel="noopener noreferrer">
        Wiktionary
        <ExternalLink className="i12" aria-hidden="true" />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </div>
  );
}

function Kicker({ status, result }) {
  const loading = status === 'loading' || !result;
  if (!loading && result.kind === 'fallback') {
    return (
      <p className="define-kicker">
        <span className="warn" data-testid="fallback-badge">
          Dictionary result — may not match this sentence.
        </span>
      </p>
    );
  }
  const label = !loading && result.kind === 'llm'
    ? 'AI definition · in context'
    : 'In context';
  return <p className="define-kicker">{label}</p>;
}

function Body({ word, status, result, headingId }) {
  if (status === 'loading' || !result) {
    return (
      <>
        <div className="define-head">
          <h2 id={headingId} className="define-word">{word}</h2>
        </div>
        <p className="define-status">
          <span className="spinner" aria-hidden="true" />
          Looking up…
        </p>
      </>
    );
  }

  if (result.kind === 'invalid') {
    return (
      <>
        <div className="define-head">
          <h2 id={headingId} className="define-word">{word}</h2>
        </div>
        <p className="define-meaning">Can’t look this up.</p>
      </>
    );
  }

  if (result.kind === 'llm') {
    return (
      <>
        <div className="define-head">
          <h2 id={headingId} className="define-word">{result.lemma || word}</h2>
          {result.partOfSpeech && (
            <span className="define-pos">{result.partOfSpeech}</span>
          )}
        </div>
        {result.meaning && <p className="define-meaning">{result.meaning}</p>}
        {result.example && (
          <p className="define-example">{result.example}</p>
        )}
        {result.translation && (
          <p className="define-row">
            <span className="k">Indonesian</span> — <span>{result.translation}</span>
          </p>
        )}
        <p className="define-foot">AI-generated, may be imperfect.</p>
      </>
    );
  }

  if (result.kind === 'fallback') {
    const senses = Array.isArray(result.senses) ? result.senses : [];
    return (
      <>
        <div className="define-head">
          <h2 id={headingId} className="define-word">{word}</h2>
        </div>
        {senses.length > 0 && (
          <ol className="define-senses">
            {senses.map((sense, index) => (
              <li key={index}>
                {sense.partOfSpeech && <span className="pos">{sense.partOfSpeech}</span>}
                {sense.definition}
              </li>
            ))}
          </ol>
        )}
        {result.translation && (
          <p className="define-row">
            <span className="k">Indonesian</span> — <span>{result.translation}</span>
          </p>
        )}
        <ExternalLinks result={result} />
        {senses.length > 0 && (
          <p className="define-foot">Definitions from Wiktionary (CC BY-SA 3.0).</p>
        )}
      </>
    );
  }

  return (
    <>
      <div className="define-head">
        <h2 id={headingId} className="define-word">{word}</h2>
      </div>
      <p className="define-meaning">No definition found.</p>
      <ExternalLinks result={result} />
    </>
  );
}

/**
 * Popover near the word on desktop, bottom sheet on phones. Non-modal:
 * Escape, the close button, or a click outside closes it; focus moves in on
 * open and returns to where it was on close.
 */
export default function DefinitionPopup({ word, rect, status, result, onClose }) {
  const ref = useRef(null);
  const returnFocus = useRef(null);
  const [mobile] = useState(isMobile);
  const [pos, setPos] = useState(null);
  const headingId = 'define-popup-title';

  useEffect(() => {
    returnFocus.current = document.activeElement;
    if (ref.current) ref.current.focus({ preventScroll: true });
    return () => {
      const el = returnFocus.current;
      if (el && typeof el.focus === 'function' && document.contains(el)) el.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown, { passive: true });
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
    };
  }, [onClose]);

  useLayoutEffect(() => {
    if (mobile || !rect || !ref.current) return;
    const el = ref.current;
    const w = el.offsetWidth || 340;
    const h = el.offsetHeight || 180;
    const margin = 8;
    let top = rect.top - h - margin;
    if (top < margin) top = rect.bottom + margin; // flip below
    let left = rect.left + (rect.width || 0) / 2 - w / 2;
    left = Math.max(margin, Math.min(left, window.innerWidth - w - margin));
    setPos({ top, left });
  }, [mobile, rect, status, result]);

  const closeButton = (
    <button
      type="button"
      onClick={onClose}
      aria-label="Close definition"
      className="define-close"
    >
      <X size={14} strokeWidth={1.6} aria-hidden="true" />
    </button>
  );

  const liveContent = (
    <div aria-live="polite">
      <Kicker status={status} result={result} />
      <Body word={word} status={status} result={result} headingId={headingId} />
    </div>
  );

  // Portal to <body> so the article's prose styles don't leak into the card.
  // React events still bubble to DefinableArticle; data-define-ignore stops
  // a click inside the card from starting a new lookup.
  if (mobile) {
    return createPortal(
      <>
        <div className="define-backdrop" aria-hidden="true" data-define-ignore="" />
        <div
          ref={ref}
          role="dialog"
          aria-labelledby={headingId}
          tabIndex={-1}
          data-define-ignore=""
          className="define-sheet"
        >
          <div className="grabber" aria-hidden="true" />
          <div className="define-card">
            {closeButton}
            {liveContent}
          </div>
        </div>
      </>,
      document.body,
    );
  }

  return createPortal(
    <div
      ref={ref}
      role="dialog"
      aria-labelledby={headingId}
      tabIndex={-1}
      data-define-ignore=""
      className={cn('define-card', 'define-card--floating')}
      style={{ top: pos ? pos.top : -9999, left: pos ? pos.left : -9999 }}
    >
      {closeButton}
      {liveContent}
    </div>,
    document.body,
  );
}
