import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SidebarComponent } from '../sidebar/sidebar';
import { ToastContainerComponent } from '../toast-container/toast-container';
import { ReportService } from '../../services/report.service';
import { ToastService } from '../../services/toast.service';
import { AuthService } from '../../services/auth.service';
import { MasterListService } from '../../services/master-list.service';
import { Report, ReportNote } from '../../models/report.model';

@Component({
  selector: 'app-report-list',
  standalone: true,
  imports: [CommonModule, FormsModule, SidebarComponent, ToastContainerComponent],
  templateUrl: './report-list.html',
  styleUrls: ['./report-list.css']
})
export class ReportListComponent implements OnInit {
  private readonly reportService = inject(ReportService);
  private readonly toast = inject(ToastService);
  private readonly cdr = inject(ChangeDetectorRef);
  readonly masterList = inject(MasterListService);
  readonly auth = inject(AuthService);

  // Dropdown options for edit; keeps the row's current (possibly legacy) value selectable
  descriptionOptions(current: string): string[] {
    const opts = this.masterList.reportDescriptions();
    return opts.includes(current) ? opts : [current, ...opts];
  }

  reports: Report[] = [];
  isLoading = false;
  isCopied = false;

  readonly today = new Date();

  // Add form
  newDescription = '';
  newCount: number | null = null;

  // Inline edit
  editingId: number | null = null;
  editDescription = '';
  editCount: number | null = null;

  // Notes
  notes: ReportNote[] = [];
  newNote = '';
  editingNoteId: number | null = null;
  editNoteText = '';

  get totalCount(): number {
    return this.reports.reduce((sum, r) => sum + (r.count || 0), 0);
  }

  ngOnInit(): void {
    this.loadReports();
    this.loadNotes();
  }

  loadReports(): void {
    this.isLoading = true;
    this.reportService.getReports().subscribe({
      next: (res) => {
        this.isLoading = false;
        this.reports = res.data || [];
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoading = false;
        this.cdr.markForCheck();
        this.toast.error('Unable to fetch reports. Ensure backend is running.');
      }
    });
  }

  private isValid(description: string, count: number | null): boolean {
    if (!description.trim()) {
      this.toast.error('Description is required.');
      return false;
    }
    if (count === null || count === undefined || !Number.isInteger(Number(count)) || Number(count) < 0) {
      this.toast.error('Count must be a whole number (0 or more).');
      return false;
    }
    return true;
  }

  addReport(): void {
    if (!this.auth.can('report', 'add')) {
      this.toast.warning('You do not have permission to add reports.');
      return;
    }
    if (!this.isValid(this.newDescription, this.newCount)) return;
    this.reportService.createReport({
      description: this.newDescription.trim(),
      count: Number(this.newCount)
    }).subscribe({
      next: () => {
        this.toast.success('Report entry added!');
        this.newDescription = '';
        this.newCount = null;
        this.loadReports();
      },
      error: (err) => this.toast.error(err?.error?.message || 'Failed to add report entry.')
    });
  }

  startEdit(r: Report): void {
    if (!this.auth.can('report', 'edit')) {
      this.toast.warning('You do not have permission to edit reports.');
      return;
    }
    this.editingId = r.id ?? null;
    this.editDescription = r.description;
    this.editCount = r.count;
  }

  cancelEdit(): void {
    this.editingId = null;
    this.editDescription = '';
    this.editCount = null;
  }

  saveEdit(r: Report): void {
    if (!r.id || !this.isValid(this.editDescription, this.editCount)) return;
    this.reportService.updateReport(r.id, {
      description: this.editDescription.trim(),
      count: Number(this.editCount)
    }).subscribe({
      next: () => {
        this.toast.success('Report entry updated!');
        this.cancelEdit();
        this.loadReports();
      },
      error: (err) => this.toast.error(err?.error?.message || 'Failed to update report entry.')
    });
  }

