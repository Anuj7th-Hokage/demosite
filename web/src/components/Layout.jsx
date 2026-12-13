import React, { useEffect, useRef } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronRight,
  Database,
  FileSpreadsheet,
  FolderKanban,
  Globe2,
  Info,
  LayoutDashboard,
  LogOut,
  Map,
  MapPinned,
  Menu,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { getSidebarItems, getRoleConfig } from '../config/rolePermissions';
import NotificationBell from './NotificationBell';
import './Layout.css';

const NAV_ICONS = {
  LayoutDashboard,
  Map,
  FolderKanban,
  MapPinned,
  Database,
  Wallet,
  FileSpreadsheet,
};

const MANAGEMENT_LINKS = new Set(['property', 'master', 'budget']);
const ROLE_LABELS = {
  'Regional User': 'Regional User',
  'HQ User': 'HQ User',
};

const TOAST_STYLES = {
  error: { icon: AlertCircle, color: 'bg-rose-50 border-rose-200 text-rose-800' },
  info: { icon: Info, color: 'bg-blue-50 border-blue-200 text-blue-800' },
  success: { icon: CheckCircle2, color: 'bg-emerald-50 border-emerald-200 text-emerald-800' },
};

function navLabel(item) {
  return item.key === 'home' ? 'Site map' : item.label;
}

function NavigationGroup({ label, items, onNavigate }) {
  if (items.length === 0) return null;

  return (
    <div className="app-nav-group">
      <div className="app-nav-label">{label}</div>
      <ul className="app-nav-list">
        {items.map((item) => {
          const Icon = NAV_ICONS[item.icon] || LayoutDashboard;
          return (
            <li key={item.key}>
              <NavLink
                to={item.path}
                end={item.path === '/'}
                onClick={onNavigate}
                className="app-nav-link"
              >
                <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>{navLabel(item)}</span>
              </NavLink>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function SidebarContent({ navItems, name, userRole, onLogout, onClose }) {
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  const workspace = navItems.filter((item) => !MANAGEMENT_LINKS.has(item.key));
  const management = navItems.filter((item) => MANAGEMENT_LINKS.has(item.key));

  return (
    <div className="app-sidebar-content">
      <div className="app-brand-row">
        <Link to="/" className="app-brand" onClick={onClose} aria-label="MSPHC dashboard">
          <span className="app-brand-mark">
            <Building2 size={21} strokeWidth={1.8} aria-hidden="true" />
          </span>
          <span className="app-brand-text">
            <strong>MSPHC</strong>
            <span>Project Monitoring</span>
          </span>
        </Link>
        {onClose && (
          <button type="button" className="app-icon-button" onClick={onClose} aria-label="Close navigation">
            <X size={20} aria-hidden="true" />
          </button>
        )}
      </div>

      <nav className="app-navigation" aria-label="Main navigation">
        <NavigationGroup label="Workspace" items={workspace} onNavigate={onClose} />
        <NavigationGroup label="Management" items={management} onNavigate={onClose} />
      </nav>

      <div className="app-account">
        <div className="app-profile">
          <span className="app-profile-avatar" aria-hidden="true">{initials}</span>
          <span className="app-profile-text">
            <strong>{name}</strong>
            <span>{ROLE_LABELS[userRole] || userRole}</span>
          </span>
        </div>
        <button type="button" onClick={onLogout} className="app-sign-out">
          <LogOut size={16} strokeWidth={1.8} aria-hidden="true" />
          Sign out
        </button>
      </div>
    </div>
  );
}

export default function Layout({ children }) {
  const { userRole, currentUser, logout } = useAuth();
  const { toast, getRegionName } = useData();
  const drawerRef = useRef(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const navItems = getSidebarItems(userRole);
  const roleConfig = getRoleConfig(userRole);
  const scopeLabel =
    roleConfig?.scope === 'region' && currentUser?.region_id != null
      ? `${getRegionName(currentUser.region_id)} region`
      : 'All regions';
  const activeNav = navItems.find(
    ({ path }) => pathname === path || (path !== '/' && pathname.startsWith(`${path}/`))
  );
  const sectionLabel = MANAGEMENT_LINKS.has(activeNav?.key) ? 'Management' : 'Workspace';

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeDrawerAtDesktop = ({ matches }) => {
      if (matches) drawerRef.current?.close();
    };

    desktop.addEventListener('change', closeDrawerAtDesktop);
    return () => desktop.removeEventListener('change', closeDrawerAtDesktop);
  }, []);

  const closeDrawer = () => drawerRef.current?.close();
  const handleLogout = () => {
    closeDrawer();
    logout();
    navigate('/login', { replace: true });
  };

  const sidebarProps = {
    navItems,
    name: currentUser?.full_name?.trim() || currentUser?.user_id || 'Account',
    userRole,
    onLogout: handleLogout,
  };
  const { icon: ToastIcon, color: toastColor } = TOAST_STYLES[toast?.tone] || TOAST_STYLES.success;

  return (
    <div className="app-shell">
      <a href="#main-content" className="app-skip-link">Skip to main content</a>

      <aside className="app-sidebar">
        <SidebarContent {...sidebarProps} />
      </aside>

      <div className="app-content">
        <header className="app-topbar">
          <div className="app-topbar-inner">
            <div className="app-topbar-location">
              <button
                type="button"
                className="app-icon-button app-menu-button"
                onClick={() => drawerRef.current?.showModal()}
                aria-label="Open navigation"
                aria-haspopup="dialog"
                aria-controls="mobile-navigation"
              >
                <Menu size={21} aria-hidden="true" />
              </button>
              <div className="app-breadcrumb">
                <span className="app-breadcrumb-section">{sectionLabel}</span>
                <ChevronRight className="app-breadcrumb-divider" size={14} aria-hidden="true" />
                <span className="app-breadcrumb-current">{activeNav ? navLabel(activeNav) : 'MSPHC'}</span>
              </div>
            </div>
            <div className="app-topbar-tools">
              <NotificationBell />
              <span className="app-scope" title={scopeLabel}>
                <Globe2 size={15} strokeWidth={1.8} aria-hidden="true" />
                <span>{scopeLabel}</span>
              </span>
            </div>
          </div>
        </header>

        <main id="main-content" className="app-main" tabIndex={-1}>
          {children}
        </main>
      </div>

      <dialog
        id="mobile-navigation"
        ref={drawerRef}
        className="app-navigation-drawer"
        aria-label="Navigation"
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDrawer();
        }}
      >
        <SidebarContent {...sidebarProps} onClose={closeDrawer} />
      </dialog>

      {toast && (
        <div
          role="status"
          className={`app-toast flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-sm font-medium ${toastColor}`}
        >
          <ToastIcon size={16} className="shrink-0" aria-hidden="true" />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
