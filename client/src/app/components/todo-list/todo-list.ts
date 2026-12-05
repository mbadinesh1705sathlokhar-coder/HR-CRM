import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SidebarComponent } from '../sidebar/sidebar';
import { ToastContainerComponent } from '../toast-container/toast-container';
import { TodoService } from '../../services/todo.service';
import { ToastService } from '../../services/toast.service';
import { TODO_STATUSES, TodoItem, TodoStatus } from '../../models/todo.model';

@Component({
  selector: 'app-todo-list',
  standalone: true,
  imports: [CommonModule, FormsModule, SidebarComponent, ToastContainerComponent],
  templateUrl: './todo-list.html',
  styleUrls: ['./todo-list.css']
})
export class TodoListComponent implements OnInit {
  readonly todoService = inject(TodoService);
  private readonly toast = inject(ToastService);

  readonly statuses = TODO_STATUSES;
  readonly activeFilter = signal<'ALL' | TodoStatus>('ALL');
  isLoading = false;

  // Add form state
  newDescription = '';
  newStatus: TodoStatus = 'New';
  newNotifyDate = '';
  newNotifyTime = '';

  // Inline edit state
  editingId: number | null = null;
  editDescription = '';
  editStatus: TodoStatus = 'New';
  editNotifyDate = '';
  editNotifyTime = '';

  readonly filteredTodos = computed(() => {
    const filter = this.activeFilter();
    const list = this.todoService.todos();
    if (filter === 'ALL') return list;
    return list.filter((t) => t.status === filter);
  });

  ngOnInit(): void {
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

  onNewStatusChange(): void {
    if (this.newStatus === 'Notify' && !this.newNotifyDate) {
      this.newNotifyDate = this.getTodayDateStr();
    }
    this.requestNotificationPermissionIfNeeded(this.newStatus);
  }

  addTodo(): void {
    const desc = this.newDescription.trim();
    if (!desc) {
      this.toast.error('Please enter a task description.');
      return;
    }

    if (this.newStatus === 'Notify' && !this.newNotifyDate && this.newNotifyTime) {
      this.newNotifyDate = this.getTodayDateStr();
    }

    this.requestNotificationPermissionIfNeeded(this.newStatus);

    this.todoService.createTodo({
      description: desc,
      status: this.newStatus,
      notifyDate: this.newNotifyDate || null,
      notifyTime: this.newNotifyTime || null
    }).subscribe({
      next: () => {
        this.toast.success('To-Do item added!');
        this.newDescription = '';
        this.newStatus = 'New';
        this.newNotifyDate = '';
        this.newNotifyTime = '';
      },
      error: (err) => this.toast.error(err?.error?.message || 'Failed to add To-Do item.')
    });
  }

  onQuickStatusChange(todo: TodoItem, status: TodoStatus): void {
    if (!todo.id || todo.status === status) return;
    this.requestNotificationPermissionIfNeeded(status);

    const payload: Partial<TodoItem> = { status };
    if (status === 'Notify' && !todo.notifyDate) {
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
    this.editingId = todo.id ?? null;
    this.editDescription = todo.description;
    this.editStatus = todo.status;
    this.editNotifyDate = todo.notifyDate || '';
    this.editNotifyTime = todo.notifyTime || '';
  }

  cancelEdit(): void {
    this.editingId = null;
    this.editDescription = '';
    this.editStatus = 'New';
    this.editNotifyDate = '';
    this.editNotifyTime = '';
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
      notifyDate: this.editNotifyDate || null,
      notifyTime: this.editNotifyTime || null
    }).subscribe({
      next: () => {
        this.toast.success('To-Do item updated!');
        this.cancelEdit();
      },
      error: (err) => this.toast.error(err?.error?.message || 'Failed to update To-Do item.')
    });
  }

  deleteTodo(todo: TodoItem): void {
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
      case 'Rejected': return 'todo-status-rejected';
      default: return '';
    }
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
