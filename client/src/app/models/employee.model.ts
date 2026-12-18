export type SectionKey =
  | 'candidates'
  | 'interestedCandidates'
  | 'dataHistory'
  | 'templates'
  | 'interviews'
  | 'addList'
  | 'report'
  | 'todoList'
  | 'employees';

export type PermissionAction = 'view' | 'add' | 'edit';

export interface SectionPermission {
  view: boolean;
  add: boolean;
  edit: boolean;
}

export type AccessPermissions = Record<SectionKey, SectionPermission>;

export interface SidebarSectionMeta {
  key: SectionKey;
  label: string;
  route: string;
  icon: string;
}

export const SIDEBAR_SECTIONS: SidebarSectionMeta[] = [
  { key: 'candidates', label: 'Candidates', route: '/candidates', icon: 'bi-person-lines-fill' },
  { key: 'interestedCandidates', label: 'Interested Candidates', route: '/interested-candidates', icon: 'bi-star-fill' },
  { key: 'dataHistory', label: 'Data History', route: '/data-history', icon: 'bi-file-earmark-spreadsheet-fill' },
  { key: 'templates', label: 'Templates', route: '/templates', icon: 'bi-file-earmark-richtext-fill' },
  { key: 'interviews', label: 'Meets', route: '/interviews', icon: 'bi-calendar2-check-fill' },
  { key: 'addList', label: 'Add List', route: '/add-list', icon: 'bi-list-check' },
  { key: 'report', label: 'Report', route: '/report', icon: 'bi-bar-chart-line-fill' },
  { key: 'todoList', label: 'To-Do List', route: '/todo-list', icon: 'bi-check2-square' },
  { key: 'employees', label: 'Employees', route: '/employees', icon: 'bi-person-badge-fill' }
];

export const ADMIN_USERNAME = 'mbadinesh1705.sathlokhar@gmail.com';

export function buildEmptyAccess(): AccessPermissions {
  const access = {} as AccessPermissions;
  for (const s of SIDEBAR_SECTIONS) {
    access[s.key] = { view: false, add: false, edit: false };
  }
  return access;
}

export function buildFullAccess(): AccessPermissions {
  const access = {} as AccessPermissions;
  for (const s of SIDEBAR_SECTIONS) {
    access[s.key] = { view: true, add: true, edit: true };
  }
  return access;
}

export function cloneAccess(source?: Partial<AccessPermissions>, isAdmin = false): AccessPermissions {
  if (isAdmin) return buildFullAccess();
  const base = buildEmptyAccess();
  if (!source) return base;
  for (const s of SIDEBAR_SECTIONS) {
    const entry = source[s.key];
    if (entry) {
      const add = Boolean(entry.add);
      const edit = Boolean(entry.edit);
      base[s.key] = { view: Boolean(entry.view) || add || edit, add, edit };
    }
  }
  return base;
}

export interface Employee {
  id?: number;
  name: string;
  role?: string | null;
  responsibility?: string | null;
  access: AccessPermissions;
  username: string;
  password?: string;
  phone?: string | null;
  email?: string | null;
  profilePicture?: string | null;
  joiningDate?: string | null;
  priorExperience: number;
  isAdmin?: boolean;
  createdById?: number | null;
  createdByName?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface ExperienceBreakdown {
  companyYears: number;
  priorYears: number;
  totalYears: number;
  companyLabel: string;
  priorLabel: string;
  totalLabel: string;
}

export function formatYears(years: number): string {
  const rounded = Math.round(years * 10) / 10;
  if (rounded === 1) return '1 yr';
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)} yrs`;
}

export function calculateExperience(joiningDate?: string | null, priorExperience?: number | null): ExperienceBreakdown {
  const prior = Math.max(0, Number(priorExperience) || 0);
  let company = 0;

  if (joiningDate) {
    const join = new Date(`${joiningDate}T00:00:00`);
    const now = new Date();
    if (!isNaN(join.getTime()) && now.getTime() > join.getTime()) {
      const diffDays = (now.getTime() - join.getTime()) / (1000 * 60 * 60 * 24);
      company = Math.max(0, diffDays / 365.25);
    }
  }

  const companyRounded = Math.round(company * 10) / 10;
  const priorRounded = Math.round(prior * 10) / 10;
  const totalRounded = Math.round((company + prior) * 10) / 10;

  return {
    companyYears: companyRounded,
    priorYears: priorRounded,
    totalYears: totalRounded,
    companyLabel: formatYears(companyRounded),
    priorLabel: formatYears(priorRounded),
    totalLabel: formatYears(totalRounded)
  };
}
