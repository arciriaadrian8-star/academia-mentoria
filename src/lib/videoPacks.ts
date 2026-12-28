/** Creador de videos de producto: tipos y opciones compartidas. */

export const VIDEO_TOOL_NAME = "Creador de videos";
export const VOICE_BUCKET = "ai-voces";
export const MAX_VOICES = 3;

/** Voces de Gemini. `id` debe coincidir con VOICES en la función crear-video-producto. */
export const VOICES = [
  { id: "Kore", label: "Mujer · firme" },
  { id: "Aoede", label: "Mujer · suave" },
  { id: "Puck", label: "Hombre · alegre" },
  { id: "Charon", label: "Hombre · serio" },
] as const;

export type VideoScene = {
  funcion: string;
  voz: string;
  texto_pantalla: string;
  que_se_ve: string;
  prompt_imagen: string;
  prompt_video: string;
  revisar: string;
};
export type UsedAd = { producto: string; titulo: string; anunciante: string; dias: number; imagen: string | null; video: string | null };
export type VideoPackResult = {
  investigacion: { resumen: string; gancho: string; estructura: string; angulo: string; objeciones: string[] };
  titulo: string;
  escenas: VideoScene[];
  ganchos_alternativos: string[];
  texto_anuncio: string;
  titulo_anuncio: string;
  /** Lo que de verdad miró la IA (lo escribe el servidor, no el modelo). */
  fuentes: { anuncios: UsedAd[]; videos_vistos: number; web: boolean };
};
export type PackVoice = { voz: string; archivos: string[] };
