// =============================================================================
// CARTERA DE INVERSIÓN · LEER EL INFORME «X-RAY» DE MORNINGSTAR
// -----------------------------------------------------------------------------
// MyInvestor da un PDF («X-Ray de Cartera») con el nombre, el tipo y el PESO %
// de cada posición (no trae importes, participaciones ni ISIN). Aquí se leen
// sus líneas de texto (las columnas vienen separadas por espacios, ver
// trozosALineas en features/extractos/leerPdf.web.ts).
//
// Se usa la tabla «Posiciones de Cartera» (todas las posiciones) y, si no está,
// la de «10 mayores posiciones».
// =============================================================================

// Comparar nombres sin contar mayúsculas, acentos ni signos.
import { normalizarNombre } from './catalogo';
// Tipos de posición.
import type { TipoPosicion } from './tipos';

// Una posición leída del informe.
export interface PosicionInforme {
  nombre: string; // Nombre tal como lo escribe Morningstar.
  tipo: TipoPosicion; // Tipo de la columna «Tipo».
  peso: number; // Peso en la cartera, en %.
  fechaCartera: string | null; // Fecha de la cartera del fondo (AAAA-MM-DD).
  gastos: number | null; // Gastos corrientes, en %.
}

// El informe leído.
export interface InformeCartera {
  fecha: string | null; // Fecha del informe (AAAA-MM-DD).
  posiciones: PosicionInforme[]; // Sus posiciones.
  sumaPesos: number; // Suma de los pesos (cerca de 100 si se ha leído todo).
}

// Tres primeras letras de cada mes (en español y en inglés) → número de mes.
const MESES: Record<string, number> = {
  ene: 1, jan: 1, feb: 2, mar: 3, abr: 4, apr: 4, may: 5, jun: 6, jul: 7, // De enero a julio.
  ago: 8, aug: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12, dec: 12, // De agosto a diciembre.
};

// Una fecha escrita como «30 nov. 2026» o «28 Dec 2026».
const FECHA = /(\d{1,2})\s+(\p{L}{3,})\.?\s+(\d{4})/u;

// Convierte «30 nov. 2026» en '2026-11-30' (null si no hay una fecha reconocible).
function leerFecha(texto: string): string | null {
  // Buscamos día, mes y año.
  const partes = FECHA.exec(texto);
  // Sin fecha.
  if (!partes) return null;
  // Número del mes a partir de sus tres primeras letras.
  const mes = MESES[partes[2].slice(0, 3).toLowerCase()];
  // Mes desconocido.
  if (!mes) return null;
  // Formato AAAA-MM-DD.
  return `${partes[3]}-${String(mes).padStart(2, '0')}-${partes[1].padStart(2, '0')}`;
}

// Convierte '14,93' o '-2,45' en número (null si es un guion u otra cosa).
function leerNumero(texto: string | undefined): number | null {
  // Solo cifras con coma (o punto) decimal.
  return texto !== undefined && /^-?\d{1,3}([.,]\d+)?$/.test(texto) ? Number(texto.replace(',', '.')) : null;
}

// Tipo de la app a partir de la palabra de la columna «Tipo».
function tipoDe(palabra: string): TipoPosicion {
  // Sin acentos ni mayúsculas.
  const limpia = normalizarNombre(palabra);
  // Fondos.
  if (limpia === 'fondo' || limpia === 'fund') return 'fondo';
  // Fondos cotizados.
  if (limpia === 'etf') return 'etf';
  // Acciones.
  if (limpia === 'accion' || limpia === 'stock') return 'accion';
  // Bonos, efectivo, «Otros»...
  return 'otro';
}

// Fila de la tabla completa: nombre, tipo y, detrás del tipo, una fecha o un guion (eso distingue la
// columna «Tipo» de un nombre que contenga las palabras «Fondo» o «ETF»).
const FILA = /^(.+?)\s+(Fondo|ETF|Acción|Accion|Otros|Otro|Bono|Obligación|Efectivo|Liquidez|Fund|Stock|Bond|Cash|Other)\s+((?:\d{1,2}\s+\p{L}{3,}\.?\s+\d{4}|-(?=\s|$)).*)$/u;

// ¿Es la cabecera de la tabla de posiciones?
const esCabecera = (linea: string): boolean => /^Nombre\b.*\bTipo\b.*Peso/i.test(linea);
// ¿Es el pie de página con el que acaba la tabla en cada hoja?
const esPie = (linea: string): boolean => linea.startsWith('©') || /^Informe a\b/i.test(linea);

// Lee una fila de la tabla completa (null si la línea no lo es).
function leerFila(linea: string): PosicionInforme | null {
  // Nombre, tipo y el resto.
  const partes = FILA.exec(linea);
  // No es una fila.
  if (!partes) return null;
  // Columnas de detrás del tipo.
  const columnas = partes[3].trim().split(/\s+/);
  // El peso es la última columna.
  const peso = leerNumero(columnas[columnas.length - 1]);
  // Sin peso positivo no sirve.
  if (peso === null || peso <= 0) return null;
  // Posición leída.
  return {
    nombre: partes[1].trim(), // Nombre.
    tipo: tipoDe(partes[2]), // Tipo.
    peso, // Peso.
    fechaCartera: partes[3].startsWith('-') ? null : leerFecha(partes[3]), // Fecha de la cartera.
    gastos: columnas.length > 1 ? leerNumero(columnas[columnas.length - 2]) : null, // Gastos: la penúltima.
  };
}

