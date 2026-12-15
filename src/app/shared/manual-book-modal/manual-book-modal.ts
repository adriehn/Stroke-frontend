import {
    ChangeDetectionStrategy,
    Component,
    computed,
    DestroyRef,
    inject,
    output,
    signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EstadoLectura, LibroBiblioteca } from '../../core/models/libro.model';
import { BibliotecaApiService } from '../../core/services/biblioteca-api.service';
import { GENEROS_DISPONIBLES } from '../../core/utils/genero.mapper';

@Component({
    selector: 'app-manual-book-modal',
    templateUrl: './manual-book-modal.html',
    styleUrl: './manual-book-modal.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        '(document:keydown.escape)': 'onCerrar()'
    }
})
export class ManualBookModal {
    private readonly bibliotecaApi = inject(BibliotecaApiService);
    private readonly destroyRef = inject(DestroyRef);

    readonly cerrar = output<void>();
    readonly guardado = output<LibroBiblioteca>();

    protected readonly titulo = signal('');
    protected readonly autor = signal('');
    protected readonly editorial = signal('');
    protected readonly cantidadPaginas = signal('');
    protected readonly autorPrologo = signal('');
    protected readonly sinopsis = signal('');
    protected readonly estado = signal<EstadoLectura>('quiero_leer');
    protected readonly portadaDataUrl = signal<string | null>(null);
    protected readonly procesandoImagen = signal(false);
    protected readonly guardando = signal(false);
    protected readonly error = signal<string | null>(null);
    protected readonly busquedaGenero = signal('');
    protected readonly generosSeleccionados = signal<string[]>([]);
    protected readonly dropdownGeneroAbierto = signal(false);

    protected readonly generosFiltrados = computed(() => {
        const q = this.busquedaGenero()
            .trim()
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');

        const elegidos = new Set(this.generosSeleccionados());

        return GENEROS_DISPONIBLES.filter(g => {
            if (elegidos.has(g)) return false;
            if (!q) return true;

            const normalizado = g
                .toLowerCase()
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '');

            return normalizado.includes(q);
        });
    });

    protected onInputGenero(valor: string): void {
        this.busquedaGenero.set(valor);
        this.dropdownGeneroAbierto.set(true);
    }

    protected agregarGenero(genero: string): void {
        if (this.generosSeleccionados().length >= 3) return;
        this.generosSeleccionados.update(lista => [...lista, genero]);
        this.busquedaGenero.set('');
        this.dropdownGeneroAbierto.set(false);
    }

    protected quitarGenero(genero: string): void {
        this.generosSeleccionados.update(lista => lista.filter(g => g !== genero));
    }
    protected onCerrar(): void {
        if (this.guardando()) return;
        this.cerrar.emit();
    }

    protected async onArchivoPortada(event: Event): Promise<void> {
        const input = event.target as HTMLInputElement;
        const archivo = input.files?.[0];
        input.value = '';

        if (!archivo) return;

        if (!archivo.type.startsWith('image/')) {
            this.error.set('Seleccioná un archivo de imagen válido.');
            return;
        }

        this.procesandoImagen.set(true);
        this.error.set(null);

        try {
            const comprimida = await this.comprimirPortada(archivo);
            this.portadaDataUrl.set(comprimida);
        } catch {
            this.error.set('No pudimos procesar esa imagen. Probá con otra foto.');
        } finally {
            this.procesandoImagen.set(false);
        }
    }

    protected quitarPortada(): void {
        this.portadaDataUrl.set(null);
    }

    protected onSubmit(event: Event): void {
        event.preventDefault();

        const tituloLimpio = this.titulo().trim();
        if (!tituloLimpio) {
            this.error.set('El título es obligatorio.');
            return;
        }

        const autores = this.autor()
            .split(',')
            .map(a => a.trim())
            .filter(Boolean);



        const paginasRaw = this.cantidadPaginas().trim();
        let paginas: number | null = null;
        if (paginasRaw) {
            const n = Number(paginasRaw);
            if (!Number.isInteger(n) || n <= 0 || n > 100000) {
                this.error.set('Ingresá una cantidad de páginas válida.');
                return;
            }
            paginas = n;
        }

        this.guardando.set(true);
        this.error.set(null);

        const payload: Record<string, unknown> = {
            titulo: tituloLimpio,
            autores,
            categorias: this.generosSeleccionados(),
             editorial: this.editorial().trim() || null,
            autor_prologo: this.autorPrologo().trim() || null,
            sinopsis: this.sinopsis().trim() || null,
            cantidad_paginas: paginas,
            paginas_totales: paginas,
            url_portada: this.portadaDataUrl(),
            estado: this.estado(),
            es_publica: false
        };

        this.bibliotecaApi
            .agregar(payload as any)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: creado => {
                    this.guardando.set(false);
                    this.guardado.emit(creado);
                },
                error: err => {
                    this.guardando.set(false);
                    this.error.set(
                        err?.error?.error || 'No se pudo guardar el libro. Intentá nuevamente.'
                    );
                }
            });
    }

    /**
     * Redimensiona la foto a un máximo de 450x675 px y la comprime en JPEG
     * para que pese ~30-50 KB incluso si se sacó con cámara de celular.
     */
    private comprimirPortada(archivo: File): Promise<string> {
        return new Promise((resolve, reject) => {
            const urlTemporal = URL.createObjectURL(archivo);
            const img = new Image();

            img.onload = () => {
                URL.revokeObjectURL(urlTemporal);

                const maxW = 450;
                const maxH = 675;
                const escala = Math.min(1, maxW / img.width, maxH / img.height);

                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, Math.round(img.width * escala));
                canvas.height = Math.max(1, Math.round(img.height * escala));

                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    reject(new Error('Canvas no disponible'));
                    return;
                }

                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', 0.78));
            };

            img.onerror = () => {
                URL.revokeObjectURL(urlTemporal);
                reject(new Error('No se pudo leer la imagen'));
            };

            img.src = urlTemporal;
        });
    }
}