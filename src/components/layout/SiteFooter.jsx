import React from 'react';
import { Link } from 'react-router-dom';
import { NAV_ITEMS, SOCIAL_LINKS } from '../../data/navigation';
import { AB_VARIANT, AB_VARIANT_LABEL } from '../../ab/variant';
import NewTabNote from '../common/NewTabNote';

const SiteFooter = () => {
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <p className="footer-name">Abdhi</p>
            <p className="footer-about">
              Muhamad Riza Abdhi Purnama — Software Engineer – iOS in Bandung, Indonesia.
              Writing about Swift, SwiftUI, and the craft around them.
            </p>
          </div>
          <div>
            <h2 className="footer-heading">Site</h2>
            <ul className="footer-links">
              {NAV_ITEMS.map((item) => (
                <li key={item.path}><Link to={item.path}>{item.label}</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="footer-heading">Elsewhere</h2>
            <ul className="footer-links">
              {SOCIAL_LINKS.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  >
                    {link.label}
                    {link.external && <NewTabNote />}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {year} Muhamad Riza Abdhi Purnama</span>
          {AB_VARIANT_LABEL && (
            <span data-ab-variant={AB_VARIANT}>Design experiment · {AB_VARIANT_LABEL}</span>
          )}
          <span>Type: SF Pro (system) with Inter fallback · New York / Georgia for reading · Geist Mono for code</span>
        </div>
      </div>
    </footer>
  );
};

export default SiteFooter;
