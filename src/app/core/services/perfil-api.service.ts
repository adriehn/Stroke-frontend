import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ThemeService } from './theme.service';

export interface PerfilUsuario {
  id: string;
  nombre_completo: string;
  fecha_nacimiento: string | null;
  categorias_favoritas: string[];
  tema_visual: string;
}

export interface ActualizarPerfilPayload {
  nombre_completo: string;
  fecha_nacimiento: string | null;
  categorias_favoritas: string[];
  tema_visual: string;
}

@Injectable({ providedIn: 'root' })
export class PerfilApiService {
  private readonly http = inject(HttpClient);
  private readonly theme = inject(ThemeService);
  private readonly baseUrl = `${environment.apiUrl}/perfil`;

  readonly perfilCache = signal<PerfilUsuario | null>(null);

  obtener(forzar = false): Observable<PerfilUsuario> {
    const enCache = this.perfilCache();
    if (!forzar && enCache) {
      return of(enCache);
    }

    return this.http.get<PerfilUsuario>(this.baseUrl).pipe(
      tap(perfil => {
        this.perfilCache.set(perfil);
        if (perfil.tema_visual) {
          this.theme.aplicarTema(perfil.tema_visual);
        }
      })
    );
  }

  actualizar(payload: ActualizarPerfilPayload): Observable<PerfilUsuario> {
    return this.http.put<PerfilUsuario>(this.baseUrl, payload).pipe(
      tap(actualizado => {
        this.perfilCache.set(actualizado);
        if (actualizado.tema_visual) {
          this.theme.aplicarTema(actualizado.tema_visual);
        }
      })
    );
  }

  limpiarCache(): void {
    this.perfilCache.set(null);
  }
}