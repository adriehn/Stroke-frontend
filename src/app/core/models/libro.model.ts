export type EstadoLectura = 'quiero_leer' | 'leyendo' | 'leido' | 'abandonado';

export interface RegistroUsuarioResumen {
  id: string;
  estado: EstadoLectura;
  puntaje: number | null;
}

export interface LibroBusqueda {
  google_book_id: string;
  titulo: string;
  autores: string[];
  url_portada: string | null;
  cantidad_paginas: number | null;
  categorias: string[];
  sinopsis: string | null;
  registro_usuario: RegistroUsuarioResumen | null;
}

export interface SugerenciasResponse {
  generos_usados: string[];
  libros: LibroBusqueda[];
}

export interface LibroBiblioteca {
  id: string;
  google_book_id: string;
  estado: EstadoLectura;
  puntaje: number | null;
  resena: string | null;
  es_publica: boolean;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  creado_en: string;
  actualizado_en: string;
  titulo: string;
  autores: string[];
  url_portada: string | null;
  cantidad_paginas: number | null;
  categorias: string[];
  pagina_actual: number | null;
  paginas_totales: number | null;
}

export interface AgregarLibroPayload {
  google_book_id: string;
  titulo: string;
  autores: string[];
  url_portada: string | null;
  cantidad_paginas: number | null;
  categorias: string[];
  estado: EstadoLectura;
  puntaje?: number | null;
  resena?: string | null;
  es_publica?: boolean;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
  pagina_actual?: number | null;
  paginas_totales?: number | null;
}

export interface EditarLibroPayload {
  estado?: EstadoLectura;
  puntaje?: number | null;
  resena?: string | null;
  es_publica?: boolean;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
  pagina_actual?: number | null;
  paginas_totales?: number | null;
}

export interface NotaCapitulo {
  id: string;
  libro_usuario_id: string;
  numero_capitulo: number | null;
  titulo_capitulo: string | null;
  pagina: number | null;
  contenido: string;
  cita_textual: string | null;
  creado_en: string;
  actualizado_en: string;
}

export interface NotaCapituloPayload {
  numero_capitulo?: number | null;
  titulo_capitulo?: string | null;
  pagina?: number | null;
  contenido: string;
  cita_textual?: string | null;
}

export interface PerfilUsuario {
  id: string;
  email: string;
  nombre_completo: string;
  fecha_nacimiento: string | null;
  categorias_favoritas: string[];
  tema_visual: string;
}

export interface ActualizarPerfilPayload {
  nombre_completo: string;
  fecha_nacimiento: string | null;
  categorias_favoritas: string[];
  tema_visual?: string;
}