import { Injectable, signal } from '@angular/core';

export type TipoToast = 'exito' | 'error' | 'info';

export interface ToastItem {
  id: number;
  mensaje: string;
  tipo: TipoToast;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private siguienteId = 0;
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();

  readonly toasts = signal<ToastItem[]>([]);

  mostrar(mensaje: string, tipo: TipoToast = 'info', duracionMs = 3200): void {
    const id = ++this.siguienteId;

    this.toasts.update(actuales => [...actuales.slice(-2), { id, mensaje, tipo }]);

    const timer = setTimeout(() => this.cerrar(id), duracionMs);
    this.timers.set(id, timer);
  }

  exito(mensaje: string, duracionMs = 3000): void {
    this.mostrar(mensaje, 'exito', duracionMs);
  }

  error(mensaje: string, duracionMs = 4200): void {
    this.mostrar(mensaje, 'error', duracionMs);
  }

  info(mensaje: string, duracionMs = 3200): void {
    this.mostrar(mensaje, 'info', duracionMs);
  }

  cerrar(id: number): void {
    const timer = this.timers.get(id);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(id);
    }

    this.toasts.update(actuales => actuales.filter(item => item.id !== id));
  }
}