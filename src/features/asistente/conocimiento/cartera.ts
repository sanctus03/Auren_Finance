// =============================================================================
// ASISTENTE · CARTERA DE INVERSIÓN CON PRECIOS DE MERCADO
// -----------------------------------------------------------------------------
// Dudas sobre las inversiones de una cuenta de tipo Inversión: importar el PDF
// de MyInvestor, añadirlas a mano, de dónde salen los precios y qué se envía.
// =============================================================================

// Ayuda para añadir el tema.
import { conTema } from './crear';

// Entradas sobre la cartera.
export const CARTERA = conTema('cuentas', [
  // Importar el informe de MyInvestor.
  {
    id: 'cartera-importar', // Identificador.
    preguntas: ['¿Cómo importo mi cartera de MyInvestor?', 'Subir el PDF de MyInvestor', 'Importar el X-Ray de Cartera', 'Informe de Morningstar', 'Importar mis fondos desde un PDF'], // Formas de preguntarlo.
    claves: ['myinvestor', 'morningstar', 'x-ray', 'xray'], // Palabras que apuntan aquí.
    respuesta: 'En la web app:\n1. Descarga en MyInvestor el PDF **«X-Ray de Cartera»** (de Morningstar).\n2. Abre tu cuenta de tipo **Inversión** (créala antes si no la tienes) y elige importar la cartera.\n3. La app reconoce los fondos y te pide el **valor total** de la cartera, porque el PDF solo trae porcentajes. El dinero sin invertir se pone aparte, como efectivo de la cuenta.\n4. Revisa la lista y confirma.\nEl PDF se lee en tu dispositivo: no se envía. En la app nativa esta lectura no está.', // Respuesta.
    ir: 'inicio', // Las cuentas están en Inicio.
    relacionadas: ['cartera-valor-total', 'cartera-estimadas', 'cartera-valor-fijo'], // Para seguir.
  },
  // El valor total que se pide al importar.
  {
    id: 'cartera-valor-total', // Identificador.
    preguntas: ['¿Qué valor total tengo que poner al importar?', 'Me pide el valor total de la cartera', '¿Por qué el PDF no trae los importes?', '¿Qué hago si me pide el valor total?'], // Formas de preguntarlo.
    claves: ['valor total', 'porcentajes'], // Palabras que apuntan aquí.
    respuesta: 'El PDF solo dice **qué porcentaje** pesa cada fondo, no cuánto dinero tienes. Mira en MyInvestor cuánto vale tu cartera de fondos, **sin contar el efectivo**, a ser posible **en la fecha del informe**, y escríbelo. La app lo reparte según los pesos. El efectivo se escribe aparte, para no contarlo dos veces.', // Respuesta.
    relacionadas: ['cartera-importar', 'cartera-estimadas'], // Para seguir.
  },
  // Alta a mano.
  {
    id: 'cartera-anadir-mano', // Identificador.
    preguntas: ['¿Cómo añado una acción a mi cartera?', 'Añadir un fondo a mano', 'Añadir un ETF a mi cuenta', 'Apuntar mis criptomonedas', 'Meter una inversión por su ISIN'], // Formas de preguntarlo.
    claves: ['isin', 'simbolo', 'a mano', 'participaciones'], // Palabras que apuntan aquí.
    respuesta: 'Abre tu cuenta de tipo **Inversión** y añade una inversión: **fondo, ETF, acción, cripto u otro**. Pon su **ISIN** o su **símbolo** (por ejemplo, SAN.MC o BTC-EUR), cuántas **participaciones** tienes y, si quieres ver la ganancia, el **precio medio de compra** por participación. Recuerda que el saldo de la cuenta es solo el **efectivo**: al añadirla, deja encendido **«Ya estaba contada en el saldo»** si ese dinero ya estaba en él, y su valor se resta solo para no contarla dos veces.', // Respuesta.
    ir: 'inicio', // Las cuentas están en Inicio.
    relacionadas: ['cartera-precios-origen', 'cartera-valor-fijo', 'cartera-ganancia'], // Para seguir.
  },
  // De dónde salen los precios y cada cuánto.
  {
    id: 'cartera-precios-origen', // Identificador.
    preguntas: ['¿De dónde salen los precios de mi cartera?', '¿Cada cuánto se actualiza el valor de mi cartera?', '¿Se actualiza solo el valor de mis fondos?', '¿Qué fuente usa para valorar mis inversiones?'], // Formas de preguntarlo.
    claves: ['quefondos', 'yahoo', 'finect', 'fuente', 'valorar'], // Palabras que apuntan aquí.
    respuesta: 'De páginas públicas: **quefondos** (fondos), **Yahoo Finance** (acciones, ETF y cripto, y respaldo de los fondos), **Finect** (último respaldo de los fondos) y el **Banco Central Europeo** (cambio de moneda). **No son APIs oficiales** (salvo el fichero del BCE): pueden fallar o cambiar, y entonces se conserva el último precio.\nSe consultan al abrir la app, al volver a ella y cada **30 minutos**, en la web app y con la sesión iniciada. En la app nativa ves el valor de la última edición.', // Respuesta.
    relacionadas: ['cartera-precio-atrasado', 'cartera-privacidad', 'cartera-sin-precio'], // Para seguir.
  },
  // Fondos con el precio de hace días.
  {
    id: 'cartera-precio-atrasado', // Identificador.
    preguntas: ['¿Por qué mi fondo tiene el precio de hace dos días?', 'El valor de mi fondo va atrasado', 'La fecha del precio de mi fondo es antigua', 'Mi fondo no tiene el precio de hoy'], // Formas de preguntarlo.
    claves: ['liquidativo', 'atrasado', 'hace dos dias'], // Palabras que apuntan aquí.
    respuesta: 'Es normal. Un fondo no cotiza minuto a minuto: publica un **valor liquidativo** al día, y sale con **1 o 2 días de retraso** (más si hay fin de semana o festivo). La app enseña el último publicado, con su fecha.', // Respuesta.
    relacionadas: ['cartera-precios-origen'], // Para seguir.
  },
  // Participaciones estimadas.
  {
    id: 'cartera-estimadas', // Identificador.
    preguntas: ['¿Qué significa participaciones estimadas?', '¿Por qué hay un ≈ en las participaciones?', 'Las participaciones no coinciden con MyInvestor', '¿Cómo corrijo las participaciones?'], // Formas de preguntarlo.
    claves: ['estimadas', 'aproximadas'], // Palabras que apuntan aquí.
    respuesta: 'El **≈** quiere decir que la app las ha **calculado**: parte del valor total y del peso del PDF, y lo divide entre el precio. Por eso pueden no coincidir exactamente con las tuyas. Si quieres exactitud, edita la inversión y escribe las participaciones que salen en MyInvestor. Ojo: si vuelves a importar el PDF, se calculan otra vez.', // Respuesta.
    relacionadas: ['cartera-valor-total', 'cartera-importar'], // Para seguir.
  },
  // Qué se envía.
  {
    id: 'cartera-privacidad', // Identificador.
    preguntas: ['¿Qué datos se envían al consultar los precios?', '¿Saben cuánto dinero tengo invertido al pedir precios?', 'Privacidad de mi cartera', '¿Se envían mis participaciones?'], // Formas de preguntarlo.
    claves: ['privacidad cartera', 'se envia'], // Palabras que apuntan aquí.
    respuesta: 'A la función **precios** de la propia app (en Supabase) solo van los **ISIN o símbolos**, su tipo y la **moneda**; al buscar un valor, el texto que escribes. **Nunca importes, participaciones ni nombres de cuentas**, y no anota quién pide qué. A las páginas de precios les pregunta el servidor, sin datos tuyos. Esa consulta no va cifrada de extremo a extremo (el servidor necesita saber qué buscar), pero sí por conexión segura. Tu cartera guardada se sincroniza cifrada, y el PDF no sale del dispositivo.', // Respuesta.
    relacionadas: ['cartera-precios-origen', 'datos-donde'], // Para seguir.
  },
  // Posiciones sin mercado.
  {
    id: 'cartera-valor-fijo', // Identificador.
    preguntas: ['¿Qué es el valor fijo de una inversión?', 'Una inversión no se actualiza y pone valor fijo', 'La app no reconoce uno de mis fondos', '¿Qué es «Otros (sin identificar en el PDF)»?'], // Formas de preguntarlo.
    claves: ['valor fijo', 'sin identificar', 'no reconoce'], // Palabras que apuntan aquí.
    respuesta: 'Es una inversión **sin ISIN ni símbolo**: la app no sabe qué precio buscar y mantiene el valor de la última vez. Pasa con lo que el PDF no identifica o no está en la lista de fondos conocidos (nunca se adivina uno parecido). Si sabes su ISIN o símbolo, edítala y añádelo junto con las participaciones.', // Respuesta.
    relacionadas: ['cartera-anadir-mano', 'cartera-importar'], // Para seguir.
  },
  // Variación, ganancia y reparto.
  {
    id: 'cartera-ganancia', // Identificador.
    preguntas: ['¿Cómo veo cuánto ha subido hoy mi cartera?', '¿Cuánto llevo ganado con cada fondo?', 'Variación del último día de mis inversiones', 'Ver el reparto de mi cartera'], // Formas de preguntarlo.
    claves: ['variacion', 'ganancia', 'reparto cartera'], // Palabras que apuntan aquí.
    respuesta: 'En la cuenta de inversión ves la **variación del último día publicado**, el **reparto** entre tus inversiones y la **ganancia**. La ganancia solo sale si escribiste el **precio medio de compra** y las participaciones: es el valor actual menos lo que te costó. No hay historial de compras y ventas.', // Respuesta.
    relacionadas: ['cartera-anadir-mano', 'cartera-precio-atrasado'], // Para seguir.
  },
  // Los precios no llegan.
  {
    id: 'cartera-sin-precio', // Identificador.
    preguntas: ['No se actualizan los precios de mi cartera', 'El valor de mis fondos no cambia', 'Una inversión se queda sin precio'], // Formas de preguntarlo.
    claves: ['no actualiza', 'sin precio'], // Palabras que apuntan aquí.
    respuesta: 'Comprueba que usas la **web app**, con la **sesión iniciada** y con internet, y que la inversión tiene un **ISIN o símbolo** bien escrito y sus participaciones. Las fuentes son páginas públicas y a veces fallan: mientras tanto se conserva el último precio. Los fondos, además, solo cambian una vez al día.', // Respuesta.
    relacionadas: ['cartera-valor-fijo', 'cartera-precio-atrasado'], // Para seguir.
  },
]);
