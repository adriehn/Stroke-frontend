import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-bottom-nav',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './bottom-nav.html',
  styleUrl: './bottom-nav.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:scroll)': 'onScroll()'
  }
})
export class BottomNav {
  protected readonly auth = inject(AuthService);

  readonly abrirLogin = output<void>();
  protected readonly oculto = signal(false);
  private ultimoScrollY = 0;

  protected onScroll(): void {
    const actualY = window.scrollY;
    const delta = actualY - this.ultimoScrollY;

    if (actualY > 64 && delta > 8) {
      this.oculto.set(true);
    } else if (delta < -6 || actualY <= 64) {
      this.oculto.set(false);
    }

    this.ultimoScrollY = Math.max(0, actualY);
  }

  protected verificarAcceso(event: Event): void {
    if (!this.auth.autenticado()) {
      event.preventDefault();
      this.abrirLogin.emit();
    }
  }
}