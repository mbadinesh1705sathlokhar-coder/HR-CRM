import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { TodoItem, TodoListResponse, TodoSingleResponse } from '../models/todo.model';

@Injectable({
  providedIn: 'root'
})
export class TodoService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/todos`;

  readonly todos = signal<TodoItem[]>([]);
  readonly nowTick = signal<number>(Date.now());
  readonly ringingAlarms = signal<TodoItem[]>([]);

  private readonly rungKeys = new Set<string>();
  private initialized = false;

  readonly notifyTodos = computed(() =>
    this.todos().filter((t) => t.status === 'Notify')
  );

  readonly dueTodos = computed(() => {
    const now = this.nowTick();
    return this.notifyTodos().filter((t) => this.isTodoDue(t, now));
  });

  readonly upcomingTodos = computed(() => {
    const now = this.nowTick();
    return this.notifyTodos()
      .filter((t) => !this.isTodoDue(t, now))
      .sort((a, b) => (this.getNotifyTimestamp(a) ?? Infinity) - (this.getNotifyTimestamp(b) ?? Infinity));
  });

  readonly bellCount = computed(() => this.notifyTodos().length);
  readonly hasDueAlarm = computed(() => this.dueTodos().length > 0);

  init(): void {
    if (this.initialized) return;
    this.initialized = true;
    this.refreshTodos();

    if (typeof window !== 'undefined') {
      setInterval(() => {
        this.nowTick.set(Date.now());
        this.checkAlarms();
      }, 5000);

      // Periodic sync with backend every 60s
      setInterval(() => {
        this.refreshTodos();
      }, 60000);
    }
  }

  refreshTodos(): void {
    this.http.get<TodoListResponse>(this.baseUrl).subscribe({
      next: (res) => {
        this.todos.set(res.data || []);
        this.nowTick.set(Date.now());
        this.checkAlarms();
      },
      error: () => {
        // Silently ignore if backend is temporarily unreachable
      }
    });
  }

  getTodos(): Observable<TodoListResponse> {
    return this.http.get<TodoListResponse>(this.baseUrl).pipe(
      tap((res) => {
        this.todos.set(res.data || []);
        this.nowTick.set(Date.now());
        this.checkAlarms();
      })
    );
  }

  createTodo(payload: Partial<TodoItem>): Observable<TodoSingleResponse> {
    return this.http.post<TodoSingleResponse>(this.baseUrl, payload).pipe(
      tap((res) => {
        if (res.data) {
          this.todos.update((list) => [res.data, ...list]);
          this.nowTick.set(Date.now());
          this.checkAlarms();
        }
      })
    );
  }

  updateTodo(id: number, payload: Partial<TodoItem>): Observable<TodoSingleResponse> {
    return this.http.put<TodoSingleResponse>(`${this.baseUrl}/${id}`, payload).pipe(
      tap((res) => {
        if (res.data) {
          this.todos.update((list) => list.map((item) => (item.id === id ? res.data : item)));
          if (res.data.status !== 'Notify') {
            this.dismissAlarm(id);
          }
          this.nowTick.set(Date.now());
          this.checkAlarms();
        }
      })
    );
  }

  deleteTodo(id: number): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(`${this.baseUrl}/${id}`).pipe(
      tap(() => {
        this.todos.update((list) => list.filter((item) => item.id !== id));
        this.dismissAlarm(id);
      })
    );
  }

  markDone(todo: TodoItem): Observable<TodoSingleResponse> {
    return this.updateTodo(todo.id!, { status: 'Done' });
  }

  snoozeTodo(todo: TodoItem, minutes = 5): Observable<TodoSingleResponse> {
    const next = new Date(Date.now() + minutes * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    const notifyDate = `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}`;
    const notifyTime = `${pad(next.getHours())}:${pad(next.getMinutes())}`;
    this.dismissAlarm(todo.id!);
    return this.updateTodo(todo.id!, {
      status: 'Notify',
      notifyDate,
      notifyTime
    });
  }

  dismissAlarm(id: number): void {
    this.ringingAlarms.update((list) => list.filter((item) => item.id !== id));
  }

  getNotifyTimestamp(todo: TodoItem): number | null {
    if (!todo.notifyDate && !todo.notifyTime) return null;
    const today = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const datePart = todo.notifyDate || `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
    const timePart = todo.notifyTime || '09:00';
    const dt = new Date(`${datePart}T${timePart}:00`);
    return isNaN(dt.getTime()) ? null : dt.getTime();
  }

  isTodoDue(todo: TodoItem, nowMs = Date.now()): boolean {
    if (todo.status !== 'Notify') return false;
    const ts = this.getNotifyTimestamp(todo);
    if (ts === null) return true; // Immediate notification when no specific time is set
    return nowMs >= ts;
  }

  formatSchedule(todo: TodoItem): string {
    if (!todo.notifyDate && !todo.notifyTime) return 'Immediate';
    const ts = this.getNotifyTimestamp(todo);
    if (!ts) return `${todo.notifyDate || ''} ${todo.notifyTime || ''}`.trim();
    const d = new Date(ts);
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  }

  private checkAlarms(): void {
    const now = this.nowTick();
    const due = this.todos().filter((t) => this.isTodoDue(t, now));
    let triggeredAny = false;

    for (const todo of due) {
      if (!todo.id) continue;
      const key = `${todo.id}:${todo.notifyDate || ''}:${todo.notifyTime || ''}`;
      if (!this.rungKeys.has(key)) {
        this.rungKeys.add(key);
        this.ringingAlarms.update((list) => {
          if (list.some((x) => x.id === todo.id)) return list;
          return [todo, ...list];
        });
        triggeredAny = true;
        this.showBrowserNotification(todo);
      }
    }

    if (triggeredAny) {
      this.playAlarmSound();
    }
  }

  playAlarmSound(): void {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const notes = [880, 1174.66, 880, 1174.66];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = ctx.currentTime + idx * 0.18;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.16);
      });
    } catch {
      // Ignore autoplay restrictions
    }
  }

  private showBrowserNotification(todo: TodoItem): void {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission === 'granted') {
      new Notification('Sathlokhar To-Do Reminder', {
        body: todo.description
      });
    }
  }
}
