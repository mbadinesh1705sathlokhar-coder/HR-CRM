import { Component, EventEmitter, Input, OnInit, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Candidate, CandidateStatus } from '../../models/candidate.model';
import { CandidateService } from '../../services/candidate.service';
import { MasterListService } from '../../services/master-list.service';
import { ToastService } from '../../services/toast.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-candidate-form-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './candidate-form-modal.html',
  styleUrls: ['./candidate-form-modal.css']
})
export class CandidateFormModalComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly candidateService = inject(CandidateService);
  readonly masterList = inject(MasterListService);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  @Input() candidate: Candidate | null = null;
  @Output() close = new EventEmitter<void>();
  @Output() saved = new EventEmitter<Candidate>();

  form!: FormGroup;
  isSubmitting = false;

  // Role-based skills multi-select dropdown
  selectedSkills: string[] = [];
  showSkillsDropdown = false;
  customSkillInput = '';

  // Resume File Upload
  resumeFileName: string | null = null;
  resumeBase64: string | null = null;
  private originalDateStr = '';

  get statusOptions(): string[] {
    return this.masterList.statuses();
  }

  get positionOptions(): string[] {
    const set = new Set<string>(this.masterList.positions());
    for (const k of Object.keys(this.masterList.roleSkills())) {
      set.add(k);
    }
    if (this.candidate?.jobPosition) {
      set.add(this.candidate.jobPosition);
    }
    return Array.from(set);
  }

  get currentRole(): string {
    return this.form?.get('jobPosition')?.value || '';
  }

  get availableRoleSkills(): string[] {
    const roleSkills = this.masterList.getSkillsForRole(this.currentRole);
    return roleSkills.length > 0 ? roleSkills : this.masterList.skills();
  }

  get hasRoleSpecificSkills(): boolean {
    return this.masterList.getSkillsForRole(this.currentRole).length > 0;
  }

  toggleSkillsDropdown(): void {
    this.showSkillsDropdown = !this.showSkillsDropdown;
  }

  isSkillSelected(skill: string): boolean {
    return this.selectedSkills.some(s => s.toLowerCase() === skill.toLowerCase());
  }

  toggleSkill(skill: string): void {
    const exists = this.isSkillSelected(skill);
    if (exists) {
      this.selectedSkills = this.selectedSkills.filter(s => s.toLowerCase() !== skill.toLowerCase());
    } else {
      this.selectedSkills = [...this.selectedSkills, skill];
    }
    this.syncSkillsControl();
  }

  removeSkill(skill: string, event?: MouseEvent): void {
    if (event) event.stopPropagation();
    this.selectedSkills = this.selectedSkills.filter(s => s.toLowerCase() !== skill.toLowerCase());
    this.syncSkillsControl();
  }

  addCustomSkill(): void {
    const clean = this.customSkillInput.trim();
    if (!clean) return;
    if (!this.isSkillSelected(clean)) {
      this.selectedSkills = [...this.selectedSkills, clean];
      this.syncSkillsControl();
    }
    this.customSkillInput = '';
  }

  private syncSkillsControl(): void {
    const ctrl = this.form.get('skills');
    ctrl?.setValue(this.selectedSkills.join(', '));
    ctrl?.markAsTouched();
  }

  ngOnInit(): void {
    this.resumeFileName = this.candidate?.resumeName || null;
    this.resumeBase64 = this.candidate?.resumeData || null;
    this.initForm();
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      if (file.size > 10 * 1024 * 1024) {
        this.toast.error('File size exceeds 10MB limit. Please upload a smaller file.');
        return;
      }
      this.resumeFileName = file.name;
      const reader = new FileReader();
      reader.onload = () => {
        this.resumeBase64 = reader.result as string;
        this.toast.success(`Resume "${file.name}" uploaded successfully!`);
      };
      reader.readAsDataURL(file);
    }
  }

  removeResume(): void {
    this.resumeFileName = null;
    this.resumeBase64 = null;
  }

  private toDateInputValue(iso?: string): string {
    const d = iso ? new Date(iso) : new Date();
    if (isNaN(d.getTime())) return this.toDateInputValue();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  private initForm(): void {
    const defaultPosition = this.candidate?.jobPosition || this.masterList.getPositions()[0] || 'Developer';
    // If the candidate position isn't in master list, register it
    if (this.candidate?.jobPosition) {
      this.masterList.addPosition(this.candidate.jobPosition);
    }
    if (this.candidate?.qualification) {
      this.masterList.addQualification(this.candidate.qualification);
    }
    if (this.candidate?.source) {
      this.masterList.addSource(this.candidate.source);
    }

    this.originalDateStr = this.toDateInputValue(this.candidate?.createdAt);

    this.form = this.fb.group({
      fullName: [this.candidate?.fullName || '', [Validators.required, Validators.minLength(2)]],
      age: [this.candidate?.age ?? null, [Validators.min(16), Validators.max(100)]],
      email: [this.candidate?.email || '', [Validators.email]],
      phone: [this.candidate?.phone || '', [Validators.required, Validators.pattern(/^[0-9+() -]{7,20}$/)]],
      location: [this.candidate?.location || ''],
      expectedSalary: [this.candidate?.expectedSalary || ''],
      jobPosition: [defaultPosition, [Validators.required]],
      source: [this.candidate?.source || ''],
      experience: [this.candidate?.experience ?? 0, [Validators.required, Validators.min(0), Validators.max(50)]],
      qualification: [this.candidate?.qualification || ''],
      createdAt: [this.originalDateStr, [Validators.required]],
      skills: [this.candidate?.skills || '', [Validators.required]],
      status: [this.candidate?.status || 'Applied', [Validators.required]],
      remarks: [this.candidate?.remarks || '']
    });

    this.selectedSkills = (this.candidate?.skills || '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    this.form.get('jobPosition')?.valueChanges.subscribe((newRole) => {
      this.showSkillsDropdown = false;
      if (!this.isEdit) {
        const valid = this.masterList.getSkillsForRole(newRole || '');
        if (valid.length > 0) {
          this.selectedSkills = this.selectedSkills.filter(s =>
            valid.some(v => v.toLowerCase() === s.toLowerCase())
          );
          this.syncSkillsControl();
        }
      }
    });
  }

  get isEdit(): boolean {
    return !!this.candidate?.id;
  }

  get addedByDisplayName(): string {
    if (this.isEdit) {
      return this.candidate?.createdByName || 'Admin';
    }
    return this.auth.user()?.name || 'Current User';
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.error('Please correct the highlighted fields before submitting.');
      return;
    }

    this.isSubmitting = true;
    const formVal = this.form.value;

    const rawAge = formVal.age;
    const parsedAge = rawAge === '' || rawAge === null || rawAge === undefined ? null : Number(rawAge);

    const payload: Partial<Candidate> = {
      fullName: formVal.fullName.trim(),
      age: parsedAge !== null && !isNaN(parsedAge) ? parsedAge : null,
      email: formVal.email?.trim() || null,
      phone: formVal.phone.trim(),
      location: formVal.location?.trim() || null,
      expectedSalary: formVal.expectedSalary?.trim() || null,
      jobPosition: formVal.jobPosition.trim(),
      source: formVal.source?.trim() || null,
      experience: Number(formVal.experience),
      qualification: formVal.qualification?.trim() || null,
      skills: formVal.skills.trim(),
      status: formVal.status,
      remarks: formVal.remarks?.trim() || null,
      resumeData: this.resumeBase64,
      resumeName: this.resumeFileName
    };

    if (formVal.createdAt && formVal.createdAt !== this.originalDateStr) {
      payload.createdAt = `${formVal.createdAt}T12:00:00`;
    }

    if (this.isEdit && this.candidate?.id) {
      this.candidateService.updateCandidate(this.candidate.id, payload).subscribe({
        next: (res) => {
          this.isSubmitting = false;
          this.toast.success(`Candidate ${payload.fullName} updated successfully!`);
          this.saved.emit(res.data);
        },
        error: (err) => {
          this.isSubmitting = false;
          const msg = err.error?.message || err.message || 'Failed to update candidate';
          this.toast.error(msg, 'Update Failed');
        }
      });
    } else {
      this.candidateService.createCandidate(payload).subscribe({
        next: (created) => {
          this.isSubmitting = false;
          this.toast.success(`Candidate ${payload.fullName} added successfully!`);
          this.saved.emit(created);
        },
        error: (err) => {
          this.isSubmitting = false;
          const msg = err.error?.message || err.message || 'Failed to create candidate';
          this.toast.error(msg, 'Creation Failed');
        }
      });
    }
  }
}
