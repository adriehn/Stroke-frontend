import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface CrearCheckoutDonacionResponse {
  donacionId: string;
  checkoutUrl: string;
}

const MODAL_VISTO_KEY = 'stroke_donacion_modal_fecha';
const PAUSA_HASTA_KEY = 'stroke_donacion_pausa_hasta';

@Injectable({ providedIn: 'root' })
export class DonacionesApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/donaciones`;

  readonly modalAbierto = signal(false);

  crearCheckout(monto: number): Observable<CrearCheckoutDonacionResponse> {
    return this.http.post<CrearCheckoutDonacionResponse>(
      `${this.baseUrl}/checkout`,
      { monto }
    );
  }

  abrirModal(): void {
    this.marcarVistoHoy();
    this.modalAbierto.set(true);
  }

  cerrarModal(): void {
    this.modalAbierto.set(false);
  }

  /**
   * Abre el modal como máximo 1 vez al día al autenticarse,
   * respetando pausas si el usuario donó recientemente.
   */
  evaluarAperturaDiaria(): void {
    const pausaHasta = Number(localStorage.getItem(PAUSA_HASTA_KEY) || '0');
    if (Number.isFinite(pausaHasta) && pausaHasta > Date.now()) {
      return;
    }

    const hoy = this.obtenerFechaLocal();
    const ultimaFecha = localStorage.getItem(MODAL_VISTO_KEY);

    if (ultimaFecha === hoy) {
      return;
    }

    this.marcarVistoHoy();
    this.modalAbierto.set(true);
  }

  posponerPorDonacion(dias = 30): void {
    const hasta = Date.now() + dias * 24 * 60 * 60 * 1000;
    localStorage.setItem(PAUSA_HASTA_KEY, String(hasta));
    this.marcarVistoHoy();
  }

  private marcarVistoHoy(): void {
    localStorage.setItem(MODAL_VISTO_KEY, this.obtenerFechaLocal());
  }

  private obtenerFechaLocal(): string {
    return new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
  }
}