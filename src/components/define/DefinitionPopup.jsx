import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, Loader2, X } from 'lucide-react';
import { cn } from '../../lib/utils';

const MOBILE_QUERY = '(max-width: 767px)';

function isMobile() {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia(MOBILE_QUERY).matches;
}

function ExternalLinks({ result }) {
  return (
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
      <a href={result.translateUrl} target="_blank" rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline">
        Translate this sentence <ExternalLink className="w-3 h-3" aria-hidden="true" />
      </a>
      <a href={result.wiktionaryUrl} target="_blank" rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline">
        Wiktionary <ExternalLink className="w-3 h-3" aria-hidden="true" />
      </a>
    </div>
  );
}

function Body({ word, status, result, headingId }) {
  if (status === 'loading' || !result) {
    return (
      <>
        <h2 id={headingId} className="text-base font-semibold text-gray-900 dark:text-white">{word}</h2>
        <p className="mt-2 flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Looking up…
        </p>
      </>
    );
  }

  if (result.kind === 'invalid') {
    return (
      <>
        <h2 id={headingId} className="text-base font-semibold text-gray-900 dark:text-white">{word}</h2>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">Can&apos;t look this up.</p>
      </>
    );
  }

  if (result.kind === 'llm') {
    return (
      <>
        <div className="flex items-baseline gap-2 pr-6">
          <h2 id={headingId} className="text-base font-semibold text-gray-900 dark:text-white">{result.lemma || word}</h2>
          {result.partOfSpeech && (
            <span className="text-xs italic text-gray-500 dark:text-gray-400">{result.partOfSpeech}</span>
          )}
        </div>
        <p className="mt-2 text-sm text-gray-700 dark:text-gray-300">{result.meaning}</p>
        {result.example && (
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            <span className="font-medium text-gray-700 dark:text-gray-300">Example: </span>
            <span className="italic">{result.example}</span>
          </p>
        )}
        <p className="mt-2 text-sm text-gray-700 dark:text-gray-300">
          <span className="font-medium">Indonesian: </span>{result.translation}
        </p>
        <p className="mt-3 text-[11px] text-gray-400 dark:text-gray-500">AI-generated, may be imperfect.</p>
      </>
    );
  }

  if (result.kind === 'fallback') {
    return (
      <>
        <p className="mb-2 pr-6 text-xs text-amber-700 dark:text-amber-400" data-testid="fallback-badge">
          Dictionary result — may not match this sentence.
        </p>
        <h2 id={headingId} className="text-base font-semibold text-gray-900 dark:text-white">{word}</h2>
        {result.senses.length > 0 && (
          <ol className="mt-2 space-y-1.5 text-sm text-gray-700 dark:text-gray-300 list-decimal pl-5">
            {result.senses.map((s, i) => (
              <li key={i}>
                {s.partOfSpeech && <span className="mr-1 text-xs italic text-gray-500 dark:text-gray-400">{s.partOfSpeech}</span>}
                {s.definition}
              </li>
            ))}
          </ol>
        )}
        {result.translation && (
          <p className="mt-2 text-sm text-gray-700 dark:text-gray-300">
            <span className="font-medium">Indonesian: </span>{result.translation}
          </p>
        )}
        <ExternalLinks result={result} />
        {result.senses.length > 0 && (
          <p className="mt-2 text-[11px] text-gray-400 dark:text-gray-500">Definitions from Wiktionary (CC BY-SA 3.0).</p>
        )}
      </>
    );
  }

  return (
    <>
      <h2 id={headingId} className="text-base font-semibold text-gray-900 dark:text-white">{word}</h2>
      <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">No definition found.</p>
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
    const w = el.offsetWidth || 320;
    const h = el.offsetHeight || 160;
    const margin = 8;
    let top = rect.top - h - margin;
    if (top < margin) top = rect.bottom + margin; // flip below
    let left = rect.left + rect.width / 2 - w / 2;
    left = Math.max(margin, Math.min(left, window.innerWidth - w - margin));
    setPos({ top, left });
  }, [mobile, rect, status, result]);

  const card = (
    <div
      ref={ref}
      role="dialog"
      aria-labelledby={headingId}
      tabIndex={-1}
      data-define-ignore=""
      className={cn(
        'z-50 bg-popover text-popover-foreground border border-gray-200 dark:border-gray-800 shadow-lg outline-none p-4',
        mobile
          ? 'fixed inset-x-0 bottom-0 rounded-t-xl max-h-[70vh] overflow-y-auto'
          : 'fixed w-[min(20rem,calc(100vw-2rem))] rounded-lg'
      )}
      style={mobile ? undefined : { top: pos ? pos.top : -9999, left: pos ? pos.left : -9999 }}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close definition"
        className="absolute right-2 top-2 rounded p-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
      <div aria-live="polite">
        <Body word={word} status={status} result={result} headingId={headingId} />
      </div>
    </div>
  );

  // Portal to <body> so the article's prose styles don't leak into the card.
  // React events still bubble to DefinableArticle; data-define-ignore stops
  // a click inside the card from starting a new lookup.
  const content = mobile ? (
    <>
      <div className="fixed inset-0 z-40 bg-black/40" aria-hidden="true" data-define-ignore="" />
      {card}
    </>
  ) : card;
  return createPortal(content, document.body);
}
