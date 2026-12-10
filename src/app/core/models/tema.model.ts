export interface TemaVisual {
  id: string;
  nombre: string;
  descripcion: string;
  bgPreview: string;
  accentPreview: string;
  themeColor: string;
}

export const TEMAS_DISPONIBLES: readonly TemaVisual[] = [
  { id: 'editorial', nombre: 'Editorial', descripcion: 'Papel marfil y tinta carbón', bgPreview: '#faf8f5', accentPreview: '#7f1d1d', themeColor: '#faf8f5' },
  { id: 'magia', nombre: 'Nocturno Mágico', descripcion: 'Cielo nocturno y dorado antiguo', bgPreview: '#0b1120', accentPreview: '#d4af37', themeColor: '#0b1120' },
  { id: 'romance', nombre: 'Romance', descripcion: 'Papel rosado y acento vino', bgPreview: '#fdf2f4', accentPreview: '#be123c', themeColor: '#fdf2f4' },
  { id: 'terror', nombre: 'Gótico / Terror', descripcion: 'Carbón profundo y carmesí', bgPreview: '#0d0b0e', accentPreview: '#dc2626', themeColor: '#0d0b0e' },
  { id: 'suspenso', nombre: 'Suspenso / Noir', descripcion: 'Azul pizarra frío y ámbar', bgPreview: '#0f172a', accentPreview: '#d97706', themeColor: '#0f172a' },
  { id: 'pergamino', nombre: 'Pergamino', descripcion: 'Sepia clásico de biblioteca', bgPreview: '#f3e9d2', accentPreview: '#78350f', themeColor: '#f3e9d2' },
  { id: 'ensayo', nombre: 'Ensayo Ibérico', descripcion: 'Minimalismo hueso y oliva', bgPreview: '#f4f3ef', accentPreview: '#4d5d3b', themeColor: '#f4f3ef' }
];