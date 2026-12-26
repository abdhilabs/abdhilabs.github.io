import React, { useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { NavLink } from 'react-router-dom';
import { Menu, X, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';
import { MOBILE_NAV_ITEMS, SOCIAL_LINKS } from '../../data/navigation';
import NewTabNote from '../common/NewTabNote';

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Mobile navigation panel (<768px). Fixed sibling of the sticky bar so no
 * backdrop-filter ancestor becomes its containing block. Traps Tab focus,
 * closes on Escape, any navigation, or a resize to desktop, locks body scroll
 * while open, and returns focus to the menu button.
 */
export default function MobileMenu({ open, onOpenChange }) {
  const buttonRef = useRef(null);
  const panelRef = useRef(null);

  const close = useCallback((returnFocus = true) => {
    onOpenChange(false);
    if (returnFocus && buttonRef.current) buttonRef.current.focus();
  }, [onOpenChange]);

  useEffect(() => {
    if (!open) return undefined;
    const panel = panelRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const first = panel ? panel.querySelector(FOCUSABLE) : null;
    if (first) first.focus();

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close(true);
        return;
      }
      if (event.key !== 'Tab' || !panel) return;
      const items = Array.from(panel.querySelectorAll(FOCUSABLE));
      if (items.length === 0) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    };

    const onKey = (event) => onKeyDown(event);
    document.addEventListener('keydown', onKey);

    let mediaQuery = null;
    const onMediaChange = (event) => { if (event.matches) close(false); };
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      mediaQuery = window.matchMedia('(min-width: 768px)');
      if (mediaQuery.addEventListener) mediaQuery.addEventListener('change', onMediaChange);
      else if (mediaQuery.addListener) mediaQuery.addListener(onMediaChange);
    }

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
      if (mediaQuery) {
        if (mediaQuery.removeEventListener) mediaQuery.removeEventListener('change', onMediaChange);
        else if (mediaQuery.removeListener) mediaQuery.removeListener(onMediaChange);
      }
    };
  }, [open, close]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={cn('menu-btn', open && 'is-open')}
        aria-label={open ? 'Close menu' : 'Open menu'}
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => (open ? close(true) : onOpenChange(true))}
      >
        <span className="menu-icon-open" aria-hidden="true"><Menu size={20} strokeWidth={1.5} /></span>
        <span className="menu-icon-close" aria-hidden="true"><X size={20} strokeWidth={1.5} /></span>
      </button>

      {open && createPortal(
        <div className="mobile-panel" id="mobile-menu" ref={panelRef}>
          <nav aria-label="Mobile">
            <ul className="mobile-nav">
              {MOBILE_NAV_ITEMS.map((item) => (
                <li key={item.path}>
                  <NavLink
                    to={item.path}
                    end={item.path === '/'}
                    onClick={() => close(true)}
                  >
                    <span>{item.label}</span>
                    <ChevronRight className="chev" aria-hidden="true" />
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mobile-panel-foot">
            {SOCIAL_LINKS.map((link) => (
              <a
                key={link.label}
                className="text-link"
                href={link.href}
                {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              >
                {link.label}
                {link.external && <NewTabNote />}
              </a>
            ))}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
