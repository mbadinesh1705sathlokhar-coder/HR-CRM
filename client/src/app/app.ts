import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ThemeService } from './services/theme.service';
import { TodoService } from './services/todo.service';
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

  ngOnInit(): void {
    this.todoService.init();
  }
}
