import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    NgZone,
    afterNextRender,
    effect,
    inject,
    input,
    viewChild
} from '@angular/core';

type ModoAtmosfera =
    | 'estrellas'
    | 'luciernagas'
    | 'red'
    | 'lluvia'
    | 'brasas'
    | 'bokeh'
    | 'polvo';

type ElementoFlotanteTipo = 'hojaSeca' | 'lavanda' | 'petalo';

interface VelaFlotante {
    x: number;
    yBase: number;
    altoCera: number;
    anchoCera: number;
    faseFlote: number;
    velFlote: number;
    faseLlama: number;
    velLlama: number;
    opacidad: number;
}

interface ChispaAlada {
    x: number;
    y: number;
    vx: number;
    vy: number;
    perpX: number;
    perpY: number;
    edad: number;
    duracion: number;
    faseVuelo: number;
    estela: Array<{ x: number; y: number }>;
}
interface PresetAtmosfera {
    modo: ModoAtmosfera;
    cantidad: number;
    colores: readonly string[];
    velocidad: number;
    radioMin: number;
    radioMax: number;
    opacidadMax: number;
}

interface Particula {
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    color: string;
    fase: number;
    velFase: number;
    opacidad: number;
}

interface Relampago {
    x: number;
    y: number;
    radio: number;
    edad: number;
    duracion: number;
    intensidad: number;
    nubes: Array<{ ox: number; oy: number; rx: number; ry: number }>;
}

interface EstrellaFugaz {
    x: number;
    y: number;
    vx: number;
    vy: number;
    largo: number;
    vida: number;
    vidaMax: number;
    grosor: number;
}

interface ElementoFlotante {
    tipo: ElementoFlotanteTipo;
    x: number;
    y: number;
    vx: number;
    vy: number;
    tamano: number;
    angulo: number;
    velAngulo: number;
    faseVaiven: number;
    velVaiven: number;
    faseGiro3D: number;
    velGiro3D: number;
    color: string;
    opacidad: number;
}

const PRESETS: Record<string, PresetAtmosfera> = {
    magia: {
        modo: 'estrellas',
        cantidad: 55,
        colores: ['195, 166, 107', '237, 240, 235', '224, 198, 138'],
        velocidad: 0.18,
        radioMin: 0.8,
        radioMax: 2.3,
        opacidadMax: 0.72
    },
    bosque: {
        modo: 'luciernagas',
        cantidad: 34,
        colores: ['207, 168, 95', '142, 204, 152', '238, 214, 145'],
        velocidad: 0.25,
        radioMin: 1.5,
        radioMax: 3.4,
        opacidadMax: 0.65
    },
    scifi: {
        modo: 'red',
        cantidad: 42,
        colores: ['78, 205, 196', '132, 185, 215'],
        velocidad: 0.32,
        radioMin: 1.1,
        radioMax: 2.2,
        opacidadMax: 0.6
    },
    suspenso: {
        modo: 'lluvia',
        cantidad: 48,
        colores: ['217, 148, 59', '168, 190, 214'],
        velocidad: 2.1,
        radioMin: 1,
        radioMax: 2,
        opacidadMax: 0.32
    },
    terror: {
        modo: 'brasas',
        cantidad: 38,
        colores: ['185, 78, 70', '224, 122, 85', '155, 155, 150'],
        velocidad: 0.48,
        radioMin: 0.9,
        radioMax: 2.5,
        opacidadMax: 0.65
    },
    romance: {
        modo: 'bokeh',
        cantidad: 20,
        colores: ['137, 86, 106', '196, 148, 168'],
        velocidad: 0.16,
        radioMin: 8,
        radioMax: 26,
        opacidadMax: 0.1
    },
    poesia: {
        modo: 'bokeh',
        cantidad: 22,
        colores: ['109, 76, 166', '167, 139, 214'],
        velocidad: 0.18,
        radioMin: 5,
        radioMax: 18,
        opacidadMax: 0.11
    },
    editorial: {
        modo: 'polvo',
        cantidad: 26,
        colores: ['112, 59, 61', '140, 132, 120'],
        velocidad: 0.14,
        radioMin: 1,
        radioMax: 2.2,
        opacidadMax: 0.16
    },
    pergamino: {
        modo: 'polvo',
        cantidad: 30,
        colores: ['121, 80, 47', '176, 134, 82'],
        velocidad: 0.15,
        radioMin: 1.1,
        radioMax: 2.6,
        opacidadMax: 0.2
    },
    ensayo: {
        modo: 'polvo',
        cantidad: 24,
        colores: ['83, 99, 67', '130, 145, 118'],
        velocidad: 0.12,
        radioMin: 1,
        radioMax: 2.2,
        opacidadMax: 0.16
    }
};

