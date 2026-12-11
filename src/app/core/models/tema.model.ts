export interface TemaVisual {
  id: string;
  nombre: string;
  descripcion: string;
  bgPreview: string;
  accentPreview: string;
  themeColor: string;
  esOscuro: boolean;
}

export const TEMAS_DISPONIBLES: readonly TemaVisual[] = [
  {
    id: 'editorial',
    nombre: 'Editorial',
    descripcion: 'Papel marfil y tinta borgoña',
    bgPreview: '#f2f1ed',
    accentPreview: '#703b3d',
    themeColor: '#f2f1ed',
    esOscuro: false
  },
  {
    id: 'magia',
    nombre: 'Nocturno Mágico',
    descripcion: 'Cielo nocturno y dorado antiguo',
    bgPreview: '#111820',
    accentPreview: '#c3a66b',
    themeColor: '#111820',
    esOscuro: true
  },
  {
    id: 'romance',
    nombre: 'Romance',
    descripcion: 'Papel malva y acento vino',
    bgPreview: '#f4eef0',
    accentPreview: '#89566a',
    themeColor: '#f4eef0',
    esOscuro: false
  },
  {
    id: 'terror',
    nombre: 'Gótico / Terror',
    descripcion: 'Carbón profundo y carmesí',
    bgPreview: '#18191a',
    accentPreview: '#a54b45',
    themeColor: '#18191a',
    esOscuro: true
  },
  {
    id: 'suspenso',
    nombre: 'Suspenso / Noir',
    descripcion: 'Azul pizarra frío y ámbar',
    bgPreview: '#0f1722',
    accentPreview: '#d9943b',
    themeColor: '#0f1722',
    esOscuro: true
  },
  {
    id: 'pergamino',
    nombre: 'Pergamino',
    descripcion: 'Sepia clásico de biblioteca',
    bgPreview: '#eee5d4',
    accentPreview: '#79502f',
    themeColor: '#eee5d4',
    esOscuro: false
  },
  {
    id: 'ensayo',
    nombre: 'Ensayo Ibérico',
    descripcion: 'Minimalismo hueso y oliva',
    bgPreview: '#eff1eb',
    accentPreview: '#536343',
    themeColor: '#eff1eb',
    esOscuro: false
  },
  {
    id: 'scifi',
    nombre: 'Órbita',
    descripcion: 'Grafito espacial y cian técnico',
    bgPreview: '#0b1017',
    accentPreview: '#4ecdc4',
    themeColor: '#0b1017',
    esOscuro: true
  },
  {
    id: 'bosque',
    nombre: 'Bosque Antiguo',
    descripcion: 'Musgo profundo y oro cálido',
    bgPreview: '#101914',
    accentPreview: '#cfa85f',
    themeColor: '#101914',
    esOscuro: true
  },
  {
    id: 'poesia',
    nombre: 'Lavanda',
    descripcion: 'Algodón suave y amatista',
    bgPreview: '#f4f1f7',
    accentPreview: '#6d4ca6',
    themeColor: '#f4f1f7',
    esOscuro: false
  }
];