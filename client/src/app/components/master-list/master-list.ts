import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SidebarComponent } from '../sidebar/sidebar';
import { ToastContainerComponent } from '../toast-container/toast-container';
import { MasterListService, VoiceCommandPreset } from '../../services/master-list.service';
import { ToastService } from '../../services/toast.service';
import { TodoService } from '../../services/todo.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-master-list',
  standalone: true,
  imports: [CommonModule, FormsModule, SidebarComponent, ToastContainerComponent],
  templateUrl: './master-list.html',
  styleUrls: ['./master-list.css']
})
export class MasterListComponent implements OnInit {
  readonly masterList = inject(MasterListService);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly todoService = inject(TodoService);
  private readonly cdr = inject(ChangeDetectorRef);

  activeTab: 'positions' | 'skills' | 'statuses' | 'qualifications' | 'sources' | 'reportDescriptions' | 'voiceCommands' | 'employeeRoles' | 'responsibilities' = 'positions';

  // Position inputs & edit
  newPosition = '';
  editingPosition: string | null = null;
  editPositionValue = '';

  // Skill inputs & edit
  selectedSkillRole = '';
  newSkill = '';
  editingSkill: string | null = null;
  editSkillValue = '';

  // Status inputs & edit
  newStatus = '';
  editingStatus: string | null = null;
  editStatusValue = '';

  // Qualification inputs & edit
  newQualification = '';
  editingQualification: string | null = null;
  editQualificationValue = '';

  // Source (Job Portal) inputs & edit
  newSource = '';
  editingSource: string | null = null;
  editSourceValue = '';

  // Report description inputs & edit
  newReportDescription = '';
  editingReportDescription: string | null = null;
  editReportDescriptionValue = '';

  // Voice Command (Command + Reply) inputs & edit
  newVoiceCommand = '';
  newVoiceReply = '';
  editingVoiceCommand: string | null = null;
  editVoiceCommandValue = '';
  editVoiceReplyValue = '';

  // Employee Role inputs & edit
  newEmployeeRole = '';
  editingEmployeeRole: string | null = null;
  editEmployeeRoleValue = '';

  // Responsibility inputs & edit
  newResponsibility = '';
  editingResponsibility: string | null = null;
  editResponsibilityValue = '';

  ngOnInit(): void {
    this.selectedSkillRole = this.masterList.getPositions()[0] || '__GENERAL__';
  }

  private requireAdd(): boolean {
    if (!this.auth.can('addList', 'add')) {
      this.toast.warning('You do not have permission to add list items.');
      return false;
    }
    return true;
  }

  private requireEdit(): boolean {
    if (!this.auth.can('addList', 'edit')) {
      this.toast.warning('You do not have permission to edit list items.');
      return false;
    }
    return true;
  }

  // Position actions
  addPosition(): void {
    if (!this.requireAdd()) return;
    const clean = this.newPosition.trim();
    if (!clean) {
      this.toast.error('Please enter a position name.');
      return;
    }
    const success = this.masterList.addPosition(clean);
    if (success) {
      this.toast.success(`Position "${clean}" added successfully!`);
      this.newPosition = '';
    } else {
      this.toast.error(`Position "${clean}" already exists in the list.`);
    }
    this.cdr.markForCheck();
  }

  startEditPosition(pos: string): void {
    if (!this.requireEdit()) return;
    this.editingPosition = pos;
    this.editPositionValue = pos;
  }

  cancelEditPosition(): void {
    this.editingPosition = null;
    this.editPositionValue = '';
  }

  saveEditPosition(oldPos: string): void {
    const clean = this.editPositionValue.trim();
    if (!clean) {
      this.toast.error('Position name cannot be empty.');
      return;
    }
    const success = this.masterList.updatePosition(oldPos, clean);
    if (success) {
      this.toast.success(`Position updated to "${clean}"!`);
      this.editingPosition = null;
      this.editPositionValue = '';
    } else {
      this.toast.error('Failed to update position.');
    }
    this.cdr.markForCheck();
  }

  deletePosition(pos: string): void {
    if (!this.requireEdit()) return;
    this.masterList.deletePosition(pos);
    if (this.selectedSkillRole.toLowerCase() === pos.toLowerCase()) {
      this.selectedSkillRole = this.masterList.getPositions()[0] || '__GENERAL__';
    }
    this.toast.info(`Position "${pos}" removed from list.`);
    this.cdr.markForCheck();
  }

  // Skill actions (Role-based + General fallback)
  get skillRoleOptions(): string[] {
    return this.masterList.positions();
  }

