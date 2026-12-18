import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { SidebarComponent } from '../sidebar/sidebar';
import { ToastContainerComponent } from '../toast-container/toast-container';
import { TodoService } from '../../services/todo.service';
import { ToastService } from '../../services/toast.service';
import { AuthService } from '../../services/auth.service';
import { MasterListService } from '../../services/master-list.service';
import { AlarmMode, TODO_STATUSES, TodoItem, TodoStatus } from '../../models/todo.model';

@Component({
  selector: 'app-todo-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, SidebarComponent, ToastContainerComponent],
  templateUrl: './todo-list.html',
  styleUrls: ['./todo-list.css']
})
export class TodoListComponent implements OnInit {
  readonly todoService = inject(TodoService);
  readonly masterList = inject(MasterListService);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);

  readonly statuses = TODO_STATUSES;
  readonly createStatuses: TodoStatus[] = ['Pending', 'Notify'];
  readonly activeFilter = signal<'ALL' | TodoStatus>('ALL');
  readonly showFilters = signal<boolean>(false);
  readonly draftFilter = signal<'ALL' | TodoStatus>('ALL');
  isLoading = false;

  // Add form state (default Alarm = 'loop' so Date is hidden by default)
  newDescription = '';
  newStatus: TodoStatus = 'Pending';
  newAlarmMode: AlarmMode = 'loop';
  newNotifyDate = '';
  newNotifyTime = '';
  newVoiceCommand = '';
  newVoiceReply = '';

  // Inline edit state
  editingId: number | null = null;
  editDescription = '';
  editStatus: TodoStatus = 'New';
  editAlarmMode: AlarmMode = 'once';
  editNotifyDate = '';
  editNotifyTime = '';
  editVoiceCommand = '';
  editVoiceReply = '';

  readonly filteredTodos = computed(() => {
    const filter = this.activeFilter();
    const list = this.todoService.todos();
    if (filter === 'ALL') return list;
    return list.filter((t) => t.status === filter);
  });

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      const qDate = params.get('date');
      const qTime = params.get('time');
      if (qDate || qTime) {
        this.newStatus = 'Notify';
        if (qDate) {
          this.newAlarmMode = 'once';
          this.newNotifyDate = qDate;
        }
        if (qTime) {
          this.newNotifyTime = qTime;
        }
      }
    });

    this.isLoading = true;
    this.todoService.getTodos().subscribe({
      next: () => {
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
        this.toast.error('Unable to load To-Do list.');
      }
    });
  }

  countByStatus(status: 'ALL' | TodoStatus): number {
    const list = this.todoService.todos();
    if (status === 'ALL') return list.length;
    return list.filter((t) => t.status === status).length;
  }

  toggleFilters(): void {
    if (!this.showFilters()) {
      this.draftFilter.set(this.activeFilter());
    }
    this.showFilters.update((v) => !v);
  }

  applyFilters(): void {
    this.activeFilter.set(this.draftFilter());
    this.showFilters.set(false);
  }

  clearFilters(): void {
    this.activeFilter.set('ALL');
    this.draftFilter.set('ALL');
    this.showFilters.set(false);
  }

  onNewStatusChange(): void {
    if (this.newStatus === 'Notify' && this.newAlarmMode === 'once' && !this.newNotifyDate) {
      this.newNotifyDate = this.getTodayDateStr();
    }
    this.requestNotificationPermissionIfNeeded(this.newStatus);
  }

  onNewAlarmModeChange(): void {
    if (this.newAlarmMode === 'once') {
      if (!this.newNotifyDate) {
        this.newNotifyDate = this.getTodayDateStr();
      }
    } else {
      this.newNotifyDate = '';
    }
  }

  onEditAlarmModeChange(): void {
    if (this.editAlarmMode === 'once') {
      if (!this.editNotifyDate) {
        this.editNotifyDate = this.getTodayDateStr();
      }
    } else {
      this.editNotifyDate = '';
    }
  }

  onNewVoiceCommandChange(cmd: string): void {
    const matchedReply = this.masterList.findReplyForCommand(cmd);
    if (matchedReply) {
      this.newVoiceReply = matchedReply;
    }
  }

  onEditVoiceCommandChange(cmd: string): void {
    const matchedReply = this.masterList.findReplyForCommand(cmd);
    if (matchedReply) {
      this.editVoiceReply = matchedReply;
    }
  }

  addTodo(): void {
    if (!this.auth.can('todoList', 'add')) {
      this.toast.warning('You do not have permission to add tasks.');
      return;
    }
    const desc = this.newDescription.trim();
    if (!desc) {
      this.toast.error('Please enter a task description.');
      return;
    }

    if (this.newStatus === 'Notify' && this.newAlarmMode === 'once' && !this.newNotifyDate && this.newNotifyTime) {
      this.newNotifyDate = this.getTodayDateStr();
    }

    this.requestNotificationPermissionIfNeeded(this.newStatus);

    this.todoService.createTodo({
      description: desc,
      status: this.newStatus,
      alarmMode: this.newAlarmMode,
      notifyDate: this.newAlarmMode === 'once' ? (this.newNotifyDate || null) : null,
      notifyTime: this.newNotifyTime || null,
      voiceCommand: this.newVoiceCommand.trim() || null,
      voiceReply: this.newVoiceReply.trim() || null
    }).subscribe({
      next: () => {
        this.toast.success('To-Do item added!');
        this.newDescription = '';
        this.newStatus = 'Pending';
        this.newAlarmMode = 'loop';
        this.newNotifyDate = '';
        this.newNotifyTime = '';
        this.newVoiceCommand = '';
        this.newVoiceReply = '';
      },
      error: (err) => this.toast.error(err?.error?.message || 'Failed to add To-Do item.')
    });
  }

  onQuickStatusChange(todo: TodoItem, status: TodoStatus): void {
    if (!todo.id || todo.status === status) return;
    this.requestNotificationPermissionIfNeeded(status);

    const payload: Partial<TodoItem> = { status };
    if (status === 'Notify' && (todo.alarmMode || 'once') === 'once' && !todo.notifyDate) {
      payload.notifyDate = this.getTodayDateStr();
    }

    this.todoService.updateTodo(todo.id, payload).subscribe({
      next: () => {
        this.toast.success(`Status updated to ${status}.`);
      },
      error: () => this.toast.error('Failed to update status.')
    });
  }

  startEdit(todo: TodoItem): void {
    if (!this.auth.can('todoList', 'edit')) {
      this.toast.warning('You do not have permission to edit tasks.');
      return;
    }
    this.editingId = todo.id ?? null;
    this.editDescription = todo.description;
    this.editStatus = todo.status;
    this.editAlarmMode = todo.alarmMode || 'once';
    this.editNotifyDate = todo.notifyDate || '';
    this.editNotifyTime = todo.notifyTime || '';
    this.editVoiceCommand = todo.voiceCommand || '';
    this.editVoiceReply = todo.voiceReply || '';
  }

  cancelEdit(): void {
    this.editingId = null;
    this.editDescription = '';
    this.editStatus = 'New';
    this.editAlarmMode = 'once';
    this.editNotifyDate = '';
    this.editNotifyTime = '';
    this.editVoiceCommand = '';
    this.editVoiceReply = '';
  }

  saveEdit(todo: TodoItem): void {
    if (!todo.id) return;
    const desc = this.editDescription.trim();
    if (!desc) {
      this.toast.error('Description cannot be empty.');
      return;
    }

    this.requestNotificationPermissionIfNeeded(this.editStatus);

    this.todoService.updateTodo(todo.id, {
      description: desc,
      status: this.editStatus,
      alarmMode: this.editAlarmMode,
      notifyDate: this.editAlarmMode === 'once' ? (this.editNotifyDate || null) : null,
      notifyTime: this.editNotifyTime || null,
      voiceCommand: this.editVoiceCommand.trim() || null,
      voiceReply: this.editVoiceReply.trim() || null
    }).subscribe({
      next: () => {
        this.toast.success('To-Do item updated!');
        this.cancelEdit();
      },
      error: (err) => this.toast.error(err?.error?.message || 'Failed to update To-Do item.')
    });
  }

  deleteTodo(todo: TodoItem): void {
    if (!this.auth.can('todoList', 'edit')) {
      this.toast.warning('You do not have permission to delete tasks.');
      return;
    }
    if (!todo.id) return;
    if (!confirm(`Delete "${todo.description}"?`)) return;
    this.todoService.deleteTodo(todo.id).subscribe({
      next: () => this.toast.info('To-Do item deleted.'),
      error: () => this.toast.error('Failed to delete To-Do item.')
    });
  }

  getStatusClass(status: TodoStatus): string {
    switch (status) {
      case 'New': return 'todo-status-new';
      case 'Pending': return 'todo-status-pending';
      case 'Notify': return 'todo-status-notify';
      case 'Done': return 'todo-status-done';
      default: return '';
    }
  }

  previewTodoVoice(todo: TodoItem): void {
    this.todoService.speakOnce(this.todoService.getSpokenText(todo));
  }

  private getTodayDateStr(): string {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  private requestNotificationPermissionIfNeeded(status: TodoStatus): void {
    if (status === 'Notify' && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  }
}
