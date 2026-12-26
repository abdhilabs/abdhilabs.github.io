import React, { useState } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

// CRA's Jest resolver cannot load react-router-dom 7's package exports; stub
// the one component MobileMenu needs.
jest.mock('react-router-dom', () => ({
  NavLink: ({ to, children, onClick, className }) => (
    <a
      href={to}
      className={className}
      onClick={(event) => {
        event.preventDefault();
        if (onClick) onClick(event);
      }}
    >
      {children}
    </a>
  ),
}), { virtual: true });

import MobileMenu from '../MobileMenu';

const Harness = () => {
  const [open, setOpen] = useState(false);
  return <MobileMenu open={open} onOpenChange={setOpen} />;
};

it('opens the panel, focuses the first link, traps Tab, and closes on Escape with focus return', async () => {
  render(<Harness />);
  const button = screen.getByRole('button', { name: /open menu/i });
  expect(button).toHaveAttribute('aria-expanded', 'false');
  expect(button).toHaveAttribute('aria-controls', 'mobile-menu');

  fireEvent.click(button);
  const panel = document.getElementById('mobile-menu');
  expect(panel).toBeInTheDocument();
  expect(screen.getByRole('navigation', { name: 'Mobile' })).toBeInTheDocument();

  const links = Array.from(panel.querySelectorAll('a'));
  expect(document.activeElement).toBe(links[0]);
  expect(screen.getByRole('button', { name: /close menu/i })).toHaveAttribute('aria-expanded', 'true');
  expect(document.body.style.overflow).toBe('hidden');

  // Shift+Tab from the first link wraps to the last focusable inside the panel.
  fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
  expect(document.activeElement).toBe(links[links.length - 1]);
  // Tab from the last wraps back to the first.
  fireEvent.keyDown(document, { key: 'Tab' });
  expect(document.activeElement).toBe(links[0]);

  fireEvent.keyDown(document, { key: 'Escape' });
  await waitFor(() => expect(document.getElementById('mobile-menu')).not.toBeInTheDocument());
  expect(document.activeElement).toBe(button);
  expect(document.body.style.overflow).toBe('');
});

it('closes when a destination is chosen', async () => {
  render(<Harness />);
  fireEvent.click(screen.getByRole('button', { name: /open menu/i }));
  const panel = document.getElementById('mobile-menu');
  const writing = Array.from(panel.querySelectorAll('a')).find((a) => a.textContent.includes('Writing'));
  fireEvent.click(writing);
  await waitFor(() => expect(document.getElementById('mobile-menu')).not.toBeInTheDocument());
});
