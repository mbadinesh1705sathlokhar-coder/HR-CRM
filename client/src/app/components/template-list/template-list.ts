import { Component, OnInit, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { EmailTemplate } from '../../models/template.model';
import { TemplateService } from '../../services/template.service';
import { MasterListService } from '../../services/master-list.service';
import { ToastService } from '../../services/toast.service';
import { AuthService } from '../../services/auth.service';
import { SidebarComponent } from '../sidebar/sidebar';
import { ToastContainerComponent } from '../toast-container/toast-container';

@Component({
  selector: 'app-template-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    SidebarComponent,
    ToastContainerComponent
  ],
  templateUrl: './template-list.html',
  styleUrls: ['./template-list.css']
})
export class TemplateListComponent implements OnInit {
  private readonly templateService = inject(TemplateService);
  readonly masterList = inject(MasterListService);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly fb = inject(FormBuilder);

  templates: EmailTemplate[] = [];
  isLoading = false;
  selectedPosition = 'ALL';
  showFilters = false;
  draftPosition = 'ALL';

  // Modal State
  showFormModal = false;
  editingTemplate: EmailTemplate | null = null;
  templateForm!: FormGroup;
  isSaving = false;
  uploadedImageBase64: string | null = null;

  // Delete State
  showDeleteModal = false;
  templateToDelete: EmailTemplate | null = null;
  isDeleting = false;

  ngOnInit(): void {
    this.initForm();
    this.loadTemplates();
  }

  private initForm(): void {
    const defaultPos = this.masterList.getPositions()[0] || 'Telecaller';
    this.templateForm = this.fb.group({
      position: [defaultPos, [Validators.required, Validators.minLength(2)]],
      templateName: ['', [Validators.required, Validators.minLength(3)]],
      subject: ['', [Validators.required, Validators.minLength(3)]],
      description: [''],
      content: ['', [Validators.required, Validators.minLength(10)]],
      imageUrl: ['']
    });
  }

  loadTemplates(): void {
    this.isLoading = true;
    this.cdr.markForCheck();

    this.templateService.getTemplates(this.selectedPosition).subscribe({
      next: (res) => {
        this.templates = res.data || [];
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoading = false;
        this.toast.error('Failed to load email templates.');
        this.cdr.markForCheck();
      }
    });
  }

  filterByPosition(pos: string): void {
    this.selectedPosition = pos;
    this.loadTemplates();
  }

  toggleFilters(): void {
    if (!this.showFilters) {
      this.draftPosition = this.selectedPosition;
    }
    this.showFilters = !this.showFilters;
  }

  applyFilters(): void {
    this.selectedPosition = this.draftPosition;
    this.showFilters = false;
    this.loadTemplates();
  }

  clearFilters(): void {
    this.selectedPosition = 'ALL';
    this.draftPosition = 'ALL';
    this.showFilters = false;
    this.loadTemplates();
  }

  get availablePositions(): string[] {
    const set = new Set<string>();
    this.masterList.positions().forEach(p => set.add(p));
    this.templates.forEach(t => {
      if (t.position) set.add(t.position);
    });
    return Array.from(set);
  }

  // Open Add Modal
  openAddModal(): void {
    if (!this.auth.can('templates', 'add')) {
      this.toast.warning('You do not have permission to add templates.');
      return;
    }
    this.editingTemplate = null;
    this.uploadedImageBase64 = null;
    const defaultPos = this.masterList.getPositions()[0] || 'Telecaller';
    this.templateForm.reset({
      position: defaultPos,
      templateName: '',
      subject: '',
      description: '',
      content: `Thank you for showing interest in the {{position}} role at Sathlokhar Synergys E&C Global Limited. We reviewed your profile and are pleased to invite you for an interview.

Interview Details:
• Position: {{position}}
• Date: {{interviewDate}}
• Time: {{interviewTime}}
• Venue: FUNCTIONAL OFFICE, 5171, 9th St, near Anitha Hospital, Srinivasa Nagar, Ram Nagar, Madipakkam, Chennai, Tamil Nadu 600091

Please be on Formal Dress and bring your updated resume.

If you have any questions or require rescheduling, kindly reply to this email.

Best regards,
HR & Recruitment Team
Dinesh Kumar - 7401415749
Sathlokhar Synergys  E&C Global Limited`,
      imageUrl: ''
    });
    this.showFormModal = true;
    this.cdr.markForCheck();
  }

