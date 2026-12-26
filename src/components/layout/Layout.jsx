import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import SiteHeader from './SiteHeader';
import SiteFooter from './SiteFooter';

const SITE_BASE = 'https://abdhilabs.com';
const defaultTitle = 'Abdhi | iOS Engineer';
const defaultDescription = 'Abdhi — Software Engineer – iOS in Bandung, Indonesia. Swift and SwiftUI apps in production since 2021 for banking, fintech, e-commerce, and media.';

const Layout = ({ children }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  // Exclude query params; strip trailing slash (except root) for consistency with analytics and to avoid duplicate-content signals.
  const pathname = location.pathname || '/';
  const pathnameNoTrailing = pathname.endsWith('/') && pathname.length > 1 ? pathname.slice(0, -1) : pathname;
  const canonicalUrl = `${SITE_BASE}${pathnameNoTrailing}`;

  // Any route change closes the mobile panel.
  useEffect(() => { setMenuOpen(false); }, [location.pathname]);

  return (
    <div className="site-shell">
      <Helmet defaultTitle={defaultTitle} titleTemplate="%s | Abdhi">
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:url" content={canonicalUrl} />
        <meta name="description" content={defaultDescription} />
      </Helmet>
      <a className="skip-link" href="#main">Skip to content</a>
      <SiteHeader menuOpen={menuOpen} onMenuOpenChange={setMenuOpen} />
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
};

export default Layout;
