import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Interview, InterviewResponse, SingleInterviewResponse } from '../models/interview.model';

@Injectable({
  providedIn: 'root'
})
export class InterviewService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:5000/interviews';

  getInterviews(status?: string, platform?: string): Observable<InterviewResponse> {
    let params = new HttpParams();
    if (status && status !== 'ALL') {
      params = params.set('status', status);
    }
    if (platform && platform !== 'ALL') {
      params = params.set('platform', platform);
    }
    return this.http.get<InterviewResponse>(this.apiUrl, { params });
  }

  scheduleInterview(interview: Partial<Interview>): Observable<SingleInterviewResponse> {
    return this.http.post<SingleInterviewResponse>(this.apiUrl, interview);
  }

  updateInterview(id: number, data: Partial<Interview>): Observable<SingleInterviewResponse> {
    return this.http.put<SingleInterviewResponse>(`${this.apiUrl}/${id}`, data);
  }

  deleteInterview(id: number): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(`${this.apiUrl}/${id}`);
  }
}
