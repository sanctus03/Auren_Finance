// =============================================================================
// PRECIOS · DE DÓNDE SALEN
// -----------------------------------------------------------------------------
// Lee precios de páginas públicas y gratuitas (no son APIs oficiales):
//   - quefondos: valor liquidativo de los fondos con ISIN.
//   - Yahoo Finance: acciones, ETF, cripto, búsqueda y respaldo de los fondos.
//   - Finect: último respaldo de los fondos (clases nuevas que las otras no tienen).
//   - BCE: tipos de cambio del día.
// Seguridad: los hosts son fijos (nunca se monta una dirección con un host que
// venga de fuera), las claves se validan y se codifican, y no se registra qué
// valores pide nadie: solo «fuente X falló con código N».
// No depende de Deno: el "fetch" se inyecta para poder probarlo.
// =============================================================================

// Lo que comparte con la app: cómo son las claves y los tipos (Deno exige la extensión .ts).
import { esIsin, esSimbolo, tieneFormaIsin, type TipoPosicion } from './contrato.ts';

// Hosts permitidos (los únicos a los que se hace una petición).
const HOST_QUEFONDOS = 'www.quefondos.com'; // Fichas de fondos.
const HOST_YAHOO = 'query1.finance.yahoo.com'; // Yahoo Finance.
const HOST_YAHOO_RESPALDO = 'query2.finance.yahoo.com'; // Segundo servidor de Yahoo.
const HOST_FINECT = 'www.finect.com'; // Fichas de fondos (respaldo).
const HOST_BCE = 'www.ecb.europa.eu'; // Banco Central Europeo.
// Lista para comprobar a dónde ha llevado una redirección.
const HOSTS_PERMITIDOS = new Set([HOST_QUEFONDOS, HOST_YAHOO, HOST_YAHOO_RESPALDO, HOST_FINECT, HOST_BCE]);

// Límites.
const ESPERA_MAXIMA = 8000; // Milisegundos por petición.
const PETICIONES_A_LA_VEZ = 5; // Peticiones simultáneas como mucho.
const VIDA_PRECIO = 15 * 60 * 1000; // Un precio se guarda 15 minutos.
const VIDA_CAMBIO = 6 * 60 * 60 * 1000; // Los tipos de cambio, 6 horas.
const TAMANO_MAXIMO = 3_000_000; // Bytes de respuesta como mucho.
const ENTRADAS_MAXIMAS = 2000; // Precios guardados en memoria como mucho.
const DIAS_VIEJO = 10; // Un precio de fondo con más días que estos se contrasta con la siguiente fuente.
const UN_DIA = 24 * 60 * 60 * 1000; // Milisegundos de un día.
// Cómo se presenta la función: un programa que consulta precios, sin fingir ser un navegador ni dar datos de nadie.
const AGENTE = 'Mozilla/5.0 (compatible; ConsultaPrecios/1.0)';

// Un valor que se quiere conocer.
export interface Valor {
  clave: string; // ISIN o símbolo.
  tipo: TipoPosicion; // Qué es (un fondo con ISIN se busca primero en quefondos).
}

// Precio tal como cotiza, todavía sin convertir.
export interface Cotizacion {
  precio: number; // Por participación.
  moneda: string; // Moneda en la que cotiza.
  fecha: string; // AAAA-MM-DD.
  cambioDia: number | null; // % respecto al día anterior.
  fuente: 'quefondos' | 'yahoo' | 'finect'; // De dónde ha salido.
  nombre?: string; // Nombre (solo fichas de quefondos y Finect).
}

// Un resultado de la búsqueda.
export interface Resultado {
  nombre: string; // Nombre del valor.
  tipo: TipoPosicion; // Qué es.
  isin?: string; // ISIN, si se sabe.
  simbolo?: string; // Símbolo de Yahoo.
  mercado?: string; // Mercado en el que cotiza.
  moneda?: string; // Moneda, si se sabe.
}

