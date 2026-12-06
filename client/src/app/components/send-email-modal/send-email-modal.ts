import { Component, EventEmitter, Input, OnInit, Output, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Candidate } from '../../models/candidate.model';
import { Interview } from '../../models/interview.model';
import { EmailTemplate, SendEmailPayload } from '../../models/template.model';
import { TemplateService } from '../../services/template.service';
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
  emailSubject = '';
  emailContent = '';
  emailImageUrl: string | null = null;

  isLoadingTemplates = true;
  isSending = false;

  ngOnInit(): void {
    if (this.candidate) {
      this.recipientEmail = this.candidate.email || '';
    }
    this.loadTemplates();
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
        // Fallback gracefully so user can still draft and send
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

    // Match candidate's job position (e.g. Site Engineer, Telecaller, Developer)
    const candPosition = (this.candidate?.jobPosition || '').toLowerCase().trim();
    let matched = this.templates.find(t => 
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
    const dateStr = this.scheduledInterview?.interviewDate || 'Scheduled Date';
    const timeStr = this.scheduledInterview?.interviewTime || '10:00 AM';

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
Sathlokhar Synergies  E&C Global Limited`;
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

  private replacePlaceholders(text: string): string {
    if (!text) return '';
    const dateStr = this.scheduledInterview?.interviewDate || '';
    const timeStr = this.scheduledInterview?.interviewTime || '';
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

    this.templateService.sendEmail(payload).subscribe({
      next: (res) => {
        this.isSending = false;
        if (res.simulated) {
          this.toast.warning(res.message || 'Email delivery simulated. Configure SMTP credentials in server .env to send real emails.', 'Simulation Mode');
        } else {
          this.toast.success(res.message || `Email sent successfully to ${to}!`);
        }
        this.sent.emit();
        this.close.emit();
        this.cdr.markForCheck();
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
