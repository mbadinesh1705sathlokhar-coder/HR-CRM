import { Component, OnInit, HostListener, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';

import { SidebarComponent } from '../sidebar/sidebar';
import { ToastContainerComponent } from '../toast-container/toast-container';
import { CandidateFormModalComponent } from '../candidate-form-modal/candidate-form-modal';
import { CandidateDetailModalComponent } from '../candidate-detail-modal/candidate-detail-modal';
import { SendEmailModalComponent } from '../send-email-modal/send-email-modal';
import { ScheduleInterviewModalComponent } from '../schedule-interview-modal/schedule-interview-modal';

import { Candidate, CandidateStatus, CandidateQueryParams } from '../../models/candidate.model';
import { Interview } from '../../models/interview.model';
import { CandidateService } from '../../services/candidate.service';
import { InterviewService } from '../../services/interview.service';
import { ToastService } from '../../services/toast.service';
import { AuthService } from '../../services/auth.service';
import { MasterListService } from '../../services/master-list.service';

@Component({
  selector: 'app-interested-candidates',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    SidebarComponent,
    ToastContainerComponent,
    CandidateFormModalComponent,
    CandidateDetailModalComponent,
    SendEmailModalComponent,
    ScheduleInterviewModalComponent
  ],
  templateUrl: './interested-candidates.html',
  styleUrls: ['./interested-candidates.css']
})
export class InterestedCandidatesComponent implements OnInit {
  private readonly candidateService = inject(CandidateService);
  private readonly interviewService = inject(InterviewService);
  private readonly toast = inject(ToastService);
  private readonly cdr = inject(ChangeDetectorRef);
  readonly masterList = inject(MasterListService);
  readonly auth = inject(AuthService);

  candidates: Candidate[] = [];
  interviews: Interview[] = [];

  activeTab: 'interested' | 'favourites' = 'interested';
  interestedCount = 0;
  favouriteCount = 0;

  isLoading = false;
  totalCandidates = 0;
  currentPage = 1;
  totalPages = 1;
  limit = 20;

  searchQuery = '';
  statusFilter: 'Interview,Screening' | 'Interview' | 'Screening' = 'Interview,Screening';
  favouriteStatusFilter: string = 'ALL';
  roleFilter: string = 'ALL';
  sourceFilter: string = 'ALL';
  startDate: string = '';
  endDate: string = '';
  sortBy: 'newest' | 'oldest' | 'experience_high' | 'experience_low' = 'newest';

  // Collapsible Filter Panel state & draft selections
  showFilters = false;
  draftRoleFilter: string = 'ALL';
  draftSourceFilter: string = 'ALL';
  draftStartDate: string = '';
  draftEndDate: string = '';
  draftStatusFilter: 'Interview,Screening' | 'Interview' | 'Screening' = 'Interview,Screening';
  draftFavouriteStatusFilter: string = 'ALL';

  isCopying = false;
  isCopied = false;
  isExporting = false;
  showExportDropdown = false;

  // Modals
  showFormModal = false;
  selectedCandidateForEdit: Candidate | null = null;

  showDetailModal = false;
  selectedCandidateForDetail: Candidate | null = null;

  showEmailModal = false;
  selectedCandidateForEmail: Candidate | null = null;

  showScheduleModal = false;
  selectedCandidateForSchedule: Candidate | null = null;

  showDeleteModal = false;
  candidateToDelete: Candidate | null = null;
  isDeleting = false;

  private searchSubject = new Subject<string>();

  ngOnInit(): void {
    this.searchSubject
      .pipe(debounceTime(350), distinctUntilChanged())
      .subscribe(() => {
        this.currentPage = 1;
        this.loadCandidates();
      });

    this.loadInterviews();
    this.loadTabCounts();
    this.loadCandidates();
  }

