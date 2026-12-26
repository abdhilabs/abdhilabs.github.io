import React from 'react';
import { render, screen } from '@testing-library/react';

// CRA's Jest resolver cannot load react-router-dom 7's package exports; stub
// the Link SiteFooter needs.
jest.mock('react-router-dom', () => ({
  Link: ({ to, children, ...props }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}), { virtual: true });

function loadFooterWithVariant(variant) {
  const previous = process.env.REACT_APP_AB_VARIANT;
  if (variant === undefined) delete process.env.REACT_APP_AB_VARIANT;
  else process.env.REACT_APP_AB_VARIANT = variant;

  let Footer;
  try {
    jest.isolateModules(() => {
      Footer = require('../SiteFooter').default;
    });
  } finally {
    if (previous === undefined) delete process.env.REACT_APP_AB_VARIANT;
    else process.env.REACT_APP_AB_VARIANT = previous;
  }
  return Footer;
}

describe('SiteFooter A/B marker', () => {
  it('shows the build-time variant marker for variant B', () => {
    const FooterB = loadFooterWithVariant('b');
    const { container } = render(<FooterB />);
    expect(screen.getByText('Design experiment · Variant B')).toBeInTheDocument();
    expect(container.querySelector('[data-ab-variant="b"]')).toBeInTheDocument();
  });

  it('shows variant A when built as variant A', () => {
    const FooterA = loadFooterWithVariant('a');
    render(<FooterA />);
    expect(screen.getByText('Design experiment · Variant A')).toBeInTheDocument();
  });

  it('renders no marker in a normal single-build deploy', () => {
    const Footer = loadFooterWithVariant(undefined);
    const { container } = render(<Footer />);
    expect(container.querySelector('[data-ab-variant]')).toBeNull();
    expect(screen.queryByText(/Design experiment/)).not.toBeInTheDocument();
  });
});
