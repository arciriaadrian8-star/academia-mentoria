/** Creador de videos de producto: tipos y opciones compartidas. */

export const VIDEO_TOOL_NAME = "Creador de videos";

/** Lo que se guarda cuando el alumno solo escribe el nombre del producto. Debe coincidir con la función crear-video-producto. */
export const NO_DETAILS = "Solo tengo el nombre del producto.";

/** Voces gratis que corren en el navegador (Supertonic 3). `sid` es la posición de la voz en el modelo. */
export const VOICES = [
  { sid: 0, label: "Mujer 1" },
  { sid: 1, label: "Mujer 2" },
  { sid: 7, label: "Hombre 1" },
  { sid: 6, label: "Hombre 2" },
] as const;

export type VideoScene = {
  funcion: string;
  voz: string;
  texto_pantalla: string;
  que_se_ve: string;
  camara: string;
  prompt_imagen: string;
  prompt_video: string;
  revisar: string;
};
export type VideoScript = {
  nombre: string;
  basado_en: string;
  por_que: string;
  escenas: VideoScene[];
  texto_anuncio: string;
  titulo_anuncio: string;
  /** Un solo mensaje para el agente de Google Flow con las 5 escenas (lo arma el servidor). */
  flow: string;
};
export type UsedAd = { producto: string; titulo: string; anunciante: string; dias: number; imagen: string | null; video: string | null };
export type VideoPackResult = {
  investigacion: { resumen: string; gancho: string; estructura: string; objeciones: string[] };
  por_confirmar: string[];
  guiones: VideoScript[];
  /** Lo que de verdad miró la IA (lo escribe el servidor, no el modelo). */
  fuentes: { anuncios: UsedAd[]; videos_vistos: number; web: boolean };
};
