import { Injectable } from '@angular/core';
import type { Workbook, Worksheet } from 'exceljs';
import { Observable, catchError, forkJoin, from, map, of, switchMap } from 'rxjs';
import { EstadoLectura, LibroBiblioteca, NotaCapitulo } from '../models/libro.model';
import { mapearGenerosLibro } from '../utils/genero.mapper';
import { environment } from '../../../environments/environment';

const ETIQUETAS_ESTADO: Record<EstadoLectura, string> = {
    quiero_leer: 'Quiero leer',
    leyendo: 'Leyendo',
    leido: 'Leído',
    abandonado: 'Abandonado'
};

@Injectable({ providedIn: 'root' })
export class LibroExcelService {

    exportarLibro(libro: LibroBiblioteca, notas: NotaCapitulo[]): Observable<void> {
        return forkJoin({
            excelMod: from(import('exceljs')),
            portadaBase64: this.obtenerPortadaPngBase64(libro.url_portada)
        }).pipe(
            switchMap(({ excelMod, portadaBase64 }) => {
                const WorkbookCtor =
                    excelMod.Workbook ??
                    (excelMod as unknown as { default: typeof excelMod }).default.Workbook;

                const workbook = new WorkbookCtor();
                workbook.creator = 'Stroke';
                workbook.created = new Date();

                const notasOrdenadas = [...notas].sort((a, b) => {
                    const numA = a.numero_capitulo ?? Number.MAX_SAFE_INTEGER;
                    const numB = b.numero_capitulo ?? Number.MAX_SAFE_INTEGER;
                    return numA - numB;
                });

                this.construirHojaFicha(workbook, libro, notasOrdenadas, portadaBase64);

                const nombresUsados = new Set<string>(['Ficha del libro']);
                for (const nota of notasOrdenadas) {
                    this.construirHojaCapitulo(workbook, nota, nombresUsados);
                }

                return from(workbook.xlsx.writeBuffer());
            }),
            map(buffer => {
                const nombreArchivo = this.sanitizarNombreArchivo(libro.titulo);
                this.descargarArchivo(buffer, `Stroke - ${nombreArchivo}.xlsx`);
            })
        );
    }

    /* ==========================================
       HOJA 1: FICHA DEL LIBRO + PORTADA
    ========================================== */

    private construirHojaFicha(
        workbook: Workbook,
        libro: LibroBiblioteca,
        notas: NotaCapitulo[],
        portadaBase64: string | null
    ): void {
        const sheet = workbook.addWorksheet('Ficha del libro', {
            views: [{ showGridLines: true }]
        });

        sheet.columns = [
            { width: 24 }, // A: Etiqueta
            { width: 48 }, // B: Valor
            { width: 4 },  // C: Separador
            { width: 26 }  // D: Espacio para la portada
        ];

        // Título principal
        sheet.mergeCells('A1:D1');
        const tituloCell = sheet.getCell('A1');
        tituloCell.value = libro.titulo;
        tituloCell.font = { name: 'Georgia', size: 18, bold: true, color: { argb: 'FFFFFFFF' } };
        tituloCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF222222' } };
        tituloCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: true };
        sheet.getRow(1).height = 38;

        // Subtítulo (autores)
        sheet.mergeCells('A2:D2');
        const autorCell = sheet.getCell('A2');
        autorCell.value = libro.autores.join(', ') || 'Autor desconocido';
        autorCell.font = { name: 'Calibri', size: 12, italic: true, color: { argb: 'FF555555' } };
        autorCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F1ED' } };
        autorCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
        sheet.getRow(2).height = 24;

        // Portada del libro (si se pudo descargar)
        if (portadaBase64) {
            const imageId = workbook.addImage({
                base64: portadaBase64,
                extension: 'png'
            });

            sheet.addImage(imageId, {
                tl: { col: 3, row: 3 }, // Celda D4
                ext: { width: 160, height: 240 }
            });
        }

        // Datos de la ficha
        const generos = mapearGenerosLibro(libro.categorias);
        const progreso = this.formatearProgreso(libro);
        const puntaje = libro.puntaje !== null && libro.puntaje !== undefined
            ? `${libro.puntaje} / 100 (${(libro.puntaje / 20).toFixed(1)} ★)`
            : '—';

        const filasFicha: [string, string][] = [
            ['Estado de lectura', ETIQUETAS_ESTADO[libro.estado]],
            ['Géneros', generos.length ? generos.join(', ') : '—'],
            ['Páginas (ref.)', libro.cantidad_paginas ? `${libro.cantidad_paginas} págs.` : '—'],
            ['Avance en tu edición', progreso],
            ['Fecha de inicio', libro.fecha_inicio || '—'],
            ['Fecha de finalización', libro.fecha_fin || '—'],
            ['Puntuación', puntaje],
            ['Capítulos anotados', String(notas.length)]
        ];

