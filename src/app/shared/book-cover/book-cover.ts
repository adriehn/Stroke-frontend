
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  linkedSignal,
  signal
} from '@angular/core';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { LibrosApiService } from '../../core/services/libros-api.service';


/* ==========================================
   PALETAS DE PORTADAS GENERADAS
========================================== */

const PALETAS_TAPA = [
  {
    background: 'linear-gradient(145deg, #292524 0%, #0c0a09 100%)',
    text: '#fffbeb',
    border: 'rgba(251, 191, 36, .35)'
  },
  {
    background: 'linear-gradient(145deg, #450a0a 0%, #0c0a09 100%)',
    text: '#fff1f2',
    border: 'rgba(251, 113, 133, .35)'
  },
  {
    background: 'linear-gradient(145deg, #1e293b 0%, #020617 100%)',
    text: '#f0f9ff',
    border: 'rgba(56, 189, 248, .35)'
  },
  {
    background: 'linear-gradient(145deg, #022c22 0%, #0c0a09 100%)',
    text: '#ecfdf5',
    border: 'rgba(52, 211, 153, .35)'
  },
  {
    background: 'linear-gradient(145deg, #451a03 0%, #0c0a09 100%)',
    text: '#fef3c7',
    border: 'rgba(251, 191, 36, .35)'
  },
  {
    background: 'linear-gradient(145deg, #1e1b4b 0%, #020617 100%)',
    text: '#eef2ff',
    border: 'rgba(129, 140, 248, .35)'
  }
] as const;


@Component({
  selector: 'app-book-cover',
  templateUrl: './book-cover.html',
  styleUrl: './book-cover.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BookCover implements OnInit {

  private readonly librosApi = inject(LibrosApiService);
  private readonly destroyRef = inject(DestroyRef);


  /* ==========================================
     INPUTS
  ========================================== */

  readonly titulo = input.required<string>();

  readonly autores = input<string[]>([]);

  readonly urlPortada = input<string | null>(null);

  readonly compacto = input<boolean>(false);


  /* ==========================================
     IMÁGENES
  ========================================== */

  private readonly portadaAlternativa = signal<string | null>(null);

  protected readonly srcFinal = computed(() =>
    this.urlPortada() || this.portadaAlternativa()
  );

  protected readonly mostrarImagen = linkedSignal(() =>
    Boolean(this.srcFinal())
  );


  /* ==========================================
     PALETA DINÁMICA
  ========================================== */

  protected readonly paleta = computed(() => {

    const texto = this.titulo();

    let hash = 0;

    for (let i = 0; i < texto.length; i++) {
      hash = (hash * 31 + texto.charCodeAt(i)) >>> 0;
    }

    return PALETAS_TAPA[hash % PALETAS_TAPA.length];

  });


  /* ==========================================
     BÚSQUEDA DE PORTADAS ALTERNATIVAS
  ========================================== */

  ngOnInit(): void {

    if (!this.urlPortada()) {

      this.librosApi
        .buscarPortadaAlternativa(
          this.titulo(),
          this.autores()[0] ?? ''
        )
        .pipe(
          takeUntilDestroyed(this.destroyRef)
        )
        .subscribe(url => {

          if (url) {
            this.portadaAlternativa.set(url);
          }

        });

    }

  }


  /* ==========================================
     CONTROL DE IMÁGENES
  ========================================== */

  protected onImageLoad(event: Event): void {

    const img = event.target as HTMLImageElement;

    if (img.naturalWidth <= 1 || img.naturalHeight <= 1) {
      this.mostrarImagen.set(false);
    }

  }

  protected onImageError(): void {
    this.mostrarImagen.set(false);
  }

}
