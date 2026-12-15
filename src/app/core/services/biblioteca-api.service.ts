import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AgregarLibroPayload,
  EditarLibroPayload,
  EstadoLectura,
  LibroBiblioteca,
  NotaCapitulo,
  NotaCapituloPayload
} from '../models/libro.model';

export interface LibroPublicoResponse {
  libro: LibroBiblioteca & { lector_nombre?: string | null };
  notas: NotaCapitulo[];
}

@Injectable({ providedIn: 'root' })
export class BibliotecaApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/biblioteca`;

  listar(estado?: EstadoLectura): Observable<LibroBiblioteca[]> {
    const params = estado ? new HttpParams().set('estado', estado) : undefined;
    return this.http.get<LibroBiblioteca[]>(this.baseUrl, { params });
  }

  agregar(payload: AgregarLibroPayload): Observable<LibroBiblioteca> {
    return this.http.post<LibroBiblioteca>(this.baseUrl, payload);
  }

  editar(id: string, payload: EditarLibroPayload): Observable<LibroBiblioteca> {
    return this.http.patch<LibroBiblioteca>(`${this.baseUrl}/${id}`, payload);
  }

  eliminar(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  listarNotas(libroUsuarioId: string): Observable<NotaCapitulo[]> {
    return this.http.get<NotaCapitulo[]>(`${this.baseUrl}/${libroUsuarioId}/notas`);
  }

  crearNota(libroUsuarioId: string, payload: NotaCapituloPayload): Observable<NotaCapitulo> {
    return this.http.post<NotaCapitulo>(`${this.baseUrl}/${libroUsuarioId}/notas`, payload);
  }

  editarNota(
    libroUsuarioId: string,
    notaId: string,
    payload: Partial<NotaCapituloPayload>
  ): Observable<NotaCapitulo> {
    return this.http.patch<NotaCapitulo>(`${this.baseUrl}/${libroUsuarioId}/notas/${notaId}`, payload);
  }

  eliminarNota(libroUsuarioId: string, notaId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${libroUsuarioId}/notas/${notaId}`);
  }
  
  obtenerPublico(id: string): Observable<LibroPublicoResponse> {
    return this.http.get<LibroPublicoResponse>(
      `${environment.apiUrl}/biblioteca/publico/${encodeURIComponent(id)}`
    );
  }
}