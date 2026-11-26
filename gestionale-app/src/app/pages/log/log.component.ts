import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit } from '@angular/core';

interface LogEntry {
  id: string;
  time: string;
  action: string;
  source: 'telegram' | 'localhost';
  who: string | null;
  description: string;
}

interface Profile {
  nome: string;
  cognome: string;
  username: string | null;
  telegramId: string | null;
  total: number;
}

@Component({
  standalone: true,
  imports: [CommonModule],
  templateUrl: './log.component.html',
  styleUrls: ['./log.component.scss'],
})
export class LogComponent implements OnInit {
  private readonly time = new Intl.DateTimeFormat('it-IT', {
    dateStyle: 'short',
    timeStyle: 'medium',
    timeZone: 'Europe/Rome',
  });
  profile?: Profile;
  entries: LogEntry[] = [];
  next: string | null = null;
  detail = false;
  busy = false;
  error = '';

  constructor(private readonly http: HttpClient) {}

  ngOnInit(): void {
    this.loadProfile();
  }

  loadProfile(): void {
    this.detail = false;
    this.busy = true;
    this.error = '';
    this.http.get<Profile>('/api/log/utente').subscribe({
      next: (profile) => {
        this.profile = profile;
        this.busy = false;
      },
      error: () => this.failure('Riepilogo log non disponibile.'),
    });
  }

  open(): void {
    this.detail = true;
    this.entries = [];
    this.next = null;
    this.load();
  }

  load(): void {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    const options = this.next ? { params: { prima: this.next } } : {};
    this.http
      .get<{ entries: LogEntry[]; next: string | null }>('/api/log', options)
      .subscribe({
        next: (page) => {
          this.entries = [...this.entries, ...page.entries];
          this.next = page.next;
          this.busy = false;
        },
        error: () => this.failure('Storico log non disponibile.'),
      });
  }

  clear(dialog: HTMLDialogElement): void {
    if (this.busy) return;
    this.busy = true;
    this.http.delete('/api/log').subscribe({
      next: () => {
        dialog.close();
        this.busy = false;
        if (this.detail) this.open();
        else this.loadProfile();
      },
      error: () => {
        dialog.close();
        this.failure('Impossibile eliminare i log.');
      },
    });
  }

  date(value: string): string {
    return this.time.format(new Date(value));
  }

  private failure(message: string): void {
    this.error = message;
    this.busy = false;
  }
}
