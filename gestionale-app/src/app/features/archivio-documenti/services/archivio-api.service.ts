import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export type CategoriaArchivio = 'pdf' | 'foto' | 'zip';

export interface ArchivioDocumento {
  id: string;
  nomeOriginale: string;
  mimeType: string;
  dimensioneOriginale: string;
  creatoIl: string;
  cartellaId: string | null;
}

export interface ArchivioCartella {
  id: string;
  nome: string;
  categoria: CategoriaArchivio;
  creatoIl: string;
}

@Injectable({
  providedIn: 'root',
})
export class ArchivioApiService {
  private readonly base = '/api/archivio-documenti';
  readonly sessioneTelegram =
    new URL(document.baseURI).pathname === '/gestionale/';

  constructor(private readonly http: HttpClient) {}

  elenco(): Observable<ArchivioDocumento[]> {
    return this.http.get<ArchivioDocumento[]>(this.base);
  }

  elencoCartelle(): Observable<ArchivioCartella[]> {
    return this.http.get<ArchivioCartella[]>(`${this.base}/cartelle`);
  }

  creaCartella(
    nome: string,
    categoria: CategoriaArchivio,
  ): Observable<ArchivioCartella> {
    return this.http.post<ArchivioCartella>(`${this.base}/cartelle`, {
      nome,
      categoria,
    });
  }

  rinominaCartella(id: string, nome: string): Observable<ArchivioCartella> {
    return this.http.patch<ArchivioCartella>(
      `${this.base}/cartelle/${encodeURIComponent(id)}`,
      { nome },
    );
  }

  eliminaCartella(id: string): Observable<void> {
    return this.http.delete<void>(
      `${this.base}/cartelle/${encodeURIComponent(id)}`,
    );
  }

  carica(
    file: File,
    cartellaId: string | null = null,
  ): Observable<ArchivioDocumento> {
    const data = new FormData();

    data.append('file', file, file.name);

    if (cartellaId) {
      data.append('cartellaId', cartellaId);
    }

    return this.http.post<ArchivioDocumento>(`${this.base}/upload`, data);
  }

  spostaDocumento(
    id: string,
    cartellaId: string | null,
  ): Observable<ArchivioDocumento> {
    return this.http.patch<ArchivioDocumento>(
      `${this.base}/${encodeURIComponent(id)}/cartella`,
      { cartellaId },
    );
  }

  rinominaDocumento(id: string, nome: string): Observable<ArchivioDocumento> {
    return this.http.patch<ArchivioDocumento>(
      `${this.base}/${encodeURIComponent(id)}/nome`,
      { nome },
    );
  }

  contenutoZip(
    id: string,
    pagina: number,
  ): Observable<{ files: string[]; total: number; hasNext: boolean }> {
    return this.http.get<{ files: string[]; total: number; hasNext: boolean }>(
      `${this.base}/${encodeURIComponent(id)}/zip`,
      { params: { page: pagina } },
    );
  }

  file(id: string): Observable<Blob> {
    return this.http.get(`${this.base}/${encodeURIComponent(id)}/file`, {
      responseType: 'blob',
    });
  }

  miniatura(id: string, categoria: CategoriaArchivio): Observable<Blob> {
    const url =
      this.sessioneTelegram && categoria === 'pdf'
        ? `/miniapp/anteprima/${encodeURIComponent(id)}/pdf`
        : `${this.base}/${encodeURIComponent(id)}/miniatura${categoria === 'foto' ? '?intera=1' : ''}`;
    return this.http.get(url, { responseType: 'blob' });
  }

  scaricaZip(
    ids: string[],
    categoria: CategoriaArchivio,
    cartellaId: string | null,
  ): Observable<Blob> {
    return this.http.post(
      `${this.base}/download-zip`,
      { ids, categoria, cartellaId },
      { responseType: 'blob' },
    );
  }

  elimina(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${encodeURIComponent(id)}`);
  }
}
