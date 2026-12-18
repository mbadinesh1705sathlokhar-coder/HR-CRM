import { Component, HostListener, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { RingingAlarm, TodoService } from '../../services/todo.service';
import { ToastService } from '../../services/toast.service';
import { AuthService } from '../../services/auth.service';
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
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly isOpen = signal(false);
  readonly isProfileOpen = signal(false);
  readonly isPhotoPreviewOpen = signal(false);
  readonly isSavingPhoto = signal(false);

  toggleDropdown(event: MouseEvent): void {
    event.stopPropagation();
    this.isProfileOpen.set(false);
    this.isOpen.update((v) => !v);
    if (this.isOpen()) {
      this.todoService.refreshTodos();
    }
  }

  closeDropdown(): void {
    this.isOpen.set(false);
  }

  toggleProfileDropdown(event: MouseEvent): void {
    event.stopPropagation();
    this.isOpen.set(false);
    this.isProfileOpen.update((v) => !v);
  }

  closeProfileDropdown(): void {
    this.isProfileOpen.set(false);
  }

  openPhotoPreview(): void {
    if (!this.auth.user()?.profilePicture) return;
    this.isProfileOpen.set(false);
    this.isPhotoPreviewOpen.set(true);
  }

  closePhotoPreview(): void {
    this.isPhotoPreviewOpen.set(false);
  }

  @HostListener('document:click', ['$event'])
  onDocClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (!target.closest('.global-bell-wrap')) {
      this.isOpen.set(false);
      this.isProfileOpen.set(false);
    }
  }

  get userInitials(): string {
    const name = this.auth.user()?.name || this.auth.user()?.username || 'U';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }

  onProfilePhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.toast.error('Please select a valid image file (PNG, JPG, WEBP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 600;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Center-crop to square
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        this.saveProfilePhoto(dataUrl);
      };
      img.onerror = () => {
        this.toast.error('Could not read the selected image.');
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  }

  removeProfilePhoto(): void {
    this.saveProfilePhoto(null);
  }

  private saveProfilePhoto(dataUrl: string | null): void {
    this.isSavingPhoto.set(true);
    this.auth.updateProfilePicture(dataUrl).subscribe({
      next: () => {
        this.isSavingPhoto.set(false);
        this.toast.success(dataUrl ? 'Profile picture updated!' : 'Profile picture removed.');
      },
      error: (err) => {
        this.isSavingPhoto.set(false);
        this.toast.error(err?.error?.message || 'Failed to update profile picture.');
      }
    });
  }

  logout(): void {
    this.isProfileOpen.set(false);
    this.isOpen.set(false);
    this.todoService.stopAlarmSound();
    this.auth.logout(true);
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
