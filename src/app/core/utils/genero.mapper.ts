const MAPA_GENEROS: Record<string, string> = {
  // Ficción y subgéneros específicos
  'fantasy': 'Fantasía',
  'fantasy & magic': 'Fantasía',
  'epic': 'Fantasía',
  'dark fantasy': 'Fantasía',
  'urban': 'Fantasía',
  'magic': 'Fantasía',
  'wizards & witches': 'Fantasía',
  'science fiction': 'Ciencia ficción',
  'space opera': 'Ciencia ficción',
  'cyberpunk': 'Ciencia ficción',
  'dystopian': 'Distopía',
  'thrillers': 'Suspenso',
  'suspense': 'Suspenso',
  'psychological': 'Suspenso',
  'espionage': 'Suspenso',
  'horror': 'Terror',
  'ghost': 'Terror',
  'vampires': 'Terror',
  'occult & supernatural': 'Terror',
  'mystery': 'Misterio',
  'mystery & detective': 'Misterio',
  'detective': 'Misterio',
  'crime': 'Policial',
  'romance': 'Romance',
  'love & romance': 'Romance',
  'historical': 'Novela histórica',
  'historical fiction': 'Novela histórica',
  'action & adventure': 'Aventura',
  'adventure': 'Aventura',
  'classics': 'Clásicos',
  'short stories': 'Cuentos',
  'humorous': 'Humor',
  'satire': 'Humor',
  'literary': 'Ficción literaria',
  'drama': 'Teatro y drama',
  'poetry': 'Poesía',
  'comics & graphic novels': 'Cómic y novela gráfica',
  'manga': 'Manga',

  // Ciencias, tecnología y conocimiento
  'science': 'Ciencia',
  'physics': 'Ciencia',
  'biology': 'Ciencia',
  'chemistry': 'Ciencia',
  'astronomy': 'Ciencia',
  'earth sciences': 'Ciencia',
  'nature': 'Naturaleza',
  'mathematics': 'Matemática',
  'computers': 'Informática y programación',
  'technology & engineering': 'Tecnología e ingeniería',
  'medical': 'Medicina',
  'health & fitness': 'Salud y bienestar',
  'psychology': 'Psicología',
  'philosophy': 'Filosofía',
  'social science': 'Ciencias sociales',
  'political science': 'Ciencia política',
  'economics': 'Negocios y economía',
  'business & economics': 'Negocios y economía',
  'law': 'Derecho',
  'education': 'Educación',
  'language arts & disciplines': 'Lingüística y comunicación',
  'foreign language study': 'Idiomas',
  'literary criticism': 'Crítica literaria',
  'literary collections': 'Ensayos y antologías',
  'essays': 'Ensayo',

  // Historia, biografía y sociedad
  'history': 'Historia',
  'biography & autobiography': 'Biografía',
  'true crime': 'Crimen real',
  'religion': 'Religión',
  'bibles': 'Religión',
  'body, mind & spirit': 'Espiritualidad',
  'self-help': 'Desarrollo personal',
  'family & relationships': 'Familia y relaciones',

  // Arte, cultura y estilo de vida
  'art': 'Arte',
  'music': 'Música',
  'performing arts': 'Artes escénicas',
  'photography': 'Fotografía',
  'architecture': 'Arquitectura',
  'design': 'Diseño',
  'cooking': 'Cocina y gastronomía',
  'travel': 'Viajes',
  'sports & recreation': 'Deportes',
  'games & activities': 'Juegos y entretenimiento',
  'humor': 'Humor',
  'crafts & hobbies': 'Hobbies',
  'gardening': 'Jardinería',
  'house & home': 'Hogar',
  'pets': 'Mascotas',
  'transportation': 'Transporte',
  'reference': 'Referencia',
  'study aids': 'Material de estudio',

  // Categorías paraguas (solo si no hubo nada más específico)
  'fiction': 'Ficción',
  'juvenile fiction': 'Ficción juvenil',
  'young adult fiction': 'Ficción juvenil',
  'nonfiction': 'No ficción',
  'juvenile nonfiction': 'No ficción juvenil',
  'young adult nonfiction': 'No ficción juvenil'
};

// Segmentos de relleno de Google Books que no aportan género real
const SEGMENTOS_IGNORABLES = new Set([
  'general',
  'miscellaneous',
  'other',
  'collections & anthologies'
]);

// Si un libro tiene un género concreto + uno de estos, nos quedamos con el concreto
const GENEROS_PARAGUAS = new Set([
  'Ficción',
  'Ficción juvenil',
  'No ficción',
  'No ficción juvenil'
]);

