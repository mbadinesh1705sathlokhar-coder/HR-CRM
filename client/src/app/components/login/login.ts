import { Component, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { TodoService } from '../../services/todo.service';
import { ToastContainerComponent } from '../toast-container/toast-container';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, ToastContainerComponent],
  templateUrl: './login.html',
  styleUrls: ['./login.css']
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly todoService = inject(TodoService);
  private readonly cdr = inject(ChangeDetectorRef);

  username = '';
  password = '';
  showPassword = false;
  isSubmitting = false;
  errorMessage = '';

  onSubmit(): void {
    this.errorMessage = '';
    const cleanUser = this.username.trim();
    if (!cleanUser || !this.password) {
      this.errorMessage = 'Please enter both username and password.';
      return;
    }

    this.isSubmitting = true;
    this.cdr.markForCheck();

    this.auth.login(cleanUser, this.password).subscribe({
      next: () => {
        this.isSubmitting = false;
        const target = this.auth.getFirstAllowedRoute();
        if (target === '/login') {
          this.errorMessage = 'Your account has no section access assigned yet. Please contact the administrator.';
          this.auth.logout(false);
          this.cdr.markForCheck();
          return;
        }
        this.todoService.init();
        this.todoService.refreshTodos();
        this.router.navigate([target]);
      },
      error: (err) => {
        this.isSubmitting = false;
        this.errorMessage = err?.error?.message || 'Unable to sign in. Please verify your credentials and server connection.';
        this.cdr.markForCheck();
      }
    });
  }
}