  switchTab(tab: 'interested' | 'favourites'): void {
    if (this.activeTab === tab) return;
    this.activeTab = tab;
    this.currentPage = 1;
    this.showExportDropdown = false;
    this.loadCandidates();
  }

  loadTabCounts(): void {
    this.candidateService.getCandidates({
      page: 1,
      limit: 1,
      status: 'Interview,Screening'
    }).subscribe({
      next: (res) => {
        this.interestedCount = res.totalCandidates || 0;
        this.cdr.markForCheck();
      },
      error: () => {}
    });

    this.candidateService.getCandidates({
      page: 1,
      limit: 1,
      isFavourite: true
    }).subscribe({
      next: (res) => {
        this.favouriteCount = res.totalCandidates || 0;
        this.cdr.markForCheck();
      },
      error: () => {}
    });
  }

  toggleFavourite(candidate: Candidate, event: Event): void {
    if (!this.auth.can('interestedCandidates', 'edit')) {
      event.stopPropagation();
      this.toast.warning('You do not have permission to edit interested candidates.');
      return;
    }
    event.stopPropagation();
    if (!candidate.id) return;

    const nextValue = !candidate.isFavourite;
    candidate.isFavourite = nextValue;
    this.cdr.markForCheck();

    this.candidateService.updateCandidate(candidate.id, { isFavourite: nextValue }).subscribe({
      next: () => {
        this.favouriteCount = Math.max(0, this.favouriteCount + (nextValue ? 1 : -1));
        if (nextValue) {
          this.toast.success(`Added ${candidate.fullName} to Favourite Candidates.`);
        } else {
          this.toast.info(`Removed ${candidate.fullName} from Favourite Candidates.`);
          if (this.activeTab === 'favourites') {
            this.loadCandidates();
          }
        }
        this.cdr.markForCheck();
      },
      error: () => {
        candidate.isFavourite = !nextValue;
        this.toast.error('Failed to update favourite status.');
        this.cdr.markForCheck();
      }
    });
  }

  getStatusClass(status?: string): string {
    return 'badge-' + (status || 'applied').toLowerCase();
  }

  onSearchInput(): void {
    this.searchSubject.next(this.searchQuery);
  }

  onSortChange(): void {
    this.currentPage = 1;
    this.loadCandidates();
  }

  onStatusFilterChange(): void {
    this.currentPage = 1;
    this.loadCandidates();
  }

  onRoleFilterChange(): void {
    this.currentPage = 1;
    this.loadCandidates();
  }

  get activeFilterCount(): number {
    let count = 0;
    if (this.startDate || this.endDate) count++;
    if (this.roleFilter !== 'ALL') count++;
    if (this.sourceFilter !== 'ALL') count++;
    if (this.activeTab === 'favourites' && this.favouriteStatusFilter !== 'ALL') count++;
    if (this.activeTab === 'interested' && this.statusFilter !== 'Interview,Screening') count++;
    return count;
  }

  toggleFilters(): void {
    if (!this.showFilters) {
      this.draftStartDate = this.startDate;
      this.draftEndDate = this.endDate;
      this.draftRoleFilter = this.roleFilter;
      this.draftSourceFilter = this.sourceFilter;
      this.draftStatusFilter = this.statusFilter;
      this.draftFavouriteStatusFilter = this.favouriteStatusFilter;
    }
    this.showFilters = !this.showFilters;
  }

  applyFilters(): void {
    this.startDate = this.draftStartDate;
    this.endDate = this.draftEndDate;
    this.roleFilter = this.draftRoleFilter;
    this.sourceFilter = this.draftSourceFilter;
    if (this.activeTab === 'favourites') {
      this.favouriteStatusFilter = this.draftFavouriteStatusFilter;
    } else {
      this.statusFilter = this.draftStatusFilter;
    }
    this.currentPage = 1;
    this.showFilters = false;
    this.loadCandidates();
  }

