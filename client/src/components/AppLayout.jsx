import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  MessageSquarePlus,
  FileText,
  MapPin,
  History,
  UserRound,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import Logo from './Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { initials } from '../utils/format.js';
import { APP_BUILD, APP_VERSION } from '../config.js';

const NAV_ITEMS = [
  { to: '/app', end: true, label: 'Dashboard', icon: LayoutDashboard },
  { to: '/app/consult', label: 'New consultation', icon: MessageSquarePlus },
  { to: '/app/reports', label: 'Reports', icon: FileText },
  { to: '/app/nearby', label: 'Nearby care', icon: MapPin },
  { to: '/app/history', label: 'History', icon: History },
  { to: '/app/profile', label: 'Profile', icon: UserRound },
];

const MOBILE_ITEMS = [
  { to: '/app', end: true, label: 'Home', icon: LayoutDashboard },
  { to: '/app/consult', label: 'Check', icon: MessageSquarePlus },
  { to: '/app/reports', label: 'Reports', icon: FileText },
  { to: '/app/nearby', label: 'Nearby', icon: MapPin },
  { to: '/app/profile', label: 'Profile', icon: UserRound },
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <div className="sidebar-top">
          <Logo to="/app" size={38} />
          <p className="sidebar-tagline">Your health, clearly explained.</p>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `sidebar-link ${isActive ? 'is-active' : ''}`}
            >
              <Icon size={19} strokeWidth={2} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-safety">
            <ShieldCheck size={19} aria-hidden="true" />
            <p>
              <strong>Triage, not a diagnosis.</strong>
              <span>MediMe never prescribes medicines. A licensed doctor decides treatment.</span>
            </p>
          </div>

          <div className="sidebar-user">
            <Link to="/app/profile" className="avatar" aria-label="Open profile">
              {initials(user.name)}
            </Link>
            <div className="sidebar-user-text">
              <strong>{user.name}</strong>
              <span>{user.email}</span>
            </div>
            <button type="button" className="icon-button" onClick={handleLogout} aria-label="Log out" title="Log out">
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>

      <header className="app-topbar">
        <Logo to="/app" size={30} />
        <div className="topbar-right">
          <Link to="/app/nearby" className="topbar-icon" aria-label="Nearby care">
            <MapPin size={19} />
          </Link>
          <Link to="/app/profile" className="avatar avatar-sm" aria-label="Open profile">
            {initials(user.name)}
          </Link>
        </div>
      </header>

      <main className="app-main">
        <Outlet />
        <footer className="build-stamp">
          MediMe v{APP_VERSION} · build {APP_BUILD}
        </footer>
      </main>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {MOBILE_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `mobile-link ${isActive ? 'is-active' : ''}`}
          >
            <Icon size={20} strokeWidth={2} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
