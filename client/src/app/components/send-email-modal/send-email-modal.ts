import { Component, EventEmitter, Input, OnInit, Output, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Candidate } from '../../models/candidate.model';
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
  @Output() close = new EventEmitter<void>();
  @Output() sent = new EventEmitter<void>();

  templates: EmailTemplate[] = [];
  selectedTemplateId: number | null = null;
  selectedTemplate: EmailTemplate | null = null;

  emailSubject = '';
  emailContent = '';
  emailImageUrl: string | null = null;

  isLoadingTemplates = true;
  isSending = false;

  ngOnInit(): void {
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
        this.toast.error('Failed to load email templates.');
        this.cdr.markForCheck();
      }
    });
  }

  autoSelectMatchingTemplate(): void {
    if (this.templates.length === 0) return;

    // Try finding a template that matches candidate's job position (e.g. Telecaller, Site Engineer, Developer)
    const candPosition = (this.candidate.jobPosition || '').toLowerCase().trim();
    let matched = this.templates.find(t => 
      t.position.toLowerCase().trim() === candPosition ||
      candPosition.includes(t.position.toLowerCase().trim()) ||
      t.position.toLowerCase().trim().includes(candPosition)
    );

    // Fallback to first available template if no match found
    if (!matched && this.templates.length > 0) {
      matched = this.templates[0];
    }

    if (matched && matched.id) {
      this.onTemplateChange(matched.id);
    }
  }

  onTemplateChange(templateId: number): void {
    this.selectedTemplateId = Number(templateId);
    this.selectedTemplate = this.templates.find(t => t.id === this.selectedTemplateId) || null;

    if (this.selectedTemplate) {
      this.emailImageUrl = this.selectedTemplate.imageUrl || null;
      this.emailSubject = this.replacePlaceholders(this.selectedTemplate.subject);
      this.emailContent = this.replacePlaceholders(this.selectedTemplate.content);
    } else {
      this.emailImageUrl = null;
      this.emailSubject = '';
      this.emailContent = '';
    }
    this.cdr.markForCheck();
  }

  private replacePlaceholders(text: string): string {
    if (!text) return '';
    return text
      .replace(/\{\{candidateName\}\}/gi, this.candidate.fullName || 'Candidate')
      .replace(/\{\{position\}\}/gi, this.candidate.jobPosition || 'Position')
      .replace(/\{\{email\}\}/gi, this.candidate.email || '')
      .replace(/\{\{phone\}\}/gi, this.candidate.phone || '')
      .replace(/\{\{skills\}\}/gi, this.candidate.skills || '')
      .replace(/\{\{experience\}\}/gi, this.candidate.experience ? `${this.candidate.experience} years` : '');
  }

  sendEmail(): void {
    if (!this.candidate.email) {
      this.toast.error('Candidate has no email address.');
      return;
    }
    if (!this.emailSubject.trim()) {
      this.toast.error('Please enter an email subject.');
      return;
    }
    if (!this.emailContent.trim()) {
      this.toast.error('Please enter email content.');
      return;
    }

    this.isSending = true;
    this.cdr.markForCheck();

    const payload: SendEmailPayload = {
      toEmail: this.candidate.email.trim(),
      candidateName: this.candidate.fullName,
      position: this.candidate.jobPosition,
      subject: this.emailSubject.trim(),
      content: this.emailContent.trim(),
      imageUrl: this.emailImageUrl,
      templateId: this.selectedTemplateId || undefined
    };

    this.templateService.sendEmail(payload).subscribe({
      next: (res) => {
        this.isSending = false;
        if (res.simulated) {
          this.toast.warning(res.message || 'Simulation mode: Configure EMAIL_USER and EMAIL_PASS in server .env to send real emails.', 'Simulation Mode (Not Sent)');
        } else {
          this.toast.success(res.message || `Email sent successfully to ${this.candidate.fullName}!`);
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
