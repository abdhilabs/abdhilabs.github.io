import React from 'react';
import { NavLink } from 'react-router-dom';
import { NAV_ITEMS } from '../../data/navigation';
import MobileMenu from './MobileMenu';

const SiteHeader = ({ menuOpen, onMenuOpenChange }) => {
  return (
    <header className="site-nav">
      <div className="container nav-inner">
        <NavLink to="/" end className="wordmark">Abdhi</NavLink>
        <nav aria-label="Primary">
          <ul className="nav-links">
            {NAV_ITEMS.map((item) => (
              <li key={item.path}>
                <NavLink to={item.path} className="nav-link">{item.label}</NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <MobileMenu open={menuOpen} onOpenChange={onMenuOpenChange} />
      </div>
    </header>
  );
};

export default SiteHeader;
