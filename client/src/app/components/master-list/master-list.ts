import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SidebarComponent } from '../sidebar/sidebar';
import { ToastContainerComponent } from '../toast-container/toast-container';
import { MasterListService, VoiceCommandPreset } from '../../services/master-list.service';
import { ToastService } from '../../services/toast.service';
import { TodoService } from '../../services/todo.service';

@Component({
  selector: 'app-master-list',
  standalone: true,
  imports: [CommonModule, FormsModule, SidebarComponent, ToastContainerComponent],
  templateUrl: './master-list.html',
  styleUrls: ['./master-list.css']
})
export class MasterListComponent implements OnInit {
  readonly masterList = inject(MasterListService);
  private readonly toast = inject(ToastService);
  private readonly todoService = inject(TodoService);
  private readonly cdr = inject(ChangeDetectorRef);

  activeTab: 'positions' | 'skills' | 'statuses' | 'qualifications' | 'sources' | 'reportDescriptions' | 'voiceCommands' = 'positions';

  // Position inputs & edit
  newPosition = '';
  editingPosition: string | null = null;
  editPositionValue = '';

  // Skill inputs & edit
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

  ngOnInit(): void {}

  // Position actions
  addPosition(): void {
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
    this.masterList.deletePosition(pos);
    this.toast.info(`Position "${pos}" removed from list.`);
    this.cdr.markForCheck();
  }

  // Skill actions
  addSkill(): void {
    const clean = this.newSkill.trim();
    if (!clean) {
      this.toast.error('Please enter a skill name.');
      return;
    }
    const success = this.masterList.addSkill(clean);
    if (success) {
      this.toast.success(`Skill "${clean}" added!`);
      this.newSkill = '';
    } else {
      this.toast.error(`Skill "${clean}" already exists.`);
    }
    this.cdr.markForCheck();
  }

  startEditSkill(sk: string): void {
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
    const success = this.masterList.updateSkill(oldSk, clean);
    if (success) {
      this.toast.success(`Skill updated to "${clean}"!`);
      this.editingSkill = null;
      this.editSkillValue = '';
    }
    this.cdr.markForCheck();
  }

  deleteSkill(sk: string): void {
    this.masterList.deleteSkill(sk);
    this.toast.info(`Skill "${sk}" removed.`);
    this.cdr.markForCheck();
  }

  // Pipeline Statuses actions
  addStatus(): void {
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
    this.masterList.deleteQualification(q);
    this.toast.info(`Qualification "${q}" removed.`);
    this.cdr.markForCheck();
  }

  // Source (Job Portal) actions
  addSource(): void {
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
    this.masterList.deleteSource(s);
    this.toast.info(`Source "${s}" removed.`);
    this.cdr.markForCheck();
  }

  // Report Description actions
  addReportDescription(): void {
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
    this.masterList.deleteReportDescription(d);
    this.toast.info(`Description "${d}" removed.`);
    this.cdr.markForCheck();
  }

  // Voice Command actions (Command + Reply CRUD)
  addVoiceCommand(): void {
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
    this.masterList.deleteVoiceCommand(item.command);
    this.toast.info('Voice command removed.');
    this.cdr.markForCheck();
  }

  previewVoiceCommand(item: VoiceCommandPreset): void {
    this.todoService.speakOnce(item.command);
  }
}
