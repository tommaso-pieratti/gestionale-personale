import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-finanze-menu',
  standalone: true,
  imports: [RouterLink],
  styleUrls: ['./finanze-menu.component.scss'],
  template: `
    <nav class="finance-tabs" aria-label="Sezioni gestione finanze">
      <a
        routerLink="/finanze"
        [attr.aria-current]="attiva === 'riepilogo' ? 'page' : null"
      >
        <i class="pi pi-chart-pie" aria-hidden="true"></i> Riepilogo
      </a>
      <a
        routerLink="/finanze/movimenti"
        [attr.aria-current]="attiva === 'movimenti' ? 'page' : null"
      >
        <i class="pi pi-arrow-right-arrow-left" aria-hidden="true"></i>
        Movimenti
      </a>
      <a
        routerLink="/finanze/salvadanai"
        [attr.aria-current]="attiva === 'salvadanai' ? 'page' : null"
      >
        <i class="pi pi-wallet" aria-hidden="true"></i> Salvadanai
      </a>
    </nav>
  `,
})
export class FinanzeMenuComponent {
  @Input({ required: true }) attiva!: 'riepilogo' | 'movimenti' | 'salvadanai';
}
