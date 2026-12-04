import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  Report, ReportListResponse, ReportSingleResponse,
  ReportNote, ReportNoteListResponse, ReportNoteSingleResponse
} from '../models/report.model';

@Injectable({
  providedIn: 'root'
})
export class ReportService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:5000/reports';
  private readonly notesUrl = 'http://localhost:5000/report-notes';

  getReports(): Observable<ReportListResponse> {
    return this.http.get<ReportListResponse>(this.apiUrl);
  }

  createReport(report: Partial<Report>): Observable<ReportSingleResponse> {
    return this.http.post<ReportSingleResponse>(this.apiUrl, report);
  }

  updateReport(id: number, report: Partial<Report>): Observable<ReportSingleResponse> {
    return this.http.put<ReportSingleResponse>(`${this.apiUrl}/${id}`, report);
  }

  deleteReport(id: number): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(`${this.apiUrl}/${id}`);
  }

  getNotes(): Observable<ReportNoteListResponse> {
    return this.http.get<ReportNoteListResponse>(this.notesUrl);
  }

  createNote(note: Partial<ReportNote>): Observable<ReportNoteSingleResponse> {
    return this.http.post<ReportNoteSingleResponse>(this.notesUrl, note);
  }

  updateNote(id: number, note: Partial<ReportNote>): Observable<ReportNoteSingleResponse> {
    return this.http.put<ReportNoteSingleResponse>(`${this.notesUrl}/${id}`, note);
  }

  deleteNote(id: number): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(`${this.notesUrl}/${id}`);
  }
}
