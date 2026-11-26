import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { FinanzeHomeComponent } from './pages/finanze-home/finanze-home.component';
import { SalvadanaiComponent } from './pages/salvadanai/salvadanai.component';

const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    component: FinanzeHomeComponent,
  },
  {
    path: 'riepilogo',
    component: FinanzeHomeComponent,
    data: { scheda: 'riepilogo' },
  },
  {
    path: 'movimenti',
    component: FinanzeHomeComponent,
    data: { scheda: 'movimenti' },
  },
  {
    path: 'salvadanai',
    component: SalvadanaiComponent,
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class FinanzeRoutingModule {}
