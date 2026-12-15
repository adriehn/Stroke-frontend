import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  effect,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EMPTY, catchError, finalize } from 'rxjs';
import { EstadoLectura, LibroBiblioteca } from '../../core/models/libro.model';
import { BibliotecaApiService } from '../../core/services/biblioteca-api.service';
import { ToastService } from '../../core/services/toast.service';
import { mapearGenerosLibro } from '../../core/utils/genero.mapper';
import { BookCover } from '../../shared/book-cover/book-cover';
import { ManualBookModal } from '../../shared/manual-book-modal/manual-book-modal';

type FiltroEstado = 'todos' | EstadoLectura;

export type CriterioOrden =
  | 'defecto'
  | 'puntaje_desc'
  | 'puntaje_asc'
  | 'autor'
  | 'titulo'
  | 'genero';

const FILTROS_VALIDOS = new Set<FiltroEstado>([
  'todos',
  'leyendo',
  'quiero_leer',
  'leido',
  'abandonado'
]);

const ORDENES_VALIDOS = new Set<CriterioOrden>([
  'defecto',
  'puntaje_desc',
  'puntaje_asc',
  'autor',
  'titulo',
  'genero'
]);

const ETIQUETAS_ESTADO: Record<EstadoLectura, string> = {
  leyendo: 'Leyendo',
  quiero_leer: 'Quiero leer',
  leido: 'Leído',
  abandonado: 'Abandonado'
};

const collator = new Intl.Collator('es', {
  sensitivity: 'base',
  numeric: true
});

