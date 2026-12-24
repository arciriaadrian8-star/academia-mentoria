/** Plan de 90 días de la academia MakeDrop IA: 3 fases, 12 semanas, una meta medible por semana. */
export type PlanTask = { key: string; title: string; href?: string };
export type PlanWeek = { n: number; title: string; goal: string; tasks: PlanTask[] };
export type PlanPhase = { n: number; title: string; days: string; milestone: string; color: string; weeks: PlanWeek[] };

const t = (week: number, i: number, title: string, href?: string): PlanTask => ({ key: `p90-w${week}-${i}`, title, href });

export const PLAN90: PlanPhase[] = [
  {
    n: 1,
    title: "Fundamentos y primera venta",
    days: "Días 1–30",
    milestone: "Tu primera venta contra entrega",
    color: "indigo",
    weeks: [
      {
        n: 1,
        title: "Bases del negocio",
        goal: "Cuentas creadas y modelo COD entendido",
        tasks: [
          t(1, 1, "Ver las clases de inducción en la academia (Skool)"),
          t(1, 2, "Crear tu cuenta en Dropi y explorar el catálogo"),
          t(1, 3, "Crear tu tienda en Shopify con el nombre de tu marca"),
          t(1, 4, "Crear tu WhatsApp Business con respuestas rápidas", "/kit/whatsapp"),
          t(1, 5, "Calcular tus números base: costo, flete, devoluciones y margen", "/calculadoras"),
        ],
      },
      {
        n: 2,
        title: "Producto ganador",
        goal: "1 producto validado con datos",
        tasks: [
          t(2, 1, "Revisar el Top ventas de tu país y guardar 10 candidatos", "/kit/ganadores"),
          t(2, 2, "Ver los anuncios de tus candidatos en la Biblioteca", "/kit/ganadores/anuncios"),
          t(2, 3, "Pasar tus 3 mejores por el Evaluador de producto", "/kit/producto"),
          t(2, 4, "Elegir 1 producto con margen x3 y proveedor con stock"),
        ],
      },
      {
        n: 3,
        title: "Tienda que vende",
        goal: "Landing publicada y pedido de prueba hecho",
        tasks: [
          t(3, 1, "Crear la landing del producto con IA", "/kit/landing"),
          t(3, 2, "Configurar el formulario contra entrega y las ofertas 2x1/3x2"),
          t(3, 3, "Hacer un pedido de prueba de principio a fin"),
          t(3, 4, "Preparar respuestas para las objeciones más comunes", "/kit/respuestas"),
        ],
      },
      {
        n: 4,
        title: "Creativos y lanzamiento",
        goal: "Campaña activa con 5 creativos",
        tasks: [
          t(4, 1, "Crear 5 creativos con 3 ángulos distintos", "/kit/creativos"),
          t(4, 2, "Escribir hooks y guiones con IA", "/kit/prompts"),
          t(4, 3, "Configurar el píxel y la cuenta publicitaria de Meta"),
          t(4, 4, "Lanzar tu campaña de testeo con presupuesto para 3 días"),
          t(4, 5, "¡Conseguir tu primera venta! 🎉"),
        ],
      },
    ],
  },
  {
    n: 2,
    title: "Optimización y rentabilidad",
    days: "Días 31–60",
    milestone: "50 ventas y un producto rentable",
    color: "amber",
    weeks: [
      {
        n: 5,
        title: "Leer métricas",
        goal: "Saber qué apagar y qué dejar",
        tasks: [
          t(5, 1, "Analizar tu campaña con el Analizador", "/kit/campanas"),
          t(5, 2, "Apagar los anuncios que pasan tu CPA máximo"),
          t(5, 3, "Registrar tus pedidos y su estado en el Centro de pedidos", "/kit/pedidos"),
          t(5, 4, "Calcular tu efectividad de entrega real", "/calculadoras"),
        ],
      },
      {
        n: 6,
        title: "Más y mejores creativos",
        goal: "10 creativos probados",
        tasks: [
          t(6, 1, "Copiar la estructura de los 3 anuncios con más días activos de tu nicho", "/kit/ganadores/anuncios"),
          t(6, 2, "Crear 5 creativos nuevos con los ángulos que mejor funcionaron", "/kit/creativos"),
          t(6, 3, "Probar un video UGC o con guion desde video", "/kit/video-ia"),
          t(6, 4, "Dejar solo los creativos con CTR mayor a 1,5 %"),
        ],
      },
      {
        n: 7,
        title: "Subir la efectividad",
        goal: "Más del 70 % de pedidos entregados",
        tasks: [
          t(7, 1, "Confirmar cada pedido por WhatsApp antes de despacharlo", "/kit/whatsapp"),
          t(7, 2, "Seguir los pedidos en novedad y recuperarlos", "/kit/pedidos"),
          t(7, 3, "Ajustar el precio o la oferta según tus números", "/calculadoras"),
          t(7, 4, "Agregar un upsell o combo para subir el ticket"),
        ],
      },
      {
        n: 8,
        title: "Producto rentable",
        goal: "2 semanas seguidas con ganancia",
        tasks: [
          t(8, 1, "Escalar 20–30 % el presupuesto de los conjuntos rentables"),
          t(8, 2, "Probar un segundo producto del Top ventas", "/kit/ganadores"),
          t(8, 3, "Pedir revisión de tu tienda y tus anuncios", "/kit/revision"),
          t(8, 4, "Llegar a 50 ventas acumuladas 🚀"),
        ],
      },
    ],
  },
  {
    n: 3,
    title: "Escala y sistema",
    days: "Días 61–90",
    milestone: "10 pedidos diarios con ganancia",
    color: "emerald",
    weeks: [
      {
        n: 9,
        title: "Escalar lo que funciona",
        goal: "Duplicar los pedidos diarios",
        tasks: [
          t(9, 1, "Duplicar los conjuntos ganadores en campañas nuevas"),
          t(9, 2, "Abrir públicos amplios y lookalikes"),
          t(9, 3, "Lanzar 5 creativos nuevos cada semana", "/kit/creativos"),
          t(9, 4, "Revisar tu flujo de caja para no quedarte sin saldo", "/calculadoras"),
        ],
      },
      {
        n: 10,
        title: "Catálogo y ticket",
        goal: "2 productos rentables a la vez",
        tasks: [
          t(10, 1, "Agregar productos complementarios a tu tienda", "/kit/ganadores"),
          t(10, 2, "Crear la landing del segundo producto", "/kit/landing"),
          t(10, 3, "Ofrecer combos y regalos para subir el ticket promedio"),
          t(10, 4, "Probar TikTok Ads o un segundo país"),
        ],
      },
      {
        n: 11,
        title: "Sistema y equipo",
        goal: "Operación que no depende solo de ti",
        tasks: [
          t(11, 1, "Documentar tu proceso de confirmación y despacho"),
          t(11, 2, "Delegar la confirmación de pedidos o el servicio al cliente"),
          t(11, 3, "Usar plantillas de respuestas para tu equipo", "/kit/respuestas"),
          t(11, 4, "Revisar tus números cada semana"),
        ],
      },
      {
        n: 12,
        title: "Marca y siguiente nivel",
        goal: "10 pedidos diarios y plan para los próximos 90 días",
        tasks: [
          t(12, 1, "Llegar a 10 pedidos diarios con ganancia 🏆"),
          t(12, 2, "Construir una marca: nombre, logo y redes"),
          t(12, 3, "Compartir tu resultado con la comunidad"),
          t(12, 4, "Definir tu meta para los próximos 90 días"),
        ],
      },
    ],
  },
];

export const START_KEY = "p90-inicio";
export const ALL_TASKS = PLAN90.flatMap((p) => p.weeks.flatMap((w) => w.tasks));
