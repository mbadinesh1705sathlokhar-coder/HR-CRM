import { Component, OnInit, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SidebarComponent } from '../sidebar/sidebar';
import { ToastContainerComponent } from '../toast-container/toast-container';
import { EmployeeService } from '../../services/employee.service';
import { MasterListService } from '../../services/master-list.service';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import {
  downloadCsvTemplate,
  normalizeHeader,
  parseEmployeeAccessText,
  parseExcelDate,
  parseSpreadsheetFile
} from '../../utils/spreadsheet.util';
import {
  ADMIN_USERNAME,
  AccessPermissions,
  Employee,
  ExperienceBreakdown,
  PermissionAction,
  SIDEBAR_SECTIONS,
  SectionKey,
  buildEmptyAccess,
  buildFullAccess,
  calculateExperience,
  cloneAccess
} from '../../models/employee.model';

interface EmployeeFormState {
  id?: number;
  name: string;
  role: string;
  responsibility: string;
  username: string;
  password: string;
  phone: string;
  email: string;
  joiningDate: string;
  priorExperience: number;
  isAdmin: boolean;
  access: AccessPermissions;
}

@Component({
  selector: 'app-employee-list',
  standalone: true,
  imports: [CommonModule, FormsModule, SidebarComponent, ToastContainerComponent],
  templateUrl: './employee-list.html',
  styleUrls: ['./employee-list.css']
})
export class EmployeeListComponent implements OnInit {
  private readonly employeeService = inject(EmployeeService);
  readonly masterList = inject(MasterListService);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly sections = SIDEBAR_SECTIONS;

  employees: Employee[] = [];
  isLoading = false;
  searchQuery = '';

  // Add / Edit modal
  showFormModal = false;
  isEditMode = false;
  isSaving = false;
  showPassword = false;
  form: EmployeeFormState = this.createEmptyForm();

  // Delete modal
  showDeleteModal = false;
  employeeToDelete: Employee | null = null;
  isDeleting = false;

  // Excel Import modal
  showImportModal = false;
  importFileName = '';
  importRows: Partial<Employee>[] = [];
  importParseError = '';
  isImporting = false;
  importResult: { importedCount: number; skippedCount: number; errors: string[] } | null = null;

  ngOnInit(): void {
    this.loadEmployees();
  }

  private createEmptyForm(): EmployeeFormState {
    const access = buildEmptyAccess();
    // Default new employee to viewing Candidates only
    access.candidates.view = true;
    return {
      name: '',
      role: '',
      responsibility: '',
      username: '',
      password: '',
      phone: '',
      email: '',
      joiningDate: '',
      priorExperience: 0,
      isAdmin: false,
      access
    };
  }

  get roleOptions(): string[] {
    const list = [...this.masterList.employeeRoles()];
    if (this.form.role && !list.includes(this.form.role)) {
      list.unshift(this.form.role);
    }
    return list;
  }

  get responsibilityOptions(): string[] {
    const list = [...this.masterList.responsibilities()];
    if (this.form.responsibility && !list.includes(this.form.responsibility)) {
      list.unshift(this.form.responsibility);
    }
    return list;
  }

  get formExperience(): ExperienceBreakdown {
    return calculateExperience(this.form.joiningDate, this.form.priorExperience);
  }

  get isEditingPrimaryAdmin(): boolean {
    return this.isEditMode && this.form.username.trim().toLowerCase() === ADMIN_USERNAME.toLowerCase();
  }

  isPrimaryAdmin(emp: Employee): boolean {
    return (emp.username || '').trim().toLowerCase() === ADMIN_USERNAME.toLowerCase();
  }

  isSelf(emp: Employee): boolean {
    return Boolean(emp.id && this.auth.user()?.id === emp.id);
  }

  canEditEmployee(emp: Employee): boolean {
    if (!this.auth.can('employees', 'edit')) return false;
    if (this.auth.isAdmin()) return true;
    if (this.isPrimaryAdmin(emp) || emp.isAdmin || this.isSelf(emp)) return false;
    return this.auth.canModifyRecord('employees', emp);
  }