function normalizarTexto(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function extraerGenero(libro: LibroBiblioteca): string {
  return mapearGenerosLibro(libro.categorias).join(', ');
}

function compararPuntaje(
  a: LibroBiblioteca,
  b: LibroBiblioteca,
  direccion: 'asc' | 'desc'
): number {
  const puntajeA = a.puntaje;
  const puntajeB = b.puntaje;

  if (puntajeA == null && puntajeB == null) return 0;
  if (puntajeA == null) return 1;
  if (puntajeB == null) return -1;

  return direccion === 'desc' ? puntajeB - puntajeA : puntajeA - puntajeB;
}

@Component({
  selector: 'app-biblioteca',
  imports: [RouterLink, BookCover, ManualBookModal],
  templateUrl: './biblioteca.html',
  styleUrl: './biblioteca.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'cerrarConfirmacionEliminar()'
  }
})
export class Biblioteca implements OnInit {
  private readonly bibliotecaApi = inject(BibliotecaApiService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly libros = signal<LibroBiblioteca[]>([]);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<string | null>(null);
  protected readonly mostrarModalManual = signal(false);

  protected readonly filtroEstado = signal<FiltroEstado>(this.leerFiltroInicial());
  protected readonly criterioOrden = signal<CriterioOrden>(this.leerOrdenInicial());
  protected readonly busqueda = signal<string>(
    this.route.snapshot.queryParamMap.get('q') ?? ''
  );

  protected readonly libroAEliminar = signal<LibroBiblioteca | null>(null);
  protected readonly eliminando = signal(false);
  protected readonly errorEliminacion = signal<string | null>(null);

  protected readonly anioActual = new Date().getFullYear();

  protected readonly estadisticas = computed(() => {
    const lista = this.libros();
    const prefijoAnio = `${this.anioActual}-`;

    const leidos = lista.filter(item => item.estado === 'leido');
    const leidosAnio = leidos.filter(item => item.fecha_fin?.startsWith(prefijoAnio));
    const puntuados = lista.filter(item => item.puntaje != null);

    const sumaPuntaje = puntuados.reduce((acc, item) => acc + (item.puntaje ?? 0), 0);
    const promedioPuntaje = puntuados.length > 0
      ? Math.round((sumaPuntaje / puntuados.length) * 10) / 10
      : null;

    return {
      total: lista.length,
      leidos: leidos.length,
      leidosAnio: leidosAnio.length,
      promedioPuntaje,
      cantidadPuntuados: puntuados.length
    };
  });

  protected readonly generosPorLibro = computed(() => {
    const mapa = new Map<string, string[]>();
    for (const libro of this.libros()) {
      mapa.set(libro.id, mapearGenerosLibro(libro.categorias));
    }
    return mapa;
  });

  protected readonly librosFiltrados = computed(() => {
    const filtro = this.filtroEstado();
    const orden = this.criterioOrden();
    const termino = normalizarTexto(this.busqueda().trim());
    const lista = this.libros();

    let filtrados =
      filtro === 'todos'
        ? [...lista]
        : lista.filter(item => item.estado === filtro);

    if (termino) {
      filtrados = filtrados.filter(item => {
        const titulo = normalizarTexto(item.titulo ?? '');
        const autores = normalizarTexto(item.autores.join(' '));
        const generos = normalizarTexto(
          (this.generosPorLibro().get(item.id) ?? []).join(' ')
        );

        return (
          titulo.includes(termino) ||
          autores.includes(termino) ||
          generos.includes(termino)
        );
      });
    }

    switch (orden) {
      case 'puntaje_desc':
        return filtrados.sort((a, b) => compararPuntaje(a, b, 'desc'));

      case 'puntaje_asc':
        return filtrados.sort((a, b) => compararPuntaje(a, b, 'asc'));

      case 'autor':
        return filtrados.sort((a, b) =>
          collator.compare(a.autores.join(', '), b.autores.join(', '))
        );

      case 'titulo':
        return filtrados.sort((a, b) =>
          collator.compare(a.titulo ?? '', b.titulo ?? '')
        );

      case 'genero':
        return filtrados.sort((a, b) =>
          collator.compare(extraerGenero(a), extraerGenero(b))
        );

      case 'defecto':
      default:
        return filtrados;
    }
  });

  protected onLibroManualGuardado(creado: LibroBiblioteca): void {
    this.libros.update(lista => [creado, ...lista]);
    this.mostrarModalManual.set(false);
    this.toast.exito(`"${creado.titulo}" se agregó a tu biblioteca.`);
  }
  constructor() {
    effect(() => {
      const estado = this.filtroEstado();
      const orden = this.criterioOrden();
      const q = this.busqueda().trim();

      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {
          estado: estado === 'todos' ? null : estado,
          orden: orden === 'defecto' ? null : orden,
          q: q || null
        },
        replaceUrl: true
      });
    });
  }

  ngOnInit(): void {
    this.cargarBiblioteca();
  }

  protected cargarBiblioteca(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);

    this.bibliotecaApi
      .listar()
      .pipe(
        catchError(() => {
          this.errorCarga.set('No pudimos cargar tu biblioteca. Verificá tu conexión.');
          return EMPTY;
        }),
        finalize(() => this.cargando.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(items => {
        this.libros.set(items);
      });
  }

  protected onBusqueda(event: Event): void {
    this.busqueda.set((event.target as HTMLInputElement).value);
  }

  protected limpiarBusqueda(): void {
    this.busqueda.set('');
  }

  protected cambiarOrden(valor: string): void {
    this.criterioOrden.set(valor as CriterioOrden);
  }

  protected obtenerGeneros(libro: LibroBiblioteca): string[] {
    return this.generosPorLibro().get(libro.id) ?? mapearGenerosLibro(libro.categorias);
  }

  protected porcentajeProgreso(libro: LibroBiblioteca): number | null {
    if (!libro.paginas_totales || libro.paginas_totales <= 0) return null;
    const actual = Math.min(Math.max(libro.pagina_actual ?? 0, 0), libro.paginas_totales);
    return Math.round((actual / libro.paginas_totales) * 100);
  }

  protected etiquetaEstado(estado: EstadoLectura): string {
    return ETIQUETAS_ESTADO[estado] ?? estado;
  }

  protected abrirConfirmacionEliminar(libro: LibroBiblioteca): void {
    this.errorEliminacion.set(null);
    this.libroAEliminar.set(libro);
  }

  protected cerrarConfirmacionEliminar(): void {
    if (this.eliminando() || !this.libroAEliminar()) return;

    this.libroAEliminar.set(null);
    this.errorEliminacion.set(null);
  }

  protected confirmarEliminacion(): void {
    const libro = this.libroAEliminar();

    if (!libro || this.eliminando()) return;

    this.eliminando.set(true);
    this.errorEliminacion.set(null);

    this.bibliotecaApi
      .eliminar(libro.id)
      .pipe(
        finalize(() => this.eliminando.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => {
          this.libros.update(lista =>
            lista.filter(item => item.id !== libro.id)
          );

          this.libroAEliminar.set(null);
          this.toast.exito(`"${libro.titulo}" se eliminó de tu biblioteca.`);
        },
        error: () => {
          this.errorEliminacion.set(
            'No se pudo eliminar el libro. Intentá nuevamente.'
          );
          this.toast.error('No se pudo eliminar el libro.');
        }
      });
  }

  private leerFiltroInicial(): FiltroEstado {
    const valor = this.route.snapshot.queryParamMap.get('estado') as FiltroEstado | null;
    return valor && FILTROS_VALIDOS.has(valor) ? valor : 'todos';
  }

  private leerOrdenInicial(): CriterioOrden {
    const valor = this.route.snapshot.queryParamMap.get('orden') as CriterioOrden | null;
    return valor && ORDENES_VALIDOS.has(valor) ? valor : 'defecto';
  }
}