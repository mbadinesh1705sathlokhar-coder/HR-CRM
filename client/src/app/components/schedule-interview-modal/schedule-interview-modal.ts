import { Component, EventEmitter, Input, OnInit, Output, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Candidate } from '../../models/candidate.model';
import { Interview } from '../../models/interview.model';
import { InterviewService } from '../../services/interview.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-schedule-interview-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './schedule-interview-modal.html',
  styleUrls: ['./schedule-interview-modal.css']
})
export class ScheduleInterviewModalComponent implements OnInit {
  private readonly interviewService = inject(InterviewService);
  private readonly toast = inject(ToastService);
  private readonly cdr = inject(ChangeDetectorRef);

  @Input() candidate: Candidate | null = null;
  @Output() close = new EventEmitter<void>();
  @Output() scheduled = new EventEmitter<Interview>();

  interviewDate = '';
  interviewTime = '10:00';
  notes = '';
  isSubmitting = false;

  ngOnInit(): void {
    // Set default date to tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    this.interviewDate = tomorrow.toISOString().split('T')[0];
  }

  onSubmit(): void {
    if (!this.candidate) {
      this.toast.error('No candidate selected for interview.');
      return;
    }

    if (!this.interviewDate || !this.interviewTime) {
      this.toast.error('Please specify both Date and Time for the interview.');
      return;
    }

    this.isSubmitting = true;
    const payload: Partial<Interview> = {
      candidateId: this.candidate.id,
      candidateName: this.candidate.fullName,
      candidateEmail: this.candidate.email || '',
      position: this.candidate.jobPosition,
      platform: 'In-Person',
      meetingLink: undefined,
      interviewDate: this.interviewDate,
      interviewTime: this.interviewTime,
      duration: '',
      notes: this.notes.trim() || null
    };

    this.interviewService.scheduleInterview(payload).subscribe({
      next: (res) => {
        this.isSubmitting = false;
        this.toast.success(`Interview scheduled on Calendar for ${this.candidate?.fullName}!`);
        this.scheduled.emit(res.data);
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isSubmitting = false;
        const msg = err.error?.message || err.message || 'Failed to schedule interview';
        this.toast.error(msg, 'Scheduling Error');
        this.cdr.markForCheck();
      }
    });
  }
}
