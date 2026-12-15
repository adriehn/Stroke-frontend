import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { catchError, filter, of, switchMap } from 'rxjs';
import { AuthService } from './core/services/auth.service';
import { DonacionesApiService } from './core/services/donaciones-api.service';
import { PerfilApiService } from './core/services/perfil-api.service';
import { ThemeService } from './core/services/theme.service';
import { ToastService } from './core/services/toast.service';
import { BottomNav } from './shared/bottom-nav/bottom-nav';
import { DonationModal } from './shared/donation-modal/donation-modal';
import { LoginModal } from './shared/login-modal/login-modal';
import { Navbar } from './shared/navbar/navbar';
import { Title } from '@angular/platform-browser';
import { Toast } from './shared/toast/toast';
import { Atmosfera } from './shared/atmosfera/atmosfera';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Navbar, BottomNav, LoginModal, DonationModal, Toast, Atmosfera],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class App implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly perfilApi = inject(PerfilApiService);
  private readonly toast = inject(ToastService);
  protected readonly donacionesApi = inject(DonacionesApiService);
  protected readonly theme = inject(ThemeService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly swUpdate = inject(SwUpdate);
  protected readonly mostrarLogin = signal(false);

  constructor() {
    this.router.events
      .pipe(
        filter(event => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(event => {
        const url = (event as NavigationEnd).urlAfterRedirects;

        const titulos: Record<string, string> = {
          '/': 'Stroke',
          '/biblioteca': 'Stroke | Mi biblioteca',
          '/perfil': 'Stroke | Mi perfil'
        };

        const titulo = titulos[url] ?? 'Stroke | Lectura';
        this.title.setTitle(titulo);
      });
  }

  ngOnInit(): void {
    if (this.swUpdate.isEnabled) {
      this.swUpdate.versionUpdates
        .pipe(
          filter((evt): evt is VersionReadyEvent => evt.type === 'VERSION_READY'),
          takeUntilDestroyed(this.destroyRef)
        )
        .subscribe(() => {
          window.location.reload();
        });

      // Fuerza a chequear si hay un deploy nuevo apenas abre la app
      this.swUpdate.checkForUpdate().catch(() => { });
    }
    this.theme.aplicarTema(this.theme.temaActual());

    const volvioDeDonacion = this.procesarRetornoDonacion();
    const teniaToken = Boolean(this.auth.token());

    if (teniaToken) {
      this.perfilApi
        .obtener()
        .pipe(
          catchError(() => of(null)),
          takeUntilDestroyed(this.destroyRef)
        )
        .subscribe();
    }

    this.auth
      .cargarSesion()
      .pipe(
        switchMap(user => {
          if (!user) {
            this.perfilApi.limpiarCache();
            return of(null);
          }

          if (!volvioDeDonacion) {
            setTimeout(() => this.donacionesApi.evaluarAperturaDiaria(), 900);
          }

          return teniaToken
            ? of(null)
            : this.perfilApi.obtener().pipe(catchError(() => of(null)));
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe();
  }

  private procesarRetornoDonacion(): boolean {
    const params = new URLSearchParams(window.location.search);
    const estado = params.get('donacion');

    if (!estado) {
      return false;
    }

    if (estado === 'gracias') {
      this.donacionesApi.posponerPorDonacion(30);
      this.toast.exito('¡Muchas gracias por apoyar a Stroke!');
    } else if (estado === 'pendiente') {
      this.toast.info('Tu donación quedó pendiente de acreditación.');
    } else if (estado === 'error') {
      this.toast.error('No se pudo completar la donación.');
    }

    params.delete('donacion');
    const limpia = params.toString();
    const nuevaUrl = limpia
      ? `${window.location.pathname}?${limpia}`
      : window.location.pathname;
    window.history.replaceState({}, '', nuevaUrl);

    return true;
  }
}