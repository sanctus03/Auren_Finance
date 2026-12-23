// =============================================================================
// MOVIMIENTOS · CÁLCULOS
// -----------------------------------------------------------------------------
// Funciones para filtrar, agrupar y sumar los gastos e ingresos de un mes.
// =============================================================================

// Importamos la función que saca el mes ('AAAA-MM') de una fecha.
import { mesDeFecha } from '@/compartido/fechas';
// Importamos el redondeo a céntimos.
import { redondear } from '@/compartido/formato';
// Importamos los tipos de datos de los movimientos.
import type { Movimiento, TipoMovimiento } from './tipos';

// Copia ordenada del más reciente al más antiguo (la lista original no se toca).
export function ordenarPorFecha(movimientos: Movimiento[]): Movimiento[] {
  // Copiamos y damos la vuelta para que, dentro del mismo día, el último apuntado salga primero.
  const copia = [...movimientos].reverse();
  // Ordenamos por fecha descendente; localeCompare compara textos ('2026-12-05' > '2026-12-01').
  return copia.sort((a, b) => b.fecha.localeCompare(a.fecha));
}

// Devuelve los movimientos de un mes, ordenados del más reciente al más antiguo.
export function movimientosDelMes(movimientos: Movimiento[], mes: string): Movimiento[] {
  // Nos quedamos con los movimientos cuya fecha pertenece al mes pedido.
  const delMes = movimientos.filter((movimiento) => mesDeFecha(movimiento.fecha) === mes);
  // Del más reciente al más antiguo.
  return ordenarPorFecha(delMes);
}

// Suma el importe de una lista de movimientos.
export function sumarImportes(movimientos: Movimiento[]): number {
  // Acumulamos los importes empezando en 0 y redondeamos a céntimos.
  return redondear(movimientos.reduce((total, movimiento) => total + movimiento.importe, 0));
}

// Devuelve solo los movimientos "sueltos" de un tipo: los que NO vienen de un
// ingreso mensual o gasto fijo. Por ejemplo, los gastos variables del día a día.
export function movimientosSueltos(movimientos: Movimiento[], tipo: TipoMovimiento): Movimiento[] {
  // Filtramos por tipo y que no tengan recurrente asociado.
  return movimientos.filter((movimiento) => movimiento.tipo === tipo && movimiento.recurrenteId === null);
}

// Agrupa movimientos por día para mostrarlos en la lista con un encabezado por fecha.
export function agruparPorDia(
  movimientos: Movimiento[], // Movimientos ya ordenados por fecha.
): { fecha: string; movimientos: Movimiento[]; balance: number }[] {
  // Aquí iremos construyendo los grupos.
  const grupos: { fecha: string; movimientos: Movimiento[]; balance: number }[] = [];
  // Recorremos los movimientos uno a uno.
  for (const movimiento of movimientos) {
    // Miramos el último grupo creado.
    const ultimo = grupos[grupos.length - 1];
    // Ingreso suma y gasto resta al balance del día.
    const efecto = movimiento.tipo === 'ingreso' ? movimiento.importe : -movimiento.importe;
    // Si el último grupo es del mismo día, añadimos el movimiento a ese grupo.
    if (ultimo && ultimo.fecha === movimiento.fecha) {
      // Lo añadimos a la lista del grupo.
      ultimo.movimientos.push(movimiento);
      // Y actualizamos el balance del día.
      ultimo.balance = redondear(ultimo.balance + efecto);
    } else {
      // Si es un día nuevo, creamos un grupo nuevo con este movimiento.
      grupos.push({ fecha: movimiento.fecha, movimientos: [movimiento], balance: redondear(efecto) });
    }
  }
  // Devolvemos todos los grupos.
  return grupos;
}

// Calcula cuánto se ha gastado en cada categoría y qué parte del total supone.
export function totalesPorCategoria(
  gastos: Movimiento[], // Lista de gastos a analizar.
): { categoriaId: string; total: number; proporcion: number }[] {
  // Objeto donde la clave es la categoría y el valor la suma de sus importes.
  const sumas: Record<string, number> = {};
  // Recorremos todos los gastos.
  for (const gasto of gastos) {
    // Sumamos el importe a su categoría (si no existía, empezamos en 0).
    sumas[gasto.categoriaId] = (sumas[gasto.categoriaId] ?? 0) + gasto.importe;
  }
  // Total de todos los gastos, para calcular proporciones.
  const total = sumarImportes(gastos);
  // Convertimos el objeto en una lista, calculamos la proporción y ordenamos de mayor a menor.
  return Object.entries(sumas)
    .map(([categoriaId, suma]) => ({
      categoriaId, // Id de la categoría.
      total: redondear(suma), // Total gastado en ella.
      proporcion: total > 0 ? suma / total : 0, // Parte del total (de 0 a 1).
    }))
    .sort((a, b) => b.total - a.total); // Las categorías con más gasto van primero.
}

// Id del quesito que junta las categorías pequeñas.
export const ID_OTRAS = 'otras-categorias';

// Un quesito del gráfico de gastos: una categoría o el grupo "Otras categorías".
export interface QuesitoCategoria {
  id: string; // Id de la categoría (o ID_OTRAS si junta varias).
  categoriaIds: string[]; // Categorías que incluye (una sola, o varias si es "Otras").
  total: number; // Dinero gastado.
  proporcion: number; // Parte del total (de 0 a 1).
}

