import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TEMAS_DISPONIBLES } from '../../core/models/tema.model';
import { PerfilApiService } from '../../core/services/perfil-api.service';
import { ThemeService } from '../../core/services/theme.service';
import { ToastService } from '../../core/services/toast.service';

const GENEROS_BASE = [
  'Fantasía',
  'Ficción',
  'Romance',
  'Terror',
  'Suspenso',
  'Ciencia ficción',
  'Novela histórica',
  'Policial',
  'Filosofía',
  'Poesía',
  'Ensayo',
  'Biografía'
];

@Component({
  selector: 'app-perfil',
  templateUrl: './perfil.html',
  styleUrl: './perfil.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Perfil implements OnInit {
  private readonly perfilApi = inject(PerfilApiService);
  protected readonly theme = inject(ThemeService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);
  protected readonly temas = TEMAS_DISPONIBLES;
  protected readonly generosPreset = GENEROS_BASE;

  protected readonly nombre = signal('');
  protected readonly fechaNacimiento = signal('');
  protected readonly categorias = signal<string[]>([]);
  protected readonly temaSeleccionado = signal('editorial');
  protected readonly nuevoGenero = signal('');

  protected readonly cargando = signal(true);
  protected readonly guardando = signal(false);
  protected readonly mensaje = signal<string | null>(null);

  ngOnInit(): void {
    this.perfilApi
      .obtener()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(perfil => {
        this.nombre.set(perfil.nombre_completo);
        this.fechaNacimiento.set(
          perfil.fecha_nacimiento ? perfil.fecha_nacimiento.slice(0, 10) : ''
        );
        this.categorias.set(perfil.categorias_favoritas ?? []);
        this.temaSeleccionado.set(perfil.tema_visual || 'editorial');
        this.cargando.set(false);
      });
  }

  protected toggleGenero(genero: string): void {
    this.categorias.update(actuales =>
      actuales.includes(genero) ? actuales.filter(g => g !== genero) : [...actuales, genero]
    );
  }

  protected agregarGeneroCustom(): void {
    const limpio = this.nuevoGenero().trim();
    if (!limpio) return;
    if (!this.categorias().includes(limpio)) {
      this.categorias.update(actuales => [...actuales, limpio]);
    }
    this.nuevoGenero.set('');
  }

  protected seleccionarTema(temaId: string): void {
    this.temaSeleccionado.set(temaId);
    this.theme.aplicarTema(temaId);
  }

  protected onNombre(event: Event): void {
    this.nombre.set((event.target as HTMLInputElement).value);
  }

  protected onFechaNacimiento(event: Event): void {
    this.fechaNacimiento.set((event.target as HTMLInputElement).value);
  }

  protected onNuevoGenero(event: Event): void {
    this.nuevoGenero.set((event.target as HTMLInputElement).value);
  }

  protected guardarPerfil(): void {
    if (this.guardando() || this.nombre().trim().length < 2) return;

    this.guardando.set(true);
    this.mensaje.set(null);

    this.perfilApi
      .actualizar({
        nombre_completo: this.nombre().trim(),
        fecha_nacimiento: this.fechaNacimiento() || null,
        categorias_favoritas: this.categorias(),
        tema_visual: this.temaSeleccionado()
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.guardando.set(false);
          this.toast.exito('Perfil y atmósfera guardados.');
        },
        error: () => {
          this.guardando.set(false);
          this.toast.error('No se pudo actualizar el perfil.');
        }
      });
  }
}