        let filaActual = 4;
        for (const [etiqueta, valor] of filasFicha) {
            const row = sheet.getRow(filaActual);
            const cellLabel = row.getCell(1);
            const cellValue = row.getCell(2);

            cellLabel.value = etiqueta;
            cellLabel.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF333333' } };
            cellLabel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF7F5F0' } };
            cellLabel.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

            cellValue.value = valor;
            cellValue.font = { name: 'Calibri', size: 11, color: { argb: 'FF1F1F1F' } };
            cellValue.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };

            this.aplicarBordeSuave(cellLabel);
            this.aplicarBordeSuave(cellValue);
            row.height = 24;
            filaActual++;
        }

        // Reseña general (debajo de la ficha y la portada)
        filaActual = Math.max(filaActual + 2, portadaBase64 ? 17 : filaActual + 1);

        sheet.mergeCells(`A${filaActual}:D${filaActual}`);
        const headerResena = sheet.getCell(`A${filaActual}`);
        headerResena.value = 'RESEÑA GENERAL';
        headerResena.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
        headerResena.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF444444' } };
        headerResena.alignment = { vertical: 'middle', indent: 1 };
        sheet.getRow(filaActual).height = 24;
        filaActual++;

        sheet.mergeCells(`A${filaActual}:D${filaActual}`);
        const textoResena = libro.resena?.trim() || 'Sin reseña cargada.';
        const resenaCell = sheet.getCell(`A${filaActual}`);
        resenaCell.value = textoResena;
        resenaCell.font = { name: 'Calibri', size: 11, color: { argb: 'FF222222' } };
        resenaCell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
        this.aplicarBordeSuave(resenaCell);
        sheet.getRow(filaActual).height = this.calcularAlturaTexto(textoResena, 95, 48);
    }

    /* ==========================================
       HOJAS DE CAPÍTULOS
    ========================================== */

    private construirHojaCapitulo(
        workbook: Workbook,
        nota: NotaCapitulo,
        nombresUsados: Set<string>
    ): void {
        const nombreHoja = this.generarNombreHojaUnico(nota, nombresUsados);
        const sheet = workbook.addWorksheet(nombreHoja, {
            views: [{ showGridLines: true }]
        });

        sheet.columns = [
            { width: 22 },
            { width: 78 }
        ];

        const prefijo = nota.numero_capitulo !== null
            ? `Capítulo ${nota.numero_capitulo}`
            : 'Nota';
        const tituloCompleto = nota.titulo_capitulo
            ? `${prefijo}: ${nota.titulo_capitulo}`
            : prefijo;

        // Cabecera del capítulo
        sheet.mergeCells('A1:B1');
        const titleCell = sheet.getCell('A1');
        titleCell.value = tituloCompleto;
        titleCell.font = { name: 'Georgia', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
        titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF222222' } };
        titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: true };
        sheet.getRow(1).height = 34;

        let fila = 3;

        // Cita destacada (si existe)
        if (nota.cita_textual?.trim()) {
            const labelCita = sheet.getCell(`A${fila}`);
            labelCita.value = 'Cita destacada';
            labelCita.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF444444' } };
            labelCita.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F1ED' } };
            labelCita.alignment = { vertical: 'top', horizontal: 'left', indent: 1 };
            this.aplicarBordeSuave(labelCita);

            const citaTexto = `«${nota.cita_textual.trim()}»`;
            const valCita = sheet.getCell(`B${fila}`);
            valCita.value = citaTexto;
            valCita.font = { name: 'Georgia', size: 11, italic: true, color: { argb: 'FF2C2C2C' } };
            valCita.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFAF8F5' } };
            valCita.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
            this.aplicarBordeSuave(valCita);

            sheet.getRow(fila).height = this.calcularAlturaTexto(citaTexto, 72, 32);
            fila += 2;
        }

        // Encabezado de anotaciones
        sheet.mergeCells(`A${fila}:B${fila}`);
        const headerNotas = sheet.getCell(`A${fila}`);
        headerNotas.value = 'ANOTACIONES';
        headerNotas.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
        headerNotas.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF444444' } };
        headerNotas.alignment = { vertical: 'middle', indent: 1 };
        sheet.getRow(fila).height = 24;
        fila++;

        // Contenido de anotaciones
        sheet.mergeCells(`A${fila}:B${fila}`);
        const contenido = nota.contenido?.trim() || 'Sin anotaciones en este capítulo.';
        const contentCell = sheet.getCell(`A${fila}`);
        contentCell.value = contenido;
        contentCell.font = { name: 'Calibri', size: 11, color: { argb: 'FF1F1F1F' } };
        contentCell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
        this.aplicarBordeSuave(contentCell);

        sheet.getRow(fila).height = this.calcularAlturaTexto(contenido, 92, 80);
    }

    /* ==========================================
       PORTADA: FETCH + CONVERSIÓN A PNG BASE64
    ========================================== */

    private obtenerPortadaPngBase64(url?: string | null): Observable<string | null> {
        if (!url) return of(null);

        // Si ya es un PNG en base64, no hace falta reprocesar ni llamar al proxy
        if (url.startsWith('data:image/png;base64,')) {
            return of(url);
        }

        // Si es una portada manual (JPEG/WebP en base64), hacemos fetch local al Data URL
        // para convertirla a PNG con blobAPngBase64 sin pasar por el proxy del backend
        const origen = url.startsWith('data:image/')
            ? url
            : `${environment.apiUrl}/libros/portada-proxy?url=${encodeURIComponent(url)}`;

        return from(fetch(origen)).pipe(
            switchMap(res => {
                if (!res.ok) return of(null);
                return from(res.blob());
            }),
            switchMap(blob => {
                if (!blob) return of(null);
                return from(this.blobAPngBase64(blob));
            }),
            catchError(() => of(null))
        );
    }

    private blobAPngBase64(blob: Blob): Promise<string | null> {
        return createImageBitmap(blob)
            .then(bitmap => {
                const canvas = document.createElement('canvas');
                canvas.width = bitmap.width;
                canvas.height = bitmap.height;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    bitmap.close();
                    return null;
                }
                ctx.drawImage(bitmap, 0, 0);
                bitmap.close();
                return canvas.toDataURL('image/png');
            })
            .catch(() => null);
    }

    /* ==========================================
       UTILIDADES
    ========================================== */

    private formatearProgreso(libro: LibroBiblioteca): string {
        if (!libro.paginas_totales || libro.paginas_totales <= 0) return '—';
        const actual = Math.min(Math.max(libro.pagina_actual ?? 0, 0), libro.paginas_totales);
        const pct = Math.round((actual / libro.paginas_totales) * 100);
        return `Pág. ${actual} de ${libro.paginas_totales} (${pct}%)`;
    }

    private generarNombreHojaUnico(nota: NotaCapitulo, usados: Set<string>): string {
        const base = nota.numero_capitulo !== null
            ? (nota.titulo_capitulo ? `Cap ${nota.numero_capitulo} - ${nota.titulo_capitulo}` : `Cap ${nota.numero_capitulo}`)
            : (nota.titulo_capitulo || 'Nota');

        // Excel prohíbe \ / ? * [ ] : y exige máximo 31 caracteres
        const limpio = base.replace(/[\\/?*[\]:]/g, '').trim() || 'Capitulo';
        let candidato = limpio.slice(0, 31).trim();

        let contador = 2;
        while (usados.has(candidato.toLowerCase())) {
            const sufijo = ` (${contador})`;
            candidato = `${limpio.slice(0, 31 - sufijo.length).trim()}${sufijo}`;
            contador++;
        }

        usados.add(candidato.toLowerCase());
        return candidato;
    }

    private calcularAlturaTexto(texto: string, charsPorLinea: number, alturaMinima: number): number {
        const lineas = texto
            .split('\n')
            .reduce((acc, parrafo) => acc + Math.max(1, Math.ceil(parrafo.length / charsPorLinea)), 0);
        return Math.max(alturaMinima, lineas * 18 + 16);
    }

    private aplicarBordeSuave(cell: Worksheet['getCell'] extends (...args: never[]) => infer C ? C : never): void {
        cell.border = {
            top: { style: 'thin', color: { argb: 'FFD9D5CE' } },
            left: { style: 'thin', color: { argb: 'FFD9D5CE' } },
            bottom: { style: 'thin', color: { argb: 'FFD9D5CE' } },
            right: { style: 'thin', color: { argb: 'FFD9D5CE' } }
        };
    }

    private sanitizarNombreArchivo(titulo: string): string {
        return titulo.replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 60) || 'Libro';
    }

    private descargarArchivo(buffer: ArrayBuffer, nombreArchivo: string): void {
        const blob = new Blob([buffer], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = nombreArchivo;
        link.click();
        URL.revokeObjectURL(url);
    }
}