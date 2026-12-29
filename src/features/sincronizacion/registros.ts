// =============================================================================
// SINCRONIZACIÓN · DE LOS DATOS DE LA APP A REGISTROS (Y AL REVÉS)
// -----------------------------------------------------------------------------
// La app guarda listas (cuentas, movimientos...). Para sincronizar, cada
// elemento se convierte en un "registro" independiente. Aquí están esas dos
// conversiones, las referencias rotas y el cálculo de los cambios pendientes.
// Todo son funciones puras: no tocan pantalla, red ni almacenamiento.
// =============================================================================

// Tipos de la app.
import type { Cuenta } from '@/features/cuentas/tipos';
// Tipo Movimiento.
import type { Movimiento } from '@/features/movimientos/tipos';
// Tipo Recurrente.
import type { Recurrente } from '@/features/plan-mensual/tipos';
// Tipo de las inversiones.
import type { Posicion } from '@/features/cartera/tipos';
// Tipo Objetivo.
import type { Objetivo } from '@/features/objetivos/tipos';
// Tipo Categoria.
import type { Categoria } from '@/features/movimientos/categorias';
// Tipo Presupuesto.
import type { Presupuesto } from '@/features/presupuestos/tipos';
// Reparto y su valor inicial.
import { REPARTO_INICIAL, type BaseReparto, type Reparto } from '@/features/reparto/tipos';
// Tipo de las monedas.
import type { CodigoMoneda } from '@/compartido/formato';
// Tipos de la sincronización.
import type { Clave, Conflicto, Datos, DatosSincronizables, EstadoMotor, Registro, RegistroBase, TipoRegistro } from './tipos';

// Un registro tal como sale de los datos de la app (todavía sin nombre de dispositivo).
export type RegistroLocal = Omit<Registro, 'dispositivo'>;

// Un cambio de este dispositivo que falta por subir.
export interface Pendiente extends RegistroLocal {
  clave: Clave; // Clave del registro.
  version: number; // Versión con la que hay que enviarlo (la conocida + 1).
}

// Tipos que entendía la 2.0, que no los apuntaba en su estado. Esta lista no cambia nunca.
const TIPOS_DE_LA_20: readonly TipoRegistro[] = ['cuenta', 'movimiento', 'recurrente', 'objetivo', 'categoria', 'presupuesto', 'ignorada', 'ajuste', 'conflicto'];
// Tipos que esta versión de la app entiende (los demás ni se aplican ni se borran). Un tipo nuevo se añade aquí.
export const TIPOS_CONOCIDOS: readonly TipoRegistro[] = [...TIPOS_DE_LA_20, 'posicion'];

// Adapta un estado guardado por una versión que entendía menos tipos. Esa versión bajaba los
// registros nuevos y los apuntaba en la base sin aplicarlos: aquí parecerían borrados. Se olvidan
// (también del diario) y, si había alguno en la base, se vuelve a bajar todo desde el principio.
export function ponerAlDia(estado: EstadoMotor): EstadoMotor {
  // Lo que entendía quien lo guardó.
  const antes = estado.tipos ?? TIPOS_DE_LA_20;
  // Lo que se entiende ahora y antes no.
  const nuevos = TIPOS_CONOCIDOS.filter((tipo) => !antes.includes(tipo));
  // Nada nuevo: tal cual.
  if (nuevos.length === 0) return estado;
  // Quita los registros de esos tipos.
  const sin = <T extends Registro>(registros: Record<Clave, T>): Record<Clave, T> => Object.fromEntries(Object.entries(registros).filter(([, r]) => !nuevos.includes(r.tipo)));
  // La base sin ellos.
  const base = sin(estado.base);
  // ¿Había alguno?
  const habia = Object.keys(base).length < Object.keys(estado.base).length;
  // Estado al día; solo se retrocede el cursor si hace falta.
  return { ...estado, tipos: [...TIPOS_CONOCIDOS], base, enCurso: sin(estado.enCurso), ...(habia && { cursor: 0, recienEntendidos: nuevos }) };
}

// Clave única de un registro.
export function claveDe(registro: { tipo: TipoRegistro; id: string }): Clave {
  // Tipo y id separados por dos puntos.
  return `${registro.tipo}:${registro.id}`;
}

