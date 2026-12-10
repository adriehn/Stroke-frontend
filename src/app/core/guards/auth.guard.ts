import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map, of } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.cargando()) {
    return auth.autenticado() ? true : router.createUrlTree(['/']);
  }

  return auth.cargarSesion().pipe(
    map(user => (user ? true : router.createUrlTree(['/'])))
  );
};