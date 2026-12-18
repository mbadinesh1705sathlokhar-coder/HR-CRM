import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Employee } from '../models/employee.model';

export interface EmployeeListResponse {
  success: boolean;
  count: number;
  data: Employee[];
}

export interface EmployeeSingleResponse {
  success: boolean;
  message?: string;
  data: Employee;
}

@Injectable({
  providedIn: 'root'
})
export class EmployeeService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/employees`;

  getEmployees(search?: string): Observable<EmployeeListResponse> {
    let params = new HttpParams();
    if (search && search.trim()) {
      params = params.set('search', search.trim());
    }
    return this.http.get<EmployeeListResponse>(this.baseUrl, { params });
  }

  getEmployeeById(id: number): Observable<EmployeeSingleResponse> {
    return this.http.get<EmployeeSingleResponse>(`${this.baseUrl}/${id}`);
  }

  createEmployee(payload: Partial<Employee>): Observable<EmployeeSingleResponse> {
    return this.http.post<EmployeeSingleResponse>(this.baseUrl, payload);
  }

  bulkImportEmployees(employees: Partial<Employee>[]): Observable<{
    success: boolean;
    importedCount: number;
    skippedCount: number;
    errors: string[];
    data: Employee[];
  }> {
    return this.http.post<{
      success: boolean;
      importedCount: number;
      skippedCount: number;
      errors: string[];
      data: Employee[];
    }>(`${this.baseUrl}/bulk-import`, { employees });
  }

  updateEmployee(id: number, payload: Partial<Employee>): Observable<EmployeeSingleResponse> {
    return this.http.put<EmployeeSingleResponse>(`${this.baseUrl}/${id}`, payload);
  }

  deleteEmployee(id: number): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(`${this.baseUrl}/${id}`);
  }
}
