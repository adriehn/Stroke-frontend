import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { catchError, filter, of, switchMap } from 'rxjs';
import { AuthService } from './core/services/auth.service';
import { PerfilApiService } from './core/services/perfil-api.service';
import { ThemeService } from './core/services/theme.service';
import { BottomNav } from './shared/bottom-nav/bottom-nav';
import { LoginModal } from './shared/login-modal/login-modal';
import { Navbar } from './shared/navbar/navbar';
import { Title } from '@angular/platform-browser';
import { Toast } from './shared/toast/toast';
import { Atmosfera } from './shared/atmosfera/atmosfera';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Navbar, BottomNav, LoginModal, Toast, Atmosfera],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class App implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly perfilApi = inject(PerfilApiService);
  protected readonly theme = inject(ThemeService);
    private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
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
    this.theme.aplicarTema(this.theme.temaActual());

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
          return teniaToken
            ? of(null)
            : this.perfilApi.obtener().pipe(catchError(() => of(null)));
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe();
  }



}