// =============================================================================
// PERIODO ELEGIDO (UN MES O VARIOS MESES)
// -----------------------------------------------------------------------------
// Las pestañas Resumen, Movimientos y Plan muestran un "periodo" que se elige
// arriba con la rueda estilo iPhone:
//   - Un mes concreto: por ejemplo, diciembre de 2026.
//   - Un rango de meses: por ejemplo, de octubre a diciembre de 2026.
// El almacén guarda el mes elegido (mesSeleccionado) y, si se eligió un rango,
// el rango (desde y hasta, en meses 'AAAA-MM'). Aquí están las funciones para
// trabajar con el periodo: qué meses incluye, su nombre y sus movimientos.
// =============================================================================

// Funciones de fechas.
import { capitalizar, mesActual, mesDeFecha, nombreMes, partesMes, sumarMeses, mesEnFrase } from '@/compartido/fechas';
// Orden de los movimientos: del más reciente al más antiguo.
import { ordenarPorFecha } from '@/features/movimientos/calculos';
// Tipo Movimiento.
import type { Movimiento } from '@/features/movimientos/tipos';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Un rango de meses (los dos incluidos): desde '2026-10' hasta '2026-12'.
export interface RangoMeses {
  desde: string; // Primer mes ('AAAA-MM').
  hasta: string; // Último mes ('AAAA-MM').
}

// Periodo que se está viendo: el rango si lo hay; si no, el mes elegido (desde = hasta).
export function periodoActual(mes: string, rango: RangoMeses | null): RangoMeses {
  // Con rango, el rango; sin rango, el mes solo.
  return rango ?? { desde: mes, hasta: mes };
}

// Ordena un rango para que "desde" no sea posterior a "hasta".
export function ordenarRango(a: string, b: string): RangoMeses {
  // Los meses 'AAAA-MM' se comparan bien como texto.
  return a <= b ? { desde: a, hasta: b } : { desde: b, hasta: a };
}

// ¿El periodo es un solo mes?
export function esUnMes(periodo: RangoMeses): boolean {
  // Mismo mes al principio y al final.
  return periodo.desde === periodo.hasta;
}

// Lista de meses del periodo, del primero al último: ['2026-10', '2026-11', '2026-12'].
export function mesesDelPeriodo(periodo: RangoMeses): string[] {
  // Lista que vamos llenando.
  const meses: string[] = [];
  // Empezamos en el primer mes.
  let mes = periodo.desde;
  // Avanzamos hasta el último (con un tope de 600 meses por seguridad).
  while (mes <= periodo.hasta && meses.length < 600) {
    // Guardamos el mes.
    meses.push(mes);
    // Siguiente mes.
    mes = sumarMeses(mes, 1);
  }
  // Devolvemos la lista.
  return meses;
}

// ¿Una fecha ('AAAA-MM-DD') cae dentro del periodo?
export function fechaEnPeriodo(fecha: string, periodo: RangoMeses): boolean {
  // Mes de la fecha.
  const mes = mesDeFecha(fecha);
  // Dentro si está entre el primer y el último mes.
  return mes >= periodo.desde && mes <= periodo.hasta;
}

// Movimientos del periodo, del más reciente al más antiguo (recibe la lista tal como se guardó).
export function movimientosDelPeriodo(movimientos: Movimiento[], periodo: RangoMeses): Movimiento[] {
  // Nos quedamos con los que caen dentro y los ordenamos.
  return ordenarPorFecha(movimientos.filter((m) => fechaEnPeriodo(m.fecha, periodo)));
}

// Nombre corto de un mes: '2026-10' → 'Oct'.
function mesCorto(mes: string): string {
  // Primeras tres letras del nombre del mes.
  return nombreMes(mes).slice(0, 3);
}

// Nombre del periodo para mostrarlo:
//   - Un mes: 'Diciembre 2026'.
//   - Varios meses del mismo año: 'Oct – Dic 2026'.
//   - Varios meses de años distintos: 'Oct 2026 – Mar 2027'.
export function nombrePeriodo(periodo: RangoMeses): string {
  // Un solo mes: su nombre.
  if (esUnMes(periodo)) return nombreMes(periodo.desde);
  // Años de los dos extremos.
  const anioDesde = partesMes(periodo.desde).anio;
  const anioHasta = partesMes(periodo.hasta).anio;
  // Mismo año: el año una sola vez al final.
  if (anioDesde === anioHasta) return `${mesCorto(periodo.desde)} – ${mesCorto(periodo.hasta)} ${anioHasta}`;
  // Años distintos: cada mes con su año.
  return `${mesCorto(periodo.desde)} ${anioDesde} – ${mesCorto(periodo.hasta)} ${anioHasta}`;
}

// Texto del periodo dentro de una frase: 'en diciembre', 'de octubre a diciembre'.
export function periodoEnFrase(periodo: RangoMeses): string {
  // Nombre del mes en minúscula y sin año ('Diciembre 2026' → 'diciembre').
  const soloMes = (mes: string) => mesEnFrase(nombreMes(mes).split(' ')[0]);
  // Un mes: "en diciembre".
  if (esUnMes(periodo)) return t('en {0}', soloMes(periodo.desde));
  // Varios: "de octubre a diciembre".
  return t('de {0} a {1}', soloMes(periodo.desde), soloMes(periodo.hasta));
}

// Atajos de rangos que se ofrecen en la rueda (los meses se calculan desde hoy).
export interface AtajoRango {
  nombre: string; // Texto del botón.
  rango: RangoMeses; // Rango que pone.
}

// Atajos habituales: últimos 3, 6 y 12 meses, este año y el año pasado.
export function atajosDeRango(hoy: Date = new Date()): AtajoRango[] {
  // Mes actual.
  const actual = mesActual(hoy);
  // Año actual.
  const anio = partesMes(actual).anio;
  // Lista de atajos.
  return [
    { nombre: t('Últimos 3 meses'), rango: { desde: sumarMeses(actual, -2), hasta: actual } }, // 3 meses contando este.
    { nombre: t('Últimos 6 meses'), rango: { desde: sumarMeses(actual, -5), hasta: actual } }, // 6 meses.
    { nombre: t('Últimos 12 meses'), rango: { desde: sumarMeses(actual, -11), hasta: actual } }, // 12 meses.
    { nombre: t('Año {0}', anio), rango: { desde: `${anio}-01`, hasta: `${anio}-12` } }, // Este año entero.
    { nombre: t('Año {0}', anio - 1), rango: { desde: `${anio - 1}-01`, hasta: `${anio - 1}-12` } }, // El año pasado.
  ];
}

// Nombre de un mes con mayúscula y sin año: '2026-12' → 'Diciembre'.
export function nombreMesSolo(mes: string): string {
  // Primera palabra del nombre ya con mayúscula.
  return capitalizar(nombreMes(mes).split(' ')[0]);
}

// Meses que hay de un mes a otro: de '2026-11' a '2027-02' hay 3 (negativo si el segundo es anterior).
export function mesesEntre(desde: string, hasta: string): number {
  // Año y mes de cada uno.
  const a = partesMes(desde);
  const b = partesMes(hasta);
  // Diferencia en años pasada a meses, más la diferencia de meses.
  return (b.anio - a.anio) * 12 + (b.mes - a.mes);
}
