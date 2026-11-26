import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { CalendarModule } from 'primeng/calendar';

import { FinanzeMenuComponent } from './finanze-menu.component';
import { FinanzeRoutingModule } from './finanze-routing.module';

import { FinanzeHomeComponent } from './pages/finanze-home/finanze-home.component';
import { SalvadanaiComponent } from './pages/salvadanai/salvadanai.component';

@NgModule({
  declarations: [FinanzeHomeComponent, SalvadanaiComponent],
  imports: [
    CommonModule,
    FormsModule,
    FinanzeRoutingModule,
    FinanzeMenuComponent,
    CardModule,
    ButtonModule,
    DialogModule,
    CalendarModule,
  ],
})
export class FinanzeModule {}
