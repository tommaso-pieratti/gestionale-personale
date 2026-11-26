import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { SessioneService } from '../../core/services/sessione.service';

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule],
  styleUrls: [
    '../../features/archivio-documenti/archivio-documenti.component.scss',
  ],
  styles: [
    `
      .accesso-card.login-card {
        max-width: 620px;
      }
      .password-wrapper + label {
        margin-top: 16px;
      }
    `,
  ],
  template: `
    <div class="accesso-wrapper">
      <div class="accesso-card login-card">
        <div class="accesso-icona">
          <i class="pi pi-lock" aria-hidden="true"></i>
        </div>
        <h1>Accedi al gestionale</h1>
        <form #form="ngForm" (ngSubmit)="accedi()">
          <label for="telegram-id">ID Telegram</label>
          <div class="password-wrapper">
            <input
              id="telegram-id"
              name="telegramId"
              inputmode="numeric"
              autocomplete="username"
              [(ngModel)]="telegramId"
              pattern="[1-9][0-9]{0,15}"
              required
            />
          </div>
          <label for="password">Password dell’Archivio documenti</label>
          <div class="password-wrapper">
            <input
              id="password"
              name="password"
              type="password"
              autocomplete="current-password"
              [(ngModel)]="password"
              required
            />
          </div>
          <p *ngIf="errore" role="alert">{{ errore }}</p>
          <button
            class="btn-primario btn-accesso"
            type="submit"
            [disabled]="occupato || form.invalid"
          >
            {{ occupato ? 'Verifica in corso…' : 'Accedi' }}
          </button>
        </form>
      </div>
    </div>
  `,
})
export class LoginComponent {
  telegramId = '';
  password = '';
  errore = '';
  occupato = false;

  constructor(
    private readonly sessione: SessioneService,
    private readonly router: Router,
  ) {}

  accedi(): void {
    if (
      this.occupato ||
      !/^[1-9][0-9]{0,15}$/.test(this.telegramId) ||
      !this.password
    )
      return;
    this.occupato = true;
    this.errore = '';
    this.sessione.entra(this.telegramId, this.password).subscribe({
      next: () => {
        this.password = '';
        void this.router.navigateByUrl('/');
      },
      error: (error) => {
        this.password = '';
        this.occupato = false;
        this.errore = error.error?.message || 'Accesso non riuscito.';
      },
    });
  }
}