  // Open Edit Modal
  openEditModal(template: EmailTemplate): void {
    if (!this.auth.can('templates', 'edit')) {
      this.toast.warning('You do not have permission to edit templates.');
      return;
    }
    this.editingTemplate = template;
    this.uploadedImageBase64 = template.imageUrl || null;

    if (template.position) {
      this.masterList.addPosition(template.position);
    }

    this.templateForm.patchValue({
      position: template.position,
      templateName: template.templateName,
      subject: template.subject,
      description: template.description || '',
      content: template.content,
      imageUrl: template.imageUrl || ''
    });
    this.showFormModal = true;
    this.cdr.markForCheck();
  }

  setPosition(pos: string): void {
    this.templateForm.patchValue({ position: pos });
  }

  insertToken(token: string): void {
    const current = this.templateForm.get('content')?.value || '';
    this.templateForm.patchValue({ content: current + ' ' + token });
  }

  // Handle Image File Upload from Computer Folder
  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];

      if (file.size > 12 * 1024 * 1024) {
        this.toast.error('Image size must be less than 12MB.');
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const rawBase64 = e.target?.result as string;
        // Optimize banner resolution (max width 900px, 85% quality) for lightweight, crisp email rendering
        this.compressImage(rawBase64, 900, 0.85, (compressed) => {
          this.uploadedImageBase64 = compressed;
          this.templateForm.patchValue({ imageUrl: compressed });
          this.toast.success(`Banner image "${file.name}" loaded successfully!`);
          this.cdr.markForCheck();
        });
      };
      reader.readAsDataURL(file);
    }
  }

  private compressImage(dataUrl: string, maxWidth: number, quality: number, callback: (result: string) => void): void {
    const img = new Image();
    img.onload = () => {
      let width = img.width;
      let height = img.height;

      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        callback(compressed);
      } else {
        callback(dataUrl);
      }
    };
    img.onerror = () => callback(dataUrl);
    img.src = dataUrl;
  }

  removeImage(): void {
    this.uploadedImageBase64 = null;
    this.templateForm.patchValue({ imageUrl: '' });
    this.toast.info('Banner image removed.');
    this.cdr.markForCheck();
  }

  saveTemplate(): void {
    if (this.templateForm.invalid) {
      this.templateForm.markAllAsTouched();
      this.toast.error('Please complete all required fields.');
      return;
    }

    this.isSaving = true;
    this.cdr.markForCheck();

    const formVal = this.templateForm.value;
    const payload: Partial<EmailTemplate> = {
      position: formVal.position.trim(),
      templateName: formVal.templateName.trim(),
      subject: formVal.subject.trim(),
      description: formVal.description?.trim() || null,
      content: formVal.content.trim(),
      imageUrl: this.uploadedImageBase64 || formVal.imageUrl?.trim() || null
    };

    if (this.editingTemplate?.id) {
      this.templateService.updateTemplate(this.editingTemplate.id, payload).subscribe({
        next: () => {
          this.isSaving = false;
          this.showFormModal = false;
          this.toast.success(`Template "${payload.templateName}" updated!`);
          this.loadTemplates();
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.isSaving = false;
          this.toast.error(err.error?.message || 'Failed to update template.');
          this.cdr.markForCheck();
        }
      });
    } else {
      this.templateService.createTemplate(payload).subscribe({
        next: () => {
          this.isSaving = false;
          this.showFormModal = false;
          this.toast.success(`Template "${payload.templateName}" created successfully!`);
          this.loadTemplates();
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.isSaving = false;
          this.toast.error(err.error?.message || 'Failed to create template.');
          this.cdr.markForCheck();
        }
      });
    }
  }

  confirmDelete(template: EmailTemplate): void {
    if (!this.auth.can('templates', 'edit')) {
      this.toast.warning('You do not have permission to delete templates.');
      return;
    }
    this.templateToDelete = template;
    this.showDeleteModal = true;
    this.cdr.markForCheck();
  }

  executeDelete(): void {
    if (!this.templateToDelete?.id) return;
    this.isDeleting = true;
    this.cdr.markForCheck();

    this.templateService.deleteTemplate(this.templateToDelete.id).subscribe({
      next: () => {
        this.isDeleting = false;
        this.showDeleteModal = false;
        this.toast.success(`Template "${this.templateToDelete?.templateName}" deleted.`);
        this.templateToDelete = null;
        this.loadTemplates();
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isDeleting = false;
        this.toast.error(err.error?.message || 'Failed to delete template.');
        this.cdr.markForCheck();
      }
    });
  }
}
