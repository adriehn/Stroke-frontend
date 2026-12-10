import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, of, switchMap } from 'rxjs';
import {
  AgregarLibroPayload,
  EstadoLectura,
  LibroBiblioteca,
  LibroBusqueda
} from '../../core/models/libro.model';
import { BibliotecaApiService } from '../../core/services/biblioteca-api.service';
import { LibrosApiService } from '../../core/services/libros-api.service';
import { BookCover } from '../book-cover/book-cover';
import { StarRatingSlider } from '../star-rating-slider/star-rating-slider';
import { mapearGenerosLibro } from '../../core/utils/genero.mapper';
import { ToastService } from '../../core/services/toast.service';

const STOPWORDS_ES = new Set([
  'el', 'la', 'los', 'las', 'de', 'del', 'que', 'y', 'en', 'un', 'una',
  'por', 'con', 'para', 'su', 'sus', 'como', 'más', 'pero', 'al', 'lo', 'se'
]);

const STOPWORDS_EN = new Set([
  'the', 'and', 'of', 'to', 'in', 'is', 'that', 'for', 'with', 'on',
  'as', 'are', 'this', 'from', 'by', 'an', 'his', 'her', 'into', 'who'
]);

@Component({
  selector: 'app-book-action-modal',
  imports: [StarRatingSlider, BookCover],
  templateUrl: './book-action-modal.html',
  styleUrl: './book-action-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'cerrar.emit()'
  }
})
export class BookActionModal {
  private readonly bibliotecaApi = inject(BibliotecaApiService);
  private readonly librosApi = inject(LibrosApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly libro = input.required<LibroBusqueda>();
  readonly cerrar = output<void>();
  readonly guardado = output<LibroBiblioteca>();

  private readonly libro$ = toObservable(this.libro);
  private readonly sinopsisRescatada = signal<string | null>(null);
  protected readonly cargandoSinopsis = signal(false);
  private readonly toast = inject(ToastService);

  protected readonly paginasTotales = signal<number | null>(null);
  protected readonly paginaActual = signal<number | null>(null);
  protected readonly sinopsisExpandida = linkedSignal(() => {
    this.libro();
    return false;
  });

  protected readonly sinopsisLimpia = computed(() => {
    const rescatada = this.sinopsisRescatada();
    if (rescatada) return rescatada;
    return this.limpiarHtml(this.libro().sinopsis);
  });

  protected readonly sinopsisEnIngles = computed(() => {
    const texto = this.sinopsisLimpia();
    return texto ? this.pareceIngles(texto) : false;
  });

  protected readonly esSinopsisLarga = computed(() => (this.sinopsisLimpia()?.length ?? 0) > 220);

  protected readonly estadoSeleccionado = signal<EstadoLectura | null>(null);
  protected readonly pasoMobile = signal<1 | 2 | 3>(1);

  protected readonly fechaInicio = signal<string>('');
  protected readonly fechaFin = signal<string>('');
  protected readonly puntaje = signal<number | null>(null);
  protected readonly resena = signal<string>('');

  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly generos = computed(() =>
    mapearGenerosLibro(this.libro().categorias).join(', ')
  );
  constructor() {
    this.libro$
      .pipe(
        switchMap(libro => {
          this.sinopsisRescatada.set(null);
          const actual = this.limpiarHtml(libro.sinopsis);

          if (actual && !this.pareceIngles(actual)) {
            this.cargandoSinopsis.set(false);
            return of(null);
          }

          this.cargandoSinopsis.set(true);
          return this.librosApi
            .buscarSinopsis(libro.titulo, libro.autores[0] ?? '')
            .pipe(catchError(() => of(null)));
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(rescatada => {
        if (rescatada) {
          this.sinopsisRescatada.set(this.limpiarHtml(rescatada));
        }
        this.cargandoSinopsis.set(false);
      });
  }

  protected elegirEstado(estado: EstadoLectura): void {
    this.error.set(null);

    if (estado === 'quiero_leer') {
      this.estadoSeleccionado.set('quiero_leer');
      this.guardar();
      return;
    }

    if (estado === 'leyendo') {
      this.fechaInicio.set(this.hoyISO());
      this.fechaFin.set('');
      this.puntaje.set(null);
      this.resena.set('');
      this.paginasTotales.set(null);
      this.paginaActual.set(null);
    }

    if (estado === 'leido') {
      this.pasoMobile.set(1);
    }

    this.estadoSeleccionado.set(estado);
  }
  protected onPaginasTotales(event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    this.paginasTotales.set(raw ? Math.max(1, Math.trunc(Number(raw))) : null);
  }

  protected onPaginaActual(event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    this.paginaActual.set(raw ? Math.max(0, Math.trunc(Number(raw))) : null);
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

  protected siguientePaso(): void {
    if (this.pasoMobile() === 1) this.pasoMobile.set(2);
    else if (this.pasoMobile() === 2) this.pasoMobile.set(3);
  }

  protected pasoAnterior(): void {
    if (this.pasoMobile() === 3) this.pasoMobile.set(2);
    else if (this.pasoMobile() === 2) this.pasoMobile.set(1);
  }

  protected guardar(): void {
    const estado = this.estadoSeleccionado();
    if (!estado || this.guardando()) return;

    const libro = this.libro();
    const payload: AgregarLibroPayload = {
      google_book_id: libro.google_book_id,
      titulo: libro.titulo,
      autores: libro.autores,
      url_portada: libro.url_portada,
      cantidad_paginas: libro.cantidad_paginas,
      categorias: libro.categorias,
      estado,
      fecha_inicio: this.fechaInicio() || null,
      fecha_fin: estado === 'leido' ? this.fechaFin() || null : null,
      puntaje: estado === 'leido' ? this.puntaje() : null,
      resena: estado === 'leido' ? this.resena().trim() || null : null,
      es_publica: false,
      pagina_actual: estado === 'leyendo' ? this.paginaActual() : null,
      paginas_totales: estado === 'leyendo' ? this.paginasTotales() : null
    };

    this.guardando.set(true);
    this.error.set(null);

    this.bibliotecaApi
      .agregar(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: creado => {
          this.guardando.set(false);
          const mensajes: Record<EstadoLectura, string> = {
            leido: 'Libro guardado en Leídos.',
            leyendo: 'Libro guardado en Leyendo.',
            quiero_leer: 'Libro agregado a Quiero leer.',
            abandonado: 'Libro marcado como abandonado.'
          };
          this.toast.exito(mensajes[estado]);
          this.guardado.emit(creado);
        },
        error: err => {
          this.guardando.set(false);
          this.error.set(err?.error?.error ?? 'No se pudo guardar el libro en tu biblioteca.');
        }
      });
  }

  private limpiarHtml(raw: string | null): string | null {
    if (!raw) return null;
    const sinTags = raw.replace(/<[^>]*>/g, ' ');
    const decodificado =
      new DOMParser().parseFromString(sinTags, 'text/html').documentElement.textContent ?? sinTags;
    const texto = decodificado.replace(/\s+/g, ' ').trim();
    return texto.length > 0 ? texto : null;
  }

  private pareceIngles(texto: string): boolean {
    const palabras = texto.toLowerCase().match(/[a-záéíóúüñ]+/g);
    if (!palabras || palabras.length < 4) return false;

    let es = 0;
    let en = 0;
    for (const p of palabras) {
      if (STOPWORDS_ES.has(p)) es++;
      if (STOPWORDS_EN.has(p)) en++;
    }
    return en > es;
  }

  private hoyISO(): string {
    return new Date().toISOString().slice(0, 10);
  }
}