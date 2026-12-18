import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ThemeService } from '../../services/theme.service';
import { AuthService } from '../../services/auth.service';
import { TodoService } from '../../services/todo.service';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './sidebar.html',
  styleUrls: ['./sidebar.css']
})
export class SidebarComponent {
  readonly themeService = inject(ThemeService);
  readonly auth = inject(AuthService);
  private readonly todoService = inject(TodoService);

  toggleTheme(): void {
    this.themeService.toggleTheme();
  }

  logout(): void {
    this.todoService.stopAlarmSound();
    this.auth.logout(true);
  }
}
