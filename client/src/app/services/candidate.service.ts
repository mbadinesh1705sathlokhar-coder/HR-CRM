import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { timeout } from 'rxjs/operators';
import { 
  Candidate, 
  CandidateListResponse, 
  CandidateSingleResponse, 
  CandidateQueryParams,
  PipelineStats,
  MonthlyHistoryResponse,
  CandidateDateRangeResponse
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
      if (params.isFavourite !== undefined) {
        httpParams = httpParams.set('isFavourite', String(params.isFavourite));
      }
      if (params.jobPosition && params.jobPosition !== 'ALL') {
        httpParams = httpParams.set('jobPosition', params.jobPosition);
      }
      if (params.source && params.source !== 'ALL') {
        httpParams = httpParams.set('source', params.source);
      }
      if (params.createdById !== undefined && params.createdById !== 'ALL' && params.createdById !== '') {
        httpParams = httpParams.set('createdById', String(params.createdById));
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

  bulkImportCandidates(candidates: Partial<Candidate>[]): Observable<{
    success: boolean;
    importedCount: number;
    skippedCount: number;
    errors: string[];
    data: Candidate[];
  }> {
    return this.http.post<{
      success: boolean;
      importedCount: number;
      skippedCount: number;
      errors: string[];
      data: Candidate[];
    }>(`${this.baseUrl}/bulk-import`, { candidates }).pipe(timeout(60000));
  }

  updateCandidate(id: number, candidate: Partial<Candidate>): Observable<CandidateSingleResponse> {
    return this.http.put<CandidateSingleResponse>(`${this.baseUrl}/${id}`, candidate);
  }

  deleteCandidate(id: number): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(`${this.baseUrl}/${id}`);
  }

  getStats(startDate?: string, endDate?: string, jobPosition?: string, source?: string, createdById?: number | string): Observable<{ success: boolean; data: PipelineStats }> {
    let httpParams = new HttpParams();
    if (startDate) {
      httpParams = httpParams.set('startDate', startDate);
    }
    if (endDate) {
      httpParams = httpParams.set('endDate', endDate);
    }
    if (jobPosition && jobPosition !== 'ALL') {
      httpParams = httpParams.set('jobPosition', jobPosition);
    }
    if (source && source !== 'ALL') {
      httpParams = httpParams.set('source', source);
    }
    if (createdById !== undefined && createdById !== 'ALL' && createdById !== '') {
      httpParams = httpParams.set('createdById', String(createdById));
    }
    return this.http.get<{ success: boolean; data: PipelineStats }>(`${this.baseUrl}/stats`, { params: httpParams }).pipe(
      timeout(4000)
    );
  }

  getMonthlyHistory(): Observable<MonthlyHistoryResponse> {
    return this.http.get<MonthlyHistoryResponse>(`${this.baseUrl}/history`).pipe(
      timeout(4000)
    );
  }

  getDateRange(): Observable<CandidateDateRangeResponse> {
    return this.http.get<CandidateDateRangeResponse>(`${this.baseUrl}/date-range`).pipe(
      timeout(6000)
    );
  }

  exportCandidates(params: { startDate?: string; endDate?: string; sort?: 'newest' | 'oldest' }): Observable<{ success: boolean; totalCandidates: number; data: Candidate[] }> {
    let httpParams = new HttpParams();
    if (params.startDate) {
      httpParams = httpParams.set('startDate', params.startDate);
    }
    if (params.endDate) {
      httpParams = httpParams.set('endDate', params.endDate);
    }
    if (params.sort) {
      httpParams = httpParams.set('sort', params.sort);
    }
    return this.http.get<{ success: boolean; totalCandidates: number; data: Candidate[] }>(`${this.baseUrl}/export`, { params: httpParams }).pipe(
      timeout(30000)
    );
  }

  getAllForStats(): Observable<CandidateListResponse> {
    const params = new HttpParams().set('page', '1').set('limit', '1000');
    return this.http.get<CandidateListResponse>(this.baseUrl, { params });
  }
}