  clearFilters(): void {
    this.startDate = '';
    this.endDate = '';
    this.draftStartDate = '';
    this.draftEndDate = '';
    this.roleFilter = 'ALL';
    this.draftRoleFilter = 'ALL';
    this.sourceFilter = 'ALL';
    this.draftSourceFilter = 'ALL';
    this.statusFilter = 'Interview,Screening';
    this.draftStatusFilter = 'Interview,Screening';
    this.favouriteStatusFilter = 'ALL';
    this.draftFavouriteStatusFilter = 'ALL';
    this.currentPage = 1;
    this.showFilters = false;
    this.loadCandidates();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (!target.closest('.export-dropdown-wrap')) {
      this.showExportDropdown = false;
    }
  }

  onLimitChange(): void {
    this.currentPage = 1;
    this.loadCandidates();
  }

  loadInterviews(): void {
    this.interviewService.getInterviews().subscribe({
      next: (res) => {
        this.interviews = res.data || [];
        this.cdr.markForCheck();
      },
      error: () => {
        // Non-blocking
      }
    });
  }

  loadCandidates(): void {
    this.isLoading = true;
    this.cdr.markForCheck();

    const params: CandidateQueryParams = {
      page: this.currentPage,
      limit: this.limit,
      sort: this.sortBy
    };

    if (this.activeTab === 'favourites') {
      params.isFavourite = true;
      if (this.favouriteStatusFilter && this.favouriteStatusFilter !== 'ALL') {
        params.status = this.favouriteStatusFilter;
      }
    } else {
      params.status = this.statusFilter;
    }

    if (this.searchQuery.trim()) {
      params.search = this.searchQuery.trim();
    }

    if (this.roleFilter && this.roleFilter !== 'ALL') {
      params.jobPosition = this.roleFilter;
    }

    if (this.sourceFilter && this.sourceFilter !== 'ALL') {
      params.source = this.sourceFilter;
    }

    if (this.startDate) {
      params.startDate = this.startDate;
    }

    if (this.endDate) {
      params.endDate = this.endDate;
    }

    this.candidateService.getCandidates(params).subscribe({
      next: (res) => {
        this.candidates = res.data || [];
        this.totalCandidates = res.totalCandidates || 0;
        this.totalPages = res.totalPages || 1;
        this.currentPage = res.currentPage || 1;
        if (!this.searchQuery.trim() && this.roleFilter === 'ALL' && this.sourceFilter === 'ALL' && !this.startDate && !this.endDate) {
          if (this.activeTab === 'favourites' && this.favouriteStatusFilter === 'ALL') {
            this.favouriteCount = this.totalCandidates;
          } else if (this.activeTab === 'interested' && this.statusFilter === 'Interview,Screening') {
            this.interestedCount = this.totalCandidates;
          }
        }
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoading = false;
        this.toast.error(
          this.activeTab === 'favourites'
            ? 'Failed to load favourite candidates.'
            : 'Failed to load interested candidates.'
        );
        this.cdr.markForCheck();
      }
    });
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages || page === this.currentPage) return;
    this.currentPage = page;
    this.loadCandidates();
  }

  getCandidateInterview(candidateId?: number): Interview | undefined {
    if (!candidateId) return undefined;
    return this.interviews.find((inv) => inv.candidateId === candidateId);
  }

  getSkillsArray(skills?: string): string[] {
    if (!skills) return [];
    return skills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }

  getInitials(name?: string): string {
    if (!name) return '?';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }

  onStatusChange(candidate: Candidate, newStatus: CandidateStatus): void {
    if (!candidate.id || candidate.status === newStatus) return;
    this.candidateService.updateCandidate(candidate.id, { status: newStatus }).subscribe({
      next: () => {
        this.toast.success(`Updated ${candidate.fullName}'s status to ${newStatus}.`);
        this.loadTabCounts();
        this.loadCandidates();
      },
      error: () => {
        this.toast.error('Failed to update candidate status.');
        this.loadCandidates();
      }
    });
  }

  openDetailModal(candidate: Candidate): void {
    this.selectedCandidateForDetail = candidate;
    this.showDetailModal = true;
  }

  openEditModal(candidate: Candidate): void {
    if (!this.auth.can('interestedCandidates', 'edit')) {
      this.toast.warning('You do not have permission to edit candidates here.');
      return;
    }
    this.selectedCandidateForEdit = candidate;
    this.showFormModal = true;
  }

  openEmailModal(candidate: Candidate): void {
    this.selectedCandidateForEmail = candidate;
    this.showEmailModal = true;
  }

  openScheduleModal(candidate: Candidate): void {
    this.selectedCandidateForSchedule = candidate;
    this.showScheduleModal = true;
  }

  confirmDelete(candidate: Candidate): void {
    if (!this.auth.can('interestedCandidates', 'edit')) {
      this.toast.warning('You do not have permission to delete candidates here.');
      return;
    }
    this.candidateToDelete = candidate;
    this.showDeleteModal = true;
  }

  cancelDelete(): void {
    this.showDeleteModal = false;
    this.candidateToDelete = null;
  }

  executeDelete(): void {
    if (!this.candidateToDelete?.id) return;
    this.isDeleting = true;
    this.candidateService.deleteCandidate(this.candidateToDelete.id).subscribe({
      next: () => {
        this.isDeleting = false;
        this.showDeleteModal = false;
        this.toast.info(`Deleted ${this.candidateToDelete?.fullName}.`);
        this.candidateToDelete = null;
        this.loadTabCounts();
        this.loadCandidates();
      },
      error: () => {
        this.isDeleting = false;
        this.toast.error('Failed to delete candidate.');
      }
    });
  }

  onCandidateSaved(): void {
    this.showFormModal = false;
    this.selectedCandidateForEdit = null;
    this.loadTabCounts();
    this.loadCandidates();
  }

  onInterviewScheduled(): void {
    this.showScheduleModal = false;
    this.selectedCandidateForSchedule = null;
    this.loadInterviews();
    this.loadTabCounts();
    this.loadCandidates();
  }

  private getExportParams(): CandidateQueryParams {
    const params: CandidateQueryParams = {
      page: 1,
      limit: 10000,
      sort: this.sortBy
    };
    if (this.activeTab === 'favourites') {
      params.isFavourite = true;
      if (this.favouriteStatusFilter && this.favouriteStatusFilter !== 'ALL') {
        params.status = this.favouriteStatusFilter;
      }
    } else {
      params.status = this.statusFilter;
    }
    if (this.searchQuery.trim()) {
      params.search = this.searchQuery.trim();
    }
    if (this.roleFilter && this.roleFilter !== 'ALL') {
      params.jobPosition = this.roleFilter;
    }
    if (this.sourceFilter && this.sourceFilter !== 'ALL') {
      params.source = this.sourceFilter;
    }
    if (this.startDate) {
      params.startDate = this.startDate;
    }
    if (this.endDate) {
      params.endDate = this.endDate;
    }
    return params;
  }

  copyInterestedText(): void {
    this.isCopying = true;
    this.showExportDropdown = false;
    this.cdr.markForCheck();

    this.candidateService.getCandidates(this.getExportParams()).subscribe({
      next: (res) => {
        this.isCopying = false;
        this.cdr.markForCheck();
        const list = res.data || [];
        if (list.length === 0) {
          this.toast.info('No interested candidates available to copy.');
          return;
        }

        const label = this.activeTab === 'favourites' ? 'Favourite Candidates' : 'Interested Candidates';
        const d = new Date();
        const formattedDate = `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
        const lines: string[] = [
          `${label} (All Dates) - Date: ${formattedDate}`,
          `Total ${label}: ${list.length}`,
          ''
        ];

        list.forEach((c, i) => {
          const inv = this.getCandidateInterview(c.id);
          const createdStr = c.createdAt ? new Date(c.createdAt).toLocaleDateString() : '';
          const parts: string[] = [
            `${i + 1}. ${c.fullName || 'N/A'}`,
            c.jobPosition ? `Role: ${c.jobPosition}` : '',
            c.source ? `Source: ${c.source}` : '',
            c.phone ? `Phone: ${c.phone}` : '',
            c.location ? `Location: ${c.location}` : '',
            c.expectedSalary ? `Expected Salary: ${c.expectedSalary}` : '',
            c.email ? `Email: ${c.email}` : '',
            c.experience !== undefined && c.experience !== null ? `Exp: ${c.experience} yrs` : '',
            c.status ? `Status: ${c.status}` : '',
            inv ? `Interview: ${inv.interviewDate} at ${inv.interviewTime}` : '',
            createdStr ? `Date: ${createdStr}` : '',
            c.remarks ? `Remarks: ${c.remarks}` : ''
          ].filter(Boolean);
          lines.push(parts.join(' | '));
        });

        const text = lines.join('\n');
        const onSuccess = () => {
          this.isCopied = true;
          this.cdr.markForCheck();
          this.toast.success(`Copied ${list.length} interested candidate${list.length === 1 ? '' : 's'} to clipboard!`);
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
      },
      error: () => {
        this.isCopying = false;
        this.cdr.markForCheck();
        this.toast.error('Failed to copy interested candidates.');
      }
    });
  }

  exportToExcel(): void {
    this.isExporting = true;
    this.showExportDropdown = false;
    this.cdr.markForCheck();

    this.candidateService.getCandidates(this.getExportParams()).subscribe({
      next: (res) => {
        this.isExporting = false;
        this.cdr.markForCheck();
        const list = res.data || [];
        if (list.length === 0) {
          this.toast.info('No interested candidates available to export.');
          return;
        }

        const headers = [
          'ID',
          'Candidate Name',
          'Role',
          'Source',
          'Email',
          'Phone',
          'Experience (Years)',
          'Qualification',
          'Skills',
          'Pipeline Status',
          'Interview Schedule',
          'Has Resume',
          'Recruiter Remarks',
          'Created Date'
        ];

        const rows = list.map((c) => {
          const inv = this.getCandidateInterview(c.id);
          const schedStr = inv ? `${inv.interviewDate} at ${inv.interviewTime}` : 'None';
          const hasResume = c.resumeData ? 'Yes' : 'No';

          return [
            c.id || '',
            `"${(c.fullName || '').replace(/"/g, '""')}"`,
            `"${(c.jobPosition || '').replace(/"/g, '""')}"`,
            `"${(c.source || '').replace(/"/g, '""')}"`,
            `"${(c.email || '').replace(/"/g, '""')}"`,
            `"${(c.phone || '').replace(/"/g, '""')}"`,
            c.experience ?? 0,
            `"${(c.qualification || '').replace(/"/g, '""')}"`,
            `"${(c.skills || '').replace(/"/g, '""')}"`,
            `"${(c.status || '').replace(/"/g, '""')}"`,
            `"${schedStr.replace(/"/g, '""')}"`,
            `"${hasResume}"`,
            `"${(c.remarks || '').replace(/"/g, '""')}"`,
            `"${c.createdAt ? new Date(c.createdAt).toLocaleDateString() : ''}"`
          ];
        });

        const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = this.activeTab === 'favourites'
          ? `Sathlokhar_Favourite_Candidates_${new Date().toISOString().slice(0, 10)}.csv`
          : `Sathlokhar_Interested_Candidates_${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        this.toast.success(`Successfully exported ${list.length} interested candidates to Excel!`);
      },
      error: () => {
        this.isExporting = false;
        this.cdr.markForCheck();
        this.toast.error('Failed to export interested candidates to Excel.');
      }
    });
  }

  exportToPDF(): void {
    this.isExporting = true;
    this.showExportDropdown = false;
    this.cdr.markForCheck();

    this.candidateService.getCandidates(this.getExportParams()).subscribe({
      next: (res) => {
        this.isExporting = false;
        this.cdr.markForCheck();
        const list = res.data || [];
        if (list.length === 0) {
          this.toast.info('No interested candidates available to export.');
          return;
        }

        const win = window.open('', '_blank');
        if (!win) {
          this.toast.error('Popup blocked. Please allow popups to view and save the PDF report.');
          return;
        }

        const rowsHtml = list.map((c, idx) => {
          const inv = this.getCandidateInterview(c.id);
          const sched = inv ? `${inv.interviewDate} at ${inv.interviewTime}` : '—';
          const resumeBadge = c.resumeData
            ? '<span style="color:#16a34a; font-weight:700;">✓ Uploaded</span>'
            : '<span style="color:#94a3b8;">None</span>';
          const createdStr = c.createdAt ? new Date(c.createdAt).toLocaleDateString() : '—';
          return `
            <tr>
              <td style="text-align: center; color: #64748b;">${idx + 1}</td>
              <td><strong>${c.fullName}</strong></td>
              <td>${c.jobPosition || '—'}</td>
              <td>${c.source || '—'}</td>
              <td>${c.email || '—'}<br><span style="color:#64748b; font-size:11px;">${c.phone}</span></td>
              <td style="text-align: center;">${c.experience} yr(s)</td>
              <td>${c.qualification || '—'}</td>
              <td style="font-size: 11px; max-width: 180px;">${c.skills || '—'}</td>
              <td><span class="badge status-${(c.status || '').toLowerCase()}">${c.status}</span></td>
              <td style="font-size: 11px;">${sched}</td>
              <td style="font-size: 11px;">${createdStr}</td>
              <td style="text-align: center; font-size: 11px;">${resumeBadge}</td>
            </tr>
          `;
        }).join('');

        const html = `
          <!DOCTYPE html>
          <html>
          <head>
            <title>Sathlokhar Synergies E&amp;C Global Limited - Interested Candidates Report</title>
            <style>
              body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; padding: 24px; }
              .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #4f46e5; padding-bottom: 12px; margin-bottom: 20px; }
              h1 { margin: 0; font-size: 20px; color: #1e293b; }
              .meta { font-size: 12px; color: #64748b; margin-top: 4px; }
              table { width: 100%; border-collapse: collapse; font-size: 12px; }
              th { background: #f8fafc; color: #475569; text-align: left; padding: 8px; border-bottom: 1px solid #cbd5e1; font-size: 11px; text-transform: uppercase; }
              td { padding: 8px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
              .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; }
              .status-interview { background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }
              .status-screening { background: #faf5ff; color: #7e22ce; border: 1px solid #e9d5ff; }
              @media print { body { padding: 0; } }
            </style>
          </head>
          <body>
            <div class="header">
              <div>
                <h1>Sathlokhar Synergies E&amp;C Global Limited — Interested Candidates (Interview &amp; Screening)</h1>
                <div class="meta">Generated on ${new Date().toLocaleString()} · Total: ${list.length}</div>
              </div>
            </div>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Candidate</th>
                  <th>Role</th>
                  <th>Source</th>
                  <th>Contact</th>
                  <th>Exp</th>
                  <th>Qualification</th>
                  <th>Skills</th>
                  <th>Status</th>
                  <th>Interview</th>
                  <th>Date</th>
                  <th>Resume</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
            <script>window.onload = function() { window.print(); };</script>
          </body>
          </html>
        `;

        win.document.open();
        win.document.write(html);
        win.document.close();
      },
      error: () => {
        this.isExporting = false;
        this.cdr.markForCheck();
        this.toast.error('Failed to export interested candidates to PDF.');
      }
    });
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
      this.toast.error('Failed to copy interested candidates.');
    } finally {
      document.body.removeChild(textarea);
    }
  }
}
