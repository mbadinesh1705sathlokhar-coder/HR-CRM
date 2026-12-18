import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  Employee,
  PermissionAction,
  SIDEBAR_SECTIONS,
  SectionKey,
  cloneAccess
} from '../models/employee.model';

const TOKEN_KEY = 'sathlokhar_auth_token';
const USER_KEY = 'sathlokhar_auth_user';

export interface LoginResponse {
  success: boolean;
  token: string;
  user: Employee;
  message?: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly apiUrl = `${environment.apiUrl}/auth`;

  private readonly _token = signal<string | null>(this.loadStoredToken());
  private readonly _user = signal<Employee | null>(this.loadStoredUser());

  readonly token = this._token.asReadonly();
  readonly user = this._user.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this._token() && this._user()));
  readonly isAdmin = computed(() => Boolean(this._user()?.isAdmin));

  private loadStoredToken(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }

  private loadStoredUser(): Employee | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Employee;
      if (!parsed || !parsed.username) return null;
      parsed.access = cloneAccess(parsed.access, Boolean(parsed.isAdmin));
      return parsed;
    } catch {
      return null;
    }
  }

  private persistSession(token: string, user: Employee): void {
    const normalized: Employee = {
      ...user,
      isAdmin: Boolean(user.isAdmin),
      access: cloneAccess(user.access, Boolean(user.isAdmin))
    };
    this._token.set(token);
    this._user.set(normalized);
    try {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(USER_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore storage quota errors
    }
  }

  login(username: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/login`, {
      username: username.trim(),
      password
    }).pipe(
      tap((res) => {
        if (res.success && res.token && res.user) {
          this.persistSession(res.token, res.user);
        }
      })
    );
  }

  refreshMe(): void {
    if (!this._token()) return;
    this.http.get<{ success: boolean; user: Employee }>(`${this.apiUrl}/me`).subscribe({
      next: (res) => {
        if (res.success && res.user && this._token()) {
          this.persistSession(this._token()!, res.user);
        }
      },
      error: (err) => {
        if (err?.status === 401) {
          this.logout(true);
        }
      }
    });
  }

  updateProfilePicture(profilePicture: string | null): Observable<{ success: boolean; user: Employee }> {
    return this.http.put<{ success: boolean; user: Employee }>(`${this.apiUrl}/profile-picture`, {
      profilePicture
    }).pipe(
      tap((res) => {
        if (res.success && res.user && this._token()) {
          this.persistSession(this._token()!, res.user);
        }
      })
    );
  }

  logout(redirect = true): void {
    this._token.set(null);
    this._user.set(null);
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch {
      // Ignore storage errors
    }
    if (redirect) {
      this.router.navigate(['/login']);
    }
  }

  can(section: SectionKey, action: PermissionAction = 'view'): boolean {
    const current = this._user();
    if (!current) return false;
    if (current.isAdmin) return true;
    return Boolean(current.access?.[section]?.[action]);
  }

  canModifyRecord(section: SectionKey, record?: { createdById?: number | null } | null): boolean {
    const current = this._user();
    if (!current) return false;
    if (current.isAdmin) return true;
    if (!this.can(section, 'edit')) return false;
    if (!record || record.createdById === undefined || record.createdById === null) return false;
    return Number(record.createdById) === Number(current.id);
  }

  getFirstAllowedRoute(): string {
    for (const section of SIDEBAR_SECTIONS) {
      if (this.can(section.key, 'view')) {
        return section.route;
      }
    }
    return '/login';
  }
}