// Texto JSON con las claves ordenadas y sin "undefined": dos contenidos iguales dan el mismo texto.
export function canonico(datos: unknown): string {
  // Los valores simples (y null) se escriben como en JSON; "undefined" suelto se trata como null.
  if (datos === null || typeof datos !== 'object') return JSON.stringify(datos) ?? 'null';
  // Las listas conservan su orden.
  if (Array.isArray(datos)) return `[${datos.map(canonico).join(',')}]`;
  // Objeto: lo vemos como diccionario.
  const objeto = datos as Datos;
  // Claves con valor, en orden alfabético.
  const claves = Object.keys(objeto).filter((clave) => objeto[clave] !== undefined).sort();
  // Montamos el texto.
  return `{${claves.map((clave) => `${JSON.stringify(clave)}:${canonico(objeto[clave])}`).join(',')}}`;
}

// ¿Son iguales dos contenidos? (distingue "no existe" (undefined) de "borrado" (null)).
export function iguales(a: unknown, b: unknown): boolean {
  // Si alguno es undefined, solo son iguales si lo son los dos.
  if (a === undefined || b === undefined) return a === b;
  // Comparación rápida cuando es el mismo objeto.
  return a === b || canonico(a) === canonico(b);
}

// Pasa un importe a céntimos enteros.
export function centimos(importe: number): number {
  // Redondeo al céntimo (un valor que no es número cuenta como 0).
  return Math.round((Number(importe) || 0) * 100);
}

// Efecto de un movimiento en el saldo de su cuenta, en céntimos.
export function efectoCentimos(movimiento: Movimiento): number {
  // Sin cuenta o importado de un extracto: no cambia ningún saldo.
  if (!movimiento.cuentaId || movimiento.origen === 'extracto') return 0;
  // Ingreso suma, gasto resta.
  return movimiento.tipo === 'ingreso' ? centimos(movimiento.importe) : -centimos(movimiento.importe);
}

// Suma de efectos de los movimientos de cada cuenta, en céntimos.
function efectosPorCuenta(movimientos: Movimiento[]): Map<string, number> {
  // Acumulador por cuenta.
  const sumas = new Map<string, number>();
  // Recorremos los movimientos.
  for (const m of movimientos) {
    // Solo los que van a una cuenta.
    if (m.cuentaId) sumas.set(m.cuentaId, (sumas.get(m.cuentaId) ?? 0) + efectoCentimos(m));
  }
  // Devolvemos las sumas.
  return sumas;
}

// ¿Es un registro de ajuste con el valor con el que arranca la app?
export function esAjusteInicial(id: string, datos: Datos | null): boolean {
  // Reparto inicial: 70/20/10 sobre los ingresos.
  if (id === 'reparto') return iguales(datos, { secciones: REPARTO_INICIAL, base: 'ingresos' });
  // Moneda inicial: euro.
  if (id === 'moneda') return iguales(datos, { valor: 'EUR' });
  // Cualquier otro no es inicial.
  return false;
}

// Convierte los datos de la app en registros, en el mismo orden en el que se ven.
export function aRegistros(datos: DatosSincronizables, base: Record<Clave, RegistroBase>, ahora: Date = new Date()): Map<Clave, RegistroLocal> {
  // Resultado.
  const registros = new Map<Clave, RegistroLocal>();
  // Orden más alto conocido (así lo nuevo nunca se cuela en medio aunque el reloj vaya atrasado).
  let mayor = 0;
  // Lo buscamos en la base.
  for (const registro of Object.values(base)) mayor = Math.max(mayor, registro.orden);
  // Siguiente orden para algo nuevo.
  let siguiente = Math.max(ahora.getTime() * 1000, Math.floor(mayor) + 1);
  // Añade un registro; conserva el orden que ya tuviera en el servidor.
  const anadir = (tipo: TipoRegistro, id: string, contenido: object): void => {
    // Clave.
    const clave = claveDe({ tipo, id });
    // Orden conocido o nuevo.
    const orden = base[clave]?.orden ?? siguiente++;
    // Guardamos una copia sin campos "undefined".
    registros.set(clave, { tipo, id, orden, datos: limpiar(contenido) });
  };
  // Efectos de los movimientos, para calcular el saldo inicial.
  const sumas = efectosPorCuenta(datos.movimientos);
  // Cuentas: viajan sin saldo y con saldo inicial.
  for (const cuenta of datos.cuentas) {
    // Separamos el saldo del resto (incluidos campos desconocidos).
    const { saldo, ...resto } = cuenta;
    // Saldo inicial = saldo − suma de efectos.
    anadir('cuenta', cuenta.id, { ...resto, saldoInicial: (centimos(saldo) - (sumas.get(cuenta.id) ?? 0)) / 100 });
  }
  // Categorías propias.
  for (const categoria of datos.categoriasPropias) anadir('categoria', categoria.id, categoria);
  // Ingresos mensuales y gastos fijos.
  for (const recurrente of datos.recurrentes) anadir('recurrente', recurrente.id, recurrente);
  // Movimientos.
  for (const movimiento of datos.movimientos) anadir('movimiento', movimiento.id, movimiento);
  // Objetivos.
  for (const objetivo of datos.objetivos) anadir('objetivo', objetivo.id, objetivo);
  // Inversiones.
  for (const posicion of datos.posiciones) anadir('posicion', posicion.id, posicion);
  // Presupuestos (uno por categoría).
  for (const presupuesto of datos.presupuestos) anadir('presupuesto', presupuesto.categoriaId, presupuesto);
  // Suscripciones descartadas.
  for (const clave of datos.suscripcionesIgnoradas) anadir('ignorada', clave, { clave });
  // Reparto.
  anadir('ajuste', 'reparto', { secciones: datos.reparto, base: datos.baseReparto });
  // Moneda.
  anadir('ajuste', 'moneda', { valor: datos.moneda });
  // Conflictos pendientes.
  for (const conflicto of datos.conflictos) anadir('conflicto', conflicto.id, conflicto);
  // Devolvemos los registros.
  return registros;
}