  loadEmployees(): void {
    this.isLoading = true;
    this.cdr.markForCheck();
    this.employeeService.getEmployees(this.searchQuery).subscribe({
      next: (res) => {
        this.isLoading = false;
        this.employees = res.data || [];
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isLoading = false;
        this.cdr.markForCheck();
        this.toast.error(err?.error?.message || 'Failed to load employees.');
      }
    });
  }

  clearSearch(): void {
    this.searchQuery = '';
    this.loadEmployees();
  }

  openAddModal(): void {
    if (!this.auth.can('employees', 'add')) {
      this.toast.warning('You do not have permission to add employees.');
      return;
    }
    this.isEditMode = false;
    this.showPassword = false;
    this.form = this.createEmptyForm();
    this.showFormModal = true;
    this.cdr.markForCheck();
  }

  openEditModal(emp: Employee): void {
    if (!this.canEditEmployee(emp)) {
      if (this.isSelf(emp) && !this.auth.isAdmin()) {
        this.toast.info('You cannot edit your own account permissions. Ask an admin.');
      } else {
        this.toast.info('You can only edit employees that you added.');
      }
      return;
    }
    this.isEditMode = true;
    this.showPassword = false;
    this.form = {
      id: emp.id,
      name: emp.name || '',
      role: emp.role || '',
      responsibility: emp.responsibility || '',
      username: emp.username || '',
      password: '',
      phone: emp.phone || '',
      email: emp.email || '',
      joiningDate: emp.joiningDate || '',
      priorExperience: Number(emp.priorExperience) || 0,
      isAdmin: Boolean(emp.isAdmin),
      access: cloneAccess(emp.access, Boolean(emp.isAdmin))
    };
    this.showFormModal = true;
    this.cdr.markForCheck();
  }

  closeFormModal(): void {
    if (this.isSaving) return;
    this.showFormModal = false;
    this.cdr.markForCheck();
  }

  onPermissionChange(section: SectionKey, action: PermissionAction, checked: boolean): void {
    if (this.isEditingPrimaryAdmin) return;
    const perm = this.form.access[section];
    perm[action] = checked;
    if ((action === 'add' || action === 'edit') && checked) {
      perm.view = true;
    }
    if (action === 'view' && !checked) {
      perm.add = false;
      perm.edit = false;
    }
  }

  toggleAllAccess(enable: boolean): void {
    if (this.isEditingPrimaryAdmin) return;
    this.form.access = enable ? buildFullAccess() : buildEmptyAccess();
  }

  onAdminToggle(checked: boolean): void {
    if (this.isEditingPrimaryAdmin) return;
    this.form.isAdmin = checked;
    if (checked) {
      this.form.access = buildFullAccess();
    }
  }

