import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LibroBusqueda, SugerenciasResponse } from '../models/libro.model';

@Injectable({ providedIn: 'root' })
export class LibrosApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/libros`;

  private readonly busquedasCache = new Map<string, LibroBusqueda[]>();
  readonly sugerenciasCache = signal<SugerenciasResponse | null>(null);
  private readonly sinopsisCache = new Map<string, string | null>();

  buscar(q: string, limit = 12, startIndex = 0): Observable<LibroBusqueda[]> {
    const params = new HttpParams()
      .set('q', q)
      .set('limit', String(limit))
      .set('startIndex', String(startIndex));

    return this.http.get<LibroBusqueda[]>(`${this.baseUrl}/buscar`, { params });
  }
  
  obtenerSugerencias(
    limit = 12,
    forzar = false,
    genero?: string
  ): Observable<SugerenciasResponse> {
    const enCache = this.sugerenciasCache();

    if (!forzar && !genero && enCache) {
      return of(enCache);
    }

    let params = new HttpParams().set('limit', limit);

    if (genero) {
      params = params.set('genero', genero);
    }

    return this.http
      .get<SugerenciasResponse>(`${this.baseUrl}/sugerencias`, { params })
      .pipe(
        tap(res => {
          if (!genero) this.sugerenciasCache.set(res);
        })
      );
  }

  buscarPortadaAlternativa(titulo: string, autor: string): Observable<string | null> {
    const params = new HttpParams().set('titulo', titulo).set('autor', autor);
    return this.http
      .get<{ url_portada: string | null }>(`${this.baseUrl}/portada`, { params })
      .pipe(
        map(res => res.url_portada),
        catchError(() => of(null))
      );
  }

  invalidarSugerencias(): void {
    this.sugerenciasCache.set(null);
  }

  buscarSinopsis(titulo: string, autor: string): Observable<string | null> {
    const clave = `${titulo.toLowerCase()}::${autor.toLowerCase()}`;
    if (this.sinopsisCache.has(clave)) {
      return of(this.sinopsisCache.get(clave) ?? null);
    }

    const params = new HttpParams().set('titulo', titulo).set('autor', autor);
    return this.http
      .get<{ sinopsis: string | null }>(`${this.baseUrl}/sinopsis`, { params })
      .pipe(
        map(res => res.sinopsis),
        tap(sinopsis => this.sinopsisCache.set(clave, sinopsis)),
        catchError(() => of(null))
      );
  }
}