  get activeRoleSkills(): string[] {
    if (this.selectedSkillRole === '__GENERAL__') {
      return this.masterList.skills();
    }
    return this.masterList.getSkillsForRole(this.selectedSkillRole);
  }

  onSkillRoleChange(): void {
    this.editingSkill = null;
    this.editSkillValue = '';
    this.newSkill = '';
  }

  addSkill(): void {
    if (!this.requireAdd()) return;
    const clean = this.newSkill.trim();
    if (!clean) {
      this.toast.error('Please enter a skill name.');
      return;
    }
    const isGeneral = this.selectedSkillRole === '__GENERAL__';
    const success = isGeneral
      ? this.masterList.addSkill(clean)
      : this.masterList.addSkillToRole(this.selectedSkillRole, clean);
    if (success) {
      if (!isGeneral) {
        this.masterList.addPosition(this.selectedSkillRole);
      }
      this.toast.success(isGeneral ? `Skill "${clean}" added!` : `Skill "${clean}" added to ${this.selectedSkillRole}!`);
      this.newSkill = '';
    } else {
      this.toast.error(`Skill "${clean}" already exists for ${isGeneral ? 'General' : this.selectedSkillRole}.`);
    }
    this.cdr.markForCheck();
  }

  startEditSkill(sk: string): void {
    if (!this.requireEdit()) return;
    this.editingSkill = sk;
    this.editSkillValue = sk;
  }

  cancelEditSkill(): void {
    this.editingSkill = null;
    this.editSkillValue = '';
  }

  saveEditSkill(oldSk: string): void {
    const clean = this.editSkillValue.trim();
    if (!clean) {
      this.toast.error('Skill name cannot be empty.');
      return;
    }
    const isGeneral = this.selectedSkillRole === '__GENERAL__';
    const success = isGeneral
      ? this.masterList.updateSkill(oldSk, clean)
      : this.masterList.updateSkillInRole(this.selectedSkillRole, oldSk, clean);
    if (success) {
      this.toast.success(`Skill updated to "${clean}"!`);
      this.editingSkill = null;
      this.editSkillValue = '';
    }
    this.cdr.markForCheck();
  }

  deleteSkill(sk: string): void {
    if (!this.requireEdit()) return;
    if (this.selectedSkillRole === '__GENERAL__') {
      this.masterList.deleteSkill(sk);
    } else {
      this.masterList.deleteSkillFromRole(this.selectedSkillRole, sk);
    }
    this.toast.info(`Skill "${sk}" removed.`);
    this.cdr.markForCheck();
  }

  // Pipeline Statuses actions
  addStatus(): void {
    if (!this.requireAdd()) return;
    const clean = this.newStatus.trim();
    if (!clean) {
      this.toast.error('Please enter a status name.');
      return;
    }
    const success = this.masterList.addStatus(clean);
    if (success) {
      this.toast.success(`Status "${clean}" added!`);
      this.newStatus = '';
    } else {
      this.toast.error(`Status "${clean}" already exists.`);
    }
    this.cdr.markForCheck();
  }

  startEditStatus(st: string): void {
    if (!this.requireEdit()) return;
    this.editingStatus = st;
    this.editStatusValue = st;
  }

  cancelEditStatus(): void {
    this.editingStatus = null;
    this.editStatusValue = '';
  }

  saveEditStatus(oldSt: string): void {
    const clean = this.editStatusValue.trim();
    if (!clean) {
      this.toast.error('Status name cannot be empty.');
      return;
    }
    const success = this.masterList.updateStatus(oldSt, clean);
    if (success) {
      this.toast.success(`Status updated to "${clean}"!`);
      this.editingStatus = null;
      this.editStatusValue = '';
    }
    this.cdr.markForCheck();
  }

  deleteStatus(st: string): void {
    if (!this.requireEdit()) return;
    const success = this.masterList.deleteStatus(st);
    if (success) {
      this.toast.info(`Status "${st}" removed.`);
    } else {
      this.toast.error('Cannot delete the last remaining status.');
    }
    this.cdr.markForCheck();
  }

  // Qualification actions
  addQualification(): void {
    if (!this.requireAdd()) return;
    const clean = this.newQualification.trim();
    if (!clean) {
      this.toast.error('Please enter a qualification name.');
      return;
    }
    if (this.masterList.addQualification(clean)) {
      this.toast.success(`Qualification "${clean}" added!`);
      this.newQualification = '';
    } else {
      this.toast.error(`Qualification "${clean}" already exists.`);
    }
    this.cdr.markForCheck();
  }

