import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { CarburanteHomeComponent } from './pages/carburante-home/carburante-home.component';

const routes: Routes = [
  {
    path: 'benzinai',
    component: CarburanteHomeComponent,
    data: { scheda: 'benzinai' },
  },
  {
    path: '',
    pathMatch: 'full',
    component: CarburanteHomeComponent,
  },
  {
    path: 'riepilogo',
    component: CarburanteHomeComponent,
    data: { scheda: 'riepilogo' },
  },
  {
    path: 'rifornimenti',
    component: CarburanteHomeComponent,
    data: { scheda: 'rifornimenti' },
  },
  {
    path: 'auto',
    component: CarburanteHomeComponent,
    data: { scheda: 'auto' },
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class CarburanteRoutingModule {}
