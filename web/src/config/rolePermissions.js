/**
 * Canonical role normalization, route/sidebar access, project scoping,
 * and project-detail tab permissions for the static MSPHC web dashboard.
 */

export function normalizeUserRole(user) {
  if (!user) return null;
  if (user.role === 'Users' && user.user_type === 'REGIONAL') {
    return 'Users-REGIONAL';
  }
  if (user.role === 'Users' && user.user_type === 'HQ') {
    return 'Users-HQ';
  }
  return user.role;
}

export const ALL_NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', path: '/', icon: 'LayoutDashboard' },
  { key: 'home', label: 'Home', path: '/home', icon: 'Map' },
  { key: 'projects', label: 'Projects', path: '/projects', icon: 'FolderKanban' },
  { key: 'property', label: 'Property Management', path: '/property-management', icon: 'MapPinned' },
  { key: 'master', label: 'Master Management', path: '/master', icon: 'Database' },
  { key: 'budget', label: 'Budget Head Management', path: '/budget-heads', icon: 'Wallet' },
  { key: 'reports', label: 'Reports', path: '/reports', icon: 'FileSpreadsheet' },
];

export const ALL_PROJECT_TABS = [
  { key: 'images', label: 'Project Images' },
  { key: 'siteVisits', label: 'Site Visits' },
  { key: 'documents', label: 'Documents' },
  { key: 'extensions', label: 'Extensions' },
  { key: 'bills', label: 'Bills' },
  { key: 'progress', label: 'Project Progress' },
  { key: 'buildingSpecs', label: 'Building Specs' },
  { key: 'projectTeam', label: 'Project Team' },
  { key: 'expenditure', label: 'Project Expenditure' },
];

const VIEW_ONLY_ALL_TABS = {
  images: { visible: true, canAdd: false, canEdit: false, canDelete: false },
  siteVisits: { visible: true, canAdd: false, canEdit: false, canDelete: false },
  documents: { visible: true, canAdd: false, canEdit: false, canDelete: false },
  extensions: { visible: true, canAdd: false, canEdit: false, canDelete: false, canGrant: false },
  bills: { visible: true, canAdd: false, canEdit: false, canDelete: false },
  progress: { visible: true, canAdd: false, canEdit: false, canDelete: false },
  buildingSpecs: { visible: true, canAdd: false, canEdit: false, canDelete: false },
  projectTeam: { visible: true, canAdd: false, canEdit: false, canDelete: false },
  expenditure: { visible: true, canAdd: false, canEdit: false, canDelete: false },
};

const FINANCE_TABS = {
  images: { visible: false },
  siteVisits: { visible: false },
  documents: { visible: true, canAdd: false, canEdit: false, canDelete: false },
  extensions: { visible: false },
  bills: { visible: true, canAdd: false, canEdit: false, canDelete: false },
  progress: { visible: false },
  buildingSpecs: { visible: false },
  projectTeam: { visible: false },
  expenditure: { visible: true, canAdd: false, canEdit: false, canDelete: false },
};

