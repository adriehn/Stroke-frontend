import { ChangeDetectionStrategy, Component, computed, model } from '@angular/core';

@Component({
  selector: 'app-star-rating-slider',
  templateUrl: './star-rating-slider.html',
  styleUrl: './star-rating-slider.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class StarRatingSlider {
  readonly puntaje = model<number | null>(null);

  protected readonly valorSlider = computed(() => this.puntaje() ?? 0);

  protected readonly estrellasEquivalentes = computed(() => {
    const p = this.puntaje();
    if (p === null) return null;
    return (p / 20).toFixed(2);
  });

  protected readonly porcentajesEstrellas = computed(() => {
    const p = this.puntaje() ?? 0;
    return [0, 1, 2, 3, 4].map(i => {
      const fraccion = Math.max(0, Math.min(1, (p - i * 20) / 20));
      return Math.round(fraccion * 100);
    });
  });

  protected onSliderInput(event: Event): void {
    const valor = Number((event.target as HTMLInputElement).value);
    this.puntaje.set(Math.max(0, Math.min(100, valor)));
  }

  protected limpiarPuntaje(): void {
    this.puntaje.set(null);
  }
}