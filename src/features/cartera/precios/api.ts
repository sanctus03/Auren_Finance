// =============================================================================
// PRECIOS DE MERCADO · PEDIRLOS A LA FUNCIÓN DEL SERVIDOR
// -----------------------------------------------------------------------------
// Llama a la función «precios» de Supabase con la sesión del usuario. Solo se
// envían ISIN o símbolos y la moneda: nunca importes ni participaciones.
// La respuesta se revisa campo a campo antes de dejarla entrar en la app.
// =============================================================================

// Monedas de la app (para el tipo).
import type { CodigoMoneda } from '@/compartido/formato';
// Cliente de Supabase con la sesión.
import { obtenerCliente } from '@/features/sincronizacion/cliente';
// Solo la web tiene cuenta.
import { SINCRONIZACION_DISPONIBLE } from '@/features/sincronizacion/disponible';

// Tipos de la cartera.
import type { PrecioMercado, TipoPosicion } from '../tipos';
// Lo que se comparte con el servidor: cómo son las claves, qué tipos hay y cuántos caben.
import { esClave, esIsin, esSimbolo, TIPOS_ADMITIDOS, VALORES_POR_PETICION } from './contrato';

// Quien pide precios necesita saber de cuántos en cuántos.
export { VALORES_POR_PETICION };

// Milisegundos que se espera una respuesta.
const ESPERA_MAXIMA = 45_000;
// Por qué no se han podido pedir.
export type MotivoErrorPrecios = 'sin-conexion' | 'sesion' | 'servidor' | 'no-disponible';

// Error propio.
export class ErrorPrecios extends Error {
  motivo: MotivoErrorPrecios; // Lo que puede explicar la pantalla.
  constructor(motivo: MotivoErrorPrecios) { // Al crearlo.
    super(motivo); // Sin más detalle.
    this.motivo = motivo; // Guardamos el motivo.
  }
}

// Un valor que se pide.
export interface ValorPedido {
  clave: string; // La de clavePrecio().
  tipo: TipoPosicion; // Clase de posición.
}

// Un valor sin precio.
export interface FalloPrecio {
  clave: string; // Cuál.
  motivo: 'no-encontrado' | 'fuente'; // No existe, o la fuente ha fallado.
}

// Un resultado de la búsqueda.
export interface ResultadoBusqueda {
  nombre: string; // Nombre del valor.
  tipo: TipoPosicion; // Qué es.
  isin?: string; // ISIN.
  simbolo?: string; // Símbolo.
  mercado?: string; // Mercado.
  moneda?: string; // Moneda.
}

// ¿Es un objeto?
function esObjeto(dato: unknown): dato is Record<string, unknown> {
  return typeof dato === 'object' && dato !== null && !Array.isArray(dato); // Objeto y no lista.
}
// ¿Es un número de verdad y mayor que cero?
function esPositivo(dato: unknown): dato is number {
  return typeof dato === 'number' && Number.isFinite(dato) && dato > 0; // Número finito y positivo.
}
// ¿Es un texto no vacío y corto?
function esTexto(dato: unknown, maximo: number): dato is string {
  return typeof dato === 'string' && dato.length > 0 && dato.length <= maximo; // Longitud razonable.
}

// Llama a la función y devuelve lo que responda (sin revisar).
async function invocar(cuerpo: Record<string, unknown>): Promise<Record<string, unknown>> {
  // En el móvil nativo no hay cuenta: ni se toca la red.
  if (!SINCRONIZACION_DISPONIBLE) throw new ErrorPrecios('no-disponible');
  let resultado: { data: unknown; error: unknown }; // Lo que responda la librería.
  try {
    resultado = await obtenerCliente().functions.invoke('precios', { body: cuerpo, timeout: ESPERA_MAXIMA }); // Se envía con la sesión.
  } catch {
    throw new ErrorPrecios('sin-conexion'); // No se ha llegado a pedir.
  }
  if (resultado.error) { // El servidor o la red se han quejado.
    const error = resultado.error as { name?: string; context?: { status?: number } }; // Error de supabase-js.
    if (error.name === 'FunctionsFetchError') throw new ErrorPrecios('sin-conexion'); // Sin red (o sin respuesta a tiempo).
    throw new ErrorPrecios(error.context?.status === 401 ? 'sesion' : 'servidor'); // 401 = volver a entrar.
  }
  if (!esObjeto(resultado.data)) throw new ErrorPrecios('servidor'); // Respuesta rara.
  return resultado.data; // Los datos sin revisar.
}

