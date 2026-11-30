import { Injectable, signal } from '@angular/core';

const POSITIONS_KEY = 'recruitpro_master_positions';
const SKILLS_KEY = 'recruitpro_master_skills';
const STATUSES_KEY = 'recruitpro_master_statuses';

const DEFAULT_POSITIONS: string[] = [
  'Telecaller',
  'Site Engineer',
  'Developer',
  'Full Stack Engineer',
  'DevOps Engineer',
  'UI/UX Designer',
  'HR Specialist',
  'Sales Executive',
  'Purchase'
];

const DEFAULT_SKILLS: string[] = [
  'Angular',
  'TypeScript',
  'JavaScript',
  'Node.js',
  'Express',
  'MySQL',
  'MongoDB',
  'Docker',
  'Git',
  'REST APIs',
  'Communication',
  'Site Inspection',
  'AutoCAD'
];

const DEFAULT_STATUSES: string[] = [
  'Applied',
  'Screening',
  'Interview',
  'Selected',
  'Rejected'
];

@Injectable({
  providedIn: 'root'
})
export class MasterListService {
  private readonly _positions = signal<string[]>(this.loadStored(POSITIONS_KEY, DEFAULT_POSITIONS));
  readonly positions = this._positions.asReadonly();

  private readonly _skills = signal<string[]>(this.loadStored(SKILLS_KEY, DEFAULT_SKILLS));
  readonly skills = this._skills.asReadonly();

  private readonly _statuses = signal<string[]>(this.loadStored(STATUSES_KEY, DEFAULT_STATUSES));
  readonly statuses = this._statuses.asReadonly();

  private loadStored(key: string, defaults: string[]): string[] {
    try {
      const stored = localStorage.getItem(key);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return Array.from(new Set([...parsed]));
        }
      }
    } catch (e) {
      console.warn(`Error loading ${key}`, e);
    }
    return [...defaults];
  }

  private save(key: string, data: string[]): void {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch (e) {
      console.warn(`Error saving ${key}`, e);
    }
  }

  // Position CRUD
  getPositions(): string[] {
    return this._positions();
  }

  addPosition(name: string): boolean {
    const clean = name.trim();
    if (!clean) return false;
    const current = this._positions();
    if (current.some(p => p.toLowerCase() === clean.toLowerCase())) {
      return false; // already exists
    }
    const updated = [...current, clean];
    this._positions.set(updated);
    this.save(POSITIONS_KEY, updated);
    return true;
  }

  updatePosition(oldName: string, newName: string): boolean {
    const clean = newName.trim();
    if (!clean) return false;
    const current = this._positions();
    const idx = current.findIndex(p => p.toLowerCase() === oldName.toLowerCase());
    if (idx === -1) return false;
    const updated = [...current];
    updated[idx] = clean;
    this._positions.set(updated);
    this.save(POSITIONS_KEY, updated);
    return true;
  }

  deletePosition(name: string): void {
    const updated = this._positions().filter(p => p.toLowerCase() !== name.toLowerCase());
    this._positions.set(updated);
    this.save(POSITIONS_KEY, updated);
  }

  // Skills CRUD
  getSkills(): string[] {
    return this._skills();
  }

  addSkill(name: string): boolean {
    const clean = name.trim();
    if (!clean) return false;
    const current = this._skills();
    if (current.some(s => s.toLowerCase() === clean.toLowerCase())) {
      return false;
    }
    const updated = [...current, clean];
    this._skills.set(updated);
    this.save(SKILLS_KEY, updated);
    return true;
  }

  updateSkill(oldName: string, newName: string): boolean {
    const clean = newName.trim();
    if (!clean) return false;
    const current = this._skills();
    const idx = current.findIndex(s => s.toLowerCase() === oldName.toLowerCase());
    if (idx === -1) return false;
    const updated = [...current];
    updated[idx] = clean;
    this._skills.set(updated);
    this.save(SKILLS_KEY, updated);
    return true;
  }

  deleteSkill(name: string): void {
    const updated = this._skills().filter(s => s.toLowerCase() !== name.toLowerCase());
    this._skills.set(updated);
    this.save(SKILLS_KEY, updated);
  }

  // Pipeline Statuses / Recruitment Stages CRUD
  getStatuses(): string[] {
    return this._statuses();
  }

  addStatus(name: string): boolean {
    const clean = name.trim();
    if (!clean) return false;
    const current = this._statuses();
    if (current.some(s => s.toLowerCase() === clean.toLowerCase())) {
      return false;
    }
    const updated = [...current, clean];
    this._statuses.set(updated);
    this.save(STATUSES_KEY, updated);
    return true;
  }

  updateStatus(oldName: string, newName: string): boolean {
    const clean = newName.trim();
    if (!clean) return false;
    const current = this._statuses();
    const idx = current.findIndex(s => s.toLowerCase() === oldName.toLowerCase());
    if (idx === -1) return false;
    const updated = [...current];
    updated[idx] = clean;
    this._statuses.set(updated);
    this.save(STATUSES_KEY, updated);
    return true;
  }

  deleteStatus(name: string): boolean {
    const current = this._statuses();
    if (current.length <= 1) {
      return false; // must keep at least 1 status
    }
    const updated = current.filter(s => s.toLowerCase() !== name.toLowerCase());
    this._statuses.set(updated);
    this.save(STATUSES_KEY, updated);
    return true;
  }
}
