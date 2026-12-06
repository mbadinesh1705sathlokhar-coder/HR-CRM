import { Component, EventEmitter, Input, OnInit, Output, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Candidate } from '../../models/candidate.model';
import { Interview } from '../../models/interview.model';
import { EmailTemplate, SendEmailPayload } from '../../models/template.model';
import { TemplateService } from '../../services/template.service';
import { InterviewService } from '../../services/interview.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-send-email-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './send-email-modal.html',
  styleUrls: ['./send-email-modal.css']
})
export class SendEmailModalComponent implements OnInit {
  private readonly templateService = inject(TemplateService);
  private readonly interviewService = inject(InterviewService);
  private readonly toast = inject(ToastService);
  private readonly cdr = inject(ChangeDetectorRef);

  @Input({ required: true }) candidate!: Candidate;
  @Input() scheduledInterview?: Interview | null = null;
  @Output() close = new EventEmitter<void>();
  @Output() sent = new EventEmitter<void>();

  templates: EmailTemplate[] = [];
  selectedTemplateId: number | null = null;
  selectedTemplate: EmailTemplate | null = null;
  isPositionMatched = false;

  recipientEmail = '';
  interviewDate = '';
  interviewTime = '';
  emailSubject = '';
  emailContent = '';
  emailImageUrl: string | null = null;

  isLoadingTemplates = true;
  isSending = false;

  ngOnInit(): void {
    if (this.candidate) {
      this.recipientEmail = this.candidate.email || '';
    }
    this.interviewDate = this.scheduledInterview?.interviewDate || this.getTodayDateStr();
    this.interviewTime = this.normalizeTimeTo24h(this.scheduledInterview?.interviewTime || '') || '';
    this.loadTemplates();
  }

