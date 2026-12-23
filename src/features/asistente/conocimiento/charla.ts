// =============================================================================
// ASISTENTE · CHARLA (SALUDOS, GRACIAS, QUIÉN ERES...)
// -----------------------------------------------------------------------------
// Respuestas a lo que no es una duda concreta: saludos, despedidas, quejas o
// preguntas sobre el propio asistente.
// =============================================================================

// Ayuda para añadir el tema.
import { conTema } from './crear';

// Entradas de charla.
export const CHARLA = conTema('charla', [
  // Saludo.
  {
    id: 'hola',
    preguntas: ['Hola', 'Buenas', 'Buenos días', 'Buenas tardes', 'Buenas noches', 'Hey', 'Qué tal', 'Hola, ¿qué tal estás?'],
    claves: ['hola', 'saludo'],
    respuesta: '¡Hola! Soy el asistente de **Auren Finance**. Pregúntame lo que quieras sobre la app, tus cuentas, tus gastos o finanzas en general. Por ejemplo: «¿Cuánto puedo gastar hoy?» o «¿Qué es la TAE?».',
    relacionadas: ['capacidad', 'que-puedes-hacer', 'tae'],
  },
  // Qué puede hacer el asistente.
  {
    id: 'que-puedes-hacer',
    preguntas: ['¿Qué puedes hacer?', '¿En qué me puedes ayudar?', '¿Para qué sirves?', 'Ayuda', '¿Qué te puedo preguntar?', 'Temas', 'Menú', 'Opciones', 'No sé qué preguntar'],
    claves: ['ayuda', 'temas', 'menu'],
    respuesta: 'Puedo ayudarte con:\n• **Tus números**: cuánto puedes gastar, cuánto llevas gastado, en qué gastas más, tus cuentas e inversiones.\n• **Cómo usar la app**: cuentas, gastos, plan mensual, reparto, extractos, copias y ajustes.\n• **Finanzas**: presupuesto, ahorro, deudas, fondo de emergencia.\n• **Inversión e impuestos**: fondos, ETF, interés compuesto, IRPF, renta.\n• **Seguridad y problemas**: código, Face ID, datos que no aparecen...\nTambién hago cálculos: «¿Cuánto IRPF pago si gano 10.000 €?».',
    relacionadas: ['capacidad', 'resumen-general', 'calc-irpf'],
  },
  // Quién es el asistente.
  {
    id: 'quien-eres',
    preguntas: ['¿Quién eres?', '¿Qué eres?', '¿Eres una inteligencia artificial?', '¿Eres ChatGPT?', '¿Eres un robot?', '¿Eres una persona?', '¿Cómo funcionas?', '¿Eres una IA?'],
    claves: ['ia', 'robot', 'chatgpt', 'bot', 'inteligencia', 'artificial'],
    respuesta: 'Soy el asistente de Auren Finance. No soy una inteligencia artificial conectada a internet: llevo dentro de la app cientos de respuestas preparadas y busco la que mejor encaja con lo que escribes. Las cuentas con tus números las hago en tu propio móvil. **Nada de lo que me escribes sale del dispositivo** ni se guarda.',
    relacionadas: ['asistente-privacidad', 'que-puedes-hacer'],
  },
  // Privacidad del asistente.
  {
    id: 'asistente-privacidad',
    preguntas: ['¿Guardas lo que te escribo?', '¿Envías mis preguntas a algún sitio?', '¿Mis preguntas son privadas?', '¿El asistente usa internet?', '¿Lees mis datos?', '¿Alguien ve esta conversación?'],
    claves: ['conversacion', 'chat', 'privacidad'],
    respuesta: 'Tus preguntas **no salen del móvil** y no se guardan: al cerrar esta pantalla, la conversación se borra. Para responder sobre tus números leo los datos de la app en el propio dispositivo, igual que las demás pantallas. El asistente funciona sin conexión.',
    relacionadas: ['datos-donde', 'quien-eres'],
  },
  // Gracias.
  {
    id: 'gracias',
    preguntas: ['Gracias', 'Muchas gracias', 'Genial, gracias', 'Perfecto', 'Vale, gracias', 'Te lo agradezco', 'Mil gracias', 'Ok gracias'],
    claves: ['gracias'],
    respuesta: '¡De nada! Si tienes otra duda, aquí estoy.',
    relacionadas: ['capacidad', 'consejos-ahorrar'],
  },
  // Despedida.
  {
    id: 'adios',
    preguntas: ['Adiós', 'Hasta luego', 'Chao', 'Nos vemos', 'Bye', 'Hasta mañana'],
    claves: ['adios'],
    respuesta: '¡Hasta luego! Recuerda apuntar tus gastos para que las cuentas cuadren.',
  },
  // Respuesta afirmativa o que no aporta.
  {
    id: 'vale',
    preguntas: ['Vale', 'Ok', 'Entendido', 'De acuerdo', 'Sí', 'Claro', 'Aha', 'Bien'],
    claves: ['entendido', 'acuerdo'],
    respuesta: 'Perfecto. ¿Quieres saber algo más? Puedes preguntarme por tus gastos, tus cuentas o cualquier duda de la app.',
    relacionadas: ['capacidad', 'categoria-top', 'que-puedes-hacer'],
  },
  // Queja: no entiende.
  {
    id: 'no-entiendes',
    preguntas: ['No me entiendes', 'Eso no es lo que pregunté', 'No sirves para nada', 'Eres tonto', 'Qué malo eres', 'Respuesta incorrecta', 'Esto no funciona', 'Eres inútil', 'No es eso', 'Te equivocas'],
    claves: ['inutil', 'incorrecta', 'equivocas', 'tonto', 'malo'],
    respuesta: 'Perdona, a veces no acierto. Prueba a preguntarlo con otras palabras o más corto, por ejemplo «borrar una cuenta», «qué es un ETF» o «cuánto llevo gastado». También puedes tocar una de las preguntas sugeridas.',
    relacionadas: ['que-puedes-hacer', 'capacidad', 'cuenta-anadir'],
  },
  // Cómo está el asistente.
  {
    id: 'como-estas',
    preguntas: ['¿Cómo estás?', '¿Qué tal estás?', '¿Cómo te va?', '¿Todo bien?'],
    claves: [],
    respuesta: '¡Muy bien, gracias! Listo para echarte una mano con tus finanzas. ¿Miramos cómo vas este mes?',
    relacionadas: ['estado-mes', 'capacidad'],
  },
  // Idioma del asistente.
  {
    id: 'asistente-idioma',
    preguntas: ['¿Hablas inglés?', 'Do you speak English?', '¿En qué idioma respondes?', 'Can you answer in English?', '¿Entiendes inglés?'],
    claves: ['speak', 'english'],
    respuesta: 'Por ahora respondo en **español**, aunque entiendo algunas palabras en inglés. El resto de la app sí se puede poner en inglés desde **Ajustes → Apariencia → Idioma**.',
    ir: 'ajustes',
    relacionadas: ['idioma'],
  },
  // Quién ha hecho la app.
  {
    id: 'quien-hizo',
    preguntas: ['¿Quién ha hecho la app?', '¿Quién es el creador?', '¿De quién es Auren Finance?', '¿Quién desarrolla la app?', '¿Es de un banco?'],
    claves: ['creador', 'desarrollador', 'autor'],
    respuesta: 'Auren Finance es una app independiente: **no pertenece a ningún banco**, no vende tus datos y no tiene publicidad. Tus datos van cifrados en tu dispositivo y en tu cuenta (y, si la activas, hay una copia cifrada en tu Dropbox).',
    relacionadas: ['app-gratis', 'datos-donde'],
  },
  // Chiste.
  {
    id: 'chiste',
    preguntas: ['Cuéntame un chiste', 'Dime algo gracioso', 'Hazme reír', 'Un chiste de dinero'],
    claves: ['chiste', 'gracioso', 'broma'],
    respuesta: '¿Por qué el euro fue al psicólogo? Porque tenía demasiados **céntimos** de culpa... Vale, lo mío son los números, no el humor. ¿Miramos tus gastos?',
    relacionadas: ['categoria-top'],
  },
  // Preguntas de fuera de tema.
  {
    id: 'fuera-de-tema',
    preguntas: ['¿Qué tiempo hace?', '¿Va a llover mañana?', '¿Quién ganó el partido?', 'Noticias de hoy', 'Dame una receta', '¿Cuál es la capital de Francia?', 'Ponme música', 'Escríbeme un poema', 'Recomiéndame una película', 'Háblame de política'],
    claves: ['tiempo hace', 'llover', 'partido', 'futbol', 'noticias', 'receta', 'musica', 'pelicula', 'poema', 'politica', 'capital de'],
    respuesta: 'Eso se me escapa: solo sé de **tus finanzas y de la app**, y no me conecto a internet. Pregúntame, por ejemplo, cuánto puedes gastar, en qué se te va el dinero, qué es un fondo indexado o cómo poner Face ID.',
    relacionadas: ['que-puedes-hacer', 'capacidad', 'categoria-top'],
  },
  // Fecha de hoy.
  {
    id: 'fecha-hoy',
    preguntas: ['¿Qué día es hoy?', '¿A qué fecha estamos?', '¿Cuántos días quedan para fin de mes?', '¿Cuántos días faltan para que acabe el mes?'],
    claves: ['fecha', 'dias', 'quedan'],
    respuesta: '',
    calculo: 'fecha-hoy',
    relacionadas: ['capacidad'],
  },
]);