@Component({
    selector: 'app-atmosfera',
    standalone: true,
    template: `<canvas #canvas aria-hidden="true"></canvas>`,
    styles: `
    :host {
      position: fixed;
      inset: 0;
      z-index: -1;
      pointer-events: none;
      overflow: hidden;
    }

    canvas {
      display: block;
      width: 100%;
      height: 100%;
    }
  `,
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class Atmosfera {
    readonly tema = input<string>('editorial');

    private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
    private readonly ngZone = inject(NgZone);
    private readonly destroyRef = inject(DestroyRef);

    private ctx: CanvasRenderingContext2D | null = null;
    private width = 0;
    private height = 0;
    private temaActualId = 'editorial';
    private presetActual: PresetAtmosfera = PRESETS['editorial'];

    private particulas: Particula[] = [];
    private flotantes: ElementoFlotante[] = [];
    private relampago: Relampago | null = null;
    private fugaz: EstrellaFugaz | null = null;

    private proximoRelampago = 0;
    private proximaFugaz = 0;

    private frameId: number | null = null;
    private mouse = { x: -9999, y: -9999 };
    private reducido = false;
    private inicializado = false;

    private velas: VelaFlotante[] = [];
    private chispaAlada: ChispaAlada | null = null;
    private proximaChispa = 0;

    constructor() {
        effect(() => {
            const id = this.tema();
            this.temaActualId = id;
            this.presetActual = PRESETS[id] ?? PRESETS['editorial'];
            if (this.inicializado) {
                this.reiniciarEscena();
                if (this.reducido) {
                    this.dibujarFrame();
                }
            }
        });

        afterNextRender(() => {
            this.inicializar();
        });
    }

    private inicializar(): void {
        const canvas = this.canvasRef().nativeElement;
        this.ctx = canvas.getContext('2d');
        if (!this.ctx) return;

        this.reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.ajustarTamano();
        this.reiniciarEscena();
        this.inicializado = true;

        const onResize = () => {
            const cambioAncho = Math.abs(window.innerWidth - this.width) > 40;
            this.ajustarTamano();
            if (cambioAncho) {
                this.reiniciarEscena();
            }
            if (this.reducido) this.dibujarFrame();
        };

        const onMouseMove = (e: MouseEvent) => {
            this.mouse.x = e.clientX;
            this.mouse.y = e.clientY;
        };

        const onMouseLeave = () => {
            this.mouse.x = -9999;
            this.mouse.y = -9999;
        };

        const onVisibility = () => {
            if (document.hidden) {
                this.detener();
            } else if (!this.reducido) {
                this.iniciarLoop();
            }
        };

        this.ngZone.runOutsideAngular(() => {
            window.addEventListener('resize', onResize, { passive: true });
            window.addEventListener('mousemove', onMouseMove, { passive: true });
            window.addEventListener('mouseleave', onMouseLeave, { passive: true });
            document.addEventListener('visibilitychange', onVisibility);

            if (this.reducido) {
                this.dibujarFrame();
            } else {
                this.iniciarLoop();
            }
        });

        this.destroyRef.onDestroy(() => {
            this.detener();
            window.removeEventListener('resize', onResize);
            window.removeEventListener('mousemove', onMouseMove);
            window.removeEventListener('mouseleave', onMouseLeave);
            document.removeEventListener('visibilitychange', onVisibility);
        });
    }

    private ajustarTamano(): void {
        const canvas = this.canvasRef().nativeElement;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.width = window.innerWidth;
        this.height = window.innerHeight;
        canvas.width = Math.floor(this.width * dpr);
        canvas.height = Math.floor(this.height * dpr);
        this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    private reiniciarEscena(): void {
        this.crearParticulas();
        this.crearFlotantes();
        this.crearVelas();
        this.relampago = null;
        this.fugaz = null;
        this.chispaAlada = null;

        const ahora = performance.now();
        this.proximoRelampago = ahora + 2500 + Math.random() * 4000;
        this.proximaFugaz = ahora + 2200 + Math.random() * 3500;
        this.proximaChispa = ahora + 3500 + Math.random() * 4500;
    }

    private crearParticulas(): void {
        const p = this.presetActual;
        const factorPantalla = this.width < 700 ? 0.55 : 1;
        const total = Math.max(12, Math.round(p.cantidad * factorPantalla));

        this.particulas = Array.from({ length: total }, () => {
            const angulo = Math.random() * Math.PI * 2;
            let vx = Math.cos(angulo) * p.velocidad;
            let vy = Math.sin(angulo) * p.velocidad;

            if (p.modo === 'brasas') {
                vx = (Math.random() - 0.5) * 0.35;
                vy = -(0.25 + Math.random() * p.velocidad);
            } else if (p.modo === 'lluvia') {
                vx = -0.7;
                vy = p.velocidad + Math.random() * 1.8;
            }

            return {
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                vx,
                vy,
                r: p.radioMin + Math.random() * (p.radioMax - p.radioMin),
                color: p.colores[Math.floor(Math.random() * p.colores.length)],
                fase: Math.random() * Math.PI * 2,
                velFase: 0.008 + Math.random() * 0.02,
                opacidad: p.opacidadMax * (0.4 + Math.random() * 0.6)
            };
        });
    }

    private crearVelas(): void {
        if (this.temaActualId !== 'magia') {
            this.velas = [];
            return;
        }

        const cantidad = this.width < 700 ? 2 : 4;
        this.velas = Array.from({ length: cantidad }, (_, i) => {
            // Repartidas a lo ancho para que no se encimen
            const franja = this.width / cantidad;
            return {
                x: franja * i + franja * (0.2 + Math.random() * 0.6),
                yBase: this.height * (0.1 + Math.random() * 0.42),
                altoCera: 14 + Math.random() * 14,
                anchoCera: 2.6 + Math.random() * 1.4,
                faseFlote: Math.random() * Math.PI * 2,
                velFlote: 0.008 + Math.random() * 0.008,
                faseLlama: Math.random() * Math.PI * 2,
                velLlama: 0.09 + Math.random() * 0.07,
                opacidad: 0.22 + Math.random() * 0.18
            };
        });
    }
    private crearFlotantes(): void {
        const esMobile = this.width < 700;

        if (this.temaActualId === 'bosque') {
            const cantidad = esMobile ? 3 : 5;
            this.flotantes = Array.from({ length: cantidad }, () =>
                this.generarFlotante('hojaSeca', true)
            );
            return;
        }

        if (this.temaActualId === 'poesia') {
            const cantidad = esMobile ? 3 : 5;
            this.flotantes = Array.from({ length: cantidad }, () =>
                this.generarFlotante('lavanda', true)
            );
            return;
        }

        if (this.temaActualId === 'romance') {
            const cantidad = esMobile ? 4 : 7;
            this.flotantes = Array.from({ length: cantidad }, () =>
                this.generarFlotante('petalo', true)
            );
            return;
        }

        this.flotantes = [];
    }

    private generarFlotante(tipo: ElementoFlotanteTipo, posicionInicial = false): ElementoFlotante {
        if (tipo === 'hojaSeca') {
            const paleta = ['168, 114, 62', '138, 86, 48', '194, 146, 78', '122, 92, 54'];
            return {
                tipo,
                x: Math.random() * this.width,
                y: posicionInicial ? Math.random() * this.height : -30 - Math.random() * 120,
                vx: -0.15 + Math.random() * 0.4,
                vy: 0.35 + Math.random() * 0.35,
                tamano: 7 + Math.random() * 6,
                angulo: Math.random() * Math.PI * 2,
                velAngulo: (Math.random() - 0.5) * 0.014,
                faseVaiven: Math.random() * Math.PI * 2,
                velVaiven: 0.012 + Math.random() * 0.012,
                faseGiro3D: Math.random() * Math.PI * 2,
                velGiro3D: 0.014 + Math.random() * 0.014,
                color: paleta[Math.floor(Math.random() * paleta.length)],
                opacidad: 0.36 + Math.random() * 0.24
            };
        }

        if (tipo === 'lavanda') {
            const paleta = ['124, 92, 184', '148, 118, 204', '104, 74, 158', '122, 144, 118'];
            return {
                tipo,
                x: posicionInicial ? Math.random() * this.width : -35 - Math.random() * 180,
                y: Math.random() * this.height * 0.85,
                vx: 0.45 + Math.random() * 0.45,
                vy: 0.08 + Math.random() * 0.2,
                tamano: 6 + Math.random() * 5,
                angulo: -0.3 + Math.random() * 0.6,
                velAngulo: (Math.random() - 0.5) * 0.012,
                faseVaiven: Math.random() * Math.PI * 2,
                velVaiven: 0.016 + Math.random() * 0.014,
                faseGiro3D: Math.random() * Math.PI * 2,
                velGiro3D: 0.015 + Math.random() * 0.015,
                color: paleta[Math.floor(Math.random() * paleta.length)],
                opacidad: 0.28 + Math.random() * 0.22
            };
        }

        // Pétalos de rosa (romance)
        const paleta = ['176, 92, 118', '198, 116, 140', '148, 72, 98', '214, 146, 166'];
        return {
            tipo: 'petalo',
            x: Math.random() * this.width,
            y: posicionInicial ? Math.random() * this.height : -25 - Math.random() * 140,
            vx: -0.2 + Math.random() * 0.45,
            vy: 0.28 + Math.random() * 0.32,
            tamano: 6.5 + Math.random() * 5.5,
            angulo: Math.random() * Math.PI * 2,
            velAngulo: (Math.random() - 0.5) * 0.015,
            faseVaiven: Math.random() * Math.PI * 2,
            velVaiven: 0.015 + Math.random() * 0.012,
            faseGiro3D: Math.random() * Math.PI * 2,
            velGiro3D: 0.018 + Math.random() * 0.016,
            color: paleta[Math.floor(Math.random() * paleta.length)],
            opacidad: 0.24 + Math.random() * 0.2
        };
    }

    private iniciarLoop(): void {
        if (this.frameId !== null) return;
        const tick = (ahora: number) => {
            this.actualizar(ahora);
            this.dibujarFrame();
            this.frameId = requestAnimationFrame(tick);
        };
        this.frameId = requestAnimationFrame(tick);
    }

    private detener(): void {
        if (this.frameId !== null) {
            cancelAnimationFrame(this.frameId);
            this.frameId = null;
        }
    }

    private actualizar(ahora: number): void {
        const modo = this.presetActual.modo;
        const margen = 40;

        for (const pt of this.particulas) {
            pt.fase += pt.velFase;

            if (modo === 'luciernagas') {
                pt.x += pt.vx + Math.sin(pt.fase) * 0.25;
                pt.y += pt.vy + Math.cos(pt.fase * 0.8) * 0.22;
            } else if (modo === 'brasas') {
                pt.x += pt.vx + Math.sin(pt.fase) * 0.28;
                pt.y += pt.vy;
            } else {
                pt.x += pt.vx;
                pt.y += pt.vy;
            }

            const dx = pt.x - this.mouse.x;
            const dy = pt.y - this.mouse.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < 14400 && distSq > 1 && modo !== 'lluvia') {
                const dist = Math.sqrt(distSq);
                const fuerza = (120 - dist) / 120;
                pt.x += (dx / dist) * fuerza * 0.55;
                pt.y += (dy / dist) * fuerza * 0.55;
            }

            if (pt.x < -margen) pt.x = this.width + margen;
            if (pt.x > this.width + margen) pt.x = -margen;
            if (pt.y < -margen) pt.y = this.height + margen;
            if (pt.y > this.height + margen) pt.y = -margen;
        }

        // Actualizar elementos flotantes (hojas, lavanda, pétalos)
        for (let i = 0; i < this.flotantes.length; i++) {
            const el = this.flotantes[i];
            el.faseVaiven += el.velVaiven;
            el.faseGiro3D += el.velGiro3D;
            el.angulo += el.velAngulo;

            if (el.tipo === 'lavanda') {
                el.x += el.vx;
                el.y += el.vy + Math.sin(el.faseVaiven) * 0.35;
                if (el.x > this.width + 50 || el.y > this.height + 50) {
                    this.flotantes[i] = this.generarFlotante('lavanda', false);
                }
            } else {
                el.x += el.vx + Math.sin(el.faseVaiven) * 0.55;
                el.y += el.vy;
                if (el.y > this.height + 40) {
                    this.flotantes[i] = this.generarFlotante(el.tipo, false);
                } else if (el.x < -50) {
                    el.x = this.width + 40;
                } else if (el.x > this.width + 50) {
                    el.x = -40;
                }
            }
        }

        // Relámpago entre nubes en Suspenso / Noir
        if (this.temaActualId === 'suspenso') {
            if (this.relampago) {
                this.relampago.edad += 1;
                if (this.relampago.edad >= this.relampago.duracion) {
                    this.relampago = null;
                    this.proximoRelampago = ahora + 5500 + Math.random() * 4500;
                }
            } else if (ahora >= this.proximoRelampago) {
                const cx = this.width * (0.18 + Math.random() * 0.64);
                const cy = this.height * (0.06 + Math.random() * 0.22);
                const radio = Math.max(this.width, this.height) * (0.28 + Math.random() * 0.16);
                this.relampago = {
                    x: cx,
                    y: cy,
                    radio,
                    edad: 0,
                    duracion: 52 + Math.floor(Math.random() * 26),
                    intensidad: 0.08 + Math.random() * 0.08,
                    nubes: [
                        { ox: -radio * 0.22, oy: radio * 0.04, rx: radio * 0.52, ry: radio * 0.22 },
                        { ox: radio * 0.18, oy: -radio * 0.03, rx: radio * 0.46, ry: radio * 0.18 },
                        { ox: 0, oy: radio * 0.1, rx: radio * 0.36, ry: radio * 0.14 }
                    ]
                };
            }
        }

        // Estrella fugaz en Órbita (scifi)
        if (this.temaActualId === 'scifi') {
            if (this.fugaz) {
                this.fugaz.x += this.fugaz.vx;
                this.fugaz.y += this.fugaz.vy;
                this.fugaz.vida += 1;
                if (this.fugaz.vida >= this.fugaz.vidaMax) {
                    this.fugaz = null;
                    this.proximaFugaz = ahora + 4500 + Math.random() * 5500;
                }
            } else if (ahora >= this.proximaFugaz) {
                const desdeDerecha = Math.random() > 0.35;
                const velocidad = 10 + Math.random() * 6;
                const angulo = desdeDerecha
                    ? Math.PI * (0.68 + Math.random() * 0.12)
                    : Math.PI * (0.18 + Math.random() * 0.12);

                this.fugaz = {
                    x: desdeDerecha
                        ? this.width * (0.55 + Math.random() * 0.45)
                        : this.width * Math.random() * 0.45,
                    y: this.height * (0.04 + Math.random() * 0.28),
                    vx: Math.cos(angulo) * velocidad,
                    vy: Math.sin(angulo) * velocidad,
                    largo: 95 + Math.random() * 75,
                    vida: 0,
                    vidaMax: 34 + Math.floor(Math.random() * 18),
                    grosor: 1.1 + Math.random() * 0.7
                };
            }
        }
        // Velas flotantes y Snitch dorada en Nocturno Mágico
        if (this.temaActualId === 'magia') {
            for (const v of this.velas) {
                v.faseFlote += v.velFlote;
                v.faseLlama += v.velLlama;
            }

            if (this.chispaAlada) {
                const c = this.chispaAlada;
                c.edad += 1;
                c.faseVuelo += 0.14;

                const onda = Math.sin(c.faseVuelo) * 1.8;
                c.x += c.vx + c.perpX * onda;
                c.y += c.vy + c.perpY * onda;

                c.estela.push({ x: c.x, y: c.y });
                if (c.estela.length > 14) c.estela.shift();

                const fueraDePantalla =
                    c.x < -70 || c.x > this.width + 70 || c.y < -70 || c.y > this.height + 70;

                if (c.edad >= c.duracion || fueraDePantalla) {
                    this.chispaAlada = null;
                    this.proximaChispa = ahora + 8000 + Math.random() * 6500;
                }
            } else if (ahora >= this.proximaChispa) {
                const borde = Math.floor(Math.random() * 4); // 0: izq, 1: der, 2: arriba, 3: abajo
                let x = 0;
                let y = 0;
                let destinoX = 0;
                let destinoY = 0;

                if (borde === 0) {
                    x = -20;
                    y = this.height * (0.1 + Math.random() * 0.8);
                    destinoX = this.width + 40;
                    destinoY = this.height * (0.1 + Math.random() * 0.8);
                } else if (borde === 1) {
                    x = this.width + 20;
                    y = this.height * (0.1 + Math.random() * 0.8);
                    destinoX = -40;
                    destinoY = this.height * (0.1 + Math.random() * 0.8);
                } else if (borde === 2) {
                    x = this.width * (0.1 + Math.random() * 0.8);
                    y = -20;
                    destinoX = this.width * (0.1 + Math.random() * 0.8);
                    destinoY = this.height + 40;
                } else {
                    x = this.width * (0.1 + Math.random() * 0.8);
                    y = this.height + 20;
                    destinoX = this.width * (0.1 + Math.random() * 0.8);
                    destinoY = -40;
                }

                const dx = destinoX - x;
                const dy = destinoY - y;
                const dist = Math.hypot(dx, dy) || 1;
                const velocidad = 4.2 + Math.random() * 2.4;

                this.chispaAlada = {
                    x,
                    y,
                    vx: (dx / dist) * velocidad,
                    vy: (dy / dist) * velocidad,
                    perpX: -dy / dist,
                    perpY: dx / dist,
                    edad: 0,
                    duracion: 280,
                    faseVuelo: Math.random() * Math.PI * 2,
                    estela: []
                };
            }
        }
    }

    private dibujarFrame(): void {
        const ctx = this.ctx;
        if (!ctx) return;

        ctx.clearRect(0, 0, this.width, this.height);
        const modo = this.presetActual.modo;

        // 1) Relámpago difuso detrás de nubes (suspenso)
        if (this.relampago) {
            this.dibujarRelampago(ctx, this.relampago);
        }

        // 2) Líneas de constelación (scifi)
        if (modo === 'red') {
            const maxDist = 135;
            for (let i = 0; i < this.particulas.length; i++) {
                const a = this.particulas[i];
                for (let j = i + 1; j < this.particulas.length; j++) {
                    const b = this.particulas[j];
                    const dx = a.x - b.x;
                    const dy = a.y - b.y;
                    const dist = Math.hypot(dx, dy);
                    if (dist < maxDist) {
                        const alpha = (1 - dist / maxDist) * 0.16;
                        ctx.strokeStyle = `rgba(${a.color}, ${alpha})`;
                        ctx.lineWidth = 0.7;
                        ctx.beginPath();
                        ctx.moveTo(a.x, a.y);
                        ctx.lineTo(b.x, b.y);
                        ctx.stroke();
                    }
                }
            }
        }

        // 3) Partículas base
        for (const pt of this.particulas) {
            const pulso = 0.55 + 0.45 * Math.sin(pt.fase);
            const alpha = pt.opacidad * pulso;

            if (modo === 'lluvia') {
                ctx.strokeStyle = `rgba(${pt.color}, ${alpha})`;
                ctx.lineWidth = 0.9;
                ctx.beginPath();
                ctx.moveTo(pt.x, pt.y);
                ctx.lineTo(pt.x - pt.vx * 7, pt.y - pt.vy * 7);
                ctx.stroke();
                continue;
            }

            if (modo === 'bokeh' || modo === 'luciernagas') {
                const radioHalo = modo === 'luciernagas' ? pt.r * 3.8 : pt.r;
                const grad = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, radioHalo);
                grad.addColorStop(0, `rgba(${pt.color}, ${alpha})`);
                grad.addColorStop(1, `rgba(${pt.color}, 0)`);
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, radioHalo, 0, Math.PI * 2);
                ctx.fill();
                continue;
            }

            ctx.fillStyle = `rgba(${pt.color}, ${alpha})`;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
            ctx.fill();

            if (modo === 'estrellas' && pt.r > 1.75 && pulso > 0.75) {
                const largo = pt.r * 3.4;
                ctx.strokeStyle = `rgba(${pt.color}, ${alpha * 0.55})`;
                ctx.lineWidth = 0.6;
                ctx.beginPath();
                ctx.moveTo(pt.x - largo, pt.y);
                ctx.lineTo(pt.x + largo, pt.y);
                ctx.moveTo(pt.x, pt.y - largo);
                ctx.lineTo(pt.x, pt.y + largo);
                ctx.stroke();
            }
        }
        if (this.velas.length > 0) {
            for (const v of this.velas) {
                this.dibujarVela(ctx, v);
            }
        }

        if (this.chispaAlada) {
            this.dibujarChispaAlada(ctx, this.chispaAlada);
        }
        // 4) Estrella fugaz (scifi)
        if (this.fugaz) {
            this.dibujarEstrellaFugaz(ctx, this.fugaz);
        }

        // 5) Elementos flotantes orgánicos (hoja seca, lavanda, pétalo)
        for (const el of this.flotantes) {
            this.dibujarFlotante(ctx, el);
        }
    }

    private dibujarRelampago(ctx: CanvasRenderingContext2D, r: Relampago): void {
        const t = r.edad / r.duracion;
        // Doble destello amortiguado por nubes (pulso breve + segundo pulso más ancho + caída suave)
        const pulso1 = Math.exp(-Math.pow((t - 0.1) / 0.05, 2)) * 0.75;
        const pulso2 = Math.exp(-Math.pow((t - 0.28) / 0.13, 2));
        const envolvente = Math.min(1, pulso1 + pulso2) * (1 - t * 0.4);
        const alpha = r.intensidad * envolvente;

        if (alpha < 0.005) return;

        // Resplandor ambiental en la parte alta del cielo
        const halo = ctx.createRadialGradient(r.x, r.y, 0, r.x, r.y, r.radio);
        halo.addColorStop(0, `rgba(210, 228, 248, ${alpha * 1.15})`);
        halo.addColorStop(0.45, `rgba(142, 174, 210, ${alpha * 0.55})`);
        halo.addColorStop(1, 'rgba(15, 23, 34, 0)');
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, this.width, this.height * 0.75);

        // Bancos de nubes iluminados desde atrás
        for (const n of r.nubes) {
            ctx.save();
            ctx.translate(r.x + n.ox, r.y + n.oy);
            ctx.scale(1, n.ry / n.rx);
            const nubeGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, n.rx);
            nubeGrad.addColorStop(0, `rgba(12, 19, 29, ${alpha * 1.4})`);
            nubeGrad.addColorStop(0.65, `rgba(26, 39, 56, ${alpha * 0.7})`);
            nubeGrad.addColorStop(1, 'rgba(15, 23, 34, 0)');
            ctx.fillStyle = nubeGrad;
            ctx.beginPath();
            ctx.arc(0, 0, n.rx, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    }

    private dibujarEstrellaFugaz(ctx: CanvasRenderingContext2D, f: EstrellaFugaz): void {
        const progreso = f.vida / f.vidaMax;
        const alpha = Math.sin(progreso * Math.PI);
        const mag = Math.hypot(f.vx, f.vy) || 1;
        const tailX = f.x - (f.vx / mag) * f.largo;
        const tailY = f.y - (f.vy / mag) * f.largo;

        const grad = ctx.createLinearGradient(f.x, f.y, tailX, tailY);
        grad.addColorStop(0, `rgba(232, 250, 255, ${alpha * 0.92})`);
        grad.addColorStop(0.3, `rgba(78, 205, 196, ${alpha * 0.5})`);
        grad.addColorStop(1, 'rgba(78, 205, 196, 0)');

        ctx.strokeStyle = grad;
        ctx.lineWidth = f.grosor;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();

        // Brillo en la cabeza
        const glow = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.grosor * 4);
        glow.addColorStop(0, `rgba(240, 255, 255, ${alpha * 0.9})`);
        glow.addColorStop(1, 'rgba(78, 205, 196, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.grosor * 4, 0, Math.PI * 2);
        ctx.fill();
    }

    private dibujarFlotante(ctx: CanvasRenderingContext2D, el: ElementoFlotante): void {
        const s = el.tamano;
        const escala3D = 0.45 + 0.55 * Math.abs(Math.cos(el.faseGiro3D));

        ctx.save();
        ctx.translate(el.x, el.y);
        ctx.rotate(el.angulo);
        ctx.scale(1, escala3D);

        if (el.tipo === 'hojaSeca') {
            ctx.fillStyle = `rgba(${el.color}, ${el.opacidad})`;
            ctx.beginPath();
            ctx.moveTo(-s, 0);
            ctx.bezierCurveTo(-s * 0.45, -s * 0.72, s * 0.45, -s * 0.62, s, 0);
            ctx.bezierCurveTo(s * 0.45, s * 0.62, -s * 0.45, s * 0.72, -s, 0);
            ctx.fill();

            // Nervadura central sutil
            ctx.strokeStyle = `rgba(235, 210, 165, ${el.opacidad * 0.45})`;
            ctx.lineWidth = 0.65;
            ctx.beginPath();
            ctx.moveTo(-s * 0.85, 0);
            ctx.lineTo(s * 0.8, 0);
            ctx.stroke();
        } else if (el.tipo === 'lavanda') {
            // Hoja/pétalo alargado y fino de lavanda
            ctx.fillStyle = `rgba(${el.color}, ${el.opacidad})`;
            ctx.beginPath();
            ctx.moveTo(-s * 1.15, 0);
            ctx.quadraticCurveTo(0, -s * 0.36, s * 1.15, 0);
            ctx.quadraticCurveTo(0, s * 0.36, -s * 1.15, 0);
            ctx.fill();
        } else {
            // Pétalo de rosa orgánico (forma gota/corazón suave)
            ctx.fillStyle = `rgba(${el.color}, ${el.opacidad})`;
            ctx.beginPath();
            ctx.moveTo(0, s * 0.85);
            ctx.bezierCurveTo(-s * 0.9, s * 0.25, -s * 0.85, -s * 0.75, 0, -s * 0.55);
            ctx.bezierCurveTo(s * 0.85, -s * 0.75, s * 0.9, s * 0.25, 0, s * 0.85);
            ctx.fill();
        }

        ctx.restore();
    }
    private dibujarVela(ctx: CanvasRenderingContext2D, v: VelaFlotante): void {
        const y = v.yBase + Math.sin(v.faseFlote) * 6;
        const parpadeo = 0.88 + 0.12 * Math.sin(v.faseLlama) + 0.06 * Math.cos(v.faseLlama * 2.3);
        const alpha = v.opacidad * parpadeo;

        // Halo cálido de la llama
        const radioHalo = 22 * parpadeo;
        const halo = ctx.createRadialGradient(v.x, y - 3, 0, v.x, y - 3, radioHalo);
        halo.addColorStop(0, `rgba(255, 224, 150, ${alpha * 0.9})`);
        halo.addColorStop(0.4, `rgba(218, 168, 86, ${alpha * 0.35})`);
        halo.addColorStop(1, 'rgba(195, 166, 107, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(v.x, y - 3, radioHalo, 0, Math.PI * 2);
        ctx.fill();

        // Cuerpo fino de la vela (cera tenue que se funde abajo)
        const ceraGrad = ctx.createLinearGradient(v.x, y, v.x, y + v.altoCera);
        ceraGrad.addColorStop(0, `rgba(237, 232, 218, ${alpha * 0.75})`);
        ceraGrad.addColorStop(1, 'rgba(237, 232, 218, 0)');
        ctx.fillStyle = ceraGrad;
        ctx.fillRect(v.x - v.anchoCera / 2, y, v.anchoCera, v.altoCera);

        // Llama en forma de gota
        ctx.fillStyle = `rgba(255, 238, 185, ${Math.min(0.95, alpha * 2.2)})`;
        ctx.beginPath();
        ctx.moveTo(v.x, y - 7.5 * parpadeo);
        ctx.quadraticCurveTo(v.x + 2.4, y - 2.5, v.x, y);
        ctx.quadraticCurveTo(v.x - 2.4, y - 2.5, v.x, y - 7.5 * parpadeo);
        ctx.fill();
    }

    private dibujarChispaAlada(ctx: CanvasRenderingContext2D, c: ChispaAlada): void {
        // Estela de polvo dorado
        for (let i = 0; i < c.estela.length; i++) {
            const p = c.estela[i];
            const ratio = (i + 1) / c.estela.length;
            ctx.fillStyle = `rgba(235, 206, 132, ${ratio * 0.45})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, ratio * 1.6, 0, Math.PI * 2);
            ctx.fill();
        }

        // Halo dorado
        const glow = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, 12);
        glow.addColorStop(0, 'rgba(255, 236, 175, 0.75)');
        glow.addColorStop(1, 'rgba(195, 166, 107, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 12, 0, Math.PI * 2);
        ctx.fill();

        // Alas diminutas batiendo rápido
        const batido = Math.sin(c.edad * 0.85) * 0.65;
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.strokeStyle = 'rgba(245, 238, 215, 0.55)';
        ctx.lineWidth = 0.8;

        for (const dir of [-1, 1]) {
            ctx.save();
            ctx.scale(dir, 1);
            ctx.rotate(batido);
            ctx.beginPath();
            ctx.moveTo(1.5, 0);
            ctx.quadraticCurveTo(6.5, -5.5, 10, -1.5);
            ctx.quadraticCurveTo(6, 1, 1.5, 0);
            ctx.stroke();
            ctx.restore();
        }

        // Esfera dorada central
        ctx.fillStyle = 'rgba(242, 208, 122, 0.95)';
        ctx.beginPath();
        ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}