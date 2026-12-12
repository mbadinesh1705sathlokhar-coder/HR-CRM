import { Injectable, signal } from '@angular/core';

const POSITIONS_KEY = 'sathlokhar_master_positions';
const SKILLS_KEY = 'sathlokhar_master_skills';
const STATUSES_KEY = 'sathlokhar_master_statuses';
const QUALIFICATIONS_KEY = 'sathlokhar_master_qualifications';
const SOURCES_KEY = 'sathlokhar_master_sources';
const REPORT_DESCRIPTIONS_KEY = 'sathlokhar_master_report_descriptions';
const VOICE_COMMANDS_KEY = 'sathlokhar_master_voice_commands';

export interface VoiceCommandPreset {
  command: string;
  reply: string;
}

const DEFAULT_VOICE_COMMANDS: VoiceCommandPreset[] = [
  { command: "Captain, it's morning prayer", reply: "I'm coming" },
  { command: "Captain, it's time for the prayer", reply: "I'm coming" },
  { command: "Captain, it's time for the interview call", reply: 'Joining now' },
  { command: "Captain, it's time for the team meeting", reply: 'On my way' }
];

const DEFAULT_QUALIFICATIONS: string[] = [
  '10th',
  '12th',
  'Diploma',
  'ITI',
  'B.E / B.Tech',
  'B.Sc',
  'B.Com',
  'BBA',
  'BCA',
  'M.E / M.Tech',
  'MBA',
  'MCA'
];

