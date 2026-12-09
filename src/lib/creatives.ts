/** Estudio de creativos: tipos y enlaces compartidos. */

export const CREATIVES_TOOL_NAME = "Estudio de creativos";

export const CREATIVE_FOCUS = [
  { id: "auto", label: "Que la IA elija los mejores ángulos" },
  { id: "dolor", label: "El problema que resuelve" },
  { id: "transformacion", label: "La transformación (antes y después)" },
  { id: "comodidad", label: "Comodidad y ahorro de tiempo" },
  { id: "regalo", label: "Regalo ideal" },
  { id: "precio", label: "Oferta y ahorro" },
  { id: "social", label: "Tendencia y prueba social" },
] as const;

/** Herramientas gratis de Google donde el alumno pega cada prompt. */
export const GOOGLE_TOOLS = {
  gemini: { label: "Abrir Gemini", url: "https://gemini.google.com/app" },
  flow: { label: "Abrir Flow", url: "https://labs.google/fx/tools/flow" },
} as const;

export type CreativeAngle = { nombre: string; para_quien: string; dolor_o_deseo: string; promesa: string; ganchos: string[] };
export type CreativeImage = { titulo: string; angulo: string; tipo: string; texto_en_imagen: string; prompt: string; consejo: string };
export type CreativeScene = { numero: number; segundos: string; que_se_ve: string; voz: string; texto_pantalla: string; prompt_video: string };
export type CreativeText = { angulo: string; texto_principal: string; titulo: string; descripcion: string };
export type CreativesResult = {
  resumen: string;
  angulos: CreativeAngle[];
  imagenes: CreativeImage[];
  video: { titulo: string; angulo: string; duracion_segundos: number; personaje: string; escenas: CreativeScene[] };
  textos: CreativeText[];
  plan_prueba: string[];
};

/** Claves de avance que el alumno marca: una por imagen, una por escena y una por texto. */
export function creativeTasks(r: CreativesResult) {
  return [
    ...r.imagenes.map((_, i) => `img-${i}`),
    ...r.video.escenas.map((_, i) => `esc-${i}`),
    ...r.textos.map((_, i) => `txt-${i}`),
  ];
}

export function progressOf(r: CreativesResult | null | undefined, done: Record<string, boolean> | null | undefined) {
  if (!r?.imagenes) return { done: 0, total: 0, pct: 0 };
  const tasks = creativeTasks(r);
  const n = tasks.filter((k) => done?.[k]).length;
  return { done: n, total: tasks.length, pct: tasks.length ? Math.round((n / tasks.length) * 100) : 0 };
}
