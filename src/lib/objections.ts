/** Respuestas que venden: biblioteca gratuita de objeciones típicas del contra entrega. */

export const RESPONSES_TOOL_NAME = "Respuestas que venden";

export const CHANNELS = [
  { id: "whatsapp", label: "Mensaje de WhatsApp" },
  { id: "comentario", label: "Comentario en mi anuncio" },
  { id: "novedad", label: "Novedad de un pedido" },
] as const;

export type ReplyResult = {
  tipo: string;
  que_siente: string;
  respuestas: { estilo: string; texto: string }[];
  evita: string;
  siguiente_paso: string;
  publico: boolean;
};

/**
 * Plantillas sin IA (gratis). {producto}, {precio} y {oferta} se reemplazan con los datos del alumno.
 */
export const OBJECTIONS: { id: string; grupo: string; pregunta: string; respuesta: string; consejo: string }[] = [
  {
    id: "contraentrega",
    grupo: "Confianza",
    pregunta: "¿De verdad es pago contra entrega? ¿No es estafa?",
    respuesta:
      "¡Claro que sí! 🙌 No pagas nada por adelantado: tu {producto} te llega a la puerta y le pagas al repartidor cuando lo tengas en la mano. Si quieres, te tomo el pedido por aquí ahora mismo.",
    consejo: "La desconfianza es la objeción número uno en LATAM. Repite «pagas al recibir» en el anuncio, la landing y el WhatsApp.",
  },
  {
    id: "original",
    grupo: "Confianza",
    pregunta: "¿Es original? ¿Es igual al de la foto?",
    respuesta:
      "Es exactamente el de las fotos y los videos 😊 Y como pagas al recibir, lo ves con tus propios ojos antes de pagar. ¿Te lo envío?",
    consejo: "No digas «original» si no tienes cómo probarlo. Apóyate en el pago contra entrega y en videos reales del producto.",
  },
  {
    id: "caro",
    grupo: "Precio",
    pregunta: "Está muy caro",
    respuesta:
      "Te entiendo 🙏 Hoy lo tenemos con {oferta}, y como pagas al recibir no corres ningún riesgo. ¿Para qué ciudad sería?",
    consejo: "Nunca bajes el precio de una vez: refuerza el valor y la oferta, y lleva la conversación a los datos del pedido.",
  },
  {
    id: "precio",
    grupo: "Precio",
    pregunta: "¿Precio? / ¿Cuánto vale?",
    respuesta: "¡Hola! 😊 Tu {producto} queda en {precio}, con {oferta}. Pagas cuando te llegue. ¿Te lo envío? Solo necesito tu nombre, ciudad y dirección.",
    consejo: "Responde siempre con precio + oferta + pregunta de cierre. En comentarios públicos, invita a WhatsApp en lugar de pedir datos.",
  },
  {
    id: "demora",
    grupo: "Envío",
    pregunta: "¿Cuánto se demora en llegar?",
    respuesta:
      "Normalmente llega en pocos días hábiles, según tu ciudad 🚚 Cuando sale el pedido te paso la guía para que lo sigas. ¿A qué ciudad sería?",
    consejo: "No prometas días exactos: las transportadoras fallan y eso genera devoluciones. Da un rango y la guía.",
  },
  {
    id: "efectivo",
    grupo: "Envío",
    pregunta: "No tengo efectivo ahora / ¿Puedo pagar con transferencia?",
    respuesta:
      "¡No te preocupes! Pagas cuando te llegue, así que tienes unos días para tenerlo listo 😉 Si prefieres, pregúntale al repartidor si recibe transferencia o Nequi. ¿Te lo agendo?",
    consejo: "Confirma el medio de pago antes de despachar: un cliente sin efectivo el día de la entrega es una devolución segura.",
  },
  {
    id: "despues",
    grupo: "Indecisión",
    pregunta: "Lo pido después / Lo voy a pensar",
    respuesta:
      "¡Claro! Solo te cuento que la promo ({oferta}) es por tiempo limitado. Si quieres te lo dejo apartado sin compromiso y pagas al recibir 😊",
    consejo: "Usa urgencia solo si es real. Guarda su número y escríbele al día siguiente una sola vez.",
  },
  {
    id: "funciona",
    grupo: "Indecisión",
    pregunta: "¿Sí funciona? / ¿Sirve de verdad?",
    respuesta:
      "Muchos clientes lo están usando 🙌 En el video se ve cómo funciona de verdad. Y lo mejor: lo recibes, lo revisas y pagas en ese momento. ¿Te lo envío?",
    consejo: "Si tienes reseñas o videos reales de clientes, envíalos. Nunca inventes testimonios.",
  },
  {
    id: "ausente",
    grupo: "Novedades",
    pregunta: "Novedad: el cliente no estaba en casa",
    respuesta:
      "¡Hola! Te escribo por tu {producto} 📦 La transportadora intentó entregarlo pero no te encontró. ¿Te queda bien que lo vuelvan a llevar mañana? ¿A qué hora y en qué dirección te encuentran?",
    consejo: "Escribe el mismo día de la novedad. Cada día que pasa baja la probabilidad de entrega.",
  },
  {
    id: "direccion",
    grupo: "Novedades",
    pregunta: "Novedad: dirección incompleta",
    respuesta:
      "¡Hola! Tu {producto} ya está en tu ciudad 🚚 Para que te llegue hoy o mañana, ¿me confirmas la dirección completa con barrio, número y algún punto de referencia?",
    consejo: "Pide barrio y punto de referencia desde el formulario de la tienda para evitar esta novedad.",
  },
  {
    id: "cancelar",
    grupo: "Novedades",
    pregunta: "El cliente quiere cancelar",
    respuesta:
      "¡Hola! Entiendo 🙏 ¿Me cuentas qué pasó? Si es por el pago o la fecha, lo podemos reprogramar sin problema. Recuerda que pagas solo al recibir y sin costo de envío.",
    consejo: "Pregunta el motivo antes de aceptar la cancelación: muchas veces es una duda que se resuelve.",
  },
];

export function fillTemplate(text: string, ctx: { product?: string; price?: string; offer?: string }) {
  return text
    .replaceAll("{producto}", ctx.product?.trim().toLowerCase() || "pedido")
    .replaceAll("{precio}", ctx.price?.trim() || "un precio especial")
    .replaceAll("{oferta}", ctx.offer?.trim() || "envío gratis");
}
