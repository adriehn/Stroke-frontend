import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { TEMAS_DISPONIBLES } from '../models/tema.model';

const STORAGE_KEY = 'stroke_tema_visual';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly doc = inject(DOCUMENT);
  readonly temaActual = signal<string>(localStorage.getItem(STORAGE_KEY) || 'editorial');

  aplicarTema(temaId: string): void {
    const tema = TEMAS_DISPONIBLES.find(t => t.id === temaId) ?? TEMAS_DISPONIBLES[0];
    this.temaActual.set(tema.id);
    this.doc.body.setAttribute('data-tema', tema.id);
    localStorage.setItem(STORAGE_KEY, tema.id);

    const meta = this.doc.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', tema.themeColor);
    }
  }
}