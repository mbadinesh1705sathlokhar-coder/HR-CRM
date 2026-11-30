import { Component, EventEmitter, Input, OnInit, Output, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Candidate } from '../../models/candidate.model';
import { Interview, InterviewPlatform } from '../../models/interview.model';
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

  platform: InterviewPlatform = 'Microsoft Teams';
  interviewDate = '';
  interviewTime = '10:00';
  duration = '45 mins';
  meetingLink = '';
  notes = '';

  isSubmitting = false;

  readonly platforms: { id: InterviewPlatform; label: string; icon: string; brandClass: string }[] = [
    { id: 'Microsoft Teams', label: 'Microsoft Teams', icon: 'bi-microsoft-teams', brandClass: 'brand-teams' },
    { id: 'Google Meet', label: 'Google Meet', icon: 'bi-camera-video-fill', brandClass: 'brand-meet' },
    { id: 'Zoom', label: 'Zoom Video', icon: 'bi-camera-reels-fill', brandClass: 'brand-zoom' }
  ];

  readonly durations = ['15 mins', '30 mins', '45 mins', '60 mins', '90 mins'];

  ngOnInit(): void {
    // Set default date to tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    this.interviewDate = tomorrow.toISOString().split('T')[0];
    this.generateLink();
  }

  selectPlatform(p: InterviewPlatform): void {
    this.platform = p;
    this.generateLink();
  }

  generateLink(): void {
    const code = Math.random().toString(36).substring(2, 6) + '-' + Math.random().toString(36).substring(2, 6);
    if (this.platform === 'Microsoft Teams') {
      this.meetingLink = `https://teams.microsoft.com/l/meetup-join/recruitpro-${code}`;
    } else if (this.platform === 'Google Meet') {
      this.meetingLink = `https://meet.google.com/${code}`;
    } else if (this.platform === 'Zoom') {
      this.meetingLink = `https://zoom.us/j/${Math.floor(1000000000 + Math.random() * 9000000000)}`;
    }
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
      candidateEmail: this.candidate.email,
      position: this.candidate.jobPosition,
      platform: this.platform,
      meetingLink: this.meetingLink,
      interviewDate: this.interviewDate,
      interviewTime: this.interviewTime,
      duration: this.duration,
      notes: this.notes.trim() || null
    };

    this.interviewService.scheduleInterview(payload).subscribe({
      next: (res) => {
        this.isSubmitting = false;
        this.toast.success(`Interview scheduled via ${this.platform} for ${this.candidate?.fullName}!`);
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
