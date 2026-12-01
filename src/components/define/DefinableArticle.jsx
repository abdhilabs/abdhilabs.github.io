import React, { useCallback, useRef, useState } from 'react';
import useWordDefinition from '../../hooks/useWordDefinition';
import { caretFromPoint, isIgnoredTarget, targetFromCaret, targetFromSelection } from '../../utils/define/text';
import DefinitionPopup from './DefinitionPopup';

function rectOf(range) {
  try {
    const r = range.getBoundingClientRect();
    if (r && (r.width || r.height)) return { top: r.top, bottom: r.bottom, left: r.left, width: r.width, height: r.height };
  } catch {
    /* jsdom / detached range */
  }
  return null;
}

/**
 * Tap (or click) a word inside an article to see its meaning in context.
 * Links, buttons and code are ignored, and links keep navigating normally.
 * Keyboard: select 1-4 words, then press "d" or Enter.
 */
export default function DefinableArticle({ children, className, lookupHook = useWordDefinition }) {
  const root = useRef(null);
  const [open, setOpen] = useState(null); // { word, rect }
  const { status, result, lookup, reset } = lookupHook();

  const show = useCallback((target) => {
    if (!target) return;
    setOpen({ word: target.word, rect: rectOf(target.range) });
    lookup(target.word, target.sentence);
  }, [lookup]);

  const close = useCallback(() => {
    setOpen(null);
    reset();
  }, [reset]);

  const onClick = useCallback((e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (isIgnoredTarget(e.target)) return;
    const doc = root.current.ownerDocument;
    const sel = doc.getSelection && doc.getSelection();
    if (sel && !sel.isCollapsed) {
      // A short selection (1-4 words) wins; a longer drag is just text selection.
      show(targetFromSelection(root.current, sel));
      return;
    }
    const caret = caretFromPoint(doc, e.clientX, e.clientY);
    if (!caret || !root.current.contains(caret.node)) return;
    show(targetFromCaret(root.current, caret.node, caret.offset));
  }, [show]);

  const onKeyDown = useCallback((e) => {
    if (e.key !== 'd' && e.key !== 'Enter') return;
    if (isIgnoredTarget(e.target) && e.target !== root.current) return;
    const sel = root.current.ownerDocument.getSelection();
    const target = targetFromSelection(root.current, sel);
    if (target) {
      e.preventDefault();
      show(target);
    }
  }, [show]);

  return (
    <div ref={root} className={className} onClick={onClick} onKeyDown={onKeyDown} data-definable="">
      {children}
      {open && (
        <DefinitionPopup word={open.word} rect={open.rect} status={status} result={result} onClose={close} />
      )}
    </div>
  );
}
