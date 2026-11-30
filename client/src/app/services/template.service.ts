import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { timeout } from 'rxjs/operators';
import { EmailTemplate, SendEmailPayload } from '../models/template.model';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class TemplateService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/templates`;
  private readonly sendUrl = `${environment.apiUrl}/email/send`;

  getTemplates(position?: string): Observable<{ success: boolean; total: number; data: EmailTemplate[] }> {
    let params = new HttpParams();
    if (position && position.trim() && position !== 'ALL') {
      params = params.set('position', position.trim());
    }
    return this.http.get<{ success: boolean; total: number; data: EmailTemplate[] }>(this.baseUrl, { params }).pipe(
      timeout(5000)
    );
  }

  getTemplateById(id: number): Observable<{ success: boolean; data: EmailTemplate }> {
    return this.http.get<{ success: boolean; data: EmailTemplate }>(`${this.baseUrl}/${id}`).pipe(
      timeout(5000)
    );
  }

  createTemplate(template: Partial<EmailTemplate>): Observable<{ success: boolean; message: string; data: EmailTemplate }> {
    return this.http.post<{ success: boolean; message: string; data: EmailTemplate }>(this.baseUrl, template).pipe(
      timeout(8000)
    );
  }

  updateTemplate(id: number, template: Partial<EmailTemplate>): Observable<{ success: boolean; message: string; data: EmailTemplate }> {
    return this.http.put<{ success: boolean; message: string; data: EmailTemplate }>(`${this.baseUrl}/${id}`, template).pipe(
      timeout(8000)
    );
  }

  deleteTemplate(id: number): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(`${this.baseUrl}/${id}`).pipe(
      timeout(5000)
    );
  }

  sendEmail(payload: SendEmailPayload): Observable<{ success: boolean; message: string; simulated?: boolean }> {
    return this.http.post<{ success: boolean; message: string; simulated?: boolean }>(this.sendUrl, payload).pipe(
      timeout(10000)
    );
  }
}