// Posiciones de la tabla «Posiciones de Cartera» (puede ocupar varias páginas).
function leerTablaCompleta(lineas: string[]): PosicionInforme[] {
  // Resultado.
  const posiciones: PosicionInforme[] = [];
  // ¿Estamos dentro de la tabla?
  let dentro = false;
  // Línea a línea.
  for (const linea of lineas) {
    // La cabecera abre la tabla (se repite en cada página).
    if (esCabecera(linea)) dentro = true;
    // El pie de página la cierra.
    else if (esPie(linea)) dentro = false;
    // Dentro, cada fila es una posición (las líneas que no lo son se saltan).
    else if (dentro) {
      // Intentamos leerla.
      const fila = leerFila(linea);
      // Si lo es, se añade.
      if (fila) posiciones.push(fila);
    }
  }
  // Devolvemos las posiciones.
  return posiciones;
}

// Respaldo: la tabla «10 mayores posiciones» («1 Nombre  22,40  -  …»), con otra tabla pegada a la
// derecha (se ignora) y a veces el número solo en una línea y el nombre en la siguiente.
function leerMayores(lineas: string[]): PosicionInforme[] {
  // Dónde empieza la tabla.
  const inicio = lineas.findIndex((linea) => /10 mayores posiciones/i.test(linea));
  // No está.
  if (inicio === -1) return [];
  // Resultado.
  const posiciones: PosicionInforme[] = [];
  // Número de fila que toca (así no se cuela un texto cualquiera que empiece por una cifra).
  let toca = 1;
  // ¿La línea anterior era solo el número?
  let numeroSuelto = false;
  // Recorremos lo que hay debajo del título, como mucho hasta la décima fila.
  for (const linea of lineas.slice(inicio + 1)) {
    // Ya están las diez, o se acabó la página.
    if (toca > 10 || linea.startsWith('©')) break;
    // Número solo en su línea.
    if (linea === String(toca)) {
      // El nombre vendrá en la siguiente.
      numeroSuelto = true;
      // Siguiente línea.
      continue;
    }
    // Con número delante, o sin él si venía en la línea anterior; el peso es el primer número con decimales.
    const partes = numeroSuelto ? /^()(.+?)\s+(\d{1,3},\d{2})(?=\s|$)/.exec(linea) : /^(\d{1,2})\s+(.+?)\s+(\d{1,3},\d{2})(?=\s|$)/.exec(linea);
    // No es una fila (o no es el número que toca).
    if (!partes || (!numeroSuelto && Number(partes[1]) !== toca)) continue;
    // Posición: aquí no se conoce el tipo.
    posiciones.push({ nombre: partes[2].trim(), tipo: 'otro', peso: leerNumero(partes[3]) as number, fechaCartera: null, gastos: null });
    // Siguiente número.
    toca++;
    // Ya usado.
    numeroSuelto = false;
  }
  // Devolvemos las posiciones.
  return posiciones;
}

// Junta las filas repetidas (mismo nombre y tipo) sumando sus pesos.
function unirRepetidas(posiciones: PosicionInforme[]): PosicionInforme[] {
  // Por nombre y tipo.
  const juntas = new Map<string, PosicionInforme>();
  // Recorremos las filas.
  for (const posicion of posiciones) {
    // Clave de comparación.
    const clave = `${normalizarNombre(posicion.nombre)}|${posicion.tipo}`;
    // La que ya estuviera.
    const anterior = juntas.get(clave);
    // Se suma el peso o se añade.
    juntas.set(clave, anterior ? { ...anterior, peso: Math.round((anterior.peso + posicion.peso) * 100) / 100 } : posicion);
  }
  // En su orden de aparición.
  return [...juntas.values()];
}

// ¿Es un informe de cartera de Morningstar?
export function esInformeCartera(lineas: string[]): boolean {
  // Tiene que nombrar a Morningstar y traer alguna de las dos tablas.
  return lineas.some((l) => /morningstar/i.test(l)) && lineas.some((l) => /posiciones de cartera|10 mayores posiciones/i.test(l));
}

// Lee el informe. Devuelve null si el PDF no es un informe de cartera o no se entiende ninguna posición.
export function leerInformeCartera(lineas: string[]): InformeCartera | null {
  // Otro documento.
  if (!esInformeCartera(lineas)) return null;
  // Primero la tabla completa.
  const completas = leerTablaCompleta(lineas);
  // Si no está, las 10 mayores.
  const posiciones = unirRepetidas(completas.length > 0 ? completas : leerMayores(lineas));
  // Nada legible.
  if (posiciones.length === 0) return null;
  // Línea con la fecha del informe.
  const conFecha = lineas.find((l) => /Informe a\s+\d/i.test(l));
  // Informe leído.
  return {
    fecha: conFecha ? leerFecha(conFecha) : null, // Fecha.
    posiciones, // Posiciones.
    sumaPesos: Math.round(posiciones.reduce((suma, p) => suma + p.peso, 0) * 100) / 100, // Suma de pesos.
  };
}