export const ROLE_MATRIX = {
  'Users-REGIONAL': {
    scope: 'region',
    navKeys: ['dashboard', 'home', 'projects', 'reports', 'property'],
    projectRecord: { canAdd: false, canEdit: false, canDelete: false },
    masterCrud: false,
    budgetCrud: false,
    mapUnits: true,
    tabs: {
      images: { visible: true, canAdd: true, canEdit: true, canDelete: true },
      siteVisits: { visible: true, canAdd: true, canEdit: true, canDelete: true },
      documents: { visible: true, canAdd: true, canEdit: true, canDelete: true },
      extensions: { visible: true, canAdd: true, canEdit: true, canDelete: true, canGrant: false },
      bills: { visible: true, canAdd: true, canEdit: true, canDelete: true },
      progress: { visible: true, canAdd: true, canEdit: true, canDelete: true },
      buildingSpecs: { visible: false },
      projectTeam: { visible: false },
      expenditure: { visible: false },
    },
  },
  'Users-HQ': {
    scope: 'region',
    navKeys: ['dashboard', 'home', 'projects', 'reports'],
    projectRecord: { canAdd: true, canEdit: true, canDelete: true },
    masterCrud: false,
    budgetCrud: false,
    tabs: {
      images: { visible: true, canAdd: false, canEdit: false, canDelete: false },
      siteVisits: { visible: true, canAdd: false, canEdit: false, canDelete: false },
      documents: { visible: true, canAdd: true, canEdit: true, canDelete: true },
      extensions: { visible: true, canAdd: false, canEdit: false, canDelete: false, canGrant: true },
      bills: { visible: true, canAdd: false, canEdit: false, canDelete: false },
      progress: { visible: true, canAdd: true, canEdit: true, canDelete: true },
      buildingSpecs: { visible: true, canAdd: false, canEdit: false, canDelete: false },
      projectTeam: { visible: true, canAdd: false, canEdit: false, canDelete: false },
      expenditure: { visible: true, canAdd: false, canEdit: false, canDelete: false },
    },
  },
  'IT Admin': {
    scope: 'all',
    navKeys: ['dashboard', 'home', 'projects', 'master', 'reports'],
    projectRecord: { canAdd: false, canEdit: false, canDelete: false },
    masterCrud: true,
    budgetCrud: false,
    tabs: VIEW_ONLY_ALL_TABS,
  },
  'Super Admin': {
    scope: 'all',
    navKeys: ['dashboard', 'home', 'projects', 'reports'],
    projectRecord: { canAdd: false, canEdit: false, canDelete: false },
    masterCrud: false,
    budgetCrud: false,
    tabs: VIEW_ONLY_ALL_TABS,
  },
  Guest: {
    scope: 'all',
    navKeys: ['dashboard', 'home', 'projects', 'reports'],
    projectRecord: { canAdd: false, canEdit: false, canDelete: false },
    masterCrud: false,
    budgetCrud: false,
    tabs: VIEW_ONLY_ALL_TABS,
  },
  Admin: {
    scope: 'all',
    navKeys: ['dashboard', 'home', 'projects', 'reports'],
    projectRecord: { canAdd: false, canEdit: false, canDelete: false },
    masterCrud: false,
    budgetCrud: false,
    tabs: VIEW_ONLY_ALL_TABS,
  },
  CS: {
    scope: 'all',
    navKeys: ['dashboard', 'home', 'projects', 'reports'],
    projectRecord: { canAdd: true, canEdit: false, canDelete: false },
    masterCrud: false,
    budgetCrud: false,
    tabs: {
      ...VIEW_ONLY_ALL_TABS,
      documents: { visible: true, canAdd: true, canEdit: false, canDelete: false },
    },
  },
  'Account Manager': {
    scope: 'all',
    navKeys: ['dashboard', 'home', 'projects', 'budget', 'reports'],
    projectRecord: { canAdd: false, canEdit: false, canDelete: false },
    masterCrud: false,
    budgetCrud: true,
    tabs: FINANCE_TABS,
  },
  'Accounts Clerk': {
    scope: 'all',
    navKeys: ['dashboard', 'home', 'projects', 'budget', 'reports'],
    projectRecord: { canAdd: false, canEdit: false, canDelete: false },
    masterCrud: false,
    budgetCrud: true,
    tabs: FINANCE_TABS,
  },
};

export function getRoleConfig(userRole) {
  return ROLE_MATRIX[userRole] || null;
}

export function getSidebarItems(userRole) {
  const cfg = getRoleConfig(userRole);
  if (!cfg) return [];
  return cfg.navKeys
    .map((key) => ALL_NAV_ITEMS.find((item) => item.key === key))
    .filter(Boolean);
}

export function canAccessNavKey(userRole, navKey) {
  const cfg = getRoleConfig(userRole);
  if (!cfg) return false;
  return cfg.navKeys.includes(navKey);
}

export function getVisibleTabs(userRole) {
  const cfg = getRoleConfig(userRole);
  if (!cfg) return [];
  return ALL_PROJECT_TABS.filter((tab) => cfg.tabs[tab.key]?.visible);
}

export function getTabPermissions(userRole, tabKey) {
  const cfg = getRoleConfig(userRole);
  if (!cfg || !cfg.tabs[tabKey]) {
    return { visible: false, canAdd: false, canEdit: false, canDelete: false, canGrant: false };
  }
  return {
    visible: Boolean(cfg.tabs[tabKey].visible),
    canAdd: Boolean(cfg.tabs[tabKey].canAdd),
    canEdit: Boolean(cfg.tabs[tabKey].canEdit),
    canDelete: Boolean(cfg.tabs[tabKey].canDelete),
    canGrant: Boolean(cfg.tabs[tabKey].canGrant),
  };
}
