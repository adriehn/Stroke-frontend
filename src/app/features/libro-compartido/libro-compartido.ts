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
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EMPTY, catchError, finalize } from 'rxjs';
import { EstadoLectura, LibroBiblioteca, NotaCapitulo } from '../../core/models/libro.model';
import { BibliotecaApiService } from '../../core/services/biblioteca-api.service';
import { mapearGenerosLibro } from '../../core/utils/genero.mapper';
import { BookCover } from '../../shared/book-cover/book-cover';

const ETIQUETAS_ESTADO: Record<EstadoLectura, string> = {
  leyendo: 'Leyendo',
  quiero_leer: 'Quiero leer',
  leido: 'Leído',
  abandonado: 'Abandonado'
};

@Component({
  selector: 'app-libro-compartido',
  imports: [RouterLink, BookCover],
  templateUrl: './libro-compartido.html',
  styleUrl: './libro-compartido.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LibroCompartido implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly bibliotecaApi = inject(BibliotecaApiService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly libro = signal<(LibroBiblioteca & { lector_nombre?: string | null }) | null>(null);
  protected readonly notas = signal<NotaCapitulo[]>([]);
  protected readonly cargando = signal(true);
  protected readonly noDisponible = signal(false);
  protected readonly notaActivaId = signal<string | null>(null);

  protected readonly notaActiva = computed(() => {
    const id = this.notaActivaId();
    if (!id) return null;
    return this.notas().find(n => n.id === id) ?? null;
  });

  protected seleccionarNota(id: string): void {
    this.notaActivaId.update(actual => (actual === id ? null : id));
  }

  protected etiquetaSolapa(nota: NotaCapitulo): string {
    if (nota.numero_capitulo != null) {
      return `Cap. ${nota.numero_capitulo}`;
    }
    return nota.titulo_capitulo?.trim() || 'Nota';
  }
  protected readonly generos = computed(() => {
    const actual = this.libro();
    return actual ? mapearGenerosLibro(actual.categorias) : [];
  });

  protected readonly porcentajeProgreso = computed(() => {
    const actual = this.libro();
    if (!actual?.paginas_totales || actual.paginas_totales <= 0) return null;
    const pag = Math.min(Math.max(actual.pagina_actual ?? 0, 0), actual.paginas_totales);
    return Math.round((pag / actual.paginas_totales) * 100);
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.cargando.set(false);
      this.noDisponible.set(true);
      return;
    }

    this.bibliotecaApi
      .obtenerPublico(id)
      .pipe(
        catchError(() => {
          this.noDisponible.set(true);
          return EMPTY;
        }),
        finalize(() => this.cargando.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(({ libro, notas }) => {
        this.libro.set(libro);
        this.notas.set(notas);
      });
  }

  protected etiquetaEstado(estado: EstadoLectura): string {
    return ETIQUETAS_ESTADO[estado] ?? estado;
  }
}