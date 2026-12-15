import { ChangeDetectionStrategy, Component, DestroyRef, inject, output, computed } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { DonacionesApiService } from '../../core/services/donaciones-api.service';
import { ThemeService } from '../../core/services/theme.service';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './navbar.html',
  styleUrl: './navbar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Navbar {
  protected readonly auth = inject(AuthService);
  protected readonly donacionesApi = inject(DonacionesApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly themeService = inject(ThemeService);

  readonly abrirLogin = output<void>();

  protected salir(): void {
    this.auth
      .cerrarSesion()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.router.navigateByUrl('/');
      });
  }

  protected readonly logoActual = computed(() => {
    const tema = this.themeService.temaActual();

    const temasOscuros = ['magia', 'terror', 'suspenso', 'scifi', 'bosque'];
    return temasOscuros.includes(tema)
      ? 'Logo_horizontal_navbar.png'
      : 'Logo_horizontal_navbar_oscuro.png';
  });
}