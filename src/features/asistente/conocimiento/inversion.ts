// =============================================================================
// ASISTENTE · INVERSIÓN Y PANTALLA DE MERCADOS
// -----------------------------------------------------------------------------
// Conceptos de inversión explicados de forma sencilla. Son información general,
// no una recomendación de compra: invertir siempre tiene riesgo.
// =============================================================================

// Ayuda para añadir el tema.
import { conTema } from './crear';

// Entradas sobre la pantalla de inversión y mercados de la app.
export const MERCADOS = conTema('mercados', [
  // Pantalla de mercados.
  {
    id: 'mercados-pantalla',
    preguntas: ['¿Dónde veo la bolsa?', 'Bolsa', 'Mercados', 'Pantalla de inversión y mercados', '¿Cómo va el IBEX?', 'Ver cotizaciones', '¿Cómo está el mercado hoy?', 'Precio del bitcoin', 'Ver el S&P 500'],
    claves: ['mercados', 'ibex', 'cotizaciones', 'sp500', 'nasdaq', 'bolsa hoy'],
    respuesta: 'En **Inicio → Inversión y mercados**. Arriba ves **tus inversiones** (el total, con tu cartera a precio de mercado, y lo que esperas ganar en un año con la rentabilidad que pusiste) y debajo los **mercados**: IBEX 35 y grandes empresas españolas, S&P 500, Nasdaq 100, Dow Jones, Euro Stoxx 50, DAX, FTSE 100, Nikkei 225, euro/dólar, euro/libra, oro, Brent, Bitcoin y Ethereum. Los datos de esos mercados son de TradingView.', // Respuesta.
    ir: 'inversion',
    relacionadas: ['mercados-retraso', 'inversiones', 'mercados-no-cargan'],
  },
  // Retraso de los datos.
  {
    id: 'mercados-retraso',
    preguntas: ['¿Los precios son en tiempo real?', '¿Por qué el IBEX va con retraso?', 'Retraso de las cotizaciones', '¿Cada cuánto se actualizan los precios?'],
    claves: ['tiempo real', 'retraso', '15 minutos'],
    respuesta: 'En la pantalla de mercados, las **divisas y criptomonedas** van en tiempo real y algunas bolsas, como la de **Madrid**, con unos **15 minutos de retraso** (widget gratuito de TradingView).\nLos precios de **tu cartera** son otra cosa: se consultan al abrir la app, al volver y cada **30 minutos**, y los de los fondos llegan con **1 o 2 días** de retraso.', // Respuesta.
    ir: 'inversion',
    relacionadas: ['mercados-pantalla', 'cartera-precios-origen'], // Para seguir.
  },
  // Añadir valores.
  {
    id: 'mercados-anadir-valor',
    preguntas: ['¿Puedo añadir una acción a la lista?', 'Seguir una empresa concreta', 'Añadir Apple a los mercados', 'Personalizar los mercados', 'Ver más detalles de un valor'],
    claves: ['anadir accion', 'seguir', 'personalizar mercados', 'detalles'],
    respuesta: 'La lista de la pantalla de mercados es fija. Si tocas un valor, se abre su ficha en TradingView con todos los detalles. Para seguir **tus** inversiones, abre tu cuenta de tipo **Inversión** y añádelas con su ISIN o símbolo y tus participaciones: su valor se actualiza solo.', // Respuesta.
    ir: 'inversion',
    relacionadas: ['cartera-anadir-mano', 'cuenta-inversion'], // Para seguir.
  },
]);