const DEFAULT_SOURCES: string[] = [
  'Naukri',
  'LinkedIn',
  'Indeed',
  'WorkIndia',
  'Apna',
  'Foundit',
  'Shine',
  'Referral',
  'Walk-in',
  'Direct'
];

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

  private readonly _qualifications = signal<string[]>(this.loadStored(QUALIFICATIONS_KEY, DEFAULT_QUALIFICATIONS));
  readonly qualifications = this._qualifications.asReadonly();

  private readonly _sources = signal<string[]>(this.loadStored(SOURCES_KEY, DEFAULT_SOURCES));
  readonly sources = this._sources.asReadonly();

  private readonly _reportDescriptions = signal<string[]>(this.loadStored(REPORT_DESCRIPTIONS_KEY, []));
  readonly reportDescriptions = this._reportDescriptions.asReadonly();

  private readonly _voiceCommands = signal<VoiceCommandPreset[]>(this.loadStoredVoiceCommands());
  readonly voiceCommands = this._voiceCommands.asReadonly();

  private loadStoredVoiceCommands(): VoiceCommandPreset[] {
    try {
      const stored = localStorage.getItem(VOICE_COMMANDS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed
            .map((item: unknown): VoiceCommandPreset | null => {
              if (typeof item === 'string' && item.trim()) {
                return { command: item.trim(), reply: "I'm coming" };
              }
              if (item && typeof item === 'object' && 'command' in item) {
                const obj = item as { command?: string; reply?: string };
                const cmd = (obj.command || '').trim();
                if (!cmd) return null;
                return { command: cmd, reply: (obj.reply || "I'm coming").trim() || "I'm coming" };
              }
              return null;
            })
            .filter((x): x is VoiceCommandPreset => x !== null);
        }
      }
    } catch (e) {
      console.warn('Error loading voice commands', e);
    }
    return [...DEFAULT_VOICE_COMMANDS];
  }

  private loadStored(key: string, defaults: string[]): string[] {
    try {
      const stored = localStorage.getItem(key) || localStorage.getItem(key.replace('sathlokhar', 'recruitpro'));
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

  // Qualifications CRUD
  getQualifications(): string[] {
    return this._qualifications();
  }

  addQualification(name: string): boolean {
    const clean = name.trim();
    if (!clean) return false;
    const current = this._qualifications();
    if (current.some(q => q.toLowerCase() === clean.toLowerCase())) {
      return false;
    }
    const updated = [...current, clean];
    this._qualifications.set(updated);
    this.save(QUALIFICATIONS_KEY, updated);
    return true;
  }

  updateQualification(oldName: string, newName: string): boolean {
    const clean = newName.trim();
    if (!clean) return false;
    const current = this._qualifications();
    const idx = current.findIndex(q => q.toLowerCase() === oldName.toLowerCase());
    if (idx === -1) return false;
    const updated = [...current];
    updated[idx] = clean;
    this._qualifications.set(updated);
    this.save(QUALIFICATIONS_KEY, updated);
    return true;
  }

  deleteQualification(name: string): void {
    const updated = this._qualifications().filter(q => q.toLowerCase() !== name.toLowerCase());
    this._qualifications.set(updated);
    this.save(QUALIFICATIONS_KEY, updated);
  }

  // Sources (Job Portals) CRUD
  getSources(): string[] {
    return this._sources();
  }

  addSource(name: string): boolean {
    const clean = name.trim();
    if (!clean) return false;
    const current = this._sources();
    if (current.some(s => s.toLowerCase() === clean.toLowerCase())) {
      return false;
    }
    const updated = [...current, clean];
    this._sources.set(updated);
    this.save(SOURCES_KEY, updated);
    return true;
  }

  updateSource(oldName: string, newName: string): boolean {
    const clean = newName.trim();
    if (!clean) return false;
    const current = this._sources();
    const idx = current.findIndex(s => s.toLowerCase() === oldName.toLowerCase());
    if (idx === -1) return false;
    const updated = [...current];
    updated[idx] = clean;
    this._sources.set(updated);
    this.save(SOURCES_KEY, updated);
    return true;
  }

  deleteSource(name: string): void {
    const updated = this._sources().filter(s => s.toLowerCase() !== name.toLowerCase());
    this._sources.set(updated);
    this.save(SOURCES_KEY, updated);
  }

  // Report Descriptions CRUD
  getReportDescriptions(): string[] {
    return this._reportDescriptions();
  }

  addReportDescription(name: string): boolean {
    const clean = name.trim();
    if (!clean) return false;
    const current = this._reportDescriptions();
    if (current.some(d => d.toLowerCase() === clean.toLowerCase())) {
      return false;
    }
    const updated = [...current, clean];
    this._reportDescriptions.set(updated);
    this.save(REPORT_DESCRIPTIONS_KEY, updated);
    return true;
  }

  updateReportDescription(oldName: string, newName: string): boolean {
    const clean = newName.trim();
    if (!clean) return false;
    const current = this._reportDescriptions();
    const idx = current.findIndex(d => d.toLowerCase() === oldName.toLowerCase());
    if (idx === -1) return false;
    const updated = [...current];
    updated[idx] = clean;
    this._reportDescriptions.set(updated);
    this.save(REPORT_DESCRIPTIONS_KEY, updated);
    return true;
  }

  deleteReportDescription(name: string): void {
    const updated = this._reportDescriptions().filter(d => d.toLowerCase() !== name.toLowerCase());
    this._reportDescriptions.set(updated);
    this.save(REPORT_DESCRIPTIONS_KEY, updated);
  }

  // Voice Commands CRUD (Command + Reply pairs for To-Do Voice Alarms)
  getVoiceCommands(): VoiceCommandPreset[] {
    return this._voiceCommands();
  }

  findReplyForCommand(command: string): string | null {
    const clean = (command || '').trim().toLowerCase();
    if (!clean) return null;
    const match = this._voiceCommands().find(c => c.command.toLowerCase() === clean);
    return match ? match.reply : null;
  }

  addVoiceCommand(command: string, reply: string): boolean {
    const cleanCmd = command.trim();
    const cleanReply = (reply || '').trim() || "I'm coming";
    if (!cleanCmd) return false;
    const current = this._voiceCommands();
    if (current.some(c => c.command.toLowerCase() === cleanCmd.toLowerCase())) {
      return false;
    }
    const updated = [...current, { command: cleanCmd, reply: cleanReply }];
    this._voiceCommands.set(updated);
    this.saveVoiceCommands(updated);
    return true;
  }

  updateVoiceCommand(oldCmd: string, newCmd: string, newReply: string): boolean {
    const cleanCmd = newCmd.trim();
    const cleanReply = (newReply || '').trim() || "I'm coming";
    if (!cleanCmd) return false;
    const current = this._voiceCommands();
    const idx = current.findIndex(c => c.command.toLowerCase() === oldCmd.toLowerCase());
    if (idx === -1) return false;
    const updated = [...current];
    updated[idx] = { command: cleanCmd, reply: cleanReply };
    this._voiceCommands.set(updated);
    this.saveVoiceCommands(updated);
    return true;
  }

  deleteVoiceCommand(command: string): void {
    const updated = this._voiceCommands().filter(c => c.command.toLowerCase() !== command.toLowerCase());
    this._voiceCommands.set(updated);
    this.saveVoiceCommands(updated);
  }

  private saveVoiceCommands(data: VoiceCommandPreset[]): void {
    try {
      localStorage.setItem(VOICE_COMMANDS_KEY, JSON.stringify(data));
    } catch (e) {
      console.warn('Error saving voice commands', e);
    }
  }
}