// Por qué no se ha podido dar un precio.
export type Motivo = 'no-encontrado' | 'fuente';

// Fallo de una fuente.
export class FalloFuente extends Error {
  motivo: Motivo; // Lo que se le dice a la app.
  constructor(motivo: Motivo, detalle: string) { // Al crearlo.
    super(detalle); // Detalle técnico (sin datos del usuario).
    this.motivo = motivo; // Guardamos el motivo.
  }
}

// ¿Parece un ISIN pero con el dígito de control mal?
function isinErroneo(texto: string): boolean {
  return tieneFormaIsin(texto) && !esIsin(texto); // Forma correcta, control incorrecto.
}

// ----------------------------------------------------------------------------- Lectura de páginas

// Entidades HTML con nombre que aparecen en textos en español.
const ENTIDADES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', euro: '€', // Símbolos.
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', uuml: 'ü', // Minúsculas.
  Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ', Uuml: 'Ü', // Mayúsculas.
};

// Cambia las entidades HTML por su carácter.
function descifrarEntidades(texto: string): string {
  return texto.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (todo, nombre: string) => { // Cada entidad encontrada.
    // Entidad con nombre.
    if (nombre[0] !== '#') return ENTIDADES[nombre] ?? todo;
    // Entidad numérica, decimal o hexadecimal.
    const codigo = nombre[1].toLowerCase() === 'x' ? parseInt(nombre.slice(2), 16) : Number(nombre.slice(1));
    // Solo códigos válidos.
    return Number.isInteger(codigo) && codigo <= 0x10ffff ? String.fromCodePoint(codigo) : todo;
  });
}

// Se queda con el texto visible de una página.
export function textoVisible(html: string): string {
  // Fuera guiones, estilos, comentarios y etiquetas.
  const sinEtiquetas = html.replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]*>/g, ' ');
  // Entidades y espacios seguidos (incluido el espacio duro).
  return descifrarEntidades(sinEtiquetas).replace(/\s+/g, ' ').trim();
}

// Convierte «1.234,56» en 1234.56.
function numeroEspanol(texto: string): number {
  return Number(texto.replace(/\./g, '').replace(',', '.')); // Sin puntos de millar y con punto decimal.
}

// Nombre del fondo: el primer encabezado que no sea un título de sección.
function nombreDeFicha(html: string): string | undefined {
  // Recorremos los encabezados en orden.
  for (const encabezado of html.matchAll(/<h([1-4])\b[^>]*>([\s\S]*?)<\/h\1\s*>/gi)) {
    const texto = textoVisible(encabezado[2]); // Su texto.
    // Los títulos de las secciones no son el nombre.
    if (texto.length >= 4 && !/^(caracter[íi]sticas|pol[íi]tica|[úu]ltima|rentabilidad|datos|comisiones|fondos?$|quefondos|ficha)/i.test(texto)) return texto.slice(0, 120);
  }
  // No se ha reconocido.
  return undefined;
}