  startEditQualification(q: string): void {
    if (!this.requireEdit()) return;
    this.editingQualification = q;
    this.editQualificationValue = q;
  }

  cancelEditQualification(): void {
    this.editingQualification = null;
    this.editQualificationValue = '';
  }

  saveEditQualification(oldQ: string): void {
    const clean = this.editQualificationValue.trim();
    if (!clean) {
      this.toast.error('Qualification name cannot be empty.');
      return;
    }
    if (this.masterList.updateQualification(oldQ, clean)) {
      this.toast.success(`Qualification updated to "${clean}"!`);
      this.editingQualification = null;
      this.editQualificationValue = '';
    }
    this.cdr.markForCheck();
  }

  deleteQualification(q: string): void {
    if (!this.requireEdit()) return;
    this.masterList.deleteQualification(q);
    this.toast.info(`Qualification "${q}" removed.`);
    this.cdr.markForCheck();
  }

  // Source (Job Portal) actions
  addSource(): void {
    if (!this.requireAdd()) return;
    const clean = this.newSource.trim();
    if (!clean) {
      this.toast.error('Please enter a source / job portal name.');
      return;
    }
    if (this.masterList.addSource(clean)) {
      this.toast.success(`Source "${clean}" added!`);
      this.newSource = '';
    } else {
      this.toast.error(`Source "${clean}" already exists.`);
    }
    this.cdr.markForCheck();
  }

  startEditSource(s: string): void {
    if (!this.requireEdit()) return;
    this.editingSource = s;
    this.editSourceValue = s;
  }

  cancelEditSource(): void {
    this.editingSource = null;
    this.editSourceValue = '';
  }

  saveEditSource(oldS: string): void {
    const clean = this.editSourceValue.trim();
    if (!clean) {
      this.toast.error('Source name cannot be empty.');
      return;
    }
    if (this.masterList.updateSource(oldS, clean)) {
      this.toast.success(`Source updated to "${clean}"!`);
      this.editingSource = null;
      this.editSourceValue = '';
    }
    this.cdr.markForCheck();
  }

  deleteSource(s: string): void {
    if (!this.requireEdit()) return;
    this.masterList.deleteSource(s);
    this.toast.info(`Source "${s}" removed.`);
    this.cdr.markForCheck();
  }

  // Report Description actions
  addReportDescription(): void {
    if (!this.requireAdd()) return;
    const clean = this.newReportDescription.trim();
    if (!clean) {
      this.toast.error('Please enter a description.');
      return;
    }
    if (this.masterList.addReportDescription(clean)) {
      this.toast.success(`Description "${clean}" added!`);
      this.newReportDescription = '';
    } else {
      this.toast.error(`Description "${clean}" already exists.`);
    }
    this.cdr.markForCheck();
  }

  startEditReportDescription(d: string): void {
    if (!this.requireEdit()) return;
    this.editingReportDescription = d;
    this.editReportDescriptionValue = d;
  }

  cancelEditReportDescription(): void {
    this.editingReportDescription = null;
    this.editReportDescriptionValue = '';
  }

  saveEditReportDescription(oldD: string): void {
    const clean = this.editReportDescriptionValue.trim();
    if (!clean) {
      this.toast.error('Description cannot be empty.');
      return;
    }
    if (this.masterList.updateReportDescription(oldD, clean)) {
      this.toast.success(`Description updated to "${clean}"!`);
      this.editingReportDescription = null;
      this.editReportDescriptionValue = '';
    }
    this.cdr.markForCheck();
  }

  deleteReportDescription(d: string): void {
    if (!this.requireEdit()) return;
    this.masterList.deleteReportDescription(d);
    this.toast.info(`Description "${d}" removed.`);
    this.cdr.markForCheck();
  }

  // Voice Command actions (Command + Reply CRUD)
  addVoiceCommand(): void {
    if (!this.requireAdd()) return;
    const cleanCmd = this.newVoiceCommand.trim();
    const cleanReply = this.newVoiceReply.trim();
    if (!cleanCmd) {
      this.toast.error('Please enter a Command (e.g. Captain, it\'s morning prayer).');
      return;
    }
    if (!cleanReply) {
      this.toast.error('Please enter a Reply phrase (e.g. I\'m coming).');
      return;
    }
    if (this.masterList.addVoiceCommand(cleanCmd, cleanReply)) {
      this.toast.success('Voice command & reply added!');
      this.newVoiceCommand = '';
      this.newVoiceReply = '';
    } else {
      this.toast.error('This voice command already exists.');
    }
    this.cdr.markForCheck();
  }

