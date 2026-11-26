import { HttpClient, HttpInterceptorFn } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of, tap, throwError } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class SessioneService {
  loggedIn = false;

  constructor(
    private readonly http: HttpClient,
    private readonly router: Router,
  ) {}

  verifica() {
    return this.http.get<void>('/api/auth/sessione').pipe(
      map(() => (this.loggedIn = true)),
      catchError(() => of((this.loggedIn = false))),
    );
  }

  entra(telegramId: string, password: string) {
    return this.http
      .post<void>('/api/auth/login', { telegramId, password })
      .pipe(
        tap(() => {
          this.loggedIn = true;
        }),
      );
  }

  logout(): void {
    this.http.post<void>('/api/auth/logout', {}).subscribe({
      next: () => this.scaduta(),
      error: (error) => {
        if (error.status === 401) this.scaduta();
      },
    });
  }

  scaduta(): void {
    this.loggedIn = false;
    if (this.router.url !== '/login') void this.router.navigateByUrl('/login');
  }
}

export const requireSession: CanActivateFn = () => {
  const session = inject(SessioneService);
  const router = inject(Router);
  return session
    .verifica()
    .pipe(map((valid) => valid || router.createUrlTree(['/login'])));
};

export const sessionInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith('/api/')) return next(request);
  const session = inject(SessioneService);
  return next(request.clone({ setHeaders: { 'X-Gestionale-Web': '1' } })).pipe(
    catchError((error) => {
      if (error.status === 401 && !request.url.startsWith('/api/auth/'))
        session.scaduta();
      return throwError(() => error);
    }),
  );
};
