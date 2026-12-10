import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);

  return auth.obtenerTokenValido().pipe(
    switchMap(token => {
      const reqConAuth = token
        ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
        : req;

      return next(reqConAuth).pipe(
        catchError(err => {
          if (err instanceof HttpErrorResponse && err.status === 401 && token) {
            return auth.refrescarJwt().pipe(
              switchMap(nuevoToken => {
                if (!nuevoToken || nuevoToken === token) {
                  return throwError(() => err);
                }
                return next(
                  req.clone({ setHeaders: { Authorization: `Bearer ${nuevoToken}` } })
                );
              })
            );
          }
          return throwError(() => err);
        })
      );
    })
  );
};