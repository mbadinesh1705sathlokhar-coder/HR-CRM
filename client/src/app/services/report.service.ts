import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Report, ReportListResponse, ReportSingleResponse } from '../models/report.model';

@Injectable({
  providedIn: 'root'
})
export class ReportService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:5000/reports';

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
}