// Lee la ficha de un fondo. Lanza FalloFuente si no es la pedida o no se entiende.
export function leerFicha(html: string, isin: string): Cotizacion {
  const texto = textoVisible(html); // Texto de la página.
  // El ISIN de la página tiene que ser el pedido.
  const encontrado = /ISIN\s*:\s*([A-Z]{2}[A-Z0-9]{9}[0-9])/.exec(texto);
  if (encontrado?.[1] !== isin) throw new FalloFuente('no-encontrado', 'la página no es de ese ISIN'); // Es de otro valor.
  // Arriba hay otras fechas y porcentajes: se ancla en «Última valoración».
  const valor = /[úu]ltima\s+valoraci[óo]n[\s\S]{0,200}?valor\s+liquidativo\s*:?\s*([\d.]+(?:,\d+)?)\s*([A-Z]{3})/i.exec(texto);
  if (!valor) throw new FalloFuente('fuente', 'no se reconoce la página'); // La página ha cambiado.
  // La fecha y el cambio del día van justo después.
  const resto = texto.slice(valor.index + valor[0].length, valor.index + valor[0].length + 250);
  const fecha = /fecha\s*:\s*(\d{2})\/(\d{2})\/(\d{4})/i.exec(resto); // Día, mes y año.
  const cambio = /\b1\s*d[íi]a\s*:\s*([+-]?\d+(?:,\d+)?)\s*%/i.exec(resto); // Porcentaje con signo.
  const precio = numeroEspanol(valor[1]); // Precio como número.
  // Sin fecha o sin precio válido no vale.
  if (!fecha || !(precio > 0)) throw new FalloFuente('fuente', 'no se reconoce la página');
  return { // La cotización.
    precio, // Valor liquidativo.
    moneda: valor[2].toUpperCase(), // Su moneda.
    fecha: `${fecha[3]}-${fecha[2]}-${fecha[1]}`, // AAAA-MM-DD.
    cambioDia: cambio ? numeroEspanol(cambio[1]) : null, // Puede faltar.
    fuente: 'quefondos', // Origen.
    nombre: nombreDeFicha(html), // Para la búsqueda.
  };
}

// Símbolos de moneda que escribe Finect (las demás van con su código de 3 letras).
const SIMBOLOS_MONEDA: Record<string, string> = { '€': 'EUR', $: 'USD', '£': 'GBP' };

// Precio con todos sus decimales en los datos para buscadores (JSON-LD) de la ficha de Finect.
function precioCompleto(html: string, isin: string): { precio: number; moneda: string } | undefined {
  // Cada bloque de datos incrustado.
  for (const [, bloque] of html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script\s*>/gi)) {
    let datos: any; // Lo que traiga.
    try {
      datos = JSON.parse(bloque); // Tiene que ser JSON.
    } catch {
      continue; // Si no lo es, al siguiente.
    }
    // Solo el bloque del fondo pedido: su nombre empieza por el ISIN.
    if (typeof datos?.name !== 'string' || !datos.name.startsWith(`${isin} `)) continue;
    const precio = Number(datos.offers?.price); // Viene como texto, con punto decimal.
    const moneda = datos.offers?.priceCurrency; // Código de la moneda.
    if (precio > 0 && typeof moneda === 'string') return { precio, moneda }; // Encontrado.
  }
  return undefined; // La ficha no lo trae.
}

