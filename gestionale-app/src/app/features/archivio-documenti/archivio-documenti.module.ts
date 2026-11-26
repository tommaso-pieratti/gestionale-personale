import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, Routes } from '@angular/router';
import { ArchivioDocumentiComponent } from './archivio-documenti.component';

const routes: Routes = [
  { path: '', pathMatch: 'full', component: ArchivioDocumentiComponent },
  {
    path: ':categoria/cartella/:cartellaId',
    component: ArchivioDocumentiComponent,
  },
  { path: ':categoria', component: ArchivioDocumentiComponent },
];

@NgModule({
  declarations: [ArchivioDocumentiComponent],
  imports: [CommonModule, FormsModule, RouterModule.forChild(routes)],
})
export class ArchivioDocumentiModule {}
