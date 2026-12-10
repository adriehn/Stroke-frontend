
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, debounceTime, of, switchMap, tap } from 'rxjs';
import { NotaCapitulo, NotaCapituloPayload } from '../../../core/models/libro.model';
import { BibliotecaApiService } from '../../../core/services/biblioteca-api.service';
import { ToastService } from '../../../core/services/toast.service';

interface EventoAutoguardado {
  notaId: string;
  payload: Partial<NotaCapituloPayload> | null;
}

@Component({
  selector: 'app-notas-capitulo',
  templateUrl: './notas-capitulo.html',
  styleUrl: './notas-capitulo.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class NotasCapitulo implements OnInit {
  private readonly bibliotecaApi = inject(BibliotecaApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);
  readonly libroUsuarioId = input.required<string>();

  protected readonly notas = signal<NotaCapitulo[]>([]);
  protected readonly notaActivaId = signal<string | null>(null);
  protected readonly cargando = signal(true);

  protected readonly mostrandoFormNuevo = signal(false);
  protected readonly nuevoNumero = signal<number | null>(1);
  protected readonly nuevoTitulo = signal('');
  protected readonly creando = signal(false);

  protected readonly estadoGuardado = signal<'idle' | 'guardando' | 'guardado' | 'error'>('idle');

  private readonly autoguardado$ = new Subject<EventoAutoguardado>();

  // Última versión confirmada por el backend de cada nota.
  private readonly versionesGuardadas = new Map<
    string,
    string
  >();

  protected readonly notaActiva = computed(() => {
    const id = this.notaActivaId();
    return this.notas().find(n => n.id === id) ?? null;
  });

  ngOnInit(): void {
    this.cargarNotas();
    this.iniciarAutoguardado();
  }

  private crearPayload(nota: NotaCapitulo): Partial<NotaCapituloPayload> {
    return {
      titulo_capitulo: nota.titulo_capitulo?.trim() || null,
      cita_textual: nota.cita_textual?.trim() || null,
      contenido: nota.contenido.trim().length > 0 ? nota.contenido : ' '
    };
  }

  private serializarPayload(payload: Partial<NotaCapituloPayload>): string {
    return JSON.stringify({
      titulo_capitulo: payload.titulo_capitulo ?? null,
      cita_textual: payload.cita_textual ?? null,
      contenido: payload.contenido ?? ' '
    });
  }

  private registrarVersionGuardada(nota: NotaCapitulo): void {
    this.versionesGuardadas.set(
      nota.id,
      this.serializarPayload(this.crearPayload(nota))
    );
  }

  private cargarNotas(): void {
    this.bibliotecaApi
      .listarNotas(this.libroUsuarioId())
      .pipe(
        catchError(() => of([] as NotaCapitulo[])),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(lista => {
        this.notas.set(lista);

        lista.forEach(nota => this.registrarVersionGuardada(nota));

        this.cargando.set(false);

        if (lista.length > 0 && !this.notaActivaId()) {
          this.notaActivaId.set(lista[0].id);
        }
      });
  }

  private iniciarAutoguardado(): void {
    this.autoguardado$
      .pipe(
        debounceTime(850),
        switchMap(({ notaId, payload }) => {
          // Si el usuario volvió al contenido original,
          // cancelamos el guardado pendiente.
          if (!payload) {
            this.estadoGuardado.set('idle');
            return of(null);
          }

          this.estadoGuardado.set('guardando');

          return this.bibliotecaApi
            .editarNota(this.libroUsuarioId(), notaId, payload)
            .pipe(
              tap(actualizada => {
                this.notas.update(lista =>
                  lista.map(n => n.id === notaId ? actualizada : n)
                );

                this.registrarVersionGuardada(actualizada);
                this.estadoGuardado.set('guardado');
              }),
              catchError(() => {
                this.estadoGuardado.set('error');
                this.toast.error('No se pudo autoguardar la anotación.');
                return of(null);
              })
            );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe();
  }

  protected abrirFormNuevo(): void {
    this.nuevoNumero.set(this.notas().length + 1);
    this.nuevoTitulo.set('');
    this.mostrandoFormNuevo.set(true);
  }

  protected onNuevoNumero(event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    this.nuevoNumero.set(raw === '' ? null : Number(raw));
  }

  protected onNuevoTitulo(event: Event): void {
    this.nuevoTitulo.set((event.target as HTMLInputElement).value);
  }

  protected crearCapitulo(): void {
    if (this.creando()) return;

    this.creando.set(true);

    const payload: NotaCapituloPayload = {
      numero_capitulo: this.nuevoNumero(),
      titulo_capitulo: this.nuevoTitulo().trim() || null,
      contenido: ' '
    };

    this.bibliotecaApi
      .crearNota(this.libroUsuarioId(), payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: creada => {
          const limpia: NotaCapitulo = {
            ...creada,
            contenido: creada.contenido.trim()
          };

          this.notas.update(lista => [...lista, limpia]);
          this.registrarVersionGuardada(limpia);

          this.notaActivaId.set(limpia.id);
          this.mostrandoFormNuevo.set(false);
          this.creando.set(false);
          this.estadoGuardado.set('guardado');
          this.toast.exito('Capítulo creado.');
        },
        error: () => {
          this.creando.set(false);
          this.toast.error('No se pudo crear el capítulo.');
        }
      });
  }

  protected actualizarCampo(
    campo: 'titulo_capitulo' | 'contenido' | 'cita_textual',
    event: Event
  ): void {
    const actual = this.notaActiva();
    if (!actual) return;

    const valor = (event.target as HTMLInputElement | HTMLTextAreaElement).value;

    const actualizada: NotaCapitulo = {
      ...actual,
      [campo]: valor
    };

    this.notas.update(lista =>
      lista.map(n => n.id === actual.id ? actualizada : n)
    );

    const payload = this.crearPayload(actualizada);
    const versionActual = this.serializarPayload(payload);
    const versionGuardada = this.versionesGuardadas.get(actual.id);

    // Si el contenido coincide con lo último guardado,
    // no hay nada que enviar al backend.
    if (versionActual === versionGuardada) {
      this.autoguardado$.next({
        notaId: actual.id,
        payload: null
      });
      return;
    }

    this.autoguardado$.next({
      notaId: actual.id,
      payload
    });
  }

protected eliminarCapitulo(notaId: string): void {
    this.bibliotecaApi
      .eliminarNota(this.libroUsuarioId(), notaId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.versionesGuardadas.delete(notaId);

          const restantes = this.notas().filter(n => n.id !== notaId);

          this.notas.set(restantes);
          this.notaActivaId.set(restantes[0]?.id ?? null);
          this.estadoGuardado.set('idle');
          this.toast.exito('Capítulo eliminado.');
        },
        error: () => {
          this.toast.error('No se pudo eliminar el capítulo.');
        }
      });
  }

  protected etiquetaTab(nota: NotaCapitulo): string {
    const prefijo = nota.numero_capitulo !== null
      ? `Cap. ${nota.numero_capitulo}`
      : 'Nota';

    return nota.titulo_capitulo
      ? `${prefijo}: ${nota.titulo_capitulo}`
      : prefijo;
  }
}
