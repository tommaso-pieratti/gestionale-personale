import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { requireSession } from './core/services/sessione.service';
import { DashboardComponent } from './pages/dashboard/dashboard.component';

const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./pages/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    component: DashboardComponent,
    canActivate: [requireSession],
    pathMatch: 'full',
  },
  { path: 'moduli', redirectTo: '', pathMatch: 'full' },
  {
    path: 'profilo',
    canActivate: [requireSession],
    loadComponent: () =>
      import('./pages/profilo/profilo.component').then(
        (m) => m.ProfiloComponent,
      ),
  },
  {
    path: 'finanze',
    canActivate: [requireSession],
    loadChildren: () =>
      import('./features/finanze/finanze.module').then((m) => m.FinanzeModule),
  },
  {
    path: 'carburante',
    canActivate: [requireSession],
    loadChildren: () =>
      import('./features/carburante/carburante.module').then(
        (m) => m.CarburanteModule,
      ),
  },
  {
    path: 'log',
    canActivate: [requireSession],
    loadComponent: () =>
      import('./pages/log/log.component').then((m) => m.LogComponent),
  },
  {
    path: 'archivio-documenti',
    canActivate: [requireSession],
    loadChildren: () =>
      import('./features/archivio-documenti/archivio-documenti.module').then(
        (m) => m.ArchivioDocumentiModule,
      ),
  },
  {
    path: '**',
    redirectTo: '',
  },
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule],
})
export class AppRoutingModule {}