// Lee la ficha de un fondo en Finect. Lanza FalloFuente si no es la pedida o no se entiende.
export function leerFinect(html: string, isin: string): Cotizacion {
  // La dirección oficial de la página (etiqueta «canonical») dice de qué ISIN es.
  const enlace = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]).find((l) => /rel=["']canonical["']/i.test(l));
  const pagina = /href=["']https:\/\/www\.finect\.com\/fondos-inversion\/([A-Z0-9]{12})(?![A-Z0-9])/.exec(enlace ?? '')?.[1];
  if (!pagina) throw new FalloFuente('fuente', 'no se reconoce la página'); // La página ha cambiado.
  if (pagina !== isin) throw new FalloFuente('no-encontrado', 'la página no es de ese ISIN'); // Es de otro valor.
  // Texto visible: «12,70 € Datos a 23/12/2026».
  const valor = /(\d{1,3}(?:\.\d{3})*|\d+),(\d+)\s*(€|\$|£|\b[A-Z]{3}\b)\s*Datos a (\d{2})\/(\d{2})\/(\d{4})/.exec(textoVisible(html));
  if (!valor) throw new FalloFuente('fuente', 'no se reconoce la página'); // No está el precio.
  const [, enteros, decimales, simbolo, dia, mes, anio] = valor; // Sus partes.
  const visible = numeroEspanol(`${enteros},${decimales}`); // El precio que se ve (con 2 decimales).
  const moneda = SIMBOLOS_MONEDA[simbolo] ?? simbolo; // Código de moneda.
  if (!(visible > 0)) throw new FalloFuente('fuente', 'no se reconoce la página'); // Un cero no vale.
  const completo = precioCompleto(html, isin); // El de todos los decimales, si está.
  // Solo se usa si redondeado es el que se ve y la moneda es la misma.
  const coincide = completo !== undefined && completo.moneda === moneda && Math.abs(completo.precio - visible) <= 0.5 * 10 ** -decimales.length + 1e-9;
  const titulo = /<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/i.exec(html); // Nombre del fondo.
  return { // La cotización.
    precio: coincide ? completo.precio : visible, // Con más decimales si es de fiar.
    moneda, // Su moneda.
    fecha: `${anio}-${mes}-${dia}`, // AAAA-MM-DD.
    cambioDia: null, // La ficha no lo enseña junto al precio.
    fuente: 'finect', // Origen.
    nombre: titulo ? textoVisible(titulo[1]).slice(0, 120) || undefined : undefined, // Para la búsqueda.
  };
}

// Monedas que cotizan en céntimos: su moneda principal.
const EN_CENTIMOS: Record<string, string> = { GBp: 'GBP', GBX: 'GBP', ZAc: 'ZAR', ILA: 'ILS' };

// Fecha AAAA-MM-DD de un instante de Yahoo en la hora de su mercado.
function fechaDe(segundos: number, desfase: number): string {
  return new Date((segundos + desfase) * 1000).toISOString().slice(0, 10); // Día en ese huso.
}

// Lee la respuesta del gráfico de Yahoo.
export function leerGrafico(json: any): Cotizacion {
  const resultado = json?.chart?.result?.[0]; // Primer (y único) resultado.
  const meta = resultado?.meta; // Datos generales.
  // Comprobamos lo imprescindible.
  if (!meta || !(Number.isFinite(meta.regularMarketPrice) && meta.regularMarketPrice > 0) || typeof meta.currency !== 'string' || !Number.isFinite(meta.regularMarketTime)) {
    throw new FalloFuente('fuente', 'no se reconoce la respuesta'); // Falta algo imprescindible.
  }
  const desfase = Number.isFinite(meta.gmtoffset) ? meta.gmtoffset : 0; // Hora del mercado.
  const fecha = fechaDe(meta.regularMarketTime, desfase); // Día del precio.
  const momentos: unknown[] = Array.isArray(resultado.timestamp) ? resultado.timestamp : []; // Días del periodo.
  const cierres: unknown[] = resultado.indicators?.quote?.[0]?.close ?? []; // Sus cierres (puede haber huecos).
  // Último cierre no nulo de un día anterior al del precio.
  let anterior: number | null = null;
  momentos.forEach((momento, i) => { // Cada día.
    const cierre = cierres[i]; // Cierre de ese día.
    if (typeof momento === 'number' && typeof cierre === 'number' && cierre > 0 && fechaDe(momento, desfase) < fecha) anterior = cierre; // Cierre válido y anterior.
  });
  const cambioDia = anterior === null ? null : Math.round((meta.regularMarketPrice / anterior - 1) * 10000) / 100; // En %.
  const principal = EN_CENTIMOS[meta.currency]; // ¿Cotiza en céntimos?
  const moneda = principal ?? meta.currency.toUpperCase(); // Moneda principal.
  if (!/^[A-Z]{3}$/.test(moneda)) throw new FalloFuente('fuente', 'moneda no reconocida'); // Código raro.
  return { precio: principal ? meta.regularMarketPrice / 100 : meta.regularMarketPrice, moneda, fecha, cambioDia, fuente: 'yahoo' }; // Listo.
}

// Clases de Yahoo que se entienden.
const CLASES: Record<string, TipoPosicion> = { EQUITY: 'accion', ETF: 'etf', MUTUALFUND: 'fondo', CRYPTOCURRENCY: 'cripto' };

// Lee la respuesta de la búsqueda de Yahoo.
export function leerBusqueda(json: any): Resultado[] {
  if (!Array.isArray(json?.quotes)) throw new FalloFuente('fuente', 'no se reconoce la respuesta'); // Respuesta sin lista.
  const resultados: Resultado[] = []; // Los que valen.
  for (const q of json.quotes) { // Uno a uno.
    const tipo = CLASES[q?.quoteType]; // Clase conocida.
    const nombre = q?.longname || q?.shortname; // Nombre largo si lo hay.
    // Se ignoran las demás clases, los sin nombre y los símbolos raros.
    if (!tipo || typeof nombre !== 'string' || typeof q.symbol !== 'string' || !esSimbolo(q.symbol)) continue;
    const mercado = typeof q.exchDisp === 'string' ? q.exchDisp.slice(0, 60) : undefined; // Mercado.
    resultados.push({ nombre: nombre.slice(0, 120), tipo, simbolo: q.symbol, ...(mercado ? { mercado } : {}) }); // Entra en la lista.
  }
  return resultados; // Los válidos.
}

// Lee los tipos de cambio del BCE (cuántas unidades de cada moneda vale 1 euro).
export function leerCambios(xml: string): Record<string, number> {
  const tipos: Record<string, number> = { EUR: 1 }; // La base.
  for (const [, moneda, tipo] of xml.matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([0-9.]+)['"]/g)) { // Cada moneda del fichero.
    if (Number(tipo) > 0) tipos[moneda] = Number(tipo); // Solo positivos.
  }
  if (Object.keys(tipos).length === 1) throw new FalloFuente('fuente', 'no se reconoce la respuesta'); // No había ninguna.
  return tipos; // Todos los tipos.
}

// Decodifica los bytes según lo que diga la cabecera o la propia página.
export function decodificar(bytes: Uint8Array, contentType: string): string {
  // Principio del documento, byte a byte, para leer su <meta charset>.
  const principio = String.fromCharCode(...bytes.subarray(0, 2048));
  const declarado = /charset\s*=\s*["']?([\w-]+)/i.exec(contentType)?.[1] ?? /(?:charset|encoding)\s*=\s*["']?([\w-]+)/i.exec(principio)?.[1]; // Lo que diga la cabecera y, si no, la página.
  // Latin-1 y parientes: cada byte es su carácter.
  if (declarado && /^(iso-?8859-1|iso-8859-15|windows-1252|latin-?1)$/i.test(declarado)) {
    let texto = ''; // Resultado.
    for (let i = 0; i < bytes.length; i += 8192) texto += String.fromCharCode(...bytes.subarray(i, i + 8192)); // Por trozos.
    return texto; // Texto completo.
  }
  // En cualquier otro caso, UTF-8.
  return new TextDecoder('utf-8').decode(bytes);
}

// ----------------------------------------------------------------------------- Peticiones

// Lo que se le inyecta a las fuentes.
export interface OpcionesFuentes {
  fetch: typeof fetch; // Red (falsa en las pruebas).
  ahora?: () => number; // Reloj.
  registrar?: (mensaje: string) => void; // Log.
}

// Crea las fuentes, con su propia caché y su propio turno de peticiones.
export function crearFuentes({ fetch: red, ahora = Date.now, registrar = (m) => console.error(m) }: OpcionesFuentes) {
  let ocupadas = 0; // Peticiones en curso.
  const cola: (() => void)[] = []; // Las que esperan turno.

  // Espera hueco para pedir.
  async function turno(): Promise<void> {
    if (ocupadas < PETICIONES_A_LA_VEZ) ocupadas++; // Hay hueco.
    else await new Promise<void>((seguir) => cola.push(seguir)); // A la cola: quien sale cede su hueco.
  }
  // Deja el hueco.
  function soltar(): void {
    const siguiente = cola.shift(); // ¿Hay alguien esperando?
    if (siguiente) siguiente(); // Le pasamos el hueco.
    else ocupadas--; // Queda libre.
  }

  // Apunta el fallo (solo fuente y código) y lo devuelve.
  function fallo(nombre: string, codigo: string | number, motivo: Motivo = 'fuente'): FalloFuente {
    registrar(`fuente ${nombre} falló con código ${codigo}`); // Solo fuente y código.
    return new FalloFuente(motivo, typeof codigo === 'number' ? `HTTP ${codigo}` : codigo); // El error para quien llama.
  }

  // Pide una dirección de un host fijo y devuelve su texto.
  async function pedir(nombre: string, host: string, ruta: string): Promise<string> {
    await turno(); // Como mucho 5 a la vez.
    const control = new AbortController(); // Para cortar.
    let reloj: ReturnType<typeof setTimeout> | undefined; // Temporizador.
    // Salta a los 8 segundos, aunque la petición no atienda a la señal.
    const limite = new Promise<never>((_, rechazar) => {
      reloj = setTimeout(() => { // Pasado el tiempo...
        control.abort(); // Cortamos la conexión.
        rechazar(fallo(nombre, 'tiempo agotado')); // ...se rechaza.
      }, ESPERA_MAXIMA); // Ocho segundos.
    });
    // La petición completa, incluida la lectura del cuerpo.
    const peticion = async (): Promise<string> => {
      const url = `https://${host}${ruta}`; // Host siempre de la lista fija.
      const respuesta = await red(url, { redirect: 'follow', signal: control.signal, headers: { 'User-Agent': AGENTE, Accept: '*/*' } }); // Se pide sin datos de nadie.
      const final = new URL(respuesta.url || url); // Dónde ha terminado.
      if (final.protocol !== 'https:' || !HOSTS_PERMITIDOS.has(final.host)) throw fallo(nombre, 'destino no permitido'); // No se admite otro destino.
      if (respuesta.status === 404) throw fallo(nombre, 404, 'no-encontrado'); // No existe.
      if (!respuesta.ok) throw fallo(nombre, respuesta.status); // 429, 500...
      const bytes = new Uint8Array(await respuesta.arrayBuffer()); // Cuerpo.
      if (bytes.length > TAMANO_MAXIMO) throw fallo(nombre, 'respuesta demasiado grande'); // Demasiado grande.
      return decodificar(bytes, respuesta.headers.get('content-type') ?? ''); // Texto en su codificación.
    };
    try {
      return await Promise.race([peticion(), limite]); // Lo que llegue antes.
    } catch (error) { // Algo ha fallado.
      if (error instanceof FalloFuente) throw error; // Ya apuntado.
      throw fallo(nombre, 'red'); // Sin conexión (no se copia el mensaje: podría llevar la dirección).
    } finally {
      clearTimeout(reloj); // Fuera el temporizador.
      soltar(); // Hueco libre.
    }
  }

  // Lee un JSON.
  function comoJson(texto: string): any {
    try {
      return JSON.parse(texto); // JSON correcto.
    } catch {
      throw new FalloFuente('fuente', 'no se reconoce la respuesta'); // No lo era.
    }
  }

  // Yahoo con respaldo en el segundo servidor (un 404 no se repite).
  async function pedirYahoo(ruta: string): Promise<any> {
    try {
      return comoJson(await pedir('yahoo', HOST_YAHOO, ruta)); // Primer servidor.
    } catch (error) { // Ha fallado.
      if (error instanceof FalloFuente && error.motivo === 'no-encontrado') throw error; // No existe: no se insiste.
      return comoJson(await pedir('yahoo', HOST_YAHOO_RESPALDO, ruta)); // Segundo servidor.
    }
  }

  // Ficha de quefondos (sin caché).
  async function ficha(isin: string): Promise<Cotizacion> {
    return leerFicha(await pedir('quefondos', HOST_QUEFONDOS, `/m/es/fondos/ficha/index.html?isin=${encodeURIComponent(isin)}`), isin); // Se pide y se lee.
  }
  // Ficha de Finect (sin caché). Con solo el ISIN, Finect redirige a la dirección con el nombre.
  async function finect(isin: string): Promise<Cotizacion> {
    return leerFinect(await pedir('finect', HOST_FINECT, `/fondos-inversion/${encodeURIComponent(isin)}`), isin); // Se pide y se lee.
  }
  // Gráfico de un símbolo (sin caché).
  async function grafico(simbolo: string): Promise<Cotizacion> {
    return leerGrafico(await pedirYahoo(`/v8/finance/chart/${encodeURIComponent(simbolo)}?range=5d&interval=1d`)); // Se pide y se lee.
  }
  // Búsqueda de Yahoo (sin caché).
  async function busqueda(texto: string, cuantos = 6): Promise<Resultado[]> {
    return leerBusqueda(await pedirYahoo(`/v1/finance/search?q=${encodeURIComponent(texto)}&quotesCount=${cuantos}&newsCount=0`)); // Se pide y se lee.
  }

  // Precio de un ISIN a través de Yahoo: primero su símbolo y luego el gráfico.
  async function porIsin(isin: string): Promise<Cotizacion> {
    const [primero] = await busqueda(isin); // El primer resultado.
    if (!primero?.simbolo) throw new FalloFuente('no-encontrado', 'sin resultados'); // No lo conoce.
    return grafico(primero.simbolo); // Su precio.
  }

  // Precio de un fondo: quefondos, luego Yahoo y luego Finect.
  async function fondo(isin: string): Promise<Cotizacion> {
    let mejor: Cotizacion | undefined; // El más reciente de los obtenidos.
    const errores: unknown[] = []; // Lo que ha fallado.
    for (const fuente of [ficha, porIsin, finect]) { // En este orden, una a una.
      try {
        const c = await fuente(isin); // Se prueba.
        if (!mejor || c.fecha > mejor.fecha) mejor = c; // Nos quedamos con el más reciente (a igualdad, el primero).
        // Si no es viejo, no se pregunta a nadie más.
        if (Math.floor(ahora() / UN_DIA) - Date.parse(mejor.fecha) / UN_DIA <= DIAS_VIEJO) break;
      } catch (error) { // Esta no lo tiene o está caída.
        errores.push(error); // Se apunta y se sigue.
      }
    }
    if (mejor) return mejor; // Aunque sea viejo, es el mejor que hay.
    // Si alguna estaba caída, no se puede decir que no exista.
    const caida = errores.some((e) => !(e instanceof FalloFuente) || e.motivo === 'fuente');
    throw new FalloFuente(caida ? 'fuente' : 'no-encontrado', 'sin precio'); // El motivo que corresponde.
  }

  // Busca el precio de un valor ya validado.
  async function resolver({ clave, tipo }: Valor): Promise<Cotizacion> {
    if (isinErroneo(clave)) throw new FalloFuente('no-encontrado', 'ISIN mal escrito'); // Ni se pregunta.
    if (!esIsin(clave)) return grafico(clave); // Símbolo.
    if (tipo !== 'fondo') return porIsin(clave); // Acción o ETF dado por su ISIN.
    return fondo(clave); // Fondo: con sus respaldos.
  }

  const guardados = new Map<string, { hasta: number; valor: Promise<Cotizacion> }>(); // Caché de precios.

  // Precio de un valor, con caché de 15 minutos.
  function cotizar(valor: Valor): Promise<Cotizacion> {
    const llave = `${valor.tipo === 'fondo' ? 'f' : 'm'}:${valor.clave}`; // Los fondos siguen otro camino.
    const previo = guardados.get(llave); // Lo que ya se sabe.
    if (previo && previo.hasta > ahora()) return previo.valor; // Aún vale.
    guardados.delete(llave); // Uno caducado pasa al final al renovarse.
    if (guardados.size >= ENTRADAS_MAXIMAS) guardados.delete(guardados.keys().next().value as string); // Tope de memoria: fuera el más antiguo.
    const nuevo = resolver(valor); // Se busca.
    guardados.set(llave, { hasta: ahora() + VIDA_PRECIO, valor: nuevo }); // Se guarda la promesa (así no se pide dos veces).
    // Una fuente caída no se guarda: se volverá a intentar.
    nuevo.catch((error) => {
      if (!(error instanceof FalloFuente) || error.motivo === 'fuente') guardados.delete(llave); // Solo fuentes caídas.
    });
    return nuevo; // La promesa.
  }

  // Tipos de cambio sin caché.
  async function cambiosFrescos(): Promise<Record<string, number>> {
    return leerCambios(await pedir('bce', HOST_BCE, '/stats/eurofxref/eurofxref-daily.xml')); // El fichero del día.
  }
  let cambiosGuardados: { hasta: number; valor: Promise<Record<string, number>> } | null = null; // Caché del BCE.
  // Tipos de cambio, con caché de 6 horas.
  function cambios(): Promise<Record<string, number>> {
    if (cambiosGuardados && cambiosGuardados.hasta > ahora()) return cambiosGuardados.valor; // Aún vale.
    const nuevo = cambiosFrescos(); // Se pide.
    cambiosGuardados = { hasta: ahora() + VIDA_CAMBIO, valor: nuevo }; // Se guarda.
    nuevo.catch(() => (cambiosGuardados = null)); // Un fallo no se guarda.
    return nuevo; // La promesa.
  }

  // Convierte un importe de una moneda a otra pasando por el euro.
  async function convertir(importe: number, de: string, a: string): Promise<number> {
    if (de === a) return importe; // Nada que convertir.
    const tipos = await cambios(); // Los de hoy.
    // Sin el tipo de alguna de las dos, mejor ningún precio que uno sin convertir.
    if (!tipos[de] || !tipos[a]) throw new FalloFuente('fuente', 'sin tipo de cambio');
    return Number(((importe / tipos[de]) * tipos[a]).toPrecision(10)); // Sin colas de decimales.
  }

  // Búsqueda para añadir un valor a mano.
  async function buscar(texto: string): Promise<Resultado[]> {
    const isin = texto.toUpperCase(); // Por si es un ISIN.
    if (!esIsin(isin)) return (await busqueda(texto, 10)).slice(0, 10); // Texto libre.
    // ISIN: se pregunta a quefondos y a Yahoo.
    const [quefondos, yahoo] = await Promise.allSettled([ficha(isin), busqueda(isin)]);
    const resultados: Resultado[] = []; // Lo que se va a devolver.
    // La ficha del fondo: la de quefondos y, si no está ni aquí ni en Yahoo, la de Finect.
    let deFicha = quefondos.status === 'fulfilled' ? quefondos.value : undefined;
    if (!deFicha && !(yahoo.status === 'fulfilled' && yahoo.value.length > 0)) deFicha = await finect(isin).catch(() => undefined);
    if (deFicha) resultados.push({ nombre: deFicha.nombre ?? isin, tipo: 'fondo', isin, moneda: deFicha.moneda }); // La ficha, primero.
    if (yahoo.status === 'fulfilled') { // Los de Yahoo.
      // Si ya hay ficha, los "fondo" de Yahoo serían el mismo repetido.
      resultados.push(...yahoo.value.filter((r) => !deFicha || r.tipo !== 'fondo').map((r) => ({ ...r, isin })));
    } else if (resultados.length === 0) throw yahoo.reason; // Nada que enseñar y una fuente caída.
    return resultados.slice(0, 10); // Como mucho 10.
  }

  // Lo que usa la función (las "frescas" son para «estado»).
  return { cotizar, convertir, buscar, ficha, finect, fondo, porIsin, grafico, busqueda, cambiosFrescos };
}

// Las fuentes ya creadas.
export type Fuentes = ReturnType<typeof crearFuentes>;