  startEditVoiceCommand(item: VoiceCommandPreset): void {
    if (!this.requireEdit()) return;
    this.editingVoiceCommand = item.command;
    this.editVoiceCommandValue = item.command;
    this.editVoiceReplyValue = item.reply;
  }

  cancelEditVoiceCommand(): void {
    this.editingVoiceCommand = null;
    this.editVoiceCommandValue = '';
    this.editVoiceReplyValue = '';
  }

  saveEditVoiceCommand(oldCmd: string): void {
    const cleanCmd = this.editVoiceCommandValue.trim();
    const cleanReply = this.editVoiceReplyValue.trim();
    if (!cleanCmd) {
      this.toast.error('Command cannot be empty.');
      return;
    }
    if (!cleanReply) {
      this.toast.error('Reply cannot be empty.');
      return;
    }
    if (this.masterList.updateVoiceCommand(oldCmd, cleanCmd, cleanReply)) {
      this.toast.success('Voice command & reply updated!');
      this.editingVoiceCommand = null;
      this.editVoiceCommandValue = '';
      this.editVoiceReplyValue = '';
    }
    this.cdr.markForCheck();
  }

  deleteVoiceCommand(item: VoiceCommandPreset): void {
    if (!this.requireEdit()) return;
    this.masterList.deleteVoiceCommand(item.command);
    this.toast.info('Voice command removed.');
    this.cdr.markForCheck();
  }

  previewVoiceCommand(item: VoiceCommandPreset): void {
    this.todoService.speakOnce(item.command);
  }

  // Employee Role actions
  addEmployeeRole(): void {
    if (!this.requireAdd()) return;
    const clean = this.newEmployeeRole.trim();
    if (!clean) {
      this.toast.error('Please enter a role name.');
      return;
    }
    if (this.masterList.addEmployeeRole(clean)) {
      this.toast.success(`Role "${clean}" added!`);
      this.newEmployeeRole = '';
    } else {
      this.toast.error(`Role "${clean}" already exists.`);
    }
    this.cdr.markForCheck();
  }

  startEditEmployeeRole(role: string): void {
    if (!this.requireEdit()) return;
    this.editingEmployeeRole = role;
    this.editEmployeeRoleValue = role;
  }

  cancelEditEmployeeRole(): void {
    this.editingEmployeeRole = null;
    this.editEmployeeRoleValue = '';
  }

  saveEditEmployeeRole(oldRole: string): void {
    const clean = this.editEmployeeRoleValue.trim();
    if (!clean) {
      this.toast.error('Role name cannot be empty.');
      return;
    }
    if (this.masterList.updateEmployeeRole(oldRole, clean)) {
      this.toast.success(`Role updated to "${clean}"!`);
      this.editingEmployeeRole = null;
      this.editEmployeeRoleValue = '';
    }
    this.cdr.markForCheck();
  }

  deleteEmployeeRole(role: string): void {
    if (!this.requireEdit()) return;
    this.masterList.deleteEmployeeRole(role);
    this.toast.info(`Role "${role}" removed.`);
    this.cdr.markForCheck();
  }

  // Responsibility actions
  addResponsibility(): void {
    if (!this.requireAdd()) return;
    const clean = this.newResponsibility.trim();
    if (!clean) {
      this.toast.error('Please enter a responsibility.');
      return;
    }
    if (this.masterList.addResponsibility(clean)) {
      this.toast.success(`Responsibility "${clean}" added!`);
      this.newResponsibility = '';
    } else {
      this.toast.error(`Responsibility "${clean}" already exists.`);
    }
    this.cdr.markForCheck();
  }

  startEditResponsibility(resp: string): void {
    if (!this.requireEdit()) return;
    this.editingResponsibility = resp;
    this.editResponsibilityValue = resp;
  }

  cancelEditResponsibility(): void {
    this.editingResponsibility = null;
    this.editResponsibilityValue = '';
  }

  saveEditResponsibility(oldResp: string): void {
    const clean = this.editResponsibilityValue.trim();
    if (!clean) {
      this.toast.error('Responsibility cannot be empty.');
      return;
    }
    if (this.masterList.updateResponsibility(oldResp, clean)) {
      this.toast.success(`Responsibility updated to "${clean}"!`);
      this.editingResponsibility = null;
      this.editResponsibilityValue = '';
    }
    this.cdr.markForCheck();
  }

  deleteResponsibility(resp: string): void {
    if (!this.requireEdit()) return;
    this.masterList.deleteResponsibility(resp);
    this.toast.info(`Responsibility "${resp}" removed.`);
    this.cdr.markForCheck();
  }
}