  private getTodayDateStr(): string {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  private formatTime12h(time24: string): string {
    if (!time24) return '';
    const [hStr, mStr] = time24.split(':');
    const h = parseInt(hStr, 10);
    const m = (mStr || '00').slice(0, 2);
    if (isNaN(h)) return time24;
    const suffix = h >= 12 ? 'PM' : 'AM';
    const hr12 = h % 12 === 0 ? 12 : h % 12;
    return `${String(hr12).padStart(2, '0')}:${m} ${suffix}`;
  }

  private formatDateDisplay(isoDate: string): string {
    if (!isoDate) return '';
    const parts = isoDate.split('-');
    if (parts.length !== 3) return isoDate;
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }

  loadTemplates(): void {
    this.isLoadingTemplates = true;
    this.templateService.getTemplates().subscribe({
      next: (res) => {
        this.templates = res.data || [];
        this.isLoadingTemplates = false;
        this.autoSelectMatchingTemplate();
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoadingTemplates = false;
        this.setupFallbackTemplate();
        this.cdr.markForCheck();
      }
    });
  }

  autoSelectMatchingTemplate(): void {
    if (this.templates.length === 0) {
      this.setupFallbackTemplate();
      return;
    }

    const candPosition = (this.candidate?.jobPosition || '').toLowerCase().trim();
    const matched = this.templates.find(t =>
      t.position.toLowerCase().trim() === candPosition ||
      candPosition.includes(t.position.toLowerCase().trim()) ||
      t.position.toLowerCase().trim().includes(candPosition)
    );

    if (matched && matched.id) {
      this.isPositionMatched = true;
      this.onTemplateChange(matched.id);
    } else if (this.templates.length > 0) {
      this.isPositionMatched = false;
      this.onTemplateChange(this.templates[0].id!);
    } else {
      this.setupFallbackTemplate();
    }
  }

  private setupFallbackTemplate(): void {
    const pos = this.candidate?.jobPosition || 'Role';
    const candName = this.candidate?.fullName || 'Candidate';
    const dateStr = this.interviewDate ? this.formatDateDisplay(this.interviewDate) : 'Scheduled Date';
    const timeStr = this.interviewTime ? this.formatTime12h(this.interviewTime) : '10:00 AM';

    this.emailSubject = `Interview Invitation for ${pos} Position - Sathlokhar Synergies E&C Global Limited`;
    this.emailContent = `Dear ${candName},

Thank you for your interest in the ${pos} position with Sathlokhar Synergies E&C Global Limited. We reviewed your profile and are pleased to invite you for an interview.

Interview Details:
• Position: ${pos}
• Date: ${dateStr}
• Time: ${timeStr}
• Venue: FUNCTIONAL OFFICE, 5171, 9th St, near Anitha Hospital, Srinivasa Nagar, Ram Nagar, Madipakkam, Chennai, Tamil Nadu 600091

Please be on Formal Dress and bring your updated resume.

If you have any questions or require rescheduling, kindly reply to this email.

Best regards,
HR & Recruitment Team
Dinesh Kumar - 7401415749
Sathlokhar Synergies E&C Global Limited`;
    this.emailImageUrl = null;
    this.isPositionMatched = true;
  }

  onTemplateChange(templateId: number): void {
    this.selectedTemplateId = Number(templateId);
    this.selectedTemplate = this.templates.find(t => t.id === this.selectedTemplateId) || null;

    if (this.selectedTemplate) {
      const candPos = (this.candidate?.jobPosition || '').toLowerCase().trim();
      const tmplPos = (this.selectedTemplate.position || '').toLowerCase().trim();
      this.isPositionMatched = candPos === tmplPos || candPos.includes(tmplPos) || tmplPos.includes(candPos);

      this.emailImageUrl = this.selectedTemplate.imageUrl || null;
      this.emailSubject = this.replacePlaceholders(this.selectedTemplate.subject);
      this.emailContent = this.replacePlaceholders(this.selectedTemplate.content || this.selectedTemplate.description || '');
    } else {
      this.emailImageUrl = null;
      this.emailSubject = '';
      this.emailContent = '';
      this.isPositionMatched = false;
    }
    this.cdr.markForCheck();
  }

  onInterviewScheduleChange(): void {
    if (!this.emailContent) return;
    if (this.interviewDate) {
      const formattedDate = this.formatDateDisplay(this.interviewDate);
      if (/([•\-*]\s*Date\s*:\s*)([^\n]*)/i.test(this.emailContent)) {
        this.emailContent = this.emailContent.replace(/([•\-*]\s*Date\s*:\s*)([^\n]*)/i, `$1${formattedDate}`);
      } else if (/\b(Date\s*:\s*)([^\n]*)/i.test(this.emailContent)) {
        this.emailContent = this.emailContent.replace(/\b(Date\s*:\s*)([^\n]*)/i, `$1${formattedDate}`);
      }
    }
    if (this.interviewTime) {
      const formattedTime = this.formatTime12h(this.interviewTime);
      if (/([•\-*]\s*Time\s*:\s*)([^\n]*)/i.test(this.emailContent)) {
        this.emailContent = this.emailContent.replace(/([•\-*]\s*Time\s*:\s*)([^\n]*)/i, `$1${formattedTime}`);
      } else if (/\b(Time\s*:\s*)([^\n]*)/i.test(this.emailContent)) {
        this.emailContent = this.emailContent.replace(/\b(Time\s*:\s*)([^\n]*)/i, `$1${formattedTime}`);
      }
    }
    this.cdr.markForCheck();
  }

  private replacePlaceholders(text: string): string {
    if (!text) return '';
    const dateStr = this.interviewDate ? this.formatDateDisplay(this.interviewDate) : '';
    const timeStr = this.interviewTime ? this.formatTime12h(this.interviewTime) : '';
    const notesStr = this.scheduledInterview?.notes || '';
    return text
      .replace(/\{\{candidateName\}\}/gi, this.candidate?.fullName || 'Candidate')
      .replace(/\{\{position\}\}/gi, this.candidate?.jobPosition || 'Position')
      .replace(/\{\{email\}\}/gi, this.candidate?.email || '')
      .replace(/\{\{phone\}\}/gi, this.candidate?.phone || '')
      .replace(/\{\{skills\}\}/gi, this.candidate?.skills || '')
      .replace(/\{\{experience\}\}/gi, this.candidate?.experience ? `${this.candidate.experience} years` : '')
      .replace(/\{\{interviewDate\}\}/gi, dateStr)
      .replace(/\{\{date\}\}/gi, dateStr)
      .replace(/\{\{interviewTime\}\}/gi, timeStr)
      .replace(/\{\{time\}\}/gi, timeStr)
      .replace(/\{\{notes\}\}/gi, notesStr);
  }

  private normalizeTimeTo24h(raw: string): string | null {
    const clean = (raw || '').trim();
    if (!clean) return null;

    // 12-hour format: e.g. "11:30 AM", "2:00 pm", "2 pm", "10.30 am"
    const m12 = clean.match(/\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b/i);
    if (m12) {
      let hour = parseInt(m12[1], 10);
      const min = m12[2] ? parseInt(m12[2], 10) : 0;
      const period = m12[3].toLowerCase();
      if (hour >= 1 && hour <= 12 && min >= 0 && min <= 59) {
        if (period === 'pm' && hour < 12) hour += 12;
        if (period === 'am' && hour === 12) hour = 0;
        return `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
      }
    }

    // 24-hour format: e.g. "14:30", "09:00"
    const m24 = clean.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
    if (m24) {
      return `${String(parseInt(m24[1], 10)).padStart(2, '0')}:${m24[2]}`;
    }

    return null;
  }

  private extractDateFromContent(content: string): string | null {
    // Look for "Date: ..." line first
    const dateLineMatch = content.match(/Date\s*:\s*([^\n]+)/i);
    const source = dateLineMatch ? dateLineMatch[1] : content;

    // YYYY-MM-DD
    const iso = source.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
    if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

    // DD-MM-YYYY or DD/MM/YYYY
    const dmy = source.match(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{4})\b/);
    if (dmy) {
      const dd = dmy[1].padStart(2, '0');
      const mm = dmy[2].padStart(2, '0');
      return `${dmy[3]}-${mm}-${dd}`;
    }

    return null;
  }

  private extractTimeFromContent(content: string): string | null {
    const timeLineMatch = content.match(/Time\s*:\s*([^\n]+)/i);
    if (timeLineMatch) {
      const parsed = this.normalizeTimeTo24h(timeLineMatch[1]);
      if (parsed) return parsed;
    }
    return this.normalizeTimeTo24h(content);
  }

  private resolveScheduleForSync(): { date: string; time: string } | null {
    const resolvedTime = this.normalizeTimeTo24h(this.interviewTime) || this.extractTimeFromContent(this.emailContent);
    if (!resolvedTime) return null;

    const resolvedDate =
      (this.interviewDate || '').trim() ||
      this.extractDateFromContent(this.emailContent) ||
      this.getTodayDateStr();

    return { date: resolvedDate, time: resolvedTime };
  }

  sendEmail(): void {
    const to = (this.recipientEmail || this.candidate?.email || '').trim();
    if (!to) {
      this.toast.error('Recipient email address is required.');
      return;
    }
    if (!this.emailSubject.trim()) {
      this.toast.error('Please enter an email subject.');
      return;
    }
    if (!this.emailContent.trim()) {
      this.toast.error('Please enter email content/description.');
      return;
    }

    this.isSending = true;
    this.cdr.markForCheck();

    const payload: SendEmailPayload = {
      toEmail: to,
      candidateName: this.candidate?.fullName,
      position: this.candidate?.jobPosition,
      subject: this.emailSubject.trim(),
      content: this.emailContent.trim(),
      imageUrl: this.emailImageUrl,
      templateId: this.selectedTemplateId || undefined
    };

    const scheduleToSync = this.resolveScheduleForSync();

    this.templateService.sendEmail(payload).subscribe({
      next: (res) => {
        const finalize = (extraMsg?: string) => {
          this.isSending = false;
          if (res.simulated) {
            this.toast.warning(
              extraMsg ? `${res.message || 'Email simulated.'} ${extraMsg}` : (res.message || 'Email delivery simulated.'),
              'Simulation Mode'
            );
          } else {
            this.toast.success(extraMsg || res.message || `Email sent successfully to ${to}!`);
          }
          this.sent.emit();
          this.close.emit();
          this.cdr.markForCheck();
        };

        // Automatically create or update the Meeting Interview on the Meets calendar
        if (scheduleToSync && this.candidate) {
          const syncObs = this.scheduledInterview?.id
            ? this.interviewService.updateInterview(this.scheduledInterview.id, {
                interviewDate: scheduleToSync.date,
                interviewTime: scheduleToSync.time,
                status: 'Scheduled'
              })
            : this.interviewService.scheduleInterview({
                candidateId: this.candidate.id || null,
                candidateName: this.candidate.fullName,
                candidateEmail: to,
                position: this.candidate.jobPosition || 'Candidate',
                platform: 'In-Person',
                interviewDate: scheduleToSync.date,
                interviewTime: scheduleToSync.time,
                duration: '45 mins',
                notes: this.emailSubject.trim()
              });

          syncObs.subscribe({
            next: () =>
              finalize(
                `Email sent & interview added to Meets for ${this.candidate.fullName} (${this.candidate.jobPosition}) at ${this.formatTime12h(scheduleToSync.time)}!`
              ),
            error: () => finalize()
          });
        } else {
          finalize();
        }
      },
      error: (err) => {
        this.isSending = false;
        this.toast.error(err.error?.message || 'Failed to send email. Check backend logs.');
        this.cdr.markForCheck();
      }
    });
  }

  onBackdropClick(event: MouseEvent): void {
    // Disabled closing on backdrop click per requirement
  }
}
