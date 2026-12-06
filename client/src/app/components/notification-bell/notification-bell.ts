import { Component, HostListener, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { RingingAlarm, TodoService } from '../../services/todo.service';
import { ToastService } from '../../services/toast.service';
import { TodoItem } from '../../models/todo.model';

@Component({
  selector: 'app-notification-bell',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './notification-bell.html',
  styleUrls: ['./notification-bell.css']
})
export class NotificationBellComponent {
  readonly todoService = inject(TodoService);
  private readonly toast = inject(ToastService);

  readonly isOpen = signal(false);

  toggleDropdown(event: MouseEvent): void {
    event.stopPropagation();
    this.isOpen.update((v) => !v);
    if (this.isOpen()) {
      this.todoService.refreshTodos();
    }
  }

  closeDropdown(): void {
    this.isOpen.set(false);
  }

  @HostListener('document:click', ['$event'])
  onDocClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (!target.closest('.global-bell-wrap')) {
      this.isOpen.set(false);
    }
  }

  markDone(todo: TodoItem): void {
    if (!todo.id || todo.id < 0) return;
    this.todoService.markDone(todo).subscribe({
      next: () => this.toast.success('Marked as Done!'),
      error: () => this.toast.error('Failed to update task.')
    });
  }

  snooze(todo: TodoItem, minutes = 5): void {
    if (!todo.id || todo.id < 0) return;
    this.todoService.snoozeTodo(todo, minutes).subscribe({
      next: () => this.toast.info(`Snoozed for ${minutes} minutes.`),
      error: () => this.toast.error('Failed to snooze reminder.')
    });
  }

  dismissAlarm(alarm: RingingAlarm): void {
    if (!alarm.todo.id) return;
    this.todoService.dismissAlarm(alarm.todo.id);
  }

  stopSound(): void {
    this.todoService.stopAlarmSound();
  }
}
