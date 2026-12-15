import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import {
  EMPTY,
  Subject,
  catchError,
  debounceTime,
  distinctUntilChanged,
  exhaustMap,
  filter,
  map,
  merge,
  startWith,
  switchMap,
  tap
} from 'rxjs';
import {
  LibroBiblioteca,
  LibroBusqueda,
  RegistroUsuarioResumen
} from '../../core/models/libro.model';
import { AuthService } from '../../core/services/auth.service';
import { LibrosApiService } from '../../core/services/libros-api.service';
import { BookActionModal } from '../../shared/book-action-modal/book-action-modal';
import { BookCover } from '../../shared/book-cover/book-cover';
import { LoginModal } from '../../shared/login-modal/login-modal';
import { DonacionesApiService } from '../../core/services/donaciones-api.service';

const LIMITE_BUSQUEDA = 12;
const MAX_RESULTADOS_BUSQUEDA = 96;

@Component({
  selector: 'app-home',
  imports: [BookActionModal, LoginModal, BookCover],
  templateUrl: './home.html',
  styleUrl: './home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Home implements OnInit {
  private readonly librosApi = inject(LibrosApiService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly donacionesApi = inject(DonacionesApiService);
  
  private readonly busquedaInput$ = new Subject<string>();
  private readonly reintentarBusqueda$ = new Subject<void>();
  private readonly cargarMas$ = new Subject<void>();
  private readonly sentinela = viewChild<ElementRef<HTMLElement>>('sentinela');

  protected readonly termino = signal(
    this.route.snapshot.queryParamMap.get('q') ?? ''
  );
  protected readonly busquedaActiva = computed(() => this.termino().trim().length >= 2);

  protected readonly resultados = signal<LibroBusqueda[]>([]);
  protected readonly buscando = signal(false);
  protected readonly cargandoMas = signal(false);
  protected readonly hayMasResultados = signal(false);
  protected readonly errorBusqueda = signal<string | null>(null);

  protected readonly sugerencias = signal<LibroBusqueda[]>([]);
  protected readonly generosSugeridos = signal<string[]>([]);
  protected readonly cargandoSugerencias = signal(true);
  protected readonly errorSugerencias = signal<string | null>(null);
  protected readonly generoActivo = signal<string | null>(
    this.route.snapshot.queryParamMap.get('genero')
  );

  protected readonly libroParaAgregar = signal<LibroBusqueda | null>(null);
  protected readonly mostrarLogin = signal(false);

  constructor() {
    effect(onCleanup => {
      const el = this.sentinela()?.nativeElement;
      if (!el || typeof IntersectionObserver === 'undefined') return;

      const observer = new IntersectionObserver(
        entries => {
          if (entries.some(entry => entry.isIntersecting)) {
            this.cargarMas$.next();
          }
        },
        { rootMargin: '250px 0px' }
      );

      observer.observe(el);
      onCleanup(() => observer.disconnect());
    });

    effect(() => {
      const q = this.termino().trim();
      const genero = this.generoActivo();

      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {
          q: q.length >= 2 ? q : null,
          genero: q.length >= 2 ? null : genero
        },
        replaceUrl: true
      });
    });
  }

  ngOnInit(): void {
    this.configurarBuscador();
    this.cargarSugerencias(false);

    const inicial = this.termino().trim();
    if (inicial.length >= 2) {
      this.reintentarBusqueda$.next();
    }
  }

  protected seleccionarGenero(genero: string): void {
    this.generoActivo.set(
      this.generoActivo() === genero ? null : genero
    );

    this.cargarSugerencias(true);
  }

  protected reintentarBusqueda(): void {
    if (this.termino().trim().length < 2) return;

    this.errorBusqueda.set(null);
    this.reintentarBusqueda$.next();
  }

  private configurarBuscador(): void {
    const desdeInput$ = this.busquedaInput$.pipe(
      map(val => val.trim()),
      debounceTime(350),
      distinctUntilChanged()
    );

    const desdeReintento$ = this.reintentarBusqueda$.pipe(
      map(() => this.termino().trim())
    );

    merge(desdeInput$, desdeReintento$)
      .pipe(
        switchMap(q => {
          if (q.length < 2) {
            this.resultados.set([]);
            this.buscando.set(false);
            this.cargandoMas.set(false);
            this.hayMasResultados.set(false);
            this.errorBusqueda.set(null);
            return EMPTY;
          }

          let startIndex = 0;
          this.resultados.set([]);
          this.cargandoMas.set(false);
          this.hayMasResultados.set(true);
          this.errorBusqueda.set(null);

          return this.cargarMas$.pipe(
            startWith(undefined),
            filter(() => this.hayMasResultados()),
            exhaustMap(() => {
              const esPrimeraPagina = startIndex === 0;

              if (esPrimeraPagina) {
                this.buscando.set(true);
              } else {
                this.cargandoMas.set(true);
              }

              return this.librosApi
                .buscar(q, LIMITE_BUSQUEDA, startIndex)
                .pipe(
                  catchError(() => {
                    if (esPrimeraPagina) {
                      this.errorBusqueda.set(
                        'No pudimos completar la búsqueda. Verificá tu conexión.'
                      );
                    }
                    this.buscando.set(false);
                    this.cargandoMas.set(false);
                    this.hayMasResultados.set(false);
                    return EMPTY;
                  }),
                  map(lote => ({ lote, esPrimeraPagina }))
                );
            }),
            tap(({ lote, esPrimeraPagina }) => {
              startIndex += LIMITE_BUSQUEDA;

              if (esPrimeraPagina) {
                const unicos = this.deduplicarLibros(lote);
                this.resultados.set(unicos);
                this.buscando.set(false);
                this.hayMasResultados.set(
                  lote.length >= LIMITE_BUSQUEDA / 2 &&
                  startIndex < MAX_RESULTADOS_BUSQUEDA
                );
                return;
              }

              let agregados = 0;

              this.resultados.update(actuales => {
                const ids = new Set(actuales.map(item => item.google_book_id));
                const nuevos = lote.filter(item => !ids.has(item.google_book_id));
                agregados = nuevos.length;
                return [...actuales, ...nuevos];
              });

              this.cargandoMas.set(false);
              this.hayMasResultados.set(
                lote.length >= LIMITE_BUSQUEDA / 2 &&
                agregados > 0 &&
                startIndex < MAX_RESULTADOS_BUSQUEDA
              );
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe();
  }

  private deduplicarLibros(libros: LibroBusqueda[]): LibroBusqueda[] {
    const vistos = new Set<string>();
    return libros.filter(libro => {
      if (vistos.has(libro.google_book_id)) return false;
      vistos.add(libro.google_book_id);
      return true;
    });
  }

  protected onInputBusqueda(event: Event): void {
    const valor = (event.target as HTMLInputElement).value;
    this.termino.set(valor);
    this.busquedaInput$.next(valor);
  }

  protected limpiarBusqueda(): void {
    this.termino.set('');
    this.errorBusqueda.set(null);
    this.busquedaInput$.next('');
  }

  protected cargarSugerencias(forzar = true): void {
    this.cargandoSugerencias.set(true);
    this.errorSugerencias.set(null);

    this.librosApi
      .obtenerSugerencias(12, forzar, this.generoActivo() ?? undefined)
      .pipe(
        catchError(() => {
          this.errorSugerencias.set('No pudimos cargar las recomendaciones.');
          this.cargandoSugerencias.set(false);
          return EMPTY;
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(res => {
        this.generosSugeridos.set(res.generos_usados);
        this.sugerencias.set(res.libros);
        this.cargandoSugerencias.set(false);
      });
  }

  protected seleccionarLibro(libro: LibroBusqueda): void {
    if (libro.registro_usuario) {
      this.router.navigate(['/biblioteca', libro.registro_usuario.id]);
      return;
    }

    if (!this.auth.autenticado()) {
      this.mostrarLogin.set(true);
      return;
    }

    this.libroParaAgregar.set(libro);
  }

  protected onLibroGuardado(creado: LibroBiblioteca): void {
    const resumen: RegistroUsuarioResumen = {
      id: creado.id,
      estado: creado.estado,
      puntaje: creado.puntaje
    };

    const actualizar = (lista: LibroBusqueda[]) =>
      lista.map(item =>
        item.google_book_id === creado.google_book_id
          ? { ...item, registro_usuario: resumen }
          : item
      );

    this.resultados.update(actualizar);
    this.sugerencias.update(actualizar);
    this.libroParaAgregar.set(null);
  }

  protected etiquetaEstado(reg: RegistroUsuarioResumen): string {
    if (reg.estado === 'quiero_leer') return 'En tu lista de deseados';
    if (reg.estado === 'leyendo') return 'Leyendo actualmente';
    if (reg.estado === 'abandonado') return 'Abandonado';
    return reg.puntaje !== null ? `Ya leído (${reg.puntaje} pts)` : 'Ya leído';
  }
}