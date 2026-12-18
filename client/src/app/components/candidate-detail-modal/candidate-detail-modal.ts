import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Candidate, CandidateStatus } from '../../models/candidate.model';
import { CandidateService } from '../../services/candidate.service';
import { ToastService } from '../../services/toast.service';

import { MasterListService } from '../../services/master-list.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-candidate-detail-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './candidate-detail-modal.html',
  styleUrls: ['./candidate-detail-modal.css']
})
export class CandidateDetailModalComponent {
  private readonly candidateService = inject(CandidateService);
  readonly masterList = inject(MasterListService);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  @Input({ required: true }) candidate!: Candidate;
  @Output() close = new EventEmitter<void>();
  @Output() edit = new EventEmitter<Candidate>();
  @Output() delete = new EventEmitter<Candidate>();
  @Output() updated = new EventEmitter<Candidate>();
  @Output() sendEmail = new EventEmitter<Candidate>();
  @Output() scheduleInterview = new EventEmitter<Candidate>();

  isUpdatingStatus = false;
  editingRemarks = false;
  tempRemarks = '';

  get pipelineStages(): string[] {
    return this.masterList.statuses().filter(s => s.toLowerCase() !== 'rejected');
  }

  get skillsList(): string[] {
    if (!this.candidate?.skills) return [];
    return this.candidate.skills
      .split(',')
      .map(s => s.trim())
      .filter(s => !!s);
  }

  get initials(): string {
    if (!this.candidate?.fullName) return 'C';
    const parts = this.candidate.fullName.trim().split(' ');
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }

  changeStatus(newStatus: CandidateStatus): void {
    if (this.candidate.status === newStatus || !this.candidate.id) return;

    this.isUpdatingStatus = true;

    this.candidateService.updateCandidate(this.candidate.id, { status: newStatus }).subscribe({
      next: (res) => {
        this.isUpdatingStatus = false;
        this.candidate.status = newStatus;
        const updatedCandidate = res.data || this.candidate;
        this.toast.success(`Candidate moved to stage: ${newStatus}`);
        this.updated.emit(updatedCandidate);
        if (newStatus === 'Interview') {
          this.scheduleInterview.emit(updatedCandidate);
          this.close.emit();
        }
      },
      error: (err) => {
        this.isUpdatingStatus = false;
        this.toast.error(err.error?.message || 'Failed to update candidate status');
      }
    });
  }

  startEditingRemarks(): void {
    this.tempRemarks = this.candidate.remarks || '';
    this.editingRemarks = true;
  }

  saveRemarks(): void {
    if (!this.candidate.id) return;

    this.candidateService.updateCandidate(this.candidate.id, { remarks: this.tempRemarks.trim() }).subscribe({
      next: (res) => {
        this.candidate.remarks = this.tempRemarks.trim();
        this.editingRemarks = false;
        this.toast.success('Remarks updated successfully');
        this.updated.emit(res.data || this.candidate);
      },
      error: (err) => {
        this.toast.error(err.error?.message || 'Failed to update remarks');
      }
    });
  }

  copyToClipboard(text: string, label: string): void {
    navigator.clipboard.writeText(text).then(() => {
      this.toast.info(`${label} copied to clipboard!`);
    });
  }

  onBackdropClick(event: MouseEvent): void {
    // Disabled closing on backdrop click per requirement
  }

  viewResume(): void {
    if (!this.candidate.resumeData) {
      this.toast.error('No resume uploaded for this candidate.');
      return;
    }
    const win = window.open();
    if (win) {
      win.document.write(`<iframe src="${this.candidate.resumeData}" frameborder="0" style="border:0; top:0px; left:0px; bottom:0px; right:0px; width:100%; height:100%;" allowfullscreen></iframe>`);
      win.document.title = this.candidate.resumeName || `${this.candidate.fullName} Resume`;
    }
  }

  downloadResume(): void {
    if (!this.candidate.resumeData) return;
    const a = document.createElement('a');
    a.href = this.candidate.resumeData;
    a.download = this.candidate.resumeName || `${this.candidate.fullName}_Resume.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  onUploadResume(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0] && this.candidate.id) {
      const file = input.files[0];
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = reader.result as string;
        this.candidateService.updateCandidate(this.candidate.id!, {
          resumeData: base64,
          resumeName: file.name
        }).subscribe({
          next: (res) => {
            this.candidate.resumeData = base64;
            this.candidate.resumeName = file.name;
            this.toast.success(`Resume "${file.name}" uploaded successfully!`);
            this.updated.emit(res.data || this.candidate);
          },
          error: () => this.toast.error('Failed to upload resume')
        });
      };
      reader.readAsDataURL(file);
    }
  }
}