// Revisa un precio recibido (null si algo no cuadra).
function leerPrecio(dato: unknown, pedidas: Set<string>, moneda: CodigoMoneda): PrecioMercado | null {
  if (!esObjeto(dato)) return null; // Sin objeto no hay precio.
  const { clave, precio, precioOriginal, monedaOriginal, fecha, cambioDia, fuente } = dato; // Campos.
  const bien = // Todas las condiciones.
    typeof clave === 'string' && pedidas.has(clave) && // Una de las pedidas.
    esPositivo(precio) && esPositivo(precioOriginal) && // Precios de verdad.
    dato.moneda === moneda && // En la moneda pedida.
    typeof monedaOriginal === 'string' && /^[A-Z]{3}$/.test(monedaOriginal) && // Código de moneda.
    typeof fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(fecha) && // Día.
    (cambioDia === null || (typeof cambioDia === 'number' && Number.isFinite(cambioDia))) && // % o nada.
    (fuente === 'quefondos' || fuente === 'yahoo' || fuente === 'finect'); // Fuente conocida.
  // Solo se copian los campos conocidos.
  return bien ? { clave, precio, moneda, precioOriginal, monedaOriginal, fecha, cambioDia, fuente } as PrecioMercado : null;
}

// Pide los precios de como mucho 60 valores.
export async function pedirPrecios(valores: ValorPedido[], moneda: CodigoMoneda): Promise<{ precios: PrecioMercado[]; fallos: FalloPrecio[] }> {
  if (!SINCRONIZACION_DISPONIBLE) throw new ErrorPrecios('no-disponible'); // Sin cuenta, ni se intenta.
  // Una clave mal escrita haría rechazar toda la petición: no se envía.
  const validos = valores.filter((v) => esClave(v.clave));
  const fallos: FalloPrecio[] = valores.filter((v) => !esClave(v.clave)).map((v) => ({ clave: v.clave, motivo: 'no-encontrado' })); // Las que no valen quedan como fallo.
  if (validos.length === 0) return { precios: [], fallos }; // Nada que pedir.
  // Solo la clave y el tipo: nada más de la posición sale del dispositivo.
  const datos = await invocar({ accion: 'precios', moneda, valores: validos.map(({ clave, tipo }) => ({ clave, tipo })) });
  if (!Array.isArray(datos.precios) || !Array.isArray(datos.fallos)) throw new ErrorPrecios('servidor'); // Las dos listas tienen que estar.
  const pedidas = new Set(validos.map((v) => v.clave)); // Las enviadas.
  const precios = datos.precios.map((p) => leerPrecio(p, pedidas, moneda)).filter((p): p is PrecioMercado => p !== null); // Solo los precios válidos.
  const conPrecio = new Set(precios.map((p) => p.clave)); // Las resueltas.
  const noExisten = new Set(datos.fallos.filter((f) => esObjeto(f) && f.motivo === 'no-encontrado').map((f) => (f as { clave: unknown }).clave)); // Las que el servidor dice que no existen.
  // Toda clave sin precio es un fallo, lo diga el servidor o no.
  for (const clave of pedidas) if (!conPrecio.has(clave)) fallos.push({ clave, motivo: noExisten.has(clave) ? 'no-encontrado' : 'fuente' });
  return { precios, fallos }; // Precios y fallos.
}

// Busca valores por nombre, símbolo o ISIN.
export async function buscarValores(texto: string): Promise<ResultadoBusqueda[]> {
  if (!SINCRONIZACION_DISPONIBLE) throw new ErrorPrecios('no-disponible'); // Sin cuenta, ni se intenta.
  const buscado = texto.trim(); // Sin espacios sobrantes.
  if (buscado.length < 2 || buscado.length > 80) return []; // El servidor no lo admite.
  const datos = await invocar({ accion: 'buscar', texto: buscado }); // Se pregunta al servidor.
  if (!Array.isArray(datos.resultados)) throw new ErrorPrecios('servidor'); // Tiene que venir la lista.
  const buenos: ResultadoBusqueda[] = []; // Resultados aceptados.
  for (const r of datos.resultados) { // Uno a uno.
    if (!esObjeto(r) || !esTexto(r.nombre, 120) || !(TIPOS_ADMITIDOS as readonly string[]).includes(r.tipo as string)) continue; // Sin nombre o tipo, no.
    const isin = typeof r.isin === 'string' && esIsin(r.isin) ? r.isin : undefined; // ISIN bien escrito.
    const simbolo = typeof r.simbolo === 'string' && esSimbolo(r.simbolo) ? r.simbolo : undefined; // Símbolo bien escrito.
    if (!isin && !simbolo) continue; // No se podría pedir su precio.
    buenos.push({ // Se guarda solo lo conocido.
      nombre: r.nombre, // Nombre.
      tipo: r.tipo as TipoPosicion, // Clase.
      ...(isin ? { isin } : {}), // ISIN.
      ...(simbolo ? { simbolo } : {}), // Símbolo.
      ...(esTexto(r.mercado, 60) ? { mercado: r.mercado } : {}), // Mercado.
      ...(typeof r.moneda === 'string' && /^[A-Z]{3}$/.test(r.moneda) ? { moneda: r.moneda } : {}), // Moneda.
    });
    if (buenos.length === 10) break; // Como mucho 10.
  }
  return buenos; // La lista revisada.
}
