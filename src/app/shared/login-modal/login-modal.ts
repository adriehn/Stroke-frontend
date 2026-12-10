import { ChangeDetectionStrategy, Component, DestroyRef, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login-modal',
  templateUrl: './login-modal.html',
  styleUrl: './login-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'cerrar.emit()'
  }
})
export class LoginModal {
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  readonly cerrar = output<void>();

  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected continuarConGoogle(): void {
    this.cargando.set(true);
    this.error.set(null);

    this.auth
      .loginConGoogle()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          this.cargando.set(false);
          this.error.set('No se pudo iniciar sesión con Google. Probá de nuevo.');
        }
      });
  }
}