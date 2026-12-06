import { Component, OnDestroy, OnInit, computed, inject, signal, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { WhatsAppContact, WhatsAppMessage, WhatsAppService } from '../../services/whatsapp.service';
import { ToastService } from '../../services/toast.service';
import { ThemeService } from '../../services/theme.service';
import { ToastContainerComponent } from '../toast-container/toast-container';

@Component({
  selector: 'app-whatsapp-chat',
  standalone: true,
  imports: [CommonModule, FormsModule, ToastContainerComponent],
  templateUrl: './whatsapp-chat.html',
  styleUrls: ['./whatsapp-chat.css']
})
export class WhatsAppChatComponent implements OnInit, OnDestroy {
  private readonly api = inject(WhatsAppService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  readonly themeService = inject(ThemeService);

  @ViewChild('threadEnd') threadEnd?: ElementRef<HTMLElement>;

  contacts = signal<WhatsAppContact[]>([]);
  messages = signal<WhatsAppMessage[]>([]);
  selected = signal<WhatsAppContact | null>(null);
  search = signal('');
  tab = signal<'all' | 'chats'>('chats');
  draft = '';
  loadingContacts = true;
  sending = false;
  deleting = false;

  private timer: ReturnType<typeof setInterval> | null = null;
  private preselectPhone: string | null = null;

  filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.contacts().filter(c => {
      if (this.tab() === 'chats' && !c.lastAt) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.phone.includes(q.replace(/\D/g, '') || '§');
    });
  });

  ngOnInit(): void {
    this.preselectPhone = this.route.snapshot.queryParamMap.get('phone');
    this.loadContacts(true);
    this.timer = setInterval(() => {
      this.loadContacts(false);
      if (this.selected()) this.loadMessages(false);
    }, 5000);
  }

  ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  loadContacts(initial: boolean): void {
    this.api.getContacts().subscribe({
      next: res => {
        this.contacts.set(res.data);
        this.loadingContacts = false;
        if (initial && this.preselectPhone) {
          const target = res.data.find(c => c.phone === this.normalize(this.preselectPhone!));
          if (target) {
            this.tab.set('all');
            this.select(target);
          }
          this.preselectPhone = null;
        } else if (this.selected()) {
          const fresh = res.data.find(c => c.phone === this.selected()!.phone);
          if (fresh) this.selected.set({ ...fresh, unread: 0 });
        }
      },
      error: () => {
        this.loadingContacts = false;
        if (initial) this.toast.error('Could not load WhatsApp contacts. Is the server running?');
      }
    });
  }

  select(contact: WhatsAppContact): void {
    this.selected.set(contact);
    this.messages.set([]);
    this.loadMessages(true);
  }

  loadMessages(scroll: boolean): void {
    const c = this.selected();
    if (!c) return;
    this.api.getMessages(c.phone).subscribe({
      next: res => {
        const grew = res.data.length !== this.messages().length;
        this.messages.set(res.data);
        if (scroll || grew) setTimeout(() => this.scrollToEnd(), 30);
      }
    });
  }

  send(): void {
    const c = this.selected();
    const text = this.draft.trim();
    if (!c || !text || this.sending) return;
    this.sending = true;
    this.api.send(c.phone, text).subscribe({
      next: res => {
        this.sending = false;
        this.draft = '';
        this.messages.update(m => [...m, res.data]);
        setTimeout(() => this.scrollToEnd(), 30);
        if (res.simulated) this.toast.warning(res.message, 'Simulation Mode');
        this.loadContacts(false);
      },
      error: err => {
        this.sending = false;
        this.toast.error(err?.error?.message || 'Failed to send message');
      }
    });
  }

  deleteSelectedChat(): void {
    const c = this.selected();
    if (!c || this.deleting) return;
    if (!confirm(`Delete all chat messages with ${c.name}?`)) return;
    this.deleting = true;
    this.api.deleteChat(c.phone).subscribe({
      next: () => {
        this.deleting = false;
        this.messages.set([]);
        if (!c.candidateId) {
          this.selected.set(null);
        }
        this.toast.success(`Deleted chat with ${c.name}`);
        this.loadContacts(false);
      },
      error: err => {
        this.deleting = false;
        this.toast.error(err?.error?.message || 'Failed to delete chat');
      }
    });
  }

  onEnter(event: Event): void {
    const e = event as KeyboardEvent;
    if (!e.shiftKey) {
      e.preventDefault();
      this.send();
    }
  }

  isNewDay(i: number): boolean {
    const list = this.messages();
    if (i === 0) return true;
    return new Date(list[i].createdAt).toDateString() !== new Date(list[i - 1].createdAt).toDateString();
  }

  dayLabel(iso: string): string {
    const d = new Date(iso);
    const today = new Date();
    const yest = new Date();
    yest.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return 'Today';
    if (d.toDateString() === yest.toDateString()) return 'Yesterday';
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  initials(name: string): string {
    return name.replace('+', '').split(' ').filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase() || '#';
  }

  private normalize(raw: string): string {
    let d = raw.replace(/\D/g, '');
    if (d.length === 10) d = '91' + d;
    return d;
  }

  private scrollToEnd(): void {
    this.threadEnd?.nativeElement.scrollIntoView({ block: 'end' });
  }
}
