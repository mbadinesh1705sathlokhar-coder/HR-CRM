import { Component, OnInit, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { 
  Candidate, 
  CandidateStatus, 
  PipelineStats 
} from '../../models/candidate.model';
import { CandidateService } from '../../services/candidate.service';
import { InterviewService } from '../../services/interview.service';
import { Interview } from '../../models/interview.model';
import { ToastService } from '../../services/toast.service';
import { MasterListService } from '../../services/master-list.service';
import { AuthService } from '../../services/auth.service';
import { EmployeeService } from '../../services/employee.service';
import { Employee } from '../../models/employee.model';
import {
  downloadCsvTemplate,
  normalizeHeader,
  parseExcelDate,
  parseSpreadsheetFile
} from '../../utils/spreadsheet.util';
import { CandidateFormModalComponent } from '../candidate-form-modal/candidate-form-modal';
import { CandidateDetailModalComponent } from '../candidate-detail-modal/candidate-detail-modal';
import { ToastContainerComponent } from '../toast-container/toast-container';
import { SidebarComponent } from '../sidebar/sidebar';
import { SendEmailModalComponent } from '../send-email-modal/send-email-modal';
import { ScheduleInterviewModalComponent } from '../schedule-interview-modal/schedule-interview-modal';

@Component({
  selector: 'app-candidate-list',
  standalone: true,
  imports: [
    CommonModule, 
    FormsModule, 
    RouterModule,
    CandidateFormModalComponent, 
    CandidateDetailModalComponent,
    ToastContainerComponent,
    SidebarComponent,
    SendEmailModalComponent,
    ScheduleInterviewModalComponent
  ],
  templateUrl: './candidate-list.html',
  styleUrls: ['./candidate-list.css']
})
export class CandidateListComponent implements OnInit {
  private readonly candidateService = inject(CandidateService);
  private readonly interviewService = inject(InterviewService);
  private readonly employeeService = inject(EmployeeService);
  readonly masterList = inject(MasterListService);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly Math = Math;

  private readonly monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  activeMonthKey = '';
  activeMonthLabel = '';
  isViewingCurrentMonth = true;

  candidates: Candidate[] = [];
  interviews: Interview[] = [];
  employees: Employee[] = [];
  isLoading = false;
  viewMode: 'table' | 'grid' = 'table';

  // Pagination & Filtering
  currentPage = 1;
  totalPages = 1;
  totalCandidates = 0;
  pageSize = 5;
  searchQuery = '';
  selectedStatus: CandidateStatus | 'ALL' = 'ALL';
  selectedRole = 'ALL';
  selectedSource = 'ALL';
  selectedAddedBy = 'ALL';
  selectedSort: 'newest' | 'oldest' | 'experience_high' | 'experience_low' = 'newest';
  startDate = '';
  endDate = '';

  // Collapsible Filter Panel state & draft selections
  showFilters = false;
  draftStartDate = '';
  draftEndDate = '';
  draftRole = 'ALL';
  draftSource = 'ALL';
  draftAddedBy = 'ALL';

  // Pipeline Stats
  stats: PipelineStats = {
    total: 0,
    applied: 0,
    screening: 0,
    interview: 0,
    selected: 0,
    rejected: 0
  };

  // Modals state
  showFormModal = false;
  formCandidate: Candidate | null = null;

  showDetailModal = false;
  detailCandidate: Candidate | null = null;

  showDeleteModal = false;
  candidateToDelete: Candidate | null = null;
  isDeleting = false;

  showEmailModal = false;
  emailCandidate: Candidate | null = null;

  // Schedule Interview Modal
  showScheduleModal = false;
  interviewCandidate: Candidate | null = null;

  // Calendar Popup Modal
  showCalendarModal = false;
  latestScheduledInterview: Interview | null = null;

  // Export State
  isExporting = false;
  isCopying = false;
  isCopied = false;
  showExportDropdown = false;

  // Export All Modal State (date range, unpaginated)
  showExportAllModal = false;
  exportAllFromDate = '';
  exportAllToDate = '';
  exportAllEarliestDate = '';
  exportAllCount: number | null = null;
  exportAllTotalAllTime: number | null = null;
  isLoadingExportAllCount = false;
  isExportingAll = false;

  // Excel Import Modal State
  showImportModal = false;
  importFileName = '';
  importRows: Partial<Candidate>[] = [];
  importParseError = '';
  isImporting = false;
  importResult: { importedCount: number; skippedCount: number; errors: string[] } | null = null;

  get allStatuses(): string[] {
    return this.masterList.statuses();
  }

  get allRoles(): string[] {
    return this.masterList.positions();
  }

  get allSources(): string[] {
    return this.masterList.sources();
  }

  get activeFilterCount(): number {
    let count = 0;
    if (this.selectedRole !== 'ALL') count++;
    if (this.selectedSource !== 'ALL') count++;
    if (this.selectedAddedBy !== 'ALL') count++;
    if (!this.isViewingCurrentMonth && (this.startDate || this.endDate)) count++;
    return count;
  }

  toggleFilters(): void {
    if (!this.showFilters) {
      this.draftStartDate = this.startDate;
      this.draftEndDate = this.endDate;
      this.draftRole = this.selectedRole;
      this.draftSource = this.selectedSource;
      this.draftAddedBy = this.selectedAddedBy;
    }
    this.showFilters = !this.showFilters;
  }

  applyFilters(): void {
    if (this.draftStartDate !== this.startDate || this.draftEndDate !== this.endDate) {
      this.activeMonthLabel = '';
      this.isViewingCurrentMonth = false;
    }
    this.startDate = this.draftStartDate;
    this.endDate = this.draftEndDate;
    this.selectedRole = this.draftRole;
    this.selectedSource = this.draftSource;
    this.selectedAddedBy = this.draftAddedBy;
    this.currentPage = 1;
    this.showFilters = false;
    this.loadCandidates();
    this.loadStats();
  }

  clearAllFilters(): void {
    this.selectedRole = 'ALL';
    this.draftRole = 'ALL';
    this.selectedSource = 'ALL';
    this.draftSource = 'ALL';
    this.selectedAddedBy = 'ALL';
    this.draftAddedBy = 'ALL';
    this.startDate = '';
    this.endDate = '';
    this.draftStartDate = '';
    this.draftEndDate = '';
    this.activeMonthLabel = '';
    this.isViewingCurrentMonth = false;
    this.currentPage = 1;
    this.showFilters = false;
    this.loadCandidates();
    this.loadStats();
  }

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      const monthParam = params['month'];
      if (monthParam) {
        this.applyMonth(monthParam);
      } else {
        this.applyToday();
      }
      this.currentPage = 1;
      this.selectedStatus = 'ALL';
      this.loadCandidates();
      this.loadStats();
    });
    this.loadInterviews();
    if (this.auth.isAdmin()) {
      this.employeeService.getEmployees().subscribe({
        next: (res) => {
          this.employees = res.data || [];
          this.cdr.markForCheck();
        },
        error: () => {}
      });
    }
  }

  private getCurrentMonthKey(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  private applyToday(): void {
    const now = new Date();
    const year = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const todayStr = `${year}-${mm}-${dd}`;

    this.activeMonthKey = `${year}-${mm}`;
    this.startDate = todayStr;
    this.endDate = todayStr;
    this.activeMonthLabel = `Today (${dd}/${mm}/${year})`;
    this.isViewingCurrentMonth = true;
  }

  private applyMonth(monthKey: string): void {
    const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
    const now = new Date();
    const year = match ? parseInt(match[1], 10) : now.getFullYear();
    const month = match ? parseInt(match[2], 10) : now.getMonth() + 1;
    const validMonth = month >= 1 && month <= 12 ? month : now.getMonth() + 1;

    const mm = String(validMonth).padStart(2, '0');
    const lastDay = new Date(year, validMonth, 0).getDate();
    const dd = String(lastDay).padStart(2, '0');

    this.activeMonthKey = `${year}-${mm}`;
    this.startDate = `${year}-${mm}-01`;
    this.endDate = `${year}-${mm}-${dd}`;
    this.activeMonthLabel = `${this.monthNames[validMonth - 1]} File (01/${mm}/${year} - ${dd}/${mm}/${year})`;
    this.isViewingCurrentMonth = false;
  }

  goToCurrentMonth(): void {
    if (this.route.snapshot.queryParams['month']) {
      this.router.navigate(['/candidates']);
    } else {
      this.applyToday();
      this.currentPage = 1;
      this.loadCandidates();
      this.loadStats();
    }
  }

  loadCandidates(): void {
    this.isLoading = true;
    this.cdr.markForCheck();
    this.candidateService.getCandidates({
      page: this.currentPage,
      limit: this.pageSize,
      search: this.searchQuery,
      status: this.selectedStatus === 'ALL' ? undefined : this.selectedStatus,
      jobPosition: this.selectedRole === 'ALL' ? undefined : this.selectedRole,
      source: this.selectedSource === 'ALL' ? undefined : this.selectedSource,
      createdById: this.selectedAddedBy === 'ALL' ? undefined : this.selectedAddedBy,
      sort: this.selectedSort,
      startDate: this.startDate || undefined,
      endDate: this.endDate || undefined
    }).subscribe({
      next: (res) => {
        this.isLoading = false;
        this.candidates = res.data || [];
        this.currentPage = res.currentPage;
        this.totalPages = res.totalPages;
        this.totalCandidates = res.totalCandidates;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoading = false;
        this.cdr.markForCheck();
        this.toast.error('Unable to fetch candidates from server. Ensure backend is running.');
      }
    });
  }

  loadStats(): void {
    this.candidateService.getStats(
      this.startDate || undefined,
      this.endDate || undefined,
      this.selectedRole === 'ALL' ? undefined : this.selectedRole,
      this.selectedSource === 'ALL' ? undefined : this.selectedSource,
      this.selectedAddedBy === 'ALL' ? undefined : this.selectedAddedBy
    ).subscribe({
      next: (res) => {
        if (res.data) {
          this.stats = res.data;
          this.cdr.markForCheck();
        }
      },
      error: () => {}
    });
  }

  loadInterviews(): void {
    this.interviewService.getInterviews().subscribe({
      next: (res) => {
        this.interviews = res.data || [];
        this.cdr.markForCheck();
      },
      error: () => {}
    });
  }

  getCandidateInterview(candidateId?: number): Interview | undefined {
    if (!candidateId) return undefined;
    return this.interviews.find(inv => inv.candidateId === candidateId && inv.status === 'Scheduled');
  }

  onSearchSubmit(): void {
    this.currentPage = 1;
    this.loadCandidates();
  }

  clearSearch(): void {
    this.searchQuery = '';
    this.currentPage = 1;
    this.loadCandidates();
  }

  filterByStatus(status: CandidateStatus | 'ALL'): void {
    this.selectedStatus = status;
    this.currentPage = 1;
    this.loadCandidates();
  }

  onRoleChange(): void {
    this.currentPage = 1;
    this.loadCandidates();
    this.loadStats();
  }

  onSortChange(): void {
    this.currentPage = 1;
    this.loadCandidates();
  }

  onDateRangeChange(): void {
    this.activeMonthLabel = '';
    this.isViewingCurrentMonth = false;
    this.currentPage = 1;
    this.loadCandidates();
    this.loadStats();
  }

  clearDateRange(): void {
    this.startDate = '';
    this.endDate = '';
    this.activeMonthLabel = '';
    this.isViewingCurrentMonth = false;
    this.currentPage = 1;
    this.loadCandidates();
    this.loadStats();
  }

  toggleDateSort(): void {
    if (this.selectedSort === 'newest') {
      this.selectedSort = 'oldest';
    } else {
      this.selectedSort = 'newest';
    }
    this.onSortChange();
  }

  toggleFavourite(candidate: Candidate, event: Event): void {
    event.stopPropagation();
    if (!this.auth.can('candidates', 'edit')) {
      this.toast.warning('You do not have permission to edit candidates.');
      return;
    }
    if (!candidate.id) return;

    const nextValue = !candidate.isFavourite;
    candidate.isFavourite = nextValue;
    this.cdr.markForCheck();

    this.candidateService.updateCandidate(candidate.id, { isFavourite: nextValue }).subscribe({
      next: () => {
        if (nextValue) {
          this.toast.success(`Added ${candidate.fullName} to Favourite Candidates.`);
        } else {
          this.toast.info(`Removed ${candidate.fullName} from Favourite Candidates.`);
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

  onPageSizeChange(): void {
    this.pageSize = Number(this.pageSize);
    this.currentPage = 1;
    this.loadCandidates();
  }

  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages && page !== this.currentPage) {
      this.currentPage = page;
      this.loadCandidates();
    }
  }

  get pagesArray(): number[] {
    const pages: number[] = [];
    const maxVisible = 5;
    let start = Math.max(1, this.currentPage - 2);
    let end = Math.min(this.totalPages, start + maxVisible - 1);
    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1);
    }
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  }

  // Quick inline status changer
  updateCandidateStatus(candidate: Candidate, newStatus: CandidateStatus): void {
    if (candidate.status === newStatus || !candidate.id) return;

    const oldStatus = candidate.status;
    candidate.status = newStatus;

    this.candidateService.updateCandidate(candidate.id, { status: newStatus }).subscribe({
      next: (res) => {
        this.toast.success(`Updated ${candidate.fullName} to ${newStatus}`);
        this.loadCandidates();
        this.loadStats();
        if (newStatus === 'Interview') {
          this.openScheduleModal(res.data || candidate);
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        candidate.status = oldStatus;
        this.cdr.markForCheck();
        this.toast.error(err.error?.message || 'Failed to update status');
      }
    });
  }

  // Interview modal handlers
  openScheduleModal(candidate: Candidate, event?: MouseEvent): void {
    if (event) event.stopPropagation();
    this.interviewCandidate = candidate;
    this.showScheduleModal = true;
    this.cdr.markForCheck();
  }

  onInterviewScheduled(interview: any): void {
    const scheduledCandidate = this.interviewCandidate || (interview?.candidateId ? this.candidates.find(c => c.id === interview.candidateId) : null);
    this.showScheduleModal = false;
    this.interviewCandidate = null;
    this.latestScheduledInterview = interview;
    
    this.loadCandidates();
    this.loadStats();
    this.loadInterviews();

    // Automatically open Send Email modal with candidate & scheduled interview details
    if (scheduledCandidate) {
      this.emailCandidate = scheduledCandidate;
      this.showEmailModal = true;
    }
    
    this.cdr.markForCheck();
  }

  openCalendarModal(interview?: Interview): void {
    this.latestScheduledInterview = interview || this.interviews[0] || null;
    this.showCalendarModal = true;
    this.cdr.markForCheck();
  }

  // Email modal triggers
  openEmailModal(candidate: Candidate, event?: MouseEvent): void {
    if (event) event.stopPropagation();
    this.emailCandidate = candidate;
    this.showEmailModal = true;
    this.cdr.markForCheck();
  }

  // Form Modal triggers (Add & Edit)
  openAddModal(): void {
    if (!this.auth.can('candidates', 'add')) {
      this.toast.warning('You do not have permission to add candidates.');
      return;
    }
    this.formCandidate = null;
    this.showFormModal = true;
    this.cdr.markForCheck();
  }

  openEditModal(candidate: Candidate, event?: MouseEvent): void {
    if (event) event.stopPropagation();
    if (!this.auth.can('candidates', 'edit')) {
      this.openDetailModal(candidate);
      return;
    }
    this.formCandidate = { ...candidate };
    this.showFormModal = true;
    this.showDetailModal = false;
    this.cdr.markForCheck();
  }

  onFormSaved(savedCandidate: Candidate): void {
    this.showFormModal = false;
    this.loadCandidates();
    this.loadStats();
    this.cdr.markForCheck();
  }

  // Detail Modal triggers
  openDetailModal(candidate: Candidate): void {
    this.detailCandidate = { ...candidate };
    this.showDetailModal = true;
    this.cdr.markForCheck();
  }

  onDetailUpdated(updatedCandidate: Candidate): void {
    const idx = this.candidates.findIndex(c => c.id === updatedCandidate.id);
    if (idx !== -1) {
      this.candidates[idx] = updatedCandidate;
    }
    this.loadCandidates();
    this.loadStats();
    this.cdr.markForCheck();
  }

  // Delete triggers
  confirmDelete(candidate: Candidate, event?: MouseEvent): void {
    if (event) event.stopPropagation();
    if (!this.auth.can('candidates', 'edit')) {
      this.toast.warning('You do not have permission to delete candidates.');
      return;
    }
    this.candidateToDelete = candidate;
    this.showDeleteModal = true;
    this.cdr.markForCheck();
  }

  executeDelete(): void {
    if (!this.candidateToDelete?.id) return;
    this.isDeleting = true;
    this.cdr.markForCheck();

    this.candidateService.deleteCandidate(this.candidateToDelete.id).subscribe({
      next: () => {
        this.isDeleting = false;
        this.toast.success(`Candidate ${this.candidateToDelete?.fullName} deleted.`);
        this.showDeleteModal = false;
        this.showDetailModal = false;
        this.candidateToDelete = null;
        this.loadCandidates();
        this.loadStats();
        this.loadInterviews();
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isDeleting = false;
        this.cdr.markForCheck();
        this.toast.error(err.error?.message || 'Failed to delete candidate');
      }
    });
  }

  getInitials(name: string): string {
    if (!name) return 'C';
    const parts = name.trim().split(' ');
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }

  parseSkills(skillsStr: string): string[] {
    if (!skillsStr) return [];
    return skillsStr.split(',').map(s => s.trim()).filter(Boolean);
  }

  // Same filters/sort as the on-screen list, but all pages (no pagination)
  private getExportParams() {
    return {
      limit: 1000,
      search: this.searchQuery,
      status: this.selectedStatus === 'ALL' ? undefined : this.selectedStatus,
      jobPosition: this.selectedRole === 'ALL' ? undefined : this.selectedRole,
      source: this.selectedSource === 'ALL' ? undefined : this.selectedSource,
      createdById: this.selectedAddedBy === 'ALL' ? undefined : this.selectedAddedBy,
      sort: this.selectedSort,
      startDate: this.startDate || undefined,
      endDate: this.endDate || undefined
    };
  }

  // Copy plain-text candidate list to clipboard
  copyCandidatesText(): void {
    this.isCopying = true;
    this.showExportDropdown = false;
    this.cdr.markForCheck();

    this.candidateService.getCandidates(this.getExportParams()).subscribe({
      next: (res) => {
        this.isCopying = false;
        this.cdr.markForCheck();
        const list = res.data || [];
        if (list.length === 0) {
          this.toast.info('No candidate records available to copy.');
          return;
        }

        const d = new Date();
        const formattedDate = `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
        const sheetLabel = this.activeMonthLabel || 'All Time';
        const lines: string[] = [
          `Candidates List (${sheetLabel}) - Date: ${formattedDate}`,
          `Total Candidates: ${list.length}`,
          ''
        ];

        list.forEach((c, i) => {
          const inv = this.getCandidateInterview(c.id);
          const parts: string[] = [
            `${i + 1}. ${c.fullName || 'N/A'}`,
            c.age ? `Age: ${c.age}` : '',
            c.jobPosition ? `Role: ${c.jobPosition}` : '',
            c.source ? `Source: ${c.source}` : '',
            c.phone ? `Phone: ${c.phone}` : '',
            c.location ? `Location: ${c.location}` : '',
            c.expectedSalary ? `Expected Salary: ${c.expectedSalary}` : '',
            c.email ? `Email: ${c.email}` : '',
            c.experience !== undefined && c.experience !== null ? `Exp: ${c.experience} yrs` : '',
            c.status ? `Status: ${c.status}` : '',
            inv ? `Interview: ${inv.interviewDate} at ${inv.interviewTime}` : '',
            c.remarks ? `Remarks: ${c.remarks}` : ''
          ].filter(Boolean);
          lines.push(parts.join(' | '));
        });

        const text = lines.join('\n');
        const onSuccess = () => {
          this.isCopied = true;
          this.cdr.markForCheck();
          this.toast.success(`Copied ${list.length} candidate${list.length === 1 ? '' : 's'} to clipboard!`);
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
        this.toast.error('Failed to copy candidate records.');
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
      this.toast.error('Failed to copy candidate records.');
    } finally {
      document.body.removeChild(textarea);
    }
  }

  // Export All Modal handlers (fetches all candidates in From/To range, no pagination)
  private getTodayDateStr(): string {
    const now = new Date();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${mm}-${dd}`;
  }

  openExportAllModal(): void {
    this.showExportDropdown = false;
    this.showExportAllModal = true;
    const today = this.getTodayDateStr();
    this.exportAllToDate = today;
    this.exportAllFromDate = this.exportAllEarliestDate || '';
    this.isLoadingExportAllCount = true;
    this.exportAllCount = null;
    this.cdr.markForCheck();

    this.candidateService.getDateRange().subscribe({
      next: (res) => {
        if (res.data) {
          this.exportAllEarliestDate = res.data.earliestDate || '';
          this.exportAllFromDate = res.data.earliestDate || '';
          this.exportAllToDate = today;
          this.exportAllTotalAllTime = res.data.total;
          this.exportAllCount = res.data.total;
        }
        this.isLoadingExportAllCount = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoadingExportAllCount = false;
        this.cdr.markForCheck();
      }
    });
  }

  closeExportAllModal(): void {
    if (this.isExportingAll) return;
    this.showExportAllModal = false;
    this.cdr.markForCheck();
  }

  onExportAllDateChange(): void {
    if (this.exportAllFromDate && this.exportAllToDate && this.exportAllFromDate > this.exportAllToDate) {
      this.exportAllCount = 0;
      this.cdr.markForCheck();
      return;
    }
    this.isLoadingExportAllCount = true;
    this.cdr.markForCheck();
    this.candidateService.getStats(
      this.exportAllFromDate || undefined,
      this.exportAllToDate || undefined
    ).subscribe({
      next: (res) => {
        this.exportAllCount = res.data?.total ?? 0;
        this.isLoadingExportAllCount = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoadingExportAllCount = false;
        this.cdr.markForCheck();
      }
    });
  }

  resetExportAllDates(): void {
    this.exportAllFromDate = this.exportAllEarliestDate || '';
    this.exportAllToDate = this.getTodayDateStr();
    this.onExportAllDateChange();
  }

  runExportAll(format: 'excel' | 'pdf'): void {
    if (this.exportAllFromDate && this.exportAllToDate && this.exportAllFromDate > this.exportAllToDate) {
      this.toast.error('"From" date cannot be after "To" date.');
      return;
    }

    this.isExportingAll = true;
    this.cdr.markForCheck();

    this.candidateService.exportCandidates({
      startDate: this.exportAllFromDate || undefined,
      endDate: this.exportAllToDate || undefined,
      sort: 'newest'
    }).subscribe({
      next: (res) => {
        this.isExportingAll = false;
        const list = res.data || [];
        if (list.length === 0) {
          this.toast.info('No candidates found in the selected date range.');
          this.cdr.markForCheck();
          return;
        }
        const rangeLabel = this.exportAllFromDate || this.exportAllToDate
          ? `${this.exportAllFromDate || 'Start'}_to_${this.exportAllToDate || 'Today'}`
          : 'All_Time';
        const displayRange = this.exportAllFromDate || this.exportAllToDate
          ? `${this.exportAllFromDate || 'Beginning'} to ${this.exportAllToDate || 'Today'}`
          : 'All Time';

        if (format === 'excel') {
          this.downloadCandidatesCsv(list, `Sathlokhar_All_Candidates_${rangeLabel}.csv`);
        } else {
          this.openCandidatesPdf(list, `All Candidates (${displayRange})`);
        }
        this.showExportAllModal = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isExportingAll = false;
        this.cdr.markForCheck();
        this.toast.error('Failed to export candidates. Please try again.');
      }
    });
  }

  // Export to Excel (CSV with UTF-8 BOM)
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
          this.toast.info('No candidate records available to export.');
          return;
        }
        this.downloadCandidatesCsv(list, `Sathlokhar_Candidates_${new Date().toISOString().slice(0, 10)}.csv`);
      },
      error: () => {
        this.isExporting = false;
        this.cdr.markForCheck();
        this.toast.error('Failed to export candidate records to Excel.');
      }
    });
  }

  private downloadCandidatesCsv(list: Candidate[], filename: string): void {
    const headers = [
      'ID',
      'Candidate Name',
      'Age',
      'Role',
      'Source',
      'Email',
      'Phone',
      'Location',
      'Expected Salary',
      'Experience (Years)',
      'Qualification',
      'Skills',
      'Pipeline Status',
      'Interview Schedule',
      'Has Resume',
      'Recruiter Remarks',
      'Added By',
      'Created Date'
    ];

    const rows = list.map(c => {
      const inv = this.getCandidateInterview(c.id);
      const schedStr = inv ? `${inv.interviewDate} at ${inv.interviewTime}` : 'None';
      const hasResume = (c.hasResume ?? Boolean(c.resumeData)) ? 'Yes' : 'No';

      return [
        c.id || '',
        `"${(c.fullName || '').replace(/"/g, '""')}"`,
        c.age ?? '',
        `"${(c.jobPosition || '').replace(/"/g, '""')}"`,
        `"${(c.source || '').replace(/"/g, '""')}"`,
        `"${(c.email || '').replace(/"/g, '""')}"`,
        `"${(c.phone || '').replace(/"/g, '""')}"`,
        `"${(c.location || '').replace(/"/g, '""')}"`,
        `"${(c.expectedSalary || '').replace(/"/g, '""')}"`,
        c.experience ?? 0,
        `"${(c.qualification || '').replace(/"/g, '""')}"`,
        `"${(c.skills || '').replace(/"/g, '""')}"`,
        `"${(c.status || '').replace(/"/g, '""')}"`,
        `"${schedStr.replace(/"/g, '""')}"`,
        `"${hasResume}"`,
        `"${(c.remarks || '').replace(/"/g, '""')}"`,
        `"${(c.createdByName || '').replace(/"/g, '""')}"`,
        `"${c.createdAt ? new Date(c.createdAt).toLocaleDateString() : ''}"`
      ];
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    this.toast.success(`Successfully exported ${list.length} candidate records to Excel!`);
  }

  // Export to PDF Document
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
          this.toast.info('No candidate records available to export.');
          return;
        }
        this.openCandidatesPdf(list, this.activeMonthLabel || 'Filtered Candidates');
      },
      error: () => {
        this.isExporting = false;
        this.cdr.markForCheck();
        this.toast.error('Failed to generate PDF document.');
      }
    });
  }

  private openCandidatesPdf(list: Candidate[], reportScope: string): void {
    const win = window.open('', '_blank');
    if (!win) {
      this.toast.error('Popup blocked. Please allow popups to view and save the PDF report.');
      return;
    }

    const rowsHtml = list.map((c, idx) => {
      const inv = this.getCandidateInterview(c.id);
      const sched = inv ? `📅 ${inv.interviewDate} at ${inv.interviewTime}` : '—';
      const hasResume = c.hasResume ?? Boolean(c.resumeData);
      const resumeBadge = hasResume ? '<span style="color:#16a34a; font-weight:700;">✓ Uploaded</span>' : '<span style="color:#94a3b8;">None</span>';
      const createdStr = c.createdAt ? new Date(c.createdAt).toLocaleDateString() : '—';
      return `
        <tr>
          <td style="text-align: center; color: #64748b;">${idx + 1}</td>
          <td><strong>${c.fullName}</strong>${c.age ? `<br><span style="color:#64748b; font-size:11px;">Age: ${c.age}</span>` : ''}</td>
          <td>${c.jobPosition}</td>
          <td>${c.source || '—'}</td>
          <td>${c.email || '—'}<br><span style="color:#64748b; font-size:11px;">${c.phone}</span></td>
          <td style="text-align: center;">${c.experience} yr(s)</td>
          <td>${c.qualification || '—'}</td>
          <td style="font-size: 11px; max-width: 180px;">${c.skills || '—'}</td>
          <td><span class="badge status-${(c.status || '').toLowerCase()}">${c.status}</span></td>
          <td style="font-size: 11px;">${sched}</td>
          <td style="font-size: 11px;">${c.createdByName || '—'}</td>
          <td style="font-size: 11px;">${createdStr}</td>
          <td style="text-align: center; font-size: 11px;">${resumeBadge}</td>
        </tr>
      `;
    }).join('');

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Sathlokhar Synergys E&amp;C Global Limited - ${reportScope}</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; padding: 30px; color: #1e293b; background: #ffffff; }
          .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #4f46e5; padding-bottom: 15px; margin-bottom: 20px; }
          .brand-title { font-size: 22px; font-weight: 800; color: #4f46e5; }
          .brand-sub { font-size: 13px; color: #64748b; margin-top: 2px; }
          .meta-box { text-align: right; font-size: 12px; color: #64748b; line-height: 1.5; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 10px; }
          th { background: #f1f5f9; padding: 8px 10px; text-align: left; font-weight: 700; border-bottom: 2px solid #cbd5e1; font-size: 11px; text-transform: uppercase; color: #475569; }
          td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
          tr:nth-child(even) { background-color: #fafbfc; }
          .badge { display: inline-block; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: 700; }
          .status-applied { background: #dbeafe; color: #1e40af; border: 1px solid #bfdbfe; }
          .status-screening { background: #fef3c7; color: #92400e; border: 1px solid #fde68a; }
          .status-interview { background: #ede9fe; color: #5b21b6; border: 1px solid #ddd6fe; }
          .status-selected { background: #dcfce7; color: #166534; border: 1px solid #bbf7d0; }
          .status-rejected { background: #fee2e2; color: #991b1b; border: 1px solid #fecaca; }
          .print-btn-bar { margin-bottom: 20px; display: flex; justify-content: flex-end; }
          .btn-print { background: #4f46e5; color: white; border: none; padding: 8px 16px; border-radius: 6px; font-weight: 700; cursor: pointer; }
          @media print {
            .print-btn-bar { display: none !important; }
            body { padding: 0; }
          }
        </style>
      </head>
      <body>
        <div class="print-btn-bar">
          <button class="btn-print" onclick="window.print()">🖨️ Print or Save as PDF</button>
        </div>
        <div class="header">
          <div>
            <div class="brand-title">Sathlokhar Synergys E&amp;C Global Limited</div>
            <div class="brand-sub">${reportScope}</div>
          </div>
          <div class="meta-box">
            <div><strong>Export Date:</strong> ${new Date().toLocaleString()}</div>
            <div><strong>Total Candidates:</strong> ${list.length}</div>
          </div>
        </div>
        <table>
          <thead>
            <tr>
              <th style="width: 30px;">#</th>
              <th>Candidate Name</th>
              <th>Role</th>
              <th>Source</th>
              <th>Contact Details</th>
              <th style="text-align: center;">Exp</th>
              <th>Qualification</th>
              <th>Key Skills</th>
              <th>Pipeline Status</th>
              <th>Interview Schedule</th>
              <th>Added By</th>
              <th>Created Date</th>
              <th style="text-align: center;">Resume</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </body>
      </html>
    `;

    win.document.open();
    win.document.write(html);
    win.document.close();
    this.toast.success(`PDF generated for ${list.length} candidates! Click Print to save as PDF.`);
  }

  // Excel / CSV Bulk Import
  openImportModal(): void {
    if (!this.auth.can('candidates', 'add')) {
      this.toast.warning('You do not have permission to import candidates.');
      return;
    }
    this.showExportDropdown = false;
    this.showImportModal = true;
    this.importFileName = '';
    this.importRows = [];
    this.importParseError = '';
    this.importResult = null;
    this.isImporting = false;
    this.cdr.markForCheck();
  }

  closeImportModal(): void {
    if (this.isImporting) return;
    this.showImportModal = false;
    this.cdr.markForCheck();
  }

  downloadImportTemplate(): void {
    downloadCsvTemplate(
      ['Candidate Name', 'Role', 'Source', 'Email', 'Phone', 'Location', 'Expected Salary', 'Experience', 'Qualification', 'Skills', 'Status', 'Remarks'],
      ['Karthik R', 'Electrician', 'Naukri', 'karthik@example.com', '9876501234', 'Chennai', '22,000 / month', '3', 'ITI', 'Technician, House Wiring', 'Applied', 'Good experience'],
      'Sathlokhar_Candidates_Import_Template.csv'
    );
  }

  async onImportFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    this.importFileName = file.name;
    this.importParseError = '';
    this.importResult = null;
    this.importRows = [];
    this.cdr.markForCheck();

    try {
      const matrix = await parseSpreadsheetFile(file);
      if (matrix.length < 2) {
        this.importParseError = 'The file appears empty or only contains a header row.';
        this.cdr.markForCheck();
        return;
      }

      const headers = matrix[0].map(normalizeHeader);
      const findCol = (aliases: string[], fallbackIdx: number): number => {
        for (const a of aliases) {
          const idx = headers.indexOf(a);
          if (idx !== -1) return idx;
        }
        return fallbackIdx;
      };

      const hasHeader = headers.some(h => ['candidatename', 'fullname', 'name', 'phone', 'phoneno', 'role', 'jobposition'].includes(h));
      const dataRows = hasHeader ? matrix.slice(1) : matrix;

      const colName = hasHeader ? findCol(['candidatename', 'fullname', 'name', 'candidate'], 0) : 0;
      const colRole = hasHeader ? findCol(['role', 'jobposition', 'position', 'targetrole'], 1) : 1;
      const colSource = hasHeader ? findCol(['source', 'portal', 'jobportal'], 2) : 2;
      const colEmail = hasHeader ? findCol(['email', 'emailid', 'emailaddress', 'mail'], 3) : 3;
      const colPhone = hasHeader ? findCol(['phone', 'phoneno', 'phonenumber', 'mobile', 'contact'], 4) : 4;
      const colLoc = hasHeader ? findCol(['location', 'city', 'address'], 5) : 5;
      const colSal = hasHeader ? findCol(['expectedsalary', 'salary', 'ctc'], 6) : 6;
      const colExp = hasHeader ? findCol(['experienceyears', 'experience', 'exp'], 7) : 7;
      const colQual = hasHeader ? findCol(['qualification', 'education', 'degree'], 8) : 8;
      const colSkills = hasHeader ? findCol(['skills', 'keyskills', 'skill'], 9) : 9;
      const colStatus = hasHeader ? findCol(['pipelinestatus', 'status', 'stage'], 10) : 10;
      const colRemarks = hasHeader ? findCol(['recruiterremarks', 'remarks', 'notes'], 11) : 11;
      const colDate = hasHeader ? findCol(['createddate', 'date', 'createdat'], -1) : -1;
      const colAge = hasHeader ? findCol(['age', 'candidateage'], -1) : -1;

      const get = (r: string[], idx: number) => (idx >= 0 && idx < r.length ? (r[idx] || '').trim() : '');

      this.importRows = dataRows.map(r => {
        const expRaw = get(r, colExp).replace(/[^0-9.]/g, '');
        const expNum = expRaw ? Math.round(Number(expRaw)) : 0;
        const ageRaw = colAge !== -1 ? get(r, colAge).replace(/[^0-9]/g, '') : '';
        const ageNum = ageRaw ? parseInt(ageRaw, 10) : NaN;
        const parsedDate = colDate !== -1 ? parseExcelDate(get(r, colDate)) : '';
        return {
          fullName: get(r, colName),
          age: !isNaN(ageNum) && ageNum >= 10 && ageNum <= 120 ? ageNum : null,
          jobPosition: get(r, colRole) || 'General',
          source: get(r, colSource) || null,
          email: get(r, colEmail) || null,
          phone: get(r, colPhone),
          location: get(r, colLoc) || null,
          expectedSalary: get(r, colSal) || null,
          experience: isNaN(expNum) ? 0 : expNum,
          qualification: get(r, colQual) || null,
          skills: get(r, colSkills) || 'Not specified',
          status: get(r, colStatus) || 'Applied',
          remarks: get(r, colRemarks) || null,
          ...(parsedDate ? { createdAt: `${parsedDate}T12:00:00` } : {})
        };
      });

      if (this.importRows.length === 0) {
        this.importParseError = 'No data rows found to import.';
      }
    } catch (err: unknown) {
      this.importParseError = err instanceof Error ? err.message : 'Failed to parse file.';
    }
    this.cdr.markForCheck();
  }

  runImport(): void {
    if (this.importRows.length === 0 || this.isImporting) return;
    this.isImporting = true;
    this.cdr.markForCheck();

    this.candidateService.bulkImportCandidates(this.importRows).subscribe({
      next: (res) => {
        this.isImporting = false;
        this.importResult = {
          importedCount: res.importedCount,
          skippedCount: res.skippedCount,
          errors: res.errors || []
        };
        if (res.importedCount > 0) {
          this.toast.success(`Imported ${res.importedCount} ${res.importedCount === 1 ? 'candidate' : 'candidates'}!`);
          this.loadCandidates();
          this.loadStats();
        }
        if (res.skippedCount > 0) {
          this.toast.warning(`${res.skippedCount} row(s) were skipped. See details in the modal.`);
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isImporting = false;
        this.toast.error(err?.error?.message || 'Failed to import candidates.');
        this.cdr.markForCheck();
      }
    });
  }

  // Quick view resume from table
  viewCandidateResume(candidate: Candidate, event?: MouseEvent): void {
    if (event) event.stopPropagation();
    if (!candidate.resumeData) {
      this.toast.info(`No resume uploaded for ${candidate.fullName}.`);
      return;
    }
    const win = window.open();
    if (win) {
      win.document.write(`<iframe src="${candidate.resumeData}" frameborder="0" style="border:0; top:0px; left:0px; bottom:0px; right:0px; width:100%; height:100%;" allowfullscreen></iframe>`);
      win.document.title = candidate.resumeName || `${candidate.fullName} Resume`;
    }
  }
}
