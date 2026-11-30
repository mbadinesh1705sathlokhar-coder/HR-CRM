import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { timeout } from 'rxjs/operators';
import { 
  Candidate, 
  CandidateListResponse, 
  CandidateSingleResponse, 
  CandidateQueryParams,
  PipelineStats
} from '../models/candidate.model';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class CandidateService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/candidates`;

  getCandidates(params?: CandidateQueryParams): Observable<CandidateListResponse> {
    let httpParams = new HttpParams();

    if (params) {
      if (params.page !== undefined) {
        httpParams = httpParams.set('page', params.page.toString());
      }
      if (params.limit !== undefined) {
        httpParams = httpParams.set('limit', params.limit.toString());
      }
      if (params.search && params.search.trim()) {
        httpParams = httpParams.set('search', params.search.trim());
      }
      if (params.status && params.status !== 'ALL') {
        httpParams = httpParams.set('status', params.status);
      }
      if (params.sort) {
        httpParams = httpParams.set('sort', params.sort);
      }
      if (params.startDate) {
        httpParams = httpParams.set('startDate', params.startDate);
      }
      if (params.endDate) {
        httpParams = httpParams.set('endDate', params.endDate);
      }
    }

    return this.http.get<CandidateListResponse>(this.baseUrl, { params: httpParams }).pipe(
      timeout(4000)
    );
  }

  getCandidateById(id: number): Observable<CandidateSingleResponse> {
    return this.http.get<CandidateSingleResponse>(`${this.baseUrl}/${id}`);
  }

  createCandidate(candidate: Partial<Candidate>): Observable<Candidate> {
    return this.http.post<Candidate>(this.baseUrl, candidate);
  }

  updateCandidate(id: number, candidate: Partial<Candidate>): Observable<CandidateSingleResponse> {
    return this.http.put<CandidateSingleResponse>(`${this.baseUrl}/${id}`, candidate);
  }

  deleteCandidate(id: number): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(`${this.baseUrl}/${id}`);
  }

  getStats(): Observable<{ success: boolean; data: PipelineStats }> {
    return this.http.get<{ success: boolean; data: PipelineStats }>(`${this.baseUrl}/stats`).pipe(
      timeout(4000)
    );
  }

  getAllForStats(): Observable<CandidateListResponse> {
    const params = new HttpParams().set('page', '1').set('limit', '1000');
    return this.http.get<CandidateListResponse>(this.baseUrl, { params });
  }
}
