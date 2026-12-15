import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  output,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DonacionesApiService } from '../../core/services/donaciones-api.service';

const MONTOS_SUGERIDOS = [1500, 3000, 5000, 10000];
const MONTO_MINIMO = 500;
const MONTO_MAXIMO = 500000;

@Component({
  selector: 'app-donation-modal',
  templateUrl: './donation-modal.html',
  styleUrl: './donation-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'cerrar.emit()'
  }
})
export class DonationModal {
  private readonly donacionesApi = inject(DonacionesApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly cerrar = output<void>();

  protected readonly montosSugeridos = MONTOS_SUGERIDOS;
  protected readonly montoSeleccionado = signal<number>(3000);
  protected readonly montoPersonalizado = signal<string>('');
  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly montoFinal = computed(() => {
    const texto = this.montoPersonalizado().trim();
    if (!texto) {
      return this.montoSeleccionado();
    }
    const numero = Number(texto);
    return Number.isFinite(numero) ? Math.floor(numero) : 0;
  });

  protected readonly montoValido = computed(() => {
    const monto = this.montoFinal();
    return monto >= MONTO_MINIMO && monto <= MONTO_MAXIMO;
  });

  protected readonly montoFormateado = computed(() =>
    this.montoFinal().toLocaleString('es-AR')
  );

  protected seleccionarSugerido(monto: number): void {
    this.montoSeleccionado.set(monto);
    this.montoPersonalizado.set('');
    this.error.set(null);
  }

  protected onInputMonto(event: Event): void {
    const raw = (event.target as HTMLInputElement).value.replace(/\D/g, '');
    this.montoPersonalizado.set(raw);
    this.error.set(null);
  }

  protected iniciarDonacion(): void {
    if (!this.montoValido()) {
      this.error.set(`Ingresá un monto entre $${MONTO_MINIMO.toLocaleString('es-AR')} y $${MONTO_MAXIMO.toLocaleString('es-AR')}.`);
      return;
    }

    this.cargando.set(true);
    this.error.set(null);

    this.donacionesApi
      .crearCheckout(this.montoFinal())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          window.location.href = res.checkoutUrl;
        },
        error: err => {
          this.cargando.set(false);
          this.error.set(
            err?.error?.error || 'No se pudo iniciar el pago con Mercado Pago. Probá de nuevo.'
          );
        }
      });
  }
}