import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ThemeService } from './services/theme.service';
import { TodoService } from './services/todo.service';
import { AuthService } from './services/auth.service';
import { NotificationBellComponent } from './components/notification-bell/notification-bell';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, NotificationBellComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit {
  protected readonly title = signal('client');
  private readonly themeService = inject(ThemeService);
  private readonly todoService = inject(TodoService);
  readonly auth = inject(AuthService);

  ngOnInit(): void {
    if (this.auth.isAuthenticated()) {
      this.auth.refreshMe();
      this.todoService.init();
    }
  }
}