  saveEmployee(): void {
    const name = this.form.name.trim();
    const username = this.form.username.trim();
    if (!name) {
      this.toast.error('Please enter employee name.');
      return;
    }
    if (!username) {
      this.toast.error('Please enter username.');
      return;
    }
    if (!this.isEditMode && this.form.password.length < 4) {
      this.toast.error('Please enter a password (at least 4 characters).');
      return;
    }
    if (this.isEditMode && this.form.password.length > 0 && this.form.password.length < 4) {
      this.toast.error('New password must be at least 4 characters.');
      return;
    }

    const payload: Partial<Employee> = {
      name,
      role: this.form.role || null,
      responsibility: this.form.responsibility || null,
      username,
      phone: this.form.phone.trim() || null,
      email: this.form.email.trim() || null,
      joiningDate: this.form.joiningDate || null,
      priorExperience: Math.max(0, Number(this.form.priorExperience) || 0),
      isAdmin: this.form.isAdmin,
      access: this.form.access
    };

    if (this.form.password.length > 0) {
      payload.password = this.form.password;
    }

    this.isSaving = true;
    this.cdr.markForCheck();

    const req$ = this.isEditMode && this.form.id
      ? this.employeeService.updateEmployee(this.form.id, payload)
      : this.employeeService.createEmployee(payload);

    req$.subscribe({
      next: () => {
        this.isSaving = false;
        this.showFormModal = false;
        this.toast.success(this.isEditMode ? 'Employee updated successfully!' : 'Employee added successfully!');
        this.loadEmployees();
        if (this.isEditMode && this.form.id === this.auth.user()?.id) {
          this.auth.refreshMe();
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isSaving = false;
        this.cdr.markForCheck();
        this.toast.error(err?.error?.message || 'Failed to save employee.');
      }
    });
  }

  confirmDelete(emp: Employee, event: MouseEvent): void {
    event.stopPropagation();
    if (!this.auth.can('employees', 'edit')) return;
    if (this.isPrimaryAdmin(emp) || this.isSelf(emp)) return;
    this.employeeToDelete = emp;
    this.showDeleteModal = true;
    this.cdr.markForCheck();
  }

  executeDelete(): void {
    if (!this.employeeToDelete?.id) return;
    this.isDeleting = true;
    this.cdr.markForCheck();
    this.employeeService.deleteEmployee(this.employeeToDelete.id).subscribe({
      next: () => {
        this.isDeleting = false;
        this.toast.success(`Employee ${this.employeeToDelete?.name} deleted.`);
        this.showDeleteModal = false;
        this.employeeToDelete = null;
        this.loadEmployees();
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isDeleting = false;
        this.cdr.markForCheck();
        this.toast.error(err?.error?.message || 'Failed to delete employee.');
      }
    });
  }

  getExperience(emp: Employee): ExperienceBreakdown {
    return calculateExperience(emp.joiningDate, emp.priorExperience);
  }

  getAccessSummary(emp: Employee): { label: string; isFull: boolean; detail: string } {
    if (emp.isAdmin) {
      return { label: 'Full Admin Access', isFull: true, detail: 'All sections (View, Add, Edit)' };
    }
    const parts: string[] = [];
    let viewCount = 0;
    for (const s of this.sections) {
      const p = emp.access?.[s.key];
      if (!p) continue;
      const flags: string[] = [];
      if (p.view) { flags.push('V'); viewCount++; }
      if (p.add) flags.push('A');
      if (p.edit) flags.push('E');
      if (flags.length > 0) {
        parts.push(`${s.label}: ${flags.join('/')}`);
      }
    }
    if (viewCount === 0) {
      return { label: 'No Access', isFull: false, detail: 'No permissions assigned' };
    }
    return {
      label: `${viewCount} ${viewCount === 1 ? 'section' : 'sections'}`,
      isFull: false,
      detail: parts.join('\n')
    };
  }

  getInitials(name: string): string {
    if (!name) return 'E';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }

  // Excel / CSV Import
  openImportModal(): void {
    if (!this.auth.can('employees', 'add')) {
      this.toast.warning('You do not have permission to import employees.');
      return;
    }
    this.showImportModal = true;
    this.importFileName = '';
    this.importRows = [];
    this.importParseError = '';
    this.importResult = null;
    this.isImporting = false;
    this.cdr.markForCheck();
  }

  closeImportModal(): void {
    if (this.isImporting) return;
    this.showImportModal = false;
    this.cdr.markForCheck();
  }

  downloadImportTemplate(): void {
    downloadCsvTemplate(
      ['Name', 'Role', 'Responsibility', 'Access', 'Username', 'Password', 'Phone No.', 'Email Id', 'Joining Date', 'Prior Experience'],
      ['Arun Kumar', 'HR Recruiter', 'Recruitment & Hiring', 'Candidates: V/A/E; Meets: V/A', 'arun@sathlokhar.com', 'Pass123', '9876543210', 'arun@sathlokhar.com', '2025-01-15', '2.5'],
      'Sathlokhar_Employees_Import_Template.csv'
    );
  }

  async onImportFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    this.importFileName = file.name;
    this.importParseError = '';
    this.importResult = null;
    this.importRows = [];
    this.cdr.markForCheck();

    try {
      const matrix = await parseSpreadsheetFile(file);
      if (matrix.length < 2) {
        this.importParseError = 'The file appears empty or only contains a header row.';
        this.cdr.markForCheck();
        return;
      }

      const headers = matrix[0].map(normalizeHeader);
      const findCol = (aliases: string[], fallbackIdx: number): number => {
        for (const a of aliases) {
          const idx = headers.indexOf(a);
          if (idx !== -1) return idx;
        }
        return fallbackIdx;
      };

      const hasHeader = headers.some(h => ['name', 'employeename', 'fullname', 'username', 'role'].includes(h));
      const dataRows = hasHeader ? matrix.slice(1) : matrix;

      // Exact Employees table order: Name, Role, Responsibility, Access, Username, Password, Phone No., Email Id, [Joining Date, Prior Experience | Experience]
      const colName = hasHeader ? findCol(['name', 'employeename', 'fullname'], 0) : 0;
      const colRole = hasHeader ? findCol(['role', 'designation', 'position'], 1) : 1;
      const colResp = hasHeader ? findCol(['responsibility', 'responsibilities'], 2) : 2;
      const colAccess = hasHeader ? findCol(['access', 'permissions'], 3) : 3;
      const colUser = hasHeader ? findCol(['username', 'userid', 'login'], 4) : 4;
      const colPass = hasHeader ? findCol(['password', 'pass'], 5) : 5;
      const colPhone = hasHeader ? findCol(['phoneno', 'phone', 'mobile', 'contact', 'phonenumber'], 6) : 6;
      const colEmail = hasHeader ? findCol(['emailid', 'email', 'mail'], 7) : 7;
      const colJoin = hasHeader ? findCol(['joiningdate', 'joindate', 'doj', 'dateofjoining'], -1) : (matrix[0].length >= 10 ? 8 : -1);
      const colPrior = hasHeader ? findCol(['priorexperience', 'priorexp', 'experience', 'experienceyears', 'exp'], colJoin !== -1 ? 9 : 8) : (colJoin !== -1 ? 9 : 8);

      const get = (r: string[], idx: number) => (idx >= 0 && idx < r.length ? (r[idx] || '').trim() : '');

      this.importRows = dataRows.map(r => {
        const parsedAccess = parseEmployeeAccessText(get(r, colAccess));
        const rawPrior = get(r, colPrior).replace(/[^0-9.]/g, '');
        const priorNum = rawPrior ? Number(rawPrior) : 0;
        return {
          name: get(r, colName),
          role: get(r, colRole) || null,
          responsibility: get(r, colResp) || null,
          access: parsedAccess.access,
          isAdmin: parsedAccess.isAdmin && this.auth.isAdmin(),
          username: get(r, colUser),
          password: get(r, colPass),
          phone: get(r, colPhone) || null,
          email: get(r, colEmail) || null,
          joiningDate: colJoin !== -1 ? (parseExcelDate(get(r, colJoin)) || null) : null,
          priorExperience: isNaN(priorNum) ? 0 : priorNum
        };
      });

      if (this.importRows.length === 0) {
        this.importParseError = 'No data rows found to import.';
      }
    } catch (err: unknown) {
      this.importParseError = err instanceof Error ? err.message : 'Failed to parse file.';
    }
    this.cdr.markForCheck();
  }

  runImport(): void {
    if (this.importRows.length === 0 || this.isImporting) return;
    this.isImporting = true;
    this.cdr.markForCheck();

    this.employeeService.bulkImportEmployees(this.importRows).subscribe({
      next: (res) => {
        this.isImporting = false;
        this.importResult = {
          importedCount: res.importedCount,
          skippedCount: res.skippedCount,
          errors: res.errors || []
        };
        if (res.importedCount > 0) {
          this.toast.success(`Imported ${res.importedCount} ${res.importedCount === 1 ? 'employee' : 'employees'}!`);
          this.loadEmployees();
        }
        if (res.skippedCount > 0) {
          this.toast.warning(`${res.skippedCount} row(s) were skipped. See details in the modal.`);
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isImporting = false;
        this.toast.error(err?.error?.message || 'Failed to import employees.');
        this.cdr.markForCheck();
      }
    });
  }
}