// Entradas sobre conceptos de inversión.
export const INVERSION = conTema('inversion', [
  // Qué es invertir.
  {
    id: 'invertir-que-es',
    preguntas: ['¿Qué es invertir?', '¿Cómo invierto en bolsa?', '¿Cómo empiezo a invertir?', '¿Por qué debería invertir?', '¿Merece la pena invertir?', 'Invertir para principiantes', 'No sé nada de inversión', 'Quiero empezar a invertir'],
    claves: ['invertir', 'principiante', 'empezar invertir'],
    respuesta: 'Invertir es poner tu dinero en algo (empresas, deuda, inmuebles...) esperando que **crezca más que la inflación** con el tiempo. A cambio, asumes **riesgo**: a corto plazo puede bajar. Antes de invertir, ten tu **colchón de emergencia** y no inviertas dinero que vayas a necesitar en los próximos 3–5 años. Para empezar, lo más sencillo y barato suele ser un **fondo indexado** global con aportaciones mensuales.',
    relacionadas: ['fondo-indexado', 'riesgo-rentabilidad', 'fondo-emergencia'],
  },
  // Cuánto invertir.
  {
    id: 'cuanto-invertir',
    preguntas: ['¿Cuánto dinero necesito para invertir?', '¿Cuánto debería invertir al mes?', '¿Con cuánto empiezo a invertir?', 'Invertir con poco dinero'],
    claves: ['cuanto invertir', 'poco dinero', 'minimo'],
    respuesta: 'Hoy se puede invertir **desde 1–50 €**: muchos brókers permiten fondos o ETF con aportaciones pequeñas. Una referencia es invertir **un 10–20 % de tus ingresos** una vez tengas el colchón hecho. Lo importante es la **constancia**, no la cantidad inicial. Tu reparto ya fija cuánto destinar a inversión cada mes.',
    relacionadas: ['aportaciones-periodicas', 'objetivo-ahorro', 'reparto-que-es'],
  },
  // Riesgo y rentabilidad.
  {
    id: 'riesgo-rentabilidad',
    preguntas: ['¿Qué relación hay entre riesgo y rentabilidad?', '¿Puedo perder dinero invirtiendo?', '¿Es arriesgado invertir?', '¿Qué es el perfil de riesgo?', 'Inversión segura con alta rentabilidad'],
    claves: ['riesgo', 'perder', 'arriesgado', 'perfil'],
    respuesta: 'A más rentabilidad esperada, **más riesgo**: no existe una inversión segura con alta rentabilidad (si te la prometen, desconfía). Sí, **puedes perder dinero**, sobre todo a corto plazo. El riesgo se reduce **diversificando** y con **tiempo**: históricamente, las bolsas mundiales han tenido años malos, pero a 15–20 años han dado rentabilidades positivas. Tu perfil depende de tu plazo y de cuánto aguantarías ver tu dinero bajar sin vender.',
    relacionadas: ['diversificar', 'volatilidad', 'estafas'],
  },
  // Diversificar.
  {
    id: 'diversificar',
    preguntas: ['¿Qué es diversificar?', '¿Por qué hay que diversificar?', 'No poner todos los huevos en la misma cesta', 'Diversificación'],
    claves: ['diversificar', 'diversificacion', 'cesta'],
    respuesta: '**Diversificar** es repartir tu dinero entre muchas inversiones distintas (empresas, países, sectores, tipos de activo) para que, si una cae, no arrastre todo. Un **fondo indexado mundial** ya te da miles de empresas de golpe. Concentrarte en pocas acciones o en una sola cripto multiplica el riesgo.',
    relacionadas: ['fondo-indexado', 'riesgo-rentabilidad'],
  },
  // Fondo indexado.
  {
    id: 'fondo-indexado',
    preguntas: ['¿Qué es un fondo indexado?', 'Fondos', 'Fondos de inversión', 'Fondos indexados', '¿Por qué se recomiendan los fondos indexados?', 'Inversión pasiva', 'Fondo que copia un índice', 'MSCI World'],
    claves: ['indexado', 'indexados', 'pasiva', 'msci', 'world'],
    respuesta: 'Un **fondo indexado** copia un índice (por ejemplo, el MSCI World, con unas 1.400 empresas de países desarrollados, o el S&P 500) en vez de intentar ganarle. Ventajas: **comisiones muy bajas** (a menudo menos del 0,3 % al año), mucha diversificación y, a largo plazo, suelen batir a la mayoría de fondos gestionados. En España, además, puedes **traspasarlos sin pagar impuestos**.',
    relacionadas: ['etf', 'comisiones', 'traspaso-fondos'],
  },
  // ETF.
  {
    id: 'etf',
    preguntas: ['¿Qué es un ETF?', 'ETF', 'Diferencia entre ETF y fondo indexado', '¿Fondo indexado o ETF?', 'Fondos cotizados'],
    claves: ['etf', 'cotizado'],
    respuesta: 'Un **ETF** es un fondo que **cotiza en bolsa** como una acción: lo compras y vendes al momento. Muchos son indexados y muy baratos. Diferencia clave en España: los **fondos indexados** se pueden traspasar de uno a otro **sin tributar**; los **ETF no** (al vender pagas IRPF por la ganancia). Para aportar cada mes a largo plazo, muchos prefieren fondos indexados por eso.',
    relacionadas: ['fondo-indexado', 'traspaso-fondos', 'irpf-ahorro'],
  },
  // Acciones.
  {
    id: 'acciones',
    preguntas: ['¿Qué es una acción?', '¿Cómo funcionan las acciones?', 'Comprar acciones', '¿Es buena idea comprar acciones sueltas?', 'Invertir en empresas'],
    claves: ['accion', 'acciones', 'empresa'],
    respuesta: 'Una **acción** es un trocito de una empresa: ganas si sube su precio o si reparte **dividendos**. Comprar acciones sueltas exige estudiar las empresas y tiene más riesgo (una sola empresa puede hundirse). Si no quieres dedicarle tiempo, un fondo indexado te da un poco de miles de empresas a la vez.',
    relacionadas: ['dividendos', 'fondo-indexado', 'diversificar'],
  },
  // Dividendos.
  {
    id: 'dividendos',
    preguntas: ['¿Qué son los dividendos?', 'Cobrar dividendos', 'Apuntar dividendos en la app'],
    claves: ['dividendo', 'dividendos'],
    respuesta: 'Los **dividendos** son la parte de los beneficios que una empresa reparte a sus accionistas. En España tributan en el IRPF del ahorro (19 % los primeros 6.000 €) y normalmente te retienen ese 19 % al cobrarlos. En la app, apúntalos como **Ingreso** (botón **+** → Ingreso) en la categoría «Intereses y dividendos».',
    relacionadas: ['dividendos-impuestos', 'ingreso-extra', 'acciones'],
  },
  // Renta fija y bonos.
  {
    id: 'renta-fija',
    preguntas: ['¿Qué es la renta fija?', '¿Qué son los bonos?', 'Diferencia entre renta fija y variable', 'Bonos del Estado', 'Renta variable'],
    claves: ['renta fija', 'bonos', 'renta variable', 'obligaciones'],
    respuesta: 'La **renta fija** es prestar dinero (a un Estado o a una empresa) a cambio de un interés: **bonos**, letras, obligaciones. Suele ser más estable y rentar menos. La **renta variable** son acciones: más rentabilidad esperada y más altibajos. Mezclar las dos según tu plazo y tu tolerancia al riesgo es la base de una cartera.',
    relacionadas: ['letras-tesoro', 'riesgo-rentabilidad'],
  },
  // Letras del Tesoro.
  {
    id: 'letras-tesoro',
    preguntas: ['¿Qué son las Letras del Tesoro?', '¿Cómo compro Letras del Tesoro?', 'Letras del Tesoro', 'Deuda del Estado español'],
    claves: ['letras', 'tesoro'],
    respuesta: 'Son **deuda del Estado español** a corto plazo (3, 6, 9 o 12 meses). Las compras más baratas que su valor (1.000 €) y al vencer te devuelven los 1.000 €: la diferencia es tu ganancia, que tributa en el IRPF del ahorro. Se pueden comprar directamente en la web del Tesoro Público o a través de tu banco. Son de muy bajo riesgo.',
    relacionadas: ['letras-impuestos', 'renta-fija', 'deposito'],
  },
  // Plan de pensiones.
  {
    id: 'plan-pensiones',
    preguntas: ['¿Qué es un plan de pensiones?', '¿Me conviene un plan de pensiones?', '¿Cuánto puedo aportar al plan de pensiones?', '¿Desgrava el plan de pensiones?', 'Plan de pensiones de empresa'],
    claves: ['plan de pensiones', 'pensiones', 'desgrava'],
    respuesta: 'Es un producto para la jubilación: lo que aportas **reduce tu base del IRPF** ese año (hasta **1.500 € al año** en planes individuales, ampliable con planes de empresa), pero el dinero queda **bloqueado** hasta la jubilación (salvo casos concretos o aportaciones con más de 10 años). Al rescatarlo, tributa como rendimiento del trabajo. Interesa sobre todo si tu tipo de IRPF hoy es alto y esperas que sea más bajo al jubilarte. Mira bien sus comisiones.',
    relacionadas: ['pensiones-impuestos', 'jubilacion', 'comisiones'],
  },
  // Comisiones.
  {
    id: 'comisiones',
    preguntas: ['¿Qué comisiones tiene un fondo?', '¿Qué es el TER?', '¿Importan las comisiones?', 'Comisiones del bróker', 'Gastos corrientes de un fondo'],
    claves: ['comision', 'comisiones', 'ter', 'gastos corrientes'],
    respuesta: 'Las comisiones parecen pequeñas pero se comen mucho a largo plazo: con un **1,5 %** al año en vez de un **0,2 %**, en 30 años puedes acabar con alrededor de un **30 % menos** de dinero. Mira los **gastos corrientes** (o TER) del fondo y las comisiones del bróker (custodia, compra-venta, cambio de divisa).',
    relacionadas: ['fondo-indexado', 'broker-elegir'],
  },
  // Elegir bróker.
  {
    id: 'broker-elegir',
    preguntas: ['¿Qué bróker uso?', '¿Dónde invierto?', '¿Cómo elijo un bróker?', 'Mejor bróker para empezar', 'Roboadvisor', '¿Qué es un roboadvisor?', '¿Dónde lo compro?', '¿Dónde compro un ETF?', '¿Dónde compro un fondo indexado?', '¿Dónde se compran las acciones?'],
    claves: ['broker', 'roboadvisor', 'donde invierto'],
    respuesta: 'No recomiendo marcas concretas, pero mira:\n• Que esté **regulado** (en España, registrado en la **CNMV** o en el supervisor de su país europeo).\n• **Comisiones** bajas de custodia y de compra.\n• Que ofrezca **fondos indexados** si quieres traspasar sin impuestos.\n• Si prefieres no decidir nada, un **roboadvisor** gestiona una cartera indexada por ti a cambio de una pequeña comisión.',
    relacionadas: ['comisiones', 'estafas', 'fondo-indexado'],
  },
  // Aportaciones periódicas.
  {
    id: 'aportaciones-periodicas',
    preguntas: ['¿Es mejor invertir todo de golpe o poco a poco?', 'Aportaciones periódicas', 'Invertir cada mes', 'Dollar cost averaging', '¿Cuándo es buen momento para invertir?'],
    claves: ['poco a poco', 'de golpe', 'cada mes', 'momento'],
    respuesta: 'Nadie sabe cuándo es «el buen momento». **Aportar una cantidad fija cada mes** (aportaciones periódicas) evita intentar adivinarlo y suaviza los altibajos: cuando baja, compras más barato. Si tienes una cantidad grande, invertir de golpe suele rendir algo más de media, pero repartirla en unos meses da más tranquilidad.',
    relacionadas: ['aportacion-mensual', 'volatilidad', 'cuanto-invertir'],
  },
  // Volatilidad y caídas.
  {
    id: 'volatilidad',
    preguntas: ['La bolsa ha caído, ¿vendo?', '¿Qué hago si mis inversiones bajan?', '¿Qué es la volatilidad?', 'Estoy perdiendo dinero en bolsa', 'Crisis en la bolsa', 'Mi fondo está en negativo'],
    claves: ['caido', 'bajan', 'volatilidad', 'crisis', 'vendo'],
    respuesta: 'Las caídas son **normales**: la bolsa baja un 10 % casi cada año y un 30 % o más de vez en cuando. Vender en pánico convierte una bajada temporal en una **pérdida real**. Si tu plazo es largo y estás diversificado, lo habitual es **no tocar nada** (o seguir aportando). Si una caída no te deja dormir, quizá tu cartera tiene más riesgo del que te encaja.',
    relacionadas: ['riesgo-rentabilidad', 'aportaciones-periodicas'],
  },
  // Criptomonedas.
  {
    id: 'criptomonedas',
    preguntas: ['¿Invierto en bitcoin?', '¿Qué son las criptomonedas?', '¿Son seguras las criptomonedas?', 'Comprar ethereum', 'Cripto'],
    claves: ['bitcoin', 'cripto', 'criptomonedas', 'ethereum'],
    respuesta: 'Las criptomonedas son **muy volátiles**: pueden subir o bajar un 50 % en meses. Si inviertes, que sea una **parte pequeña** de tu cartera y dinero que podrías perder. En España, al venderlas o cambiarlas por otra cripto, la ganancia tributa en el **IRPF del ahorro**; y si las tienes en plataformas extranjeras por más de 50.000 €, hay que informar con el **modelo 721**. Puedes ver Bitcoin y Ethereum en Inversión y mercados.',
    relacionadas: ['riesgo-rentabilidad', 'cripto-impuestos', 'estafas'],
  },
  // Oro.
  {
    id: 'oro',
    preguntas: ['¿Merece la pena invertir en oro?', 'Comprar oro', 'El oro como refugio', 'Invertir en oro'],
    claves: ['oro', 'refugio'],
    respuesta: 'El **oro** suele verse como refugio en crisis, pero no da intereses ni dividendos y su precio también sube y baja mucho. Algunos inversores tienen una pequeña parte (5–10 %) para diversificar. Puedes ver su precio en **Inversión y mercados**.',
    ir: 'inversion',
    relacionadas: ['diversificar'],
  },
  // Estafas.
  {
    id: 'estafas',
    preguntas: ['¿Cómo detecto una estafa financiera?', '¿Cómo gano dinero rápido?', 'Hacerme rico rápido', 'Ganar dinero fácil', 'Me ofrecen un 20 % garantizado', 'Chiringuito financiero', '¿Es una estafa?', 'Inversión con rentabilidad garantizada', 'Me han llamado para invertir'],
    claves: ['estafa', 'chiringuito', 'garantizado', 'fraude', 'timo', 'rapido', 'facil', 'rico'],
    respuesta: 'Señales de **estafa**: rentabilidades altas **garantizadas**, prisas («solo hoy»), te contactan ellos por teléfono o redes, te piden instalar programas de control remoto o pagar para retirar tu dinero. Antes de invertir, busca la entidad en la web de la **CNMV** (en España) y su lista de **entidades no autorizadas**. Y nunca des tus claves del banco: Auren Finance **jamás** te las pedirá.',
    relacionadas: ['broker-elegir', 'riesgo-rentabilidad'],
  },
  // Índices.
  {
    id: 'indices-bolsa',
    preguntas: ['¿Qué es el IBEX 35?', '¿Qué es el S&P 500?', '¿Qué es un índice bursátil?', '¿Qué es el Nasdaq?', 'Índices de bolsa'],
    claves: ['ibex', 'sp500', 's&p', 'nasdaq', 'indice', 'dow jones'],
    respuesta: 'Un **índice** mide cómo van un grupo de empresas: el **IBEX 35** son las 35 mayores de la bolsa española; el **S&P 500**, 500 grandes de EE. UU.; el **Nasdaq 100**, sobre todo tecnológicas; el **Euro Stoxx 50**, grandes de la zona euro; el **MSCI World**, unas 1.400 de países desarrollados. Los fondos indexados los copian. Los ves en **Inversión y mercados**.',
    ir: 'inversion',
    relacionadas: ['fondo-indexado', 'mercados-pantalla'],
  },
  // Rentabilidad esperable.
  {
    id: 'rentabilidad-esperable',
    preguntas: ['¿Qué rentabilidad puedo esperar?', '¿Cuánto da la bolsa al año?', 'Rentabilidad media de la bolsa', '¿Cuánto rinde un fondo indexado?'],
    claves: ['rentabilidad media', 'cuanto da', 'cuanto rinde'],
    respuesta: 'Históricamente, la bolsa mundial ha dado de media **en torno a un 6–8 % anual** a muy largo plazo (unos 4–5 % descontando la inflación), con años muy buenos y muy malos. **No está garantizado** y el pasado no asegura el futuro. Para la previsión de la app, un 4–6 % es una estimación prudente para una cartera de bolsa diversificada.',
    relacionadas: ['cuenta-inversion', 'riesgo-rentabilidad', 'interes-compuesto'],
  },
  // Traspaso de fondos.
  {
    id: 'traspaso-fondos',
    preguntas: ['¿Qué es el traspaso de fondos?', '¿Puedo cambiar de fondo sin pagar impuestos?', 'Traspasar un fondo de inversión', 'Ventaja fiscal de los fondos'],
    claves: ['traspaso', 'traspasar', 'diferimiento'],
    respuesta: 'En España puedes **pasar el dinero de un fondo de inversión a otro sin pagar IRPF** en ese momento: solo tributas cuando vendes de verdad y sacas el dinero. Así tu dinero sigue creciendo entero. Esta ventaja **no se aplica a los ETF ni a las acciones**.',
    relacionadas: ['etf', 'fondo-indexado', 'irpf-ahorro'],
  },
  // Rebalanceo.
  {
    id: 'rebalanceo',
    preguntas: ['¿Qué es rebalancear la cartera?', 'Rebalanceo', '¿Cada cuánto reviso mis inversiones?', 'Mantener los porcentajes de la cartera'],
    claves: ['rebalancear', 'rebalanceo', 'revisar inversiones'],
    respuesta: '**Rebalancear** es volver a los porcentajes que elegiste (por ejemplo, 80 % bolsa y 20 % renta fija) cuando los movimientos del mercado los descuadran. Basta con hacerlo **una vez al año** o cuando se desvíen mucho, preferiblemente con las aportaciones nuevas para no vender.',
    relacionadas: ['diversificar', 'renta-fija'],
  },
  // Inmuebles.
  {
    id: 'invertir-inmuebles',
    preguntas: ['¿Es buena inversión comprar un piso para alquilar?', 'Invertir en vivienda', 'Inversión inmobiliaria', 'Comprar para alquilar'],
    claves: ['inmueble', 'inmobiliaria', 'piso para alquilar'],
    respuesta: 'Puede dar ingresos estables, pero tiene costes y riesgos que a veces se olvidan: impuestos de compra (10 % o más), IBI, comunidad, seguros, reparaciones, meses sin inquilino o impagos, y poca **liquidez** (no se vende rápido). Calcula la rentabilidad **neta** tras todos los gastos y compárala con alternativas más sencillas.',
    relacionadas: ['alquilar-comprar', 'diversificar'],
  },
]);