// Prepara los quesitos del gráfico de gastos por categoría. Si hay más
// categorías de las que caben, las más pequeñas se juntan en "Otras categorías"
// para que el gráfico siga siendo fácil de leer.
export function quesitosPorCategoria(
  gastos: Movimiento[], // Gastos a repartir.
  maximo = 6, // Número máximo de quesitos.
): QuesitoCategoria[] {
  // Totales por categoría, de mayor a menor.
  const totales = totalesPorCategoria(gastos);
  // Si caben todas, devolvemos una por quesito.
  if (totales.length <= maximo) {
    // Cada categoría es un quesito.
    return totales.map((t) => ({ id: t.categoriaId, categoriaIds: [t.categoriaId], total: t.total, proporcion: t.proporcion }));
  }
  // Las más grandes van solas (dejamos un hueco para "Otras").
  const grandes = totales.slice(0, maximo - 1);
  // El resto se junta.
  const resto = totales.slice(maximo - 1);
  // Quesitos de las categorías grandes.
  const quesitos: QuesitoCategoria[] = grandes.map((t) => ({
    id: t.categoriaId, // Id de la categoría.
    categoriaIds: [t.categoriaId], // Solo ella.
    total: t.total, // Su total.
    proporcion: t.proporcion, // Su parte.
  }));
  // Añadimos el quesito "Otras categorías" con la suma del resto.
  quesitos.push({
    id: ID_OTRAS, // Id especial.
    categoriaIds: resto.map((t) => t.categoriaId), // Todas las que junta.
    total: redondear(resto.reduce((suma, t) => suma + t.total, 0)), // Suma de sus totales.
    proporcion: resto.reduce((suma, t) => suma + t.proporcion, 0), // Suma de sus partes.
  });
  // Devolvemos los quesitos.
  return quesitos;
}

// Dinero que entra y sale en un día.
export interface TotalDia {
  ingresos: number; // Suma de los ingresos del día.
  gastos: number; // Suma de los gastos del día.
}

// Suma los ingresos y los gastos de cada día. La clave es la fecha 'AAAA-MM-DD'.
export function totalesPorDia(movimientos: Movimiento[]): Record<string, TotalDia> {
  // Resultado por fecha.
  const totales: Record<string, TotalDia> = {};
  // Recorremos los movimientos.
  for (const movimiento of movimientos) {
    // Total del día (lo creamos a cero si no existía).
    const dia = (totales[movimiento.fecha] ??= { ingresos: 0, gastos: 0 });
    // Sumamos al ingreso o al gasto del día.
    if (movimiento.tipo === 'ingreso') dia.ingresos = redondear(dia.ingresos + movimiento.importe);
    else dia.gastos = redondear(dia.gastos + movimiento.importe);
  }
  // Devolvemos los totales.
  return totales;
}

// Casillas del calendario de un mes, empezando la semana en lunes. Las casillas
// vacías del principio (días del mes anterior) son null; el resto, la fecha.
export function casillasCalendario(mes: string): (string | null)[] {
  // Año y mes como números.
  const [anio, numeroMes] = mes.split('-').map(Number);
  // Día de la semana del día 1 (0 = domingo ... 6 = sábado).
  const primerDia = new Date(anio, numeroMes - 1, 1).getDay();
  // Huecos antes del día 1 para que la semana empiece en lunes.
  const huecos = (primerDia + 6) % 7;
  // Número de días del mes (el día 0 del mes siguiente es el último de este).
  const dias = new Date(anio, numeroMes, 0).getDate();
  // Casillas vacías seguidas de cada fecha.
  return [
    ...Array.from({ length: huecos }, () => null), // Huecos.
    ...Array.from({ length: dias }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`), // Días.
  ];
}

// -----------------------------------------------------------------------------
// Búsqueda de movimientos (1.6.5)
// -----------------------------------------------------------------------------
// Prepara un texto para comparar: minúsculas, sin tildes ni diéresis y sin espacios de sobra
// ("Café  Málaga" → "cafe malaga"), para que buscar "cafe" encuentre "Café".
export function textoComparable(texto: string): string {
  // NFD separa las tildes de las letras; luego se quitan (rango de marcas diacríticas) y se pasa a minúsculas.
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

// ¿El movimiento coincide con lo buscado? Mira la nota, la categoría, la cuenta y el importe.
// Cada palabra buscada tiene que aparecer en alguno de esos datos (da igual el orden).
export function coincideBusqueda(
  movimiento: Movimiento, // Movimiento a revisar.
  busqueda: string, // Texto escrito en el buscador.
  nombreCategoria: string, // Nombre de su categoría.
  nombreCuenta: string, // Nombre de su cuenta ('' si no tiene).
): boolean {
  // Palabras buscadas, ya preparadas.
  const palabras = textoComparable(busqueda).split(' ').filter(Boolean);
  // Sin nada escrito, todo coincide.
  if (palabras.length === 0) return true;
  // Importe en dos formatos ("12.5" y "12,50") para poder buscar por cantidad.
  const importe = `${movimiento.importe} ${movimiento.importe.toFixed(2).replace('.', ',')}`;
  // Todo el texto donde buscar, preparado.
  const donde = textoComparable([movimiento.nota, nombreCategoria, nombreCuenta, importe].join(' '));
  // Cada palabra debe estar en algún sitio.
  return palabras.every((palabra) => donde.includes(palabra));
}
