import { Injectable, NgZone, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { TodoItem, TodoListResponse, TodoSingleResponse } from '../models/todo.model';

export type AlarmPhase = 'early' | 'due';

export interface RingingAlarm {
  todo: TodoItem;
  phase: AlarmPhase;
  minutesLeft: number;
  spokenText: string;
  expectedReply: string;
  isTest?: boolean;
}

export interface PendingVoiceSnooze {
  todoId: number;
  triggerAtMs: number;
  delayLabel: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  readonly results: {
    readonly length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

@Injectable({
  providedIn: 'root'
})
export class TodoService {
  private readonly http = inject(HttpClient);
  private readonly ngZone = inject(NgZone);
  private readonly baseUrl = `${environment.apiUrl}/todos`;

  readonly EARLY_REMINDER_MINUTES = 5;
  readonly VOICE_REPEAT_COUNT = 7;
  private readonly EARLY_REMINDER_MS = this.EARLY_REMINDER_MINUTES * 60 * 1000;
  private readonly LISTEN_WINDOW_MS = 6000;
  private readonly VOICE_SNOOZE_STORAGE_KEY = 'sathlokhar_pending_voice_snoozes';

  readonly todos = signal<TodoItem[]>([]);
  readonly nowTick = signal<number>(Date.now());
  readonly ringingAlarms = signal<RingingAlarm[]>([]);
  readonly isSoundPlaying = signal<boolean>(false);
  readonly voiceRepeatCurrent = signal<number>(0);
  readonly isListeningForReply = signal<boolean>(false);
  readonly lastHeardTranscript = signal<string>('');
  readonly micError = signal<string | null>(null);
  readonly pendingVoiceSnoozes = signal<PendingVoiceSnooze[]>(this.loadPendingVoiceSnoozes());

  private readonly rungKeys = new Set<string>();
  private readonly loopResetKeys = new Set<string>();
  private initialized = false;
  private audioCtx: AudioContext | null = null;
  private voiceLoopTimer: ReturnType<typeof setTimeout> | null = null;
  private voiceWatchdogTimer: ReturnType<typeof setTimeout> | null = null;
  private soundFallbackTimer: ReturnType<typeof setInterval> | null = null;
  private activeRecognition: SpeechRecognitionLike | null = null;
  private voiceSessionId = 0;

  readonly notifyTodos = computed(() =>
    this.todos().filter((t) => t.status === 'Notify')
  );

  readonly dueTodos = computed(() => {
    const now = this.nowTick();
    return this.notifyTodos().filter((t) => this.isTodoDue(t, now));
  });

  readonly soonTodos = computed(() => {
    const now = this.nowTick();
    return this.notifyTodos()
      .filter((t) => this.isTodoSoon(t, now))
      .sort((a, b) => (this.getNotifyTimestamp(a) ?? Infinity) - (this.getNotifyTimestamp(b) ?? Infinity));
  });

  readonly upcomingTodos = computed(() => {
    const now = this.nowTick();
    return this.notifyTodos()
      .filter((t) => !this.isTodoDue(t, now) && !this.isTodoSoon(t, now))
      .sort((a, b) => (this.getNotifyTimestamp(a) ?? Infinity) - (this.getNotifyTimestamp(b) ?? Infinity));
  });

  readonly bellCount = computed(() => this.notifyTodos().length);
  readonly hasDueAlarm = computed(() => this.dueTodos().length > 0 || this.soonTodos().length > 0);

  init(): void {
    if (this.initialized) return;
    this.initialized = true;
    this.setupAudioAndVoiceUnlock();
    this.refreshTodos();

    if (typeof window !== 'undefined') {
      setInterval(() => {
        this.nowTick.set(Date.now());
        this.checkAlarms();
      }, 2000);

      // Periodic sync with backend every 60s
      setInterval(() => {
        this.refreshTodos();
      }, 60000);
    }
  }

  private setupAudioAndVoiceUnlock(): void {
    if (typeof window === 'undefined') return;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }
    const unlock = () => {
      const ctx = this.getAudioContext();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.getVoices();
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.audioCtx = new AudioCtx();
    }
    return this.audioCtx;
  }

  private getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
    if (typeof window === 'undefined') return null;
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    return w.SpeechRecognition || w.webkitSpeechRecognition || null;
  }

  isSpeechRecognitionSupported(): boolean {
    return this.getSpeechRecognitionCtor() !== null;
  }

  refreshTodos(): void {
    try {
      if (!localStorage.getItem('sathlokhar_auth_token')) return;
    } catch {
      return;
    }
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
          if (res.data.status === 'Done') {
            this.clearPendingVoiceSnooze(id);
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
        this.clearPendingVoiceSnooze(id);
      })
    );
  }

  markDone(todo: TodoItem): Observable<TodoSingleResponse> {
    this.dismissAlarm(todo.id!);
    return this.updateTodo(todo.id!, { status: 'Done' });
  }

  snoozeTodo(todo: TodoItem, minutes = 5): Observable<TodoSingleResponse> {
    if (todo.alarmMode === 'loop' && todo.id) {
      // Keep the permanent daily loop time untouched in DB; re-ring once after `minutes`
      const id = todo.id;
      const spokenText = this.getSpokenText(todo);
      const expectedReply = this.getExpectedReply(todo);
      this.dismissAlarm(id);
      if (typeof window !== 'undefined') {
        setTimeout(() => {
          const latest = this.todos().find((t) => t.id === id);
          if (!latest || latest.status !== 'Notify') return;
          this.ringingAlarms.update((list) => {
            const filtered = list.filter((x) => x.todo.id !== id);
            return [{ todo: latest, phase: 'due', minutesLeft: 0, spokenText, expectedReply }, ...filtered];
          });
          this.startVoiceAlarmLoop(id, spokenText, expectedReply);
        }, minutes * 60 * 1000);
      }
      return new Observable<TodoSingleResponse>((subscriber) => {
        subscriber.next({ success: true, data: todo });
        subscriber.complete();
      });
    }

    const next = new Date(Date.now() + minutes * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    const notifyDate = `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}`;
    const notifyTime = `${pad(next.getHours())}:${pad(next.getMinutes())}`;

    // Skip early pop reminder when snoozing <= 5 minutes so it stays quiet until snoozed time
    if (todo.id && minutes <= this.EARLY_REMINDER_MINUTES) {
      this.rungKeys.add(`early:${todo.id}:once:${notifyDate}:${notifyTime}`);
    }

    this.dismissAlarm(todo.id!);
    return this.updateTodo(todo.id!, {
      status: 'Notify',
      alarmMode: 'once',
      notifyDate,
      notifyTime
    });
  }

  dismissAlarm(id: number): void {
    const hadAlarm = this.ringingAlarms().some((item) => item.todo.id === id);
    if (!hadAlarm) return;
    this.ringingAlarms.update((list) => list.filter((item) => item.todo.id !== id));
    if (this.ringingAlarms().length === 0) {
      this.stopAlarmSound();
    }
  }

  stopAlarmSound(): void {
    this.voiceSessionId += 1;
    if (this.voiceLoopTimer) {
      clearTimeout(this.voiceLoopTimer);
      this.voiceLoopTimer = null;
    }
    if (this.voiceWatchdogTimer) {
      clearTimeout(this.voiceWatchdogTimer);
      this.voiceWatchdogTimer = null;
    }
    if (this.soundFallbackTimer) {
      clearInterval(this.soundFallbackTimer);
      this.soundFallbackTimer = null;
    }
    this.stopRecognition();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.voiceRepeatCurrent.set(0);
    this.isSoundPlaying.set(false);
    this.isListeningForReply.set(false);
  }

  private stopRecognition(): void {
    if (this.activeRecognition) {
      try {
        this.activeRecognition.onresult = null;
        this.activeRecognition.onerror = null;
        this.activeRecognition.onend = null;
        this.activeRecognition.abort();
      } catch {
        // Ignore abort errors
      }
      this.activeRecognition = null;
    }
    this.isListeningForReply.set(false);
  }

  getSpokenText(todo: TodoItem): string {
    const custom = (todo.voiceCommand || '').trim();
    if (custom) return custom;
    return `Captain, it's time for ${todo.description}`;
  }

  getExpectedReply(todo: TodoItem): string {
    const custom = (todo.voiceReply || '').trim();
    return custom || "I'm coming";
  }

  private formatLocalDateStr(d: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  getNotifyTimestamp(todo: TodoItem, nowMs = Date.now()): number | null {
    if (todo.alarmMode === 'loop') {
      if (!todo.notifyTime) return null;
      const todayStr = this.formatLocalDateStr(new Date(nowMs));
      const todayTarget = new Date(`${todayStr}T${todo.notifyTime}:00`).getTime();
      if (isNaN(todayTarget)) return null;
      // Within today's upcoming or active 2-minute trigger window
      if (nowMs <= todayTarget + 2 * 60 * 1000) {
        return todayTarget;
      }
      // Today's occurrence has passed — schedule next occurrence for tomorrow
      return todayTarget + 24 * 60 * 60 * 1000;
    }

    if (!todo.notifyDate && !todo.notifyTime) return null;
    const datePart = todo.notifyDate || this.formatLocalDateStr(new Date(nowMs));
    const timePart = todo.notifyTime || '09:00';
    const dt = new Date(`${datePart}T${timePart}:00`);
    return isNaN(dt.getTime()) ? null : dt.getTime();
  }

  isTodoDue(todo: TodoItem, nowMs = Date.now()): boolean {
    if (todo.status !== 'Notify') return false;
    if (todo.alarmMode === 'loop') {
      if (!todo.notifyTime) return false;
      const ts = this.getNotifyTimestamp(todo, nowMs);
      if (ts === null) return false;
      return nowMs >= ts && nowMs <= ts + 2 * 60 * 1000;
    }
    const ts = this.getNotifyTimestamp(todo, nowMs);
    if (ts === null) return true;
    return nowMs >= ts;
  }

  isTodoSoon(todo: TodoItem, nowMs = Date.now()): boolean {
    if (todo.status !== 'Notify') return false;
    const ts = this.getNotifyTimestamp(todo, nowMs);
    if (ts === null) return false;
    return nowMs >= ts - this.EARLY_REMINDER_MS && nowMs < ts;
  }

  getMinutesUntil(todo: TodoItem, nowMs = Date.now()): number {
    const ts = this.getNotifyTimestamp(todo, nowMs);
    if (ts === null) return 0;
    return Math.max(0, Math.ceil((ts - nowMs) / 60000));
  }

  formatSchedule(todo: TodoItem): string {
    if (todo.alarmMode === 'loop') {
      if (!todo.notifyTime) return 'Daily';
      const todayStr = this.formatLocalDateStr(new Date());
      const d = new Date(`${todayStr}T${todo.notifyTime}:00`);
      if (isNaN(d.getTime())) return `Daily • ${todo.notifyTime}`;
      const timeStr = d.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
      return `Daily • ${timeStr}`;
    }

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

  speakOnce(text: string): void {
    const clean = (text || '').trim();
    if (!clean || typeof window === 'undefined') return;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = this.buildUtterance(clean);
      window.speechSynthesis.speak(utterance);
    } else {
      this.playNotificationPop();
    }
  }

  /**
   * Requests microphone permission upfront so the browser remembers "Allow"
   * before an alarm actually starts speaking.
   */
  async ensureMicrophonePermission(): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return true;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      this.micError.set(null);
      return true;
    } catch {
      this.micError.set('Microphone access is blocked. Click the lock/mic icon in the browser address bar and select Allow.');
      return false;
    }
  }

  /**
   * Launches an interactive live test alarm so the user can hear the spoken command
   * AND test stopping it hands-free by saying their Reply phrase (also unlocks mic & notifications).
   */
  async testVoiceWithReply(sampleCommand?: string, sampleReply?: string): Promise<void> {
    const ctx = this.getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }

    // Request mic permission first so the Allow popup doesn't block the listening window
    await this.ensureMicrophonePermission();

    const command = (sampleCommand || '').trim() || "Captain, it's morning prayer";
    const reply = (sampleReply || '').trim() || "I'm coming";

    const testTodo: TodoItem = {
      id: -1,
      description: 'Test Voice Alarm',
      status: 'Notify',
      voiceCommand: command,
      voiceReply: reply
    };

    this.ringingAlarms.update((list) => {
      const filtered = list.filter((x) => x.todo.id !== -1);
      return [
        {
          todo: testTodo,
          phase: 'due',
          minutesLeft: 0,
          spokenText: command,
          expectedReply: reply,
          isTest: true
        },
        ...filtered
      ];
    });

    this.startVoiceAlarmLoop(-1, command, reply);
  }

  private checkAlarms(): void {
    const now = this.nowTick();
    this.resetDailyLoopTodosIfNewDay(now);
    const dueVoiceSnoozeTodo = this.checkPendingVoiceSnoozes(now);
    const soon = this.todos().filter((t) => this.isTodoSoon(t, now));
    const due = this.todos().filter((t) => this.isTodoDue(t, now));
    let triggeredEarly = false;
    let dueTodoToSpeak: TodoItem | null = dueVoiceSnoozeTodo;

    // 1. Live-update countdown on open early-reminder cards
    if (this.ringingAlarms().some((a) => a.phase === 'early')) {
      this.ringingAlarms.update((list) =>
        list.map((a) =>
          a.phase === 'early'
            ? { ...a, minutesLeft: this.getMinutesUntil(a.todo, now) }
            : a
        )
      );
    }

    // 2. Stage 1 (5 minutes before, e.g. 1:00 PM for 1:05 PM): Normal notification pop reminder
    for (const todo of soon) {
      if (!todo.id) continue;
      const mode = todo.alarmMode || 'once';
      const ts = this.getNotifyTimestamp(todo, now);
      const occDate = ts ? this.formatLocalDateStr(new Date(ts)) : (todo.notifyDate || '');
      const key = `early:${todo.id}:${mode}:${occDate}:${todo.notifyTime || ''}`;
      if (!this.rungKeys.has(key)) {
        this.rungKeys.add(key);
        const minutesLeft = this.getMinutesUntil(todo, now);
        const spokenText = this.getSpokenText(todo);
        const expectedReply = this.getExpectedReply(todo);
        this.ringingAlarms.update((list) => {
          const filtered = list.filter((x) => x.todo.id !== todo.id);
          return [{ todo, phase: 'early', minutesLeft, spokenText, expectedReply }, ...filtered];
        });
        triggeredEarly = true;
        this.showBrowserNotification(todo, 'early', minutesLeft);
      }
    }

    // 3. Stage 2 (Exact scheduled time, e.g. 1:05 PM): Voice alarm repeating 7x & listening for Reply
    for (const todo of due) {
      if (!todo.id) continue;
      const mode = todo.alarmMode || 'once';
      const ts = this.getNotifyTimestamp(todo, now);
      const occDate = ts ? this.formatLocalDateStr(new Date(ts)) : (todo.notifyDate || '');
      const key = `due:${todo.id}:${mode}:${occDate}:${todo.notifyTime || ''}`;
      if (!this.rungKeys.has(key)) {
        this.rungKeys.add(key);
        const spokenText = this.getSpokenText(todo);
        const expectedReply = this.getExpectedReply(todo);
        this.ringingAlarms.update((list) => {
          const filtered = list.filter((x) => x.todo.id !== todo.id);
          return [{ todo, phase: 'due', minutesLeft: 0, spokenText, expectedReply }, ...filtered];
        });
        dueTodoToSpeak = todo;
        this.showBrowserNotification(todo, 'due', 0);
      }
    }

    if (dueTodoToSpeak && dueTodoToSpeak.id) {
      this.startVoiceAlarmLoop(
        dueTodoToSpeak.id,
        this.getSpokenText(dueTodoToSpeak),
        this.getExpectedReply(dueTodoToSpeak)
      );
    } else if (triggeredEarly) {
      // Gentle single notification pop sound 5 minutes before
      this.playNotificationPop();
    }
  }

  private startVoiceAlarmLoop(todoId: number, spokenText: string, expectedReply: string): void {
    this.stopAlarmSound();
    const sessionId = ++this.voiceSessionId;
    this.isSoundPlaying.set(true);
    this.lastHeardTranscript.set('');
    this.micError.set(null);

    // Quick attention chime before speaking
    this.playNotificationPop();

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      let count = 1;
      this.voiceRepeatCurrent.set(count);
      this.soundFallbackTimer = setInterval(() => {
        if (this.voiceSessionId !== sessionId || this.ringingAlarms().length === 0 || count >= this.VOICE_REPEAT_COUNT) {
          this.stopAlarmSound();
          return;
        }
        count += 1;
        this.voiceRepeatCurrent.set(count);
        this.playNotificationPop();
      }, 3000);
      return;
    }

    const speakIteration = (iteration: number) => {
      if (this.voiceSessionId !== sessionId || this.ringingAlarms().length === 0) {
        return;
      }
      if (iteration > this.VOICE_REPEAT_COUNT) {
        this.stopAlarmSound();
        return;
      }

      // Pause mic while speaking so the alarm doesn't hear itself
      this.stopRecognition();
      this.voiceRepeatCurrent.set(iteration);
      window.speechSynthesis.cancel();

      const utterance = this.buildUtterance(spokenText);
      let advanced = false;

      const onSpeechDone = () => {
        if (advanced || this.voiceSessionId !== sessionId) return;
        advanced = true;
        if (this.voiceWatchdogTimer) {
          clearTimeout(this.voiceWatchdogTimer);
          this.voiceWatchdogTimer = null;
        }
        if (this.ringingAlarms().length === 0) {
          this.stopAlarmSound();
          return;
        }

        // Open listening window for the user's Reply phrase (e.g. "I'm coming")
        this.listenForReplyWindow(sessionId, todoId, expectedReply, () => {
          if (this.voiceSessionId !== sessionId || this.ringingAlarms().length === 0) {
            return;
          }
          if (iteration >= this.VOICE_REPEAT_COUNT) {
            this.stopAlarmSound();
            return;
          }
          speakIteration(iteration + 1);
        });
      };

      utterance.onend = onSpeechDone;
      utterance.onerror = onSpeechDone;

      // Safety watchdog in case browser speech engine stalls without firing onend
      const estimatedMs = Math.max(4500, spokenText.length * 110 + 3000);
      this.voiceWatchdogTimer = setTimeout(onSpeechDone, estimatedMs);

      window.speechSynthesis.speak(utterance);
    };

    this.voiceLoopTimer = setTimeout(() => {
      speakIteration(1);
    }, 350);
  }

  private listenForReplyWindow(
    sessionId: number,
    todoId: number,
    expectedReply: string,
    onWindowExpired: () => void
  ): void {
    const RecognitionCtor = this.getSpeechRecognitionCtor();
    if (!RecognitionCtor) {
      // Browser doesn't support SpeechRecognition — wait briefly then repeat
      this.voiceLoopTimer = setTimeout(onWindowExpired, 1400);
      return;
    }

    let finished = false;
    const finishWindow = () => {
      if (finished) return;
      finished = true;
      if (this.voiceLoopTimer) {
        clearTimeout(this.voiceLoopTimer);
        this.voiceLoopTimer = null;
      }
      this.stopRecognition();
      if (this.voiceSessionId === sessionId) {
        onWindowExpired();
      }
    };

    try {
      const recognition = new RecognitionCtor();
      this.activeRecognition = recognition;
      recognition.lang = (typeof navigator !== 'undefined' && navigator.language) || 'en-US';
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 5;

      recognition.onstart = () => {
        this.ngZone.run(() => {
          if (this.voiceSessionId === sessionId) {
            this.isListeningForReply.set(true);
            this.micError.set(null);
            // Start the full listening window once the microphone is actually open
            if (this.voiceLoopTimer) {
              clearTimeout(this.voiceLoopTimer);
            }
            this.voiceLoopTimer = setTimeout(finishWindow, this.LISTEN_WINDOW_MS);
          }
        });
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        if (this.voiceSessionId !== sessionId || finished) return;
        let combined = '';
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          for (let j = 0; j < result.length; j++) {
            combined += ' ' + (result[j]?.transcript || '');
          }
        }
        const cleanedDisplay = (event.results[event.results.length - 1]?.[0]?.transcript || '').trim();
        this.ngZone.run(() => {
          if (cleanedDisplay) {
            this.lastHeardTranscript.set(cleanedDisplay);
          }
          // 1. Check for spoken delay/excuse command (e.g. "Jarvis remind me after 5 minutes / 1 hour")
          const delayMinutes = this.parseVoiceRemindDelay(combined);
          if (delayMinutes !== null) {
            finished = true;
            this.handleVoiceRemindLater(todoId, delayMinutes);
            return;
          }
          // 2. Check for direct completion reply (e.g. "I'm coming")
          if (this.doesTranscriptMatchReply(combined, expectedReply)) {
            finished = true;
            this.handleVoiceReplyMatched(todoId);
          }
        });
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        this.ngZone.run(() => {
          if (this.voiceSessionId !== sessionId) return;
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            this.micError.set('Microphone permission blocked — click Allow in the browser popup or address bar.');
            finishWindow();
          } else if (event.error === 'audio-capture') {
            this.micError.set('No microphone detected — click Close Alarm to stop.');
            finishWindow();
          } else if (event.error === 'network') {
            this.micError.set('Browser speech recognition needs internet access — click Close Alarm to stop.');
          }
        });
      };

      recognition.onend = () => {
        this.ngZone.run(() => {
          this.isListeningForReply.set(false);
        });
      };

      recognition.start();
      // Fallback timer in case onstart takes too long (e.g. user hasn't clicked Allow yet)
      this.voiceLoopTimer = setTimeout(finishWindow, this.LISTEN_WINDOW_MS + 4000);
    } catch {
      this.stopRecognition();
      this.voiceLoopTimer = setTimeout(onWindowExpired, 1400);
    }
  }

  private resetDailyLoopTodosIfNewDay(nowMs: number): void {
    const todayStr = this.formatLocalDateStr(new Date(nowMs));
    for (const todo of this.todos()) {
      if (
        !todo.id ||
        todo.alarmMode !== 'loop' ||
        (todo.status !== 'Done' && todo.status !== 'Pending') ||
        !todo.updatedAt ||
        this.getPendingSnoozeForTodo(todo.id)
      ) {
        continue;
      }
      const updatedDate = new Date(todo.updatedAt);
      if (isNaN(updatedDate.getTime())) continue;
      const updatedDateStr = this.formatLocalDateStr(updatedDate);
      if (updatedDateStr < todayStr) {
        const resetKey = `${todo.id}:${todayStr}`;
        if (!this.loopResetKeys.has(resetKey)) {
          this.loopResetKeys.add(resetKey);
          this.updateTodo(todo.id, { status: 'Notify' }).subscribe({
            error: () => {
              this.loopResetKeys.delete(resetKey);
            }
          });
        }
      }
    }
  }

  private handleVoiceReplyMatched(todoId: number): void {
    this.stopAlarmSound();
    this.dismissAlarm(todoId);
    this.clearPendingVoiceSnooze(todoId);

    const matchedTodo = this.todos().find((t) => t.id === todoId);
    if (todoId > 0 && matchedTodo && (matchedTodo.status === 'Notify' || matchedTodo.status === 'Pending')) {
      this.updateTodo(todoId, { status: 'Done' }).subscribe({
        error: () => {}
      });
    }

    if (typeof window !== 'undefined') {
      setTimeout(() => {
        this.speakOnce('Ok Captain, copied');
      }, 120);
    } else {
      this.speakOnce('Ok Captain, copied');
    }
  }

  private handleVoiceRemindLater(todoId: number, delayMinutes: number): void {
    this.stopAlarmSound();
    this.dismissAlarm(todoId);

    const delayLabel = this.formatDelayLabel(delayMinutes);
    const triggerAtMs = Date.now() + delayMinutes * 60 * 1000;

    if (todoId > 0) {
      const matchedTodo = this.todos().find((t) => t.id === todoId);
      // Save pending voice snooze so it fires automatically after `delayMinutes` even across refreshes
      this.setPendingVoiceSnooze({ todoId, triggerAtMs, delayLabel });

      if (matchedTodo) {
        const nextDate = new Date(triggerAtMs);
        const pad = (n: number) => String(n).padStart(2, '0');
        const nextDateStr = `${nextDate.getFullYear()}-${pad(nextDate.getMonth() + 1)}-${pad(nextDate.getDate())}`;
        const nextTimeStr = `${pad(nextDate.getHours())}:${pad(nextDate.getMinutes())}`;

        // Set status to Pending while waiting out the excuse/delay
        const payload: Partial<TodoItem> =
          matchedTodo.alarmMode === 'loop'
            ? { status: 'Pending' }
            : { status: 'Pending', notifyDate: nextDateStr, notifyTime: nextTimeStr };

        this.updateTodo(todoId, payload).subscribe({
          error: () => {}
        });
      }
    }

    this.speakOnce(`Okay Captain, reminding you after ${delayLabel}.`);
  }

  private checkPendingVoiceSnoozes(nowMs: number): TodoItem | null {
    const snoozes = this.pendingVoiceSnoozes();
    if (snoozes.length === 0) return null;

    let todoToTrigger: TodoItem | null = null;
    const remaining: PendingVoiceSnooze[] = [];
    let changed = false;

    for (const snooze of snoozes) {
      const todo = this.todos().find((t) => t.id === snooze.todoId);
      if (!todo || todo.status === 'Done') {
        changed = true;
        continue;
      }
      if (nowMs >= snooze.triggerAtMs) {
        changed = true;
        const spokenText = this.getSpokenText(todo);
        const expectedReply = this.getExpectedReply(todo);

        // Pre-mark current occurrence key so checkAlarms doesn't double-trigger on the same tick
        const mode = todo.alarmMode || 'once';
        const ts = this.getNotifyTimestamp(todo, nowMs);
        const occDate = ts ? this.formatLocalDateStr(new Date(ts)) : (todo.notifyDate || '');
        this.rungKeys.add(`due:${todo.id}:${mode}:${occDate}:${todo.notifyTime || ''}`);

        // Pop the alarm card and recite the voice command again (status stays Pending until Done/replied)
        this.ringingAlarms.update((list) => {
          const filtered = list.filter((x) => x.todo.id !== todo.id);
          return [{ todo, phase: 'due', minutesLeft: 0, spokenText, expectedReply }, ...filtered];
        });
        this.showBrowserNotification(todo, 'due', 0);
        todoToTrigger = todo;
      } else {
        remaining.push(snooze);
      }
    }

    if (changed) {
      this.pendingVoiceSnoozes.set(remaining);
      this.savePendingVoiceSnoozes(remaining);
    }

    return todoToTrigger;
  }

  getPendingSnoozeForTodo(todoId?: number): PendingVoiceSnooze | null {
    if (!todoId) return null;
    return this.pendingVoiceSnoozes().find((s) => s.todoId === todoId) || null;
  }

  formatSnoozeTriggerTime(triggerAtMs: number): string {
    return new Date(triggerAtMs).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  }

  private setPendingVoiceSnooze(entry: PendingVoiceSnooze): void {
    const updated = [
      entry,
      ...this.pendingVoiceSnoozes().filter((s) => s.todoId !== entry.todoId)
    ];
    this.pendingVoiceSnoozes.set(updated);
    this.savePendingVoiceSnoozes(updated);
  }

  private clearPendingVoiceSnooze(todoId: number): void {
    const current = this.pendingVoiceSnoozes();
    if (!current.some((s) => s.todoId === todoId)) return;
    const updated = current.filter((s) => s.todoId !== todoId);
    this.pendingVoiceSnoozes.set(updated);
    this.savePendingVoiceSnoozes(updated);
  }

  private loadPendingVoiceSnoozes(): PendingVoiceSnooze[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(this.VOICE_SNOOZE_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private savePendingVoiceSnoozes(list: PendingVoiceSnooze[]): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(this.VOICE_SNOOZE_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Ignore storage quota errors
    }
  }

  private formatDelayLabel(minutes: number): string {
    if (minutes >= 60 && minutes % 60 === 0) {
      const hrs = minutes / 60;
      return `${hrs} ${hrs === 1 ? 'hour' : 'hours'}`;
    }
    if (minutes > 60) {
      const hrs = Math.floor(minutes / 60);
      const mins = minutes % 60;
      return `${hrs} ${hrs === 1 ? 'hour' : 'hours'} and ${mins} ${mins === 1 ? 'minute' : 'minutes'}`;
    }
    return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
  }

  /**
   * Parses spoken reminder delays such as:
   * - "Jarvis remind me after 5 minutes" / "remind me in 10 mins"
   * - "Jarvis remind me after 1 hour" / "after an hour" / "after half an hour"
   * - "after 2 hours 30 minutes" / "snooze 5 minutes" / "wait 15 minutes"
   * Returns total delay in minutes (1..1440), or null if no delay command was detected.
   */
  parseVoiceRemindDelay(heard: string): number | null {
    const norm = this.normalizeSpeechText(heard);
    if (!norm) return null;

    // Require an intent keyword so casual speech doesn't accidentally snooze
    const hasIntent = /\b(remind|after|snooze|later|wait|give me|jarvis|in)\b/.test(norm);
    if (!hasIntent) return null;

    // Convert spoken number words to digits (e.g. "five minutes" -> "5 minutes", "one hour" -> "1 hour")
    const withDigits = this.replaceSpokenNumbers(norm);

    // Handle "half an hour" / "half hour"
    if (/\bhalf\s+(?:an?\s+)?(?:hour|hr)s?\b/.test(withDigits)) {
      return 30;
    }

    // Handle "one and a half hours" / "1 and a half hour"
    const andHalfHour = withDigits.match(/\b(\d+)\s+and\s+(?:a\s+)?half\s+(?:hour|hr)s?\b/);
    if (andHalfHour) {
      const hrs = parseInt(andHalfHour[1], 10);
      if (!isNaN(hrs) && hrs > 0) {
        return Math.min(1440, hrs * 60 + 30);
      }
    }

    let totalMinutes = 0;
    let matchedUnit = false;

    // Match hours (including "an hour" / "a hour" / "1.5 hours")
    const hourMatch = withDigits.match(/\b(\d+(?:\.\d+)?|a|an)\s*(?:hour|hours|hr|hrs)\b/);
    if (hourMatch) {
      const val = hourMatch[1] === 'a' || hourMatch[1] === 'an' ? 1 : parseFloat(hourMatch[1]);
      if (!isNaN(val) && val > 0) {
        totalMinutes += Math.round(val * 60);
        matchedUnit = true;
      }
    }

    // Match minutes (including "a minute" / "5 mins" / "10 minutes")
    const minMatch = withDigits.match(/\b(\d+|a|an)\s*(?:minute|minutes|min|mins)\b/);
    if (minMatch) {
      const val = minMatch[1] === 'a' || minMatch[1] === 'an' ? 1 : parseInt(minMatch[1], 10);
      if (!isNaN(val) && val > 0) {
        totalMinutes += val;
        matchedUnit = true;
      }
    }

    if (!matchedUnit || totalMinutes <= 0) return null;
    return Math.min(1440, totalMinutes);
  }

  private replaceSpokenNumbers(text: string): string {
    const tens: Record<string, number> = {
      twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60
    };
    const ones: Record<string, number> = {
      one: 1, two: 2, three: 3, four: 4, five: 5,
      six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
      eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
      sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19
    };

    // Compound tens + ones (e.g. "forty five" -> "45")
    let result = text.replace(
      /\b(twenty|thirty|forty|fifty)\s+(one|two|three|four|five|six|seven|eight|nine)\b/g,
      (_, t, o) => String(tens[t] + ones[o])
    );

    // Single tens & ones
    result = result.replace(
      /\b(twenty|thirty|forty|fifty|sixty|nineteen|eighteen|seventeen|sixteen|fifteen|fourteen|thirteen|twelve|eleven|ten|nine|eight|seven|six|five|four|three|two|one)\b/g,
      (word) => String(tens[word] ?? ones[word] ?? word)
    );

    return result;
  }

  private normalizeSpeechText(text: string): string {
    return (text || '')
      .toLowerCase()
      .replace(/['’`]/g, '')
      .replace(/\bim\b/g, 'i am')
      .replace(/\bill\b/g, 'i will')
      .replace(/\bive\b/g, 'i have')
      .replace(/\blets\b/g, 'let us')
      .replace(/\bits\b/g, 'it is')
      .replace(/\bthats\b/g, 'that is')
      .replace(/\bdont\b/g, 'do not')
      .replace(/\bokay\b/g, 'ok')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private doesTranscriptMatchReply(heard: string, expectedReply: string): boolean {
    const normHeard = this.normalizeSpeechText(heard);
    const normExpected = this.normalizeSpeechText(expectedReply);
    if (!normHeard || !normExpected) return false;
    if (normHeard.includes(normExpected)) return true;

    const heardWords = normHeard.split(' ').filter(Boolean);
    const expectedWords = normExpected.split(' ').filter((w) => w.length > 1);
    if (expectedWords.length === 0) return false;

    const matchedCount = expectedWords.filter((ew) =>
      heardWords.some((hw) => hw === ew || (ew.length >= 4 && hw.startsWith(ew.slice(0, 4))))
    ).length;

    // 1-2 word replies require all key words; 3+ word replies (e.g. "Sure lets finish him")
    // match when at least 60% of the words match (handles minor speech recognition mishearings)
    if (expectedWords.length <= 2) {
      return matchedCount === expectedWords.length;
    }
    return matchedCount / expectedWords.length >= 0.6;
  }

  private buildUtterance(text: string): SpeechSynthesisUtterance {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => v.lang === 'en-IN') ||
        voices.find((v) => v.lang.startsWith('en-US')) ||
        voices.find((v) => v.lang.startsWith('en'));
      if (preferred) {
        utterance.voice = preferred;
        utterance.lang = preferred.lang;
      }
    }
    return utterance;
  }

  playNotificationPop(): void {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const notes = [659.25, 987.77];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = ctx.currentTime + idx * 0.12;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.18);
      });
    } catch {
      // Ignore autoplay restrictions
    }
  }

  private showBrowserNotification(todo: TodoItem, phase: AlarmPhase, minutesLeft: number): void {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission === 'granted') {
      const title =
        phase === 'early'
          ? `Reminder (in ${minutesLeft} min${minutesLeft === 1 ? '' : 's'})`
          : 'Sathlokhar Voice Alarm';
      const body =
        phase === 'early'
          ? `${todo.description} — scheduled at ${this.formatSchedule(todo)}`
          : `${this.getSpokenText(todo)} (Say "${this.getExpectedReply(todo)}" to stop)`;

      new Notification(title, {
        body,
        requireInteraction: phase === 'due'
      });
    }
  }
}
