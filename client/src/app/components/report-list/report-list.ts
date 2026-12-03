import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SidebarComponent } from '../sidebar/sidebar';
import { ToastContainerComponent } from '../toast-container/toast-container';
import { ReportService } from '../../services/report.service';
import { ToastService } from '../../services/toast.service';
import { MasterListService } from '../../services/master-list.service';
import { Report } from '../../models/report.model';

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

  // Dropdown options for edit; keeps the row's current (possibly legacy) value selectable
  descriptionOptions(current: string): string[] {
    const opts = this.masterList.reportDescriptions();
    return opts.includes(current) ? opts : [current, ...opts];
  }

  reports: Report[] = [];
  isLoading = false;
  isExporting = false;
  showExportDropdown = false;

  readonly today = new Date();

  // Add form
  newDescription = '';
  newCount: number | null = null;

  // Inline edit
  editingId: number | null = null;
  editDescription = '';
  editCount: number | null = null;

  get totalCount(): number {
    return this.reports.reduce((sum, r) => sum + (r.count || 0), 0);
  }

  ngOnInit(): void {
    this.loadReports();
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

  // Export to Excel (CSV with UTF-8 BOM)
  exportToExcel(): void {
    this.showExportDropdown = false;
    if (this.reports.length === 0) {
      this.toast.info('No report entries available to export.');
      return;
    }
    const esc = (v: string) => `"${(v || '').replace(/"/g, '""')}"`;
    const headers = ['#', 'Description', 'Count'];
    const rows = this.reports.map((r, i) => [i + 1, esc(r.description), r.count]);

    const csv = '\uFEFF' + [
      `Report Date,${esc(this.today.toLocaleDateString())}`,
      headers.join(','),
      ...rows.map(r => r.join(','))
    ].join('\r\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Report_${this.today.toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    this.toast.success(`Exported ${this.reports.length} report entries to Excel!`);
  }

  // Export to PDF (print dialog)
  exportToPDF(): void {
    this.showExportDropdown = false;
    if (this.reports.length === 0) {
      this.toast.info('No report entries available to export.');
      return;
    }
    const win = window.open('', '_blank');
    if (!win) {
      this.toast.error('Popup blocked. Please allow popups to view and save the PDF report.');
      return;
    }
    const escHtml = (s: string) => (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const rowsHtml = this.reports.map((r, i) => `
      <tr>
        <td style="text-align:center;color:#64748b;">${i + 1}</td>
        <td>${escHtml(r.description)}</td>
        <td style="text-align:right;font-weight:700;">${r.count}</td>
      </tr>`).join('');

    win.document.open();
    win.document.write(`<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Report - ${this.today.toLocaleDateString()}</title>
<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; padding: 30px; color: #1e293b; }
  .header { display:flex; justify-content:space-between; border-bottom:2px solid #4f46e5; padding-bottom:12px; margin-bottom:20px; }
  .title { font-size:22px; font-weight:800; color:#4f46e5; }
  .meta { text-align:right; font-size:12px; color:#64748b; }
  table { width:100%; border-collapse:collapse; font-size:13px; }
  th { background:#f1f5f9; padding:8px 10px; text-align:left; border-bottom:2px solid #cbd5e1; font-size:11px; text-transform:uppercase; color:#475569; }
  td { padding:8px 10px; border-bottom:1px solid #e2e8f0; }
  tfoot td { font-weight:800; background:#f8fafc; }
  .btn-bar { text-align:right; margin-bottom:16px; }
  .btn-print { background:#4f46e5; color:#fff; border:none; padding:8px 16px; border-radius:6px; font-weight:700; cursor:pointer; }
  @media print { .btn-bar { display:none; } body { padding:0; } }
</style></head><body>
  <div class="btn-bar"><button class="btn-print" onclick="window.print()">🖨️ Print or Save as PDF</button></div>
  <div class="header">
    <div class="title">Report by M Dinesh Kumar</div>
    <div class="meta"><div><strong>Date:</strong> ${this.today.toLocaleDateString()}</div><div><strong>Entries:</strong> ${this.reports.length}</div></div>
  </div>
  <table>
    <thead><tr><th style="width:40px;">#</th><th>Description</th><th style="text-align:right;width:100px;">Count</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
    <tfoot><tr><td></td><td>Total</td><td style="text-align:right;">${this.totalCount}</td></tr></tfoot>
  </table>
</body></html>`);
    win.document.close();
    this.toast.success('PDF document generated! Click Print to save as PDF.');
  }
}
