import { Component } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { catchError, EMPTY, filter, mergeMap } from 'rxjs';
import { SessioneService } from './core/services/sessione.service';
import { ApiService } from './core/services/api.service';
import { NotificheService } from './core/services/notifiche.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
})
export class AppComponent {
  title = 'Gestionale Personale';

  readonly notifiche$ = this.notificheService.notifiche$;

  constructor(
    readonly router: Router,
    readonly auth: SessioneService,
    private readonly notificheService: NotificheService,
    api: ApiService,
  ) {
    this.router.events
      .pipe(
        filter(
          (evento): evento is NavigationEnd =>
            evento instanceof NavigationEnd && this.auth.loggedIn,
        ),
        mergeMap((evento) =>
          api
            .registraPagina(evento.urlAfterRedirects.split(/[?#]/, 1)[0])
            .pipe(catchError(() => EMPTY)),
        ),
      )
      .subscribe();
  }

  get loginPage(): boolean {
    return this.router.url.split(/[?#]/, 1)[0] === '/login';
  }

  chiudiNotifica(id: number): void {
    this.notificheService.chiudi(id);
  }
}
