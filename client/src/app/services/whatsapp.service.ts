import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { timeout } from 'rxjs/operators';
import { environment } from '../../environments/environment';

export interface WhatsAppContact {
  phone: string;
  displayPhone: string;
  name: string;
  candidateId: number | null;
  jobPosition: string | null;
  candidateStatus: string | null;
  lastMessage: string | null;
  lastDirection: 'in' | 'out' | null;
  lastAt: string | null;
  unread: number;
}

export interface WhatsAppMessage {
  id: number;
  phone: string;
  direction: 'in' | 'out';
  body: string;
  status: string;
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class WhatsAppService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/whatsapp`;

  getContacts(): Observable<{ success: boolean; data: WhatsAppContact[] }> {
    return this.http.get<{ success: boolean; data: WhatsAppContact[] }>(`${this.baseUrl}/contacts`).pipe(timeout(10000));
  }

  getMessages(phone: string): Observable<{ success: boolean; data: WhatsAppMessage[] }> {
    return this.http.get<{ success: boolean; data: WhatsAppMessage[] }>(`${this.baseUrl}/messages/${phone}`).pipe(timeout(10000));
  }

  send(phone: string, message: string): Observable<{ success: boolean; simulated: boolean; message: string; data: WhatsAppMessage }> {
    return this.http.post<{ success: boolean; simulated: boolean; message: string; data: WhatsAppMessage }>(
      `${this.baseUrl}/send`, { phone, message }
    ).pipe(timeout(20000));
  }

  deleteChat(phone: string): Observable<{ success: boolean; deleted: number; message: string }> {
    return this.http.delete<{ success: boolean; deleted: number; message: string }>(
      `${this.baseUrl}/messages/${encodeURIComponent(phone)}`
    ).pipe(timeout(10000));
  }
}
