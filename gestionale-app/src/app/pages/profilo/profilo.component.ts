import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component } from '@angular/core';
import { catchError, map, of } from 'rxjs';

interface Profilo {
  nome: string;
  cognome: string;
  email: string;
  username: string | null;
  telegramId: string | null;
}

@Component({
  standalone: true,
  imports: [CommonModule],
  template: `
    <section>
      <h1>Profilo</h1>
      <ng-container *ngIf="profilo$ | async as result; else loading">
        <dl *ngIf="result.profile as person; else unavailable">
          <div>
            <dt>Nome</dt>
            <dd>{{ person.nome }} {{ person.cognome }}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{{ person.email }}</dd>
          </div>
          <div>
            <dt>Username Telegram</dt>
            <dd>{{ person.username ? '@' + person.username : '—' }}</dd>
          </div>
          <div>
            <dt>ID Telegram</dt>
            <dd>{{ person.telegramId || '—' }}</dd>
          </div>
        </dl>
        <ng-template #unavailable
          ><p role="status">
            Profilo disponibile dal gestionale locale.
          </p></ng-template
        >
      </ng-container>
      <ng-template #loading><p role="status">Caricamento…</p></ng-template>
    </section>
  `,
  styles: [
    `
      section {
        max-width: 42rem;
        margin: auto;
      }
      dl {
        display: grid;
        gap: 0.8rem;
        padding: 1rem;
        border: 1px solid var(--surface-border, #bdc9da);
        border-radius: 1rem;
      }
      dt {
        font-size: 0.85rem;
      }
      dd {
        margin: 0.2rem 0 0;
        overflow-wrap: anywhere;
      }
    `,
  ],
})
export class ProfiloComponent {
  readonly profilo$ = this.http.get<Profilo>('/api/profilo').pipe(
    map((profile) => ({ profile })),
    catchError(() => of({ profile: null })),
  );
  constructor(private readonly http: HttpClient) {}
}
