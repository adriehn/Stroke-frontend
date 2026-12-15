import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, finalize, map, of, switchMap } from 'rxjs';
import {
  EditarLibroPayload,
  EstadoLectura,
  LibroBiblioteca
} from '../../core/models/libro.model';
import { BibliotecaApiService } from '../../core/services/biblioteca-api.service';
import { ToastService } from '../../core/services/toast.service';
import { mapearGenerosLibro } from '../../core/utils/genero.mapper';
import { BookCover } from '../../shared/book-cover/book-cover';
import { StarRatingSlider } from '../../shared/star-rating-slider/star-rating-slider';
import { NotasCapitulo } from './notas-capitulo/notas-capitulo';
import { LibroExcelService } from '../../core/services/libro-excel.service';

@Component({
  selector: 'app-libro-detalle',
  imports: [RouterLink, StarRatingSlider, NotasCapitulo, BookCover],
  templateUrl: './libro-detalle.html',
  styleUrl: './libro-detalle.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LibroDetalle implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly bibliotecaApi = inject(BibliotecaApiService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly libro = signal<LibroBiblioteca | null>(null);
  protected readonly cargando = signal(true);
  protected readonly tabActiva = signal<'resumen' | 'notas'>('resumen');

  protected readonly estado = signal<EstadoLectura>('quiero_leer');
  protected readonly fechaInicio = signal<string>('');
  protected readonly fechaFin = signal<string>('');
  protected readonly puntaje = signal<number | null>(null);
  protected readonly resena = signal<string>('');
  protected readonly paginasTotales = signal<number | null>(null);
  protected readonly paginaActual = signal<number | null>(null);

  protected readonly guardando = signal(false);
  protected readonly eliminando = signal(false);
  protected readonly mensaje = signal<string | null>(null);
  protected readonly confirmarEliminar = signal(false);

  private readonly libroExcel = inject(LibroExcelService);
  protected readonly exportandoExcel = signal(false);
  protected readonly actualizandoCompartir = signal(false);

  protected readonly generos = computed(() =>
    mapearGenerosLibro(this.libro()?.categorias)
  );

  protected readonly porcentajeProgreso = computed(() => {
    const total = this.paginasTotales();
    if (!total || total <= 0) return null;

    const actual = Math.min(Math.max(this.paginaActual() ?? 0, 0), total);
    return Math.round((actual / total) * 100);
  });

  ngOnInit(): void {
    this.route.paramMap
      .pipe(
        map(params => params.get('id')),
        switchMap(id => {
          if (!id) return of(null);
          return this.bibliotecaApi.listar().pipe(
            map(lista => lista.find(item => item.id === id) ?? null),
            catchError(() => of(null))
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(encontrado => {
        this.cargando.set(false);
        if (!encontrado) {
          this.router.navigateByUrl('/biblioteca');
          return;
        }
        this.sincronizarFormulario(encontrado);
      });
  }

  private sincronizarFormulario(item: LibroBiblioteca): void {
    this.libro.set(item);
    this.estado.set(item.estado);
    this.fechaInicio.set(item.fecha_inicio ?? '');
    this.fechaFin.set(item.fecha_fin ?? '');
    this.puntaje.set(item.puntaje);
    this.resena.set(item.resena ?? '');
    this.paginasTotales.set(item.paginas_totales ?? null);
    this.paginaActual.set(item.pagina_actual ?? null);
  }

  protected cambiarEstado(nuevoEstado: EstadoLectura): void {
    this.estado.set(nuevoEstado);

    if (nuevoEstado === 'leyendo' && !this.fechaInicio()) {
      this.fechaInicio.set(this.hoyISO());
    }

    if (nuevoEstado === 'leido' && !this.fechaFin()) {
      this.fechaFin.set(this.hoyISO());
    }
  }

  protected onPaginasTotales(event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    const total = raw ? Math.max(1, Math.trunc(Number(raw))) : null;
    this.paginasTotales.set(total);

    const actual = this.paginaActual();
    if (total !== null && actual !== null && actual > total) {
      this.paginaActual.set(total);
    }
  }

  protected onPaginaActual(event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    if (!raw) {
      this.paginaActual.set(null);
      return;
    }

    const total = this.paginasTotales();
    const valor = Math.max(0, Math.trunc(Number(raw)));
    this.paginaActual.set(total !== null ? Math.min(valor, total) : valor);
  }

  protected usarPaginasReferencia(paginas: number): void {
    this.paginasTotales.set(paginas);

    const actual = this.paginaActual();
    if (actual !== null && actual > paginas) {
      this.paginaActual.set(paginas);
    }
  }

  protected onFechaInicio(event: Event): void {
    this.fechaInicio.set((event.target as HTMLInputElement).value);
  }

  protected onFechaFin(event: Event): void {
    this.fechaFin.set((event.target as HTMLInputElement).value);
  }

  protected onResena(event: Event): void {
    this.resena.set((event.target as HTMLTextAreaElement).value);
  }

  protected guardarCambios(): void {
    const actual = this.libro();
    if (!actual || this.guardando()) return;

    const esEnCursoOAbandonado =
      this.estado() === 'leyendo' || this.estado() === 'abandonado';

    const payload: EditarLibroPayload = {
      estado: this.estado(),
      fecha_inicio: this.fechaInicio() || null,
      fecha_fin: this.estado() === 'leido' ? this.fechaFin() || null : null,
      puntaje: this.estado() === 'leido' ? this.puntaje() : null,
      resena: this.estado() === 'leido' ? this.resena().trim() || null : null,
      paginas_totales: esEnCursoOAbandonado ? this.paginasTotales() : null,
      pagina_actual: esEnCursoOAbandonado ? this.paginaActual() : null
    };

    this.guardando.set(true);
    this.mensaje.set(null);

    this.bibliotecaApi
      .editar(actual.id, payload)
      .pipe(
        finalize(() => this.guardando.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: actualizado => {
          this.sincronizarFormulario({ ...actual, ...actualizado });
          this.toast.exito('Cambios guardados.');
          this.router.navigateByUrl('/biblioteca');
        },
        error: err => {
          const msg = err?.error?.error ?? 'No se pudieron guardar los cambios.';
          this.mensaje.set(msg);
          this.toast.error(msg);
        }
      });
  }

  protected eliminarLibro(): void {
    const actual = this.libro();
    if (!actual || this.eliminando()) return;

    this.eliminando.set(true);

    this.bibliotecaApi
      .eliminar(actual.id)
      .pipe(
        finalize(() => this.eliminando.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => {
          this.toast.exito(`"${actual.titulo}" se eliminó de tu biblioteca.`);
          this.router.navigateByUrl('/biblioteca');
        },
        error: () => {
          this.toast.error('No se pudo eliminar el libro.');
        }
      });
  }

  private hoyISO(): string {
    return new Date().toISOString().slice(0, 10);
  }

  protected exportarExcel(): void {
    const actual = this.libro();
    if (!actual || this.exportandoExcel()) return;

    this.exportandoExcel.set(true);

    const libroSnapshot: LibroBiblioteca = {
      ...actual,
      estado: this.estado(),
      fecha_inicio: this.fechaInicio() || null,
      fecha_fin: this.estado() === 'leido' ? this.fechaFin() || null : null,
      puntaje: this.estado() === 'leido' ? this.puntaje() : null,
      resena: this.estado() === 'leido' ? this.resena().trim() || null : null,
      paginas_totales: this.paginasTotales(),
      pagina_actual: this.paginaActual()
    };

    this.bibliotecaApi
      .listarNotas(actual.id)
      .pipe(
        catchError(() => of([])),
        switchMap(notas => this.libroExcel.exportarLibro(libroSnapshot, notas)),
        finalize(() => this.exportandoExcel.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => this.toast.exito('Excel descargado.'),
        error: () => this.toast.error('No se pudo generar el archivo Excel.')
      });
  }
  protected compartirLibro(): void {
    const actual = this.libro();
    if (!actual || this.actualizandoCompartir()) return;

    const url = `${window.location.origin}/compartido/${actual.id}`;

    if (actual.es_publica) {
      this.copiarEnlaceCompartido(url, actual.titulo);
      return;
    }

    this.actualizandoCompartir.set(true);
    this.bibliotecaApi
      .editar(actual.id, { es_publica: true })
      .pipe(
        finalize(() => this.actualizandoCompartir.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: actualizado => {
          this.libro.update(prev => (prev ? { ...prev, es_publica: actualizado.es_publica } : prev));
          this.copiarEnlaceCompartido(url, actual.titulo);
        },
        error: () => {
          this.toast.error('No se pudo habilitar el enlace compartido.');
        }
      });
  }

  protected dejarDeCompartir(): void {
    const actual = this.libro();
    if (!actual || !actual.es_publica || this.actualizandoCompartir()) return;

    this.actualizandoCompartir.set(true);
    this.bibliotecaApi
      .editar(actual.id, { es_publica: false })
      .pipe(
        finalize(() => this.actualizandoCompartir.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => {
          this.libro.update(prev => (prev ? { ...prev, es_publica: false } : prev));
          this.toast.exito('La ficha volvió a ser privada.');
        },
        error: () => {
          this.toast.error('No se pudo cambiar la privacidad.');
        }
      });
  }

  private async copiarEnlaceCompartido(url: string, titulo: string): Promise<void> {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${titulo} — Stroke`,
          text: `Mirá mi reseña y notas de "${titulo}" en Stroke`,
          url
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      this.toast.exito('Enlace copiado. Cualquiera con este link puede ver tu ficha.');
    } catch {
      this.toast.exito(`Enlace público activo: ${url}`);
    }
  }


}