// Copia un objeto quitando los campos "undefined".
function limpiar(objeto: object): Datos {
  // Ida y vuelta por JSON: copia independiente y sin undefined.
  return JSON.parse(JSON.stringify(objeto)) as Datos;
}

// Reconstruye los datos de la app a partir de registros. "respaldo" aporta los ajustes si no vienen.
export function aDatos(registros: ReadonlyMap<Clave, RegistroLocal>, respaldo: DatosSincronizables): DatosSincronizables {
  // Registros vivos ordenados por "orden" (y por id si empatan, para que salga igual en todos).
  const vivos = [...registros.values()].filter((r) => r.datos !== null).sort((a, b) => a.orden - b.orden || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  // Contenidos de un tipo (copias).
  const de = <T>(tipo: TipoRegistro): T[] => vivos.filter((r) => r.tipo === tipo).map((r) => ({ ...r.datos }) as T);
  // Movimientos.
  const movimientos = de<Movimiento>('movimiento');
  // Efectos por cuenta.
  const sumas = efectosPorCuenta(movimientos);
  // Cuentas con el saldo recalculado.
  const cuentas = de<Cuenta & { saldoInicial?: number }>('cuenta').map(({ saldoInicial, ...cuenta }) => ({
    ...cuenta, // Resto de campos.
    saldo: (centimos(saldoInicial ?? 0) + (sumas.get(cuenta.id) ?? 0)) / 100, // Saldo inicial + efectos.
  }));
  // Ajuste de reparto (si viene).
  const reparto = vivos.find((r) => r.tipo === 'ajuste' && r.id === 'reparto')?.datos;
  // Ajuste de moneda (si viene).
  const moneda = vivos.find((r) => r.tipo === 'ajuste' && r.id === 'moneda')?.datos;
  // Montamos los datos.
  return {
    cuentas, // Cuentas.
    movimientos, // Movimientos.
    recurrentes: de<Recurrente>('recurrente'), // Fijos.
    objetivos: de<Objetivo>('objetivo'), // Objetivos.
    posiciones: de<Posicion>('posicion'), // Inversiones.
    categoriasPropias: de<Categoria>('categoria'), // Categorías.
    presupuestos: de<Presupuesto>('presupuesto'), // Presupuestos.
    suscripcionesIgnoradas: de<{ clave: string }>('ignorada').map((i) => i.clave), // Descartadas.
    reparto: reparto ? (reparto.secciones as Reparto) : respaldo.reparto, // Reparto.
    baseReparto: reparto ? (reparto.base as BaseReparto) : respaldo.baseReparto, // Base.
    moneda: moneda ? (moneda.valor as CodigoMoneda) : respaldo.moneda, // Moneda.
    conflictos: de<Conflicto>('conflicto'), // Conflictos.
  };
}

// Arregla las referencias a cosas que ya no existen.
export function normalizar(datos: DatosSincronizables): DatosSincronizables {
  // Cuentas que existen.
  const cuentas = new Set(datos.cuentas.map((c) => c.id));
  // Fijos que existen.
  const recurrentes = new Set(datos.recurrentes.map((r) => r.id));
  // Categorías propias que existen.
  const categorias = new Set(datos.categoriasPropias.map((c) => c.id));
  // ¿Es una categoría propia que ya no está?
  const rota = (id: string): boolean => id.startsWith('propia-') && !categorias.has(id);
  // Categoría sustituta según el tipo.
  const otros = (tipo: string): string => (tipo === 'ingreso' ? 'otros-ingresos' : 'otros-gastos');
  // Cuenta válida o ninguna.
  const cuenta = (id: string | null): string | null => (id && cuentas.has(id) ? id : null);
  // Devolvemos los datos arreglados (sin tocar los elementos que ya estaban bien).
  return {
    ...datos, // Todo lo demás igual.
    movimientos: datos.movimientos.map((m) => {
      // Valores correctos.
      const cuentaId = cuenta(m.cuentaId);
      // Fijo válido o ninguno.
      const recurrenteId = m.recurrenteId && recurrentes.has(m.recurrenteId) ? m.recurrenteId : null;
      // Categoría válida o "Otros".
      const categoriaId = rota(m.categoriaId) ? otros(m.tipo) : m.categoriaId;
      // Si nada cambia, el mismo objeto.
      return cuentaId === m.cuentaId && recurrenteId === m.recurrenteId && categoriaId === m.categoriaId ? m : { ...m, cuentaId, recurrenteId, categoriaId };
    }),
    recurrentes: datos.recurrentes.map((r) => {
      // Cuenta válida.
      const cuentaId = cuenta(r.cuentaId);
      // Categoría válida.
      const categoriaId = rota(r.categoriaId) ? otros(r.tipo) : r.categoriaId;
      // Si nada cambia, el mismo objeto.
      return cuentaId === r.cuentaId && categoriaId === r.categoriaId ? r : { ...r, cuentaId, categoriaId };
    }),
    objetivos: datos.objetivos.map((o) => (cuenta(o.cuentaId) === o.cuentaId ? o : { ...o, cuentaId: null })), // Objetivos sin su cuenta.
    posiciones: datos.posiciones.filter((p) => cuentas.has(p.cuentaId)), // Una inversión sin su cuenta desaparece.
    presupuestos: datos.presupuestos.filter((p) => !rota(p.categoriaId)), // El límite de una categoría borrada desaparece.
  };
}

// Cambios que faltan por subir: nuevos, cambiados y borrados respecto a la base.
export function calcularPendientes(actuales: ReadonlyMap<Clave, RegistroLocal>, base: Record<Clave, RegistroBase>): Pendiente[] {
  // Resultado.
  const pendientes: Pendiente[] = [];
  // Nuevos y cambiados.
  for (const [clave, registro] of actuales) {
    // Lo conocido del servidor.
    const conocido = base[clave];
    // Un ajuste que nunca se ha subido y sigue como de fábrica no se sube.
    if (!conocido && registro.tipo === 'ajuste' && esAjusteInicial(registro.id, registro.datos)) continue;
    // Si es igual, no hay nada que hacer.
    if (conocido && iguales(conocido.datos, registro.datos)) continue;
    // Pendiente.
    pendientes.push({ ...registro, clave, version: (conocido?.version ?? 0) + 1 });
  }
  // Borrados: vivos en la base que ya no están.
  for (const [clave, conocido] of Object.entries(base)) {
    // Ya borrado, todavía presente o de un tipo que no entendemos: nada.
    if (conocido.datos === null || actuales.has(clave) || !TIPOS_CONOCIDOS.includes(conocido.tipo)) continue;
    // Lápida.
    pendientes.push({ clave, tipo: conocido.tipo, id: conocido.id, orden: conocido.orden, datos: null, version: conocido.version + 1 });
  }
  // Devolvemos los pendientes.
  return pendientes;
}

// Lo que falta por subir de unos datos. La usan el motor (y con él la cabecera), las fotos y
// «Cerrar sesión», para que no puedan decir cosas distintas. La hora solo ordena lo nuevo: no cambia la cuenta.
export function cambiosSinSubir(datos: DatosSincronizables, base: Record<Clave, RegistroBase>, ahora: Date = new Date()): Pendiente[] {
  // Registros actuales contra la base.
  return calcularPendientes(aRegistros(datos, base, ahora), base);
}
