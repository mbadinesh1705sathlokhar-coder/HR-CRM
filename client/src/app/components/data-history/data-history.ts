import { Component, OnInit, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { SidebarComponent } from '../sidebar/sidebar';
import { ToastContainerComponent } from '../toast-container/toast-container';
import { CandidateService } from '../../services/candidate.service';
import { ToastService } from '../../services/toast.service';
import { MonthlyHistoryItem } from '../../models/candidate.model';

export interface YearHistoryGroup {
  year: number;
  fileName: string;
  monthCount: number;
  total: number;
  applied: number;
  screening: number;
  interview: number;
  selected: number;
  rejected: number;
  months: MonthlyHistoryItem[];
}

@Component({
  selector: 'app-data-history',
  standalone: true,
  imports: [CommonModule, SidebarComponent, ToastContainerComponent],
  templateUrl: './data-history.html',
  styleUrls: ['./data-history.css']
})
export class DataHistoryComponent implements OnInit {
  private readonly candidateService = inject(CandidateService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);

  historyFiles: MonthlyHistoryItem[] = [];
  yearGroups: YearHistoryGroup[] = [];
  selectedYear: number | null = null;
  isLoading = false;

  readonly currentYear = new Date().getFullYear();
  readonly currentMonthKey = (() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  })();

  get activeYearGroup(): YearHistoryGroup | undefined {
    return this.yearGroups.find(y => y.year === this.selectedYear);
  }

  get activeMonths(): MonthlyHistoryItem[] {
    return this.activeYearGroup?.months || [];
  }

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      const yearParam = params['year'] ? parseInt(params['year'], 10) : null;
      this.selectedYear = yearParam && !isNaN(yearParam) ? yearParam : null;
      this.cdr.markForCheck();
    });
    this.loadHistory();
  }

  loadHistory(): void {
    this.isLoading = true;
    this.cdr.markForCheck();
    this.candidateService.getMonthlyHistory().subscribe({
      next: (res) => {
        this.isLoading = false;
        this.historyFiles = res.data || [];
        this.buildYearGroups();
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoading = false;
        this.cdr.markForCheck();
        this.toast.error('Unable to fetch monthly data history. Ensure backend is running.');
      }
    });
  }

  private buildYearGroups(): void {
    const map = new Map<number, YearHistoryGroup>();

    for (const item of this.historyFiles) {
      let group = map.get(item.year);
      if (!group) {
        group = {
          year: item.year,
          fileName: `${item.year} File`,
          monthCount: 0,
          total: 0,
          applied: 0,
          screening: 0,
          interview: 0,
          selected: 0,
          rejected: 0,
          months: []
        };
        map.set(item.year, group);
      }
      group.months.push(item);
      group.monthCount = group.months.length;
      group.total += item.total;
      group.applied += item.applied;
      group.screening += item.screening;
      group.interview += item.interview;
      group.selected += item.selected;
      group.rejected += item.rejected;
    }

    this.yearGroups = Array.from(map.values()).sort((a, b) => b.year - a.year);
  }

  openYearFile(group: YearHistoryGroup): void {
    this.router.navigate(['/data-history'], {
      queryParams: { year: group.year }
    });
  }

  backToYears(): void {
    this.router.navigate(['/data-history']);
  }

  openMonthFile(item: MonthlyHistoryItem): void {
    this.router.navigate(['/candidates'], {
      queryParams: { month: item.monthKey }
    });
  }

  isCurrentYear(year: number): boolean {
    return year === this.currentYear;
  }

  isCurrentMonth(item: MonthlyHistoryItem): boolean {
    return item.monthKey === this.currentMonthKey;
  }
}