  deleteReport(r: Report): void {
    if (!this.auth.can('report', 'edit')) {
      this.toast.warning('You do not have permission to delete reports.');
      return;
    }
    if (!r.id) return;
    if (!confirm(`Delete "${r.description}"?`)) return;
    this.reportService.deleteReport(r.id).subscribe({
      next: () => {
        this.toast.info('Report entry deleted.');
        this.loadReports();
      },
      error: () => this.toast.error('Failed to delete report entry.')
    });
  }

  // ---- Notes CRUD ----
  loadNotes(): void {
    this.reportService.getNotes().subscribe({
      next: (res) => {
        this.notes = res.data || [];
        this.cdr.markForCheck();
      },
      error: () => this.toast.error('Unable to fetch notes.')
    });
  }

  addNote(): void {
    if (!this.auth.can('report', 'add')) {
      this.toast.warning('You do not have permission to add report notes.');
      return;
    }
    const text = this.newNote.trim();
    if (!text) {
      this.toast.error('Note is required.');
      return;
    }
    this.reportService.createNote({ note: text }).subscribe({
      next: () => {
        this.toast.success('Note added!');
        this.newNote = '';
        this.loadNotes();
      },
      error: (err) => this.toast.error(err?.error?.message || 'Failed to add note.')
    });
  }

  startEditNote(n: ReportNote): void {
    if (!this.auth.can('report', 'edit')) {
      this.toast.warning('You do not have permission to edit report notes.');
      return;
    }
    this.editingNoteId = n.id ?? null;
    this.editNoteText = n.note;
  }

  cancelEditNote(): void {
    this.editingNoteId = null;
    this.editNoteText = '';
  }

  saveNote(n: ReportNote): void {
    const text = this.editNoteText.trim();
    if (!n.id) return;
    if (!text) {
      this.toast.error('Note is required.');
      return;
    }
    this.reportService.updateNote(n.id, { note: text }).subscribe({
      next: () => {
        this.toast.success('Note updated!');
        this.cancelEditNote();
        this.loadNotes();
      },
      error: (err) => this.toast.error(err?.error?.message || 'Failed to update note.')
    });
  }

  deleteNote(n: ReportNote): void {
    if (!this.auth.can('report', 'edit')) {
      this.toast.warning('You do not have permission to delete report notes.');
      return;
    }
    if (!n.id) return;
    if (!confirm('Delete this note?')) return;
    this.reportService.deleteNote(n.id).subscribe({
      next: () => {
        this.toast.info('Note deleted.');
        this.loadNotes();
      },
      error: () => this.toast.error('Failed to delete note.')
    });
  }

  // Copy plain-text report to clipboard
  copyReport(): void {
    if (this.reports.length === 0 && this.notes.length === 0) {
      this.toast.info('No report entries available to copy.');
      return;
    }

    const d = this.today;
    const formattedDate = `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
    const lines: string[] = [
      `Daily Report by M Dinesh Kumar Date: ${formattedDate}`,
      `Entries: ${this.reports.length}`,
      '',
      ...this.reports.map((r, i) => `${i + 1}. ${r.description} - ${r.count}`)
    ];

    if (this.notes.length > 0) {
      lines.push('', 'Notes:', ...this.notes.map((n, i) => `${i + 1}. ${n.note}`));
    }

    const text = lines.join('\n');

    const onSuccess = () => {
      this.isCopied = true;
      this.cdr.markForCheck();
      this.toast.success('Report copied to clipboard!');
      setTimeout(() => {
        this.isCopied = false;
        this.cdr.markForCheck();
      }, 2000);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(onSuccess).catch(() => this.fallbackCopy(text, onSuccess));
    } else {
      this.fallbackCopy(text, onSuccess);
    }
  }

  private fallbackCopy(text: string, onSuccess: () => void): void {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
      onSuccess();
    } catch {
      this.toast.error('Failed to copy report.');
    } finally {
      document.body.removeChild(textarea);
    }
  }
}