const REGLAS_PALABRA_CLAVE: Array<{ patron: RegExp; genero: string }> = [
  { patron: /\b(science fiction|sci-fi)\b/, genero: 'Ciencia ficción' },
  { patron: /\b(fantasy|magic|wizard|witch|dragon)\b/, genero: 'Fantasía' },
  { patron: /\b(dystopi|post-apocalyptic)\b/, genero: 'Distopía' },
  { patron: /\b(thriller|suspense|espionage)\b/, genero: 'Suspenso' },
  { patron: /\b(horror|ghost|vampire|supernatural)\b/, genero: 'Terror' },
  { patron: /\b(mystery|detective|noir)\b/, genero: 'Misterio' },
  { patron: /\b(true crime)\b/, genero: 'Crimen real' },
  { patron: /\b(crime|police)\b/, genero: 'Policial' },
  { patron: /\b(romance|love stories)\b/, genero: 'Romance' },
  { patron: /\b(adventure|action)\b/, genero: 'Aventura' },
  { patron: /\b(political science)\b/, genero: 'Ciencia política' },
  { patron: /\b(social science|sociology|anthropology)\b/, genero: 'Ciencias sociales' },
  { patron: /\b(computer|programming|software)\b/, genero: 'Informática y programación' },
  { patron: /\b(science|physics|biology|chemistry|astronomy|cosmology)\b/, genero: 'Ciencia' },
  { patron: /\b(biograph|autobiograph|memoir)\b/, genero: 'Biografía' },
  { patron: /\b(histor)/, genero: 'Historia' },
  { patron: /\b(psycholog)\b/, genero: 'Psicología' },
  { patron: /\b(philosoph)\b/, genero: 'Filosofía' },
  { patron: /\b(business|econom|finance|marketing)\b/, genero: 'Negocios y economía' },
  { patron: /\b(self-help|personal growth|motivation)\b/, genero: 'Desarrollo personal' },
  { patron: /\b(comic|graphic novel)\b/, genero: 'Cómic y novela gráfica' },
  { patron: /\b(manga)\b/, genero: 'Manga' },
  { patron: /\b(poet|poems)\b/, genero: 'Poesía' },
  { patron: /\b(cook|recipe|gastronomy)\b/, genero: 'Cocina y gastronomía' },
  { patron: /\b(health|fitness|nutrition)\b/, genero: 'Salud y bienestar' },
  { patron: /\b(juvenile nonfiction|young adult nonfiction)\b/, genero: 'No ficción juvenil' },
  { patron: /\b(juvenile|young adult)\b/, genero: 'Ficción juvenil' },
  { patron: /\b(nonfiction|non-fiction)\b/, genero: 'No ficción' },
  { patron: /\b(fiction)\b/, genero: 'Ficción' }
];

function limpiarTexto(valor: string): string {
  return valor
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function normalizarCategoria(categoria: string): string {
  if (!categoria?.trim()) return 'Sin género';

  const segmentos = categoria
    .split('/')
    .map(parte => limpiarTexto(parte))
    .filter(parte => parte.length > 0 && !SEGMENTOS_IGNORABLES.has(parte));

  if (segmentos.length === 0) return 'Sin género';

  // 1. Evaluar desde el segmento más específico al más general
  for (let i = segmentos.length - 1; i >= 0; i--) {
    const segmento = segmentos[i];

    // Caso especial: "Fiction / Historical" es Novela histórica, pero "History / ..." es Historia
    if (segmento === 'historical' && !segmentos.some(s => s.includes('fiction'))) {
      return 'Historia';
    }

    if (MAPA_GENEROS[segmento]) {
      return MAPA_GENEROS[segmento];
    }
  }

  // 2. Probar coincidencia por palabras clave, priorizando los últimos segmentos
  for (let i = segmentos.length - 1; i >= 0; i--) {
    for (const regla of REGLAS_PALABRA_CLAVE) {
      if (regla.patron.test(segmentos[i])) {
        return regla.genero;
      }
    }
  }

  // 3. Fallback capitalizado (si ya vino en español o es una categoría rara)
  const base = segmentos[segmentos.length - 1];
  return base.charAt(0).toUpperCase() + base.slice(1);
}

export function mapearGenerosLibro(categorias: string[] | null | undefined): string[] {
  if (!Array.isArray(categorias) || categorias.length === 0) {
    return ['Sin género'];
  }

  const unicos = Array.from(
    new Set(
      categorias
        .map(normalizarCategoria)
        .filter(g => g && g !== 'Sin género')
    )
  );

  if (unicos.length === 0) return ['Sin género'];

  // Si hay géneros específicos, sacamos los paraguas ("Ficción", "Ficción juvenil", etc.)
  const especificos = unicos.filter(g => !GENEROS_PARAGUAS.has(g));
  return especificos.length > 0 ? especificos : unicos;
}
export const GENEROS_DISPONIBLES: readonly string[] = Array.from(
  new Set(Object.values(MAPA_GENEROS))
).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));