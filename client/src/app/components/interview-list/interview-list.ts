import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { SidebarComponent } from '../sidebar/sidebar';
import { ToastContainerComponent } from '../toast-container/toast-container';
import { Interview, InterviewPlatform, InterviewStatus } from '../../models/interview.model';
import { TodoItem } from '../../models/todo.model';
import { InterviewService } from '../../services/interview.service';
import { TodoService } from '../../services/todo.service';
import { ToastService } from '../../services/toast.service';
import { AuthService } from '../../services/auth.service';

export interface CalendarDay {
  date: Date;
  dateString: string; // 'YYYY-MM-DD'
  dayNumber: string;  // '02', '15', etc.
  dayName: string;    // 'Monday', 'Tuesday', etc.
  isToday: boolean;
}

@Component({
  selector: 'app-interview-list',
  standalone: true,
  imports: [CommonModule, FormsModule, SidebarComponent, ToastContainerComponent],
  templateUrl: './interview-list.html',
  styleUrl: './interview-list.css'
})
export class InterviewListComponent implements OnInit {
  private readonly interviewService = inject(InterviewService);
  readonly todoService = inject(TodoService);
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly cdr = inject(ChangeDetectorRef);

  activeTab: 'interview' | 'todo' = 'interview';

  interviews: Interview[] = [];
  isLoading = true;

