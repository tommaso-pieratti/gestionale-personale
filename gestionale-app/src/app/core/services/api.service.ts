import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface ApiStatus {
  application: string;
  status: string;
  version: string;
  timestamp: string;
}

@Injectable({
  providedIn: 'root',
})
export class ApiService {
  private readonly apiUrl = '/api';

  constructor(private http: HttpClient) {}

  registraPagina(pagina: string): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/log/eventi-locali`, { pagina });
  }

  getStatus(): Observable<ApiStatus> {
    return this.http.get<ApiStatus>(`${this.apiUrl}/status`);
  }
}
