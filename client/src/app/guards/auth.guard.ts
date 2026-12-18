import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';
import { SectionKey } from '../models/employee.model';

export const authGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const toast = inject(ToastService);

  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/login']);
  }

  const section = route.data?.['section'] as SectionKey | undefined;
  if (section && !auth.can(section, 'view')) {
    const fallback = auth.getFirstAllowedRoute();
    if (fallback === '/login') {
      toast.error('You do not have access to any section. Contact your administrator.');
      auth.logout(false);
      return router.createUrlTree(['/login']);
    }
    toast.warning('You do not have permission to view that section.');
    return router.createUrlTree([fallback]);
  }

  return true;
};

export const loginGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.isAuthenticated()) {
    const target = auth.getFirstAllowedRoute();
    if (target !== '/login') {
      return router.createUrlTree([target]);
    }
  }
  return true;
};