  // Calendar State
  currentDate = new Date();
  viewMode: 'workWeek' | 'week' | 'day' | 'month' = 'workWeek';
  visibleDays: CalendarDay[] = [];
  readonly timeSlots: number[] = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
  readonly todoTimeSlots: number[] = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22];

  // Selected event popup
  selectedInterview: Interview | null = null;
  showEventModal = false;

  // Reschedule Modal
  showRescheduleModal = false;
  editingInterview: Interview | null = null;
  rescheduleDate = '';
  rescheduleTime = '';

  // Delete modal
  showDeleteModal = false;
  interviewToDelete: Interview | null = null;
  isDeleting = false;

  // Quick Schedule Modal from Calendar Slot
  showQuickScheduleModal = false;
  quickCandidateName = '';
  quickCandidateEmail = '';
  quickPosition = 'Developer';
  quickPlatform: InterviewPlatform = 'Microsoft Teams';
  quickDate = '';
  quickTime = '10:00';
  quickDuration = '45 mins';
  quickNotes = '';
  isSavingQuick = false;

  ngOnInit(): void {
    this.updateCalendarDays();
    this.loadInterviews();
    this.todoService.refreshTodos();
  }

  setActiveTab(tab: 'interview' | 'todo'): void {
    this.activeTab = tab;
    if (tab === 'todo') {
      this.todoService.refreshTodos();
    }
    this.cdr.markForCheck();
  }

  get activeTimeSlots(): number[] {
    return this.activeTab === 'todo' ? this.todoTimeSlots : this.timeSlots;
  }

  // Navigate to To-Do List (optionally pre-filling clicked calendar date & hour)
  goToTodoList(dateString?: string, hour?: number, event?: MouseEvent): void {
    if (event) event.stopPropagation();
    const queryParams: Record<string, string> = {};
    if (dateString) {
      queryParams['date'] = dateString;
    }
    if (hour !== undefined) {
      queryParams['time'] = `${String(hour).padStart(2, '0')}:00`;
    }
    this.router.navigate(['/todo-list'], { queryParams });
  }

  // To-Do items scheduled on a given day & hour (supports both Once and daily Loop alarms)
  getTodosForSlot(dateString: string, hour: number): TodoItem[] {
    const todayStr = this.formatDate(new Date());
    return this.todoService.todos().filter((t) => {
      if (!t.notifyTime && !t.notifyDate) return false;
      const tHour = this.parseHour(t.notifyTime || '09:00');
      if (tHour !== hour) return false;
      if (t.alarmMode === 'loop') {
        return !!t.notifyTime;
      }
      const targetDate = t.notifyDate || todayStr;
      return targetDate === dateString;
    });
  }

  // To-Do items scheduled on a given day (used in Month view)
  getTodosForDay(dateString: string): TodoItem[] {
    const todayStr = this.formatDate(new Date());
    return this.todoService.todos().filter((t) => {
      if (!t.notifyTime && !t.notifyDate) return false;
      if (t.alarmMode === 'loop') {
        return !!t.notifyTime;
      }
      const targetDate = t.notifyDate || todayStr;
      return targetDate === dateString;
    });
  }

  formatTodoTime(timeStr?: string | null): string {
    if (!timeStr) return '09:00 AM';
    const [hStr, mStr] = timeStr.split(':');
    const h = parseInt(hStr, 10);
    const m = mStr || '00';
    if (isNaN(h)) return timeStr;
    const suffix = h >= 12 ? 'PM' : 'AM';
    const hr12 = h % 12 === 0 ? 12 : h % 12;
    return `${hr12}:${m} ${suffix}`;
  }

  loadInterviews(): void {
    this.isLoading = true;
    this.cdr.markForCheck();

    this.interviewService.getInterviews().subscribe({
      next: (res) => {
        this.interviews = res.data || [];
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoading = false;
        this.toast.error('Failed to load interview schedules.');
        this.cdr.markForCheck();
      }
    });
  }

  // Calendar Navigation
  goToToday(): void {
    this.currentDate = new Date();
    this.updateCalendarDays();
  }

  navigatePrev(): void {
    const d = new Date(this.currentDate);
    if (this.viewMode === 'workWeek' || this.viewMode === 'week') {
      d.setDate(d.getDate() - 7);
    } else if (this.viewMode === 'day') {
      d.setDate(d.getDate() - 1);
    } else if (this.viewMode === 'month') {
      d.setMonth(d.getMonth() - 1);
    }
    this.currentDate = d;
    this.updateCalendarDays();
  }

  navigateNext(): void {
    const d = new Date(this.currentDate);
    if (this.viewMode === 'workWeek' || this.viewMode === 'week') {
      d.setDate(d.getDate() + 7);
    } else if (this.viewMode === 'day') {
      d.setDate(d.getDate() + 1);
    } else if (this.viewMode === 'month') {
      d.setMonth(d.getMonth() + 1);
    }
    this.currentDate = d;
    this.updateCalendarDays();
  }

  setViewMode(mode: 'workWeek' | 'week' | 'day' | 'month'): void {
    this.viewMode = mode;
    this.updateCalendarDays();
  }

  get monthYearTitle(): string {
    return this.currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }

  updateCalendarDays(): void {
    const todayStr = this.formatDate(new Date());
    const days: CalendarDay[] = [];

    if (this.viewMode === 'workWeek') {
      // Monday to Friday
      const dayOfWeek = this.currentDate.getDay(); // 0 is Sun, 1 is Mon...
      const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const monday = new Date(this.currentDate);
      monday.setDate(this.currentDate.getDate() + diffToMon);

      for (let i = 0; i < 5; i++) {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        days.push(this.createCalendarDay(d, todayStr));
      }
    } else if (this.viewMode === 'week') {
      // Sunday to Saturday
      const dayOfWeek = this.currentDate.getDay();
      const sunday = new Date(this.currentDate);
      sunday.setDate(this.currentDate.getDate() - dayOfWeek);

      for (let i = 0; i < 7; i++) {
        const d = new Date(sunday);
        d.setDate(sunday.getDate() + i);
        days.push(this.createCalendarDay(d, todayStr));
      }
    } else if (this.viewMode === 'day') {
      days.push(this.createCalendarDay(this.currentDate, todayStr));
    } else if (this.viewMode === 'month') {
      // 35 or 42 days grid for full month view
      const year = this.currentDate.getFullYear();
      const month = this.currentDate.getMonth();
      const firstDayOfMonth = new Date(year, month, 1);
      const startDay = firstDayOfMonth.getDay(); // 0 Sun.. 6 Sat
      const startDate = new Date(firstDayOfMonth);
      startDate.setDate(firstDayOfMonth.getDate() - startDay);

      for (let i = 0; i < 35; i++) {
        const d = new Date(startDate);
        d.setDate(startDate.getDate() + i);
        days.push(this.createCalendarDay(d, todayStr));
      }
    }

    this.visibleDays = days;
    this.cdr.markForCheck();
  }

  private createCalendarDay(date: Date, todayStr: string): CalendarDay {
    const dateStr = this.formatDate(date);
    return {
      date,
      dateString: dateStr,
      dayNumber: String(date.getDate()).padStart(2, '0'),
      dayName: date.toLocaleDateString('en-US', { weekday: 'long' }),
      isToday: dateStr === todayStr
    };
  }

  private formatDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  // Get interviews for a specific day and hour slot
  getInterviewsForSlot(dateString: string, hour: number): Interview[] {
    return this.interviews.filter(inv => {
      if (inv.interviewDate !== dateString) return false;
      const invHour = this.parseHour(inv.interviewTime);
      return invHour === hour;
    });
  }

  // Get all interviews for a specific day (used in month view)
  getInterviewsForDay(dateString: string): Interview[] {
    return this.interviews.filter(inv => inv.interviewDate === dateString);
  }

  private parseHour(timeStr: string): number {
    if (!timeStr) return 9;
    const parts = timeStr.split(':');
    return parseInt(parts[0], 10);
  }

  formatHourDisplay(hour: number): string {
    if (hour === 0) return '12 AM';
    if (hour < 12) return `${hour} AM`;
    if (hour === 12) return '12 PM';
    return `${hour - 12} PM`;
  }

  // Navigate to Interested Candidates to send email & allocate interview
  goToInterestedCandidates(): void {
    this.router.navigate(['/interested-candidates']);
  }

  // Slot interaction
  onSlotClick(day: CalendarDay, hour: number): void {
    if (this.activeTab === 'todo') {
      this.goToTodoList(day.dateString, hour);
      return;
    }
    this.goToInterestedCandidates();
  }

  saveQuickSchedule(): void {
    if (!this.auth.can('interviews', 'add')) {
      this.toast.warning('You do not have permission to schedule interviews.');
      return;
    }
    if (!this.quickCandidateName.trim() || !this.quickCandidateEmail.trim()) {
      this.toast.error('Please enter candidate name and email.');
      return;
    }

    this.isSavingQuick = true;
    const payload: Partial<Interview> = {
      candidateName: this.quickCandidateName.trim(),
      candidateEmail: this.quickCandidateEmail.trim(),
      position: this.quickPosition,
      platform: 'In-Person',
      interviewDate: this.quickDate,
      interviewTime: this.quickTime,
      duration: '',
      notes: this.quickNotes.trim() || null
    };

    this.interviewService.scheduleInterview(payload).subscribe({
      next: (res) => {
        this.isSavingQuick = false;
        this.showQuickScheduleModal = false;
        this.toast.success(`Interview scheduled for ${res.data.candidateName}!`);
        this.loadInterviews();
      },
      error: (err) => {
        this.isSavingQuick = false;
        this.toast.error(err.error?.message || 'Failed to schedule interview');
        this.cdr.markForCheck();
      }
    });
  }

  // Event interaction
  openEventDetails(interview: Interview, event: MouseEvent): void {
    event.stopPropagation();
    this.selectedInterview = interview;
    this.showEventModal = true;
    this.cdr.markForCheck();
  }

  openReschedule(interview: Interview, event?: MouseEvent): void {
    if (!this.auth.can('interviews', 'edit')) {
      if (event) event.stopPropagation();
      this.toast.warning('You do not have permission to reschedule interviews.');
      return;
    }
    if (event) event.stopPropagation();
    this.editingInterview = interview;
    this.rescheduleDate = interview.interviewDate;
    this.rescheduleTime = interview.interviewTime;
    this.showRescheduleModal = true;
    this.showEventModal = false;
    this.cdr.markForCheck();
  }

  saveReschedule(): void {
    if (!this.editingInterview?.id) return;
    this.interviewService.updateInterview(this.editingInterview.id, {
      interviewDate: this.rescheduleDate,
      interviewTime: this.rescheduleTime,
      status: 'Scheduled'
    }).subscribe({
      next: () => {
        this.toast.success('Interview rescheduled successfully!');
        this.showRescheduleModal = false;
        this.loadInterviews();
      },
      error: () => {
        this.toast.error('Failed to reschedule interview');
        this.cdr.markForCheck();
      }
    });
  }

  markStatus(interview: Interview, status: InterviewStatus): void {
    if (!this.auth.can('interviews', 'edit')) {
      this.toast.warning('You do not have permission to edit interviews.');
      return;
    }
    if (!interview.id) return;
    this.interviewService.updateInterview(interview.id, { status }).subscribe({
      next: () => {
        interview.status = status;
        this.toast.success(`Interview marked as ${status}`);
        if (this.selectedInterview) {
          this.selectedInterview.status = status;
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.toast.error('Failed to update status');
        this.cdr.markForCheck();
      }
    });
  }

  confirmDelete(interview: Interview, event?: MouseEvent): void {
    if (!this.auth.can('interviews', 'edit')) {
      if (event) event.stopPropagation();
      this.toast.warning('You do not have permission to delete interviews.');
      return;
    }
    if (event) event.stopPropagation();
    this.interviewToDelete = interview;
    this.showDeleteModal = true;
    this.showEventModal = false;
    this.cdr.markForCheck();
  }

  executeDelete(): void {
    if (!this.interviewToDelete?.id) return;
    this.isDeleting = true;
    this.interviewService.deleteInterview(this.interviewToDelete.id).subscribe({
      next: () => {
        this.isDeleting = false;
        this.showDeleteModal = false;
        this.toast.success('Interview cancelled and removed.');
        this.loadInterviews();
      },
      error: () => {
        this.isDeleting = false;
        this.toast.error('Failed to remove interview');
        this.cdr.markForCheck();
      }
    });
  }
}
