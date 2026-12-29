// =============================================================================
// EXTRACTOS · COMPARAR CON LO QUE YA HAY EN LA APP
// -----------------------------------------------------------------------------
// Antes de añadir los movimientos del extracto hay que evitar dos problemas:
//
//   1. DUPLICADOS: si ya habías apuntado esa compra a mano (o importado el
//      mismo extracto antes), no se debe añadir otra vez. Se considera el mismo
//      movimiento si coincide el tipo, el importe exacto y la fecha con un
//      margen de 3 días (los bancos a veces apuntan la compra días después).
//
//   2. TRASPASOS: pasar dinero a tu cuenta de ahorro o a tu bróker no es un
//      gasto (ni recibirlo, un ingreso): sale de un bolsillo y entra en otro.
//      Se marcan como traspaso y por defecto no se añaden. Si el concepto trae
//      un IBAN y tus cuentas tienen el suyo apuntado, se decide por el IBAN:
//      si es de una cuenta tuya, es traspaso; si es de otra persona, no (es un
//      gasto o un ingreso normal). Si no, se decide por palabras ("traspaso",
//      "a cuenta ahorro", el nombre de tu bróker...).
//
//      También es un traspaso lo que coincide (importe y fecha) con una
//      transferencia que ya apuntaste desde o hacia la cuenta del extracto.
//
//   3. GASTOS E INGRESOS FIJOS: el cobro de la nómina o el recibo del alquiler
//      ya están en el Plan mensual. Si el extracto trae uno que aún no está
//      marcado como cobrado o pagado ese mes, se enlaza con él: cuenta como el
//      cobro o pago de ese fijo (y no como un gasto del día a día de más).
//      Encaja si el importe es casi igual, si el concepto lleva el nombre del
//      fijo, o (al final) si es de la misma categoría con un importe parecido.
//
// También convierte las filas revisadas en movimientos de la app.
// =============================================================================

// Fechas: mes de una fecha y conversión a Date.
import { aDate, mesDeFecha } from '@/compartido/fechas';
// IBAN: búsqueda en un texto y últimas cifras.
import { buscarIban, finalIban, normalizarIban } from '@/features/cuentas/iban';
// Tipo Cuenta.
import type { Cuenta } from '@/features/cuentas/tipos';
// Tipo Movimiento.
import type { Movimiento } from '@/features/movimientos/tipos';
// Efecto de una transferencia en una cuenta.
import { efectoEnCuenta } from '@/features/transferencias/calculos';
import type { Transferencia } from '@/features/transferencias/tipos';
// Saber si un fijo ya está marcado en un mes.
import { estaMarcado } from '@/features/plan-mensual/calculos';
// Tipo Recurrente (ingreso mensual o gasto fijo).
import type { Recurrente } from '@/features/plan-mensual/tipos';
// Normalizar textos para compararlos.
import { normalizar } from './analizar';
// Tipo de los movimientos encontrados.
import type { MovimientoExtracto } from './tipos';

// Días de margen para considerar que dos movimientos son el mismo.
export const MARGEN_DIAS = 3;

// Qué pasa con cada fila del extracto.
//   - 'nuevo':     no está en la app; se añadirá como movimiento suelto.
//   - 'duplicado': ya está apuntado; por defecto no se añade.
//   - 'fijo':      es el cobro o pago de un ingreso mensual o gasto fijo.
//   - 'traspaso':  dinero que pasa entre tus cuentas; por defecto no se añade.
export type EstadoFila = 'nuevo' | 'duplicado' | 'fijo' | 'traspaso';

// Resultado de comparar una fila.
export interface Coincidencia {
  estado: EstadoFila; // Qué pasa con la fila.
  duplicadoDe: string | null; // Id del movimiento que ya existía (si es duplicado).
  recurrenteId: string | null; // Id del fijo con el que se enlaza (si es fijo).
}

// Días entre dos fechas 'AAAA-MM-DD' (siempre en positivo).
export function diasEntre(a: string, b: string): number {
  // Diferencia en milisegundos dividida entre lo que dura un día.
  return Math.round(Math.abs(aDate(a).getTime() - aDate(b).getTime()) / 86_400_000);
}

// ¿La cuenta del extracto encaja con la de un movimiento o fijo? (si alguna es "ninguna", sí).
function mismaCuenta(cuentaExtracto: string | null, otra: string | null): boolean {
  // Sin cuenta en alguno de los dos lados, no lo descartamos.
  return cuentaExtracto === null || otra === null || cuentaExtracto === otra;
}

// Palabras de 3 o más letras del nombre de un fijo (para buscarlas en el concepto).
function palabrasNombre(nombre: string): string[] {
  // Palabras que no aportan nada.
  const vacias = new Set(['del', 'las', 'los', 'con', 'por', 'para', 'mes', 'pago', 'cuota']);
  // Separamos por todo lo que no sea letra o cifra y filtramos.
  return normalizar(nombre)
    .split(/[^a-z0-9]+/)
    .filter((palabra) => palabra.length >= 3 && !vacias.has(palabra));
}

// ¿El concepto es una transferencia entre tus cuentas, según los IBAN?
//   - true:  lleva el IBAN de otra de tus cuentas.
//   - false: lleva un IBAN que no es de ninguna de tus cuentas (es de otra persona).
//   - null:  no se puede saber por el IBAN (no lo lleva, o no has apuntado ninguno).
export function traspasoPorIban(concepto: string, cuentas: Cuenta[], cuentaId: string | null): boolean | null {
  // Tus otras cuentas con IBAN apuntado.
  const otras = cuentas.filter((c) => c.id !== cuentaId && c.iban);
  // Sin IBAN apuntados no se puede saber.
  if (otras.length === 0) return null;
  // Concepto en mayúsculas y sin separadores.
  const texto = normalizarIban(concepto);
  // Si lleva el IBAN completo de una de tus cuentas, es traspaso.
  if (otras.some((c) => texto.includes(normalizarIban(c.iban as string)))) return true;
  // IBAN que aparece en el concepto (completo o tapado).
  const encontrado = buscarIban(concepto);
  // Si no lleva IBAN, no se puede saber.
  if (!encontrado) return null;
  // Si sus últimas cifras son las de una de tus cuentas, es traspaso; si no, es de otra persona.
  return otras.some((c) => finalIban(c.iban as string) === encontrado.final);
}

// Compara las filas del extracto con los movimientos y los fijos de la app.
export function buscarCoincidencias(
  filas: MovimientoExtracto[], // Filas del extracto (con los cambios del usuario).
  existentes: Movimiento[], // Movimientos que ya hay en la app.
  recurrentes: Recurrente[], // Ingresos mensuales y gastos fijos.
  cuentaId: string | null, // Cuenta del extracto (o null si no se ha elegido).
  cuentas: Cuenta[] = [], // Tus cuentas (para reconocer los traspasos por el IBAN).
  transferencias: Transferencia[] = [], // Transferencias ya apuntadas entre tus cuentas.
): Record<string, Coincidencia> {
  // Resultado por id de fila.
  const resultado: Record<string, Coincidencia> = {};
  // Movimientos existentes ya emparejados (cada uno solo puede ser duplicado de una fila).
  const usados = new Set<string>();
  // Transferencias ya emparejadas (cada una solo vale para una fila).
  const pasadas = new Set<string>();
  // Fijos ya enlazados en cada mes ("idFijo|AAAA-MM").
  const fijosUsados = new Set<string>();
  // Filas sin coincidencia clara (se miran otra vez al final).
  const pendientes: MovimientoExtracto[] = [];

  // Busca el fijo (aún no marcado ese mes) con el que encaja una fila y lo reserva.
  //   - 'claro':    importe casi igual (1 € o un 2 %), o el concepto contiene
  //                 el nombre del fijo y el importe se parece (25 %).
  //   - 'parecido': misma categoría e importe parecido (25 %).
  const buscarFijo = (fila: MovimientoExtracto, nivel: 'claro' | 'parecido'): string | null => {
    // Mes de la fila.
    const mes = mesDeFecha(fila.fecha);
    // Concepto normalizado para buscar el nombre del fijo.
    const concepto = normalizar(fila.concepto);
    // Fijos que encajan, el de importe más parecido primero.
    const fijos = recurrentes
      .filter((r) => {
        // Mismo tipo y misma cuenta.
        if (r.tipo !== fila.tipo || !mismaCuenta(cuentaId, r.cuentaId)) return false;
        // Si ya está marcado ese mes o ya se ha enlazado con otra fila, no.
        if (estaMarcado(existentes, r.id, mes) || fijosUsados.has(`${r.id}|${mes}`)) return false;
        // Diferencia de importe.
        const diferencia = Math.abs(r.importe - fila.importe);
        // ¿Importe parecido (25 %)?
        const parecido = diferencia <= r.importe * 0.25;
        // Segunda vuelta: misma categoría e importe parecido.
        if (nivel === 'parecido') return parecido && r.categoriaId === fila.categoriaId;
        // Importe casi igual (1 € o un 2 %)...
        if (diferencia <= Math.max(1, r.importe * 0.02)) return true;
        // ...o nombre del fijo en el concepto e importe parecido.
        return parecido && palabrasNombre(r.nombre).some((palabra) => concepto.includes(palabra));
      })
      .sort((a, b) => Math.abs(a.importe - fila.importe) - Math.abs(b.importe - fila.importe));
    // Si no hay ninguno, nada.
    if (fijos.length === 0) return null;
    // Lo reservamos para que no se enlace con otra fila ese mes.
    fijosUsados.add(`${fijos[0].id}|${mes}`);
    // Id del fijo.
    return fijos[0].id;
  };

  // Recorremos las filas.
  for (const fila of filas) {
    // Mes de la fila.
    const mes = mesDeFecha(fila.fecha);
    // 1) ¿Ya está apuntado? Mismo tipo, mismo importe y fecha cercana (el más cercano).
    const candidatos = existentes
      .filter(
        (m) =>
          !usados.has(m.id) && // No emparejado ya.
          m.tipo === fila.tipo && // Mismo tipo.
          Math.abs(m.importe - fila.importe) < 0.005 && // Mismo importe.
          diasEntre(m.fecha, fila.fecha) <= MARGEN_DIAS && // Fecha cercana.
          mismaCuenta(cuentaId, m.cuentaId), // Misma cuenta.
      )
      .sort((a, b) => diasEntre(a.fecha, fila.fecha) - diasEntre(b.fecha, fila.fecha));
    // Si hay alguno, es un duplicado del más cercano.
    if (candidatos.length > 0) {
      // Lo marcamos como usado.
      usados.add(candidatos[0].id);
      // Guardamos la coincidencia.
      resultado[fila.id] = { estado: 'duplicado', duplicadoDe: candidatos[0].id, recurrenteId: null };
      // Siguiente fila.
      continue;
    }
    // 2) ¿Es una transferencia ya apuntada? Sale de esta cuenta (gasto) o llega a ella (ingreso).
    const apuntada = cuentaId === null ? undefined : transferencias
      .filter((x) => {
        // Lo que mueve en la cuenta del extracto, en céntimos con signo.
        const efecto = efectoEnCuenta(x, cuentaId);
        // Sin emparejar, mismo importe en el sentido de la fila y fecha cercana.
        return !pasadas.has(x.id) && efecto === Math.round(fila.importe * 100) * (fila.tipo === 'ingreso' ? 1 : -1) && diasEntre(x.fecha, fila.fecha) <= MARGEN_DIAS;
      })
      .sort((a, b) => diasEntre(a.fecha, fila.fecha) - diasEntre(b.fecha, fila.fecha))[0];
    // Si la hay, es un traspaso.
    if (apuntada) {
      // La marcamos como usada.
      pasadas.add(apuntada.id);
      // Guardamos la coincidencia.
      resultado[fila.id] = { estado: 'traspaso', duplicadoDe: null, recurrenteId: null };
      // Siguiente fila.
      continue;
    }
    // Traspasos entre tus cuentas: no son gastos ni ingresos. Manda el IBAN si lo hay; si no, las palabras.
    if (traspasoPorIban(fila.concepto, cuentas, cuentaId) ?? fila.traspaso) {
      // Guardamos la coincidencia.
      resultado[fila.id] = { estado: 'traspaso', duplicadoDe: null, recurrenteId: null };
      // Siguiente fila.
      continue;
    }
    // 3) Intereses que la app ya suma sola en las cuentas remuneradas: también son duplicados.
    if (fila.tipo === 'ingreso' && fila.categoriaId === 'rendimientos') {
      // Movimiento automático de intereses de ese mes y esa cuenta.
      const intereses = existentes.find(
        (m) => m.automatico === 'intereses' && mesDeFecha(m.fecha) === mes && mismaCuenta(cuentaId, m.cuentaId),
      );
      // Si existe, la fila ya está contada.
      if (intereses) {
        // Guardamos la coincidencia.
        resultado[fila.id] = { estado: 'duplicado', duplicadoDe: intereses.id, recurrenteId: null };
        // Siguiente fila.
        continue;
      }
    }
    // 4) ¿Es el cobro o pago de un fijo que aún no está marcado ese mes? (importe casi igual o nombre)
    const fijo = buscarFijo(fila, 'claro');
    // Si hay alguno, enlazamos con él.
    if (fijo) {
      // Guardamos la coincidencia.
      resultado[fila.id] = { estado: 'fijo', duplicadoDe: null, recurrenteId: fijo };
      // Siguiente fila.
      continue;
    }
    // Si no, la dejamos para la segunda vuelta.
    pendientes.push(fila);
  }

  // Segunda vuelta: las filas que quedan se enlazan con un fijo de la misma
  // categoría y un importe parecido (el recibo de la luz cambia cada mes). Va
  // después para no quitarle el fijo a una fila que encaja mejor.
  for (const fila of pendientes) {
    // Fijo de la misma categoría (o ninguno).
    const fijo = buscarFijo(fila, 'parecido');
    // 5) Si nada coincide, es un movimiento nuevo.
    resultado[fila.id] = fijo
      ? { estado: 'fijo', duplicadoDe: null, recurrenteId: fijo } // Enlazado con el fijo.
      : { estado: 'nuevo', duplicadoDe: null, recurrenteId: null }; // Nuevo.
  }
  // Devolvemos las coincidencias.
  return resultado;
}

// Deja el concepto del banco más legible: quita prefijos como "COMPRA TARJ.",
// números de tarjeta y referencias largas, y pasa las MAYÚSCULAS a "Tipo Título".
export function limpiarConcepto(concepto: string): string {
  // Quitamos prefijos habituales de los bancos.
  let texto = concepto
    .replace(/^(compra|pago|cargo)(\s+(con|en|de))?(\s+tarj(eta)?\.?)?(\s+(en|de))?\s+/i, '') // "COMPRA TARJ. EN ".
    .replace(/\btarj(eta)?\.?\s*[*x\d]{4,}/gi, '') // "TARJ. *1234".
    .replace(/\b\d{0,6}[*x]{3,}\d{2,4}\b/gi, '') // Números de tarjeta ocultos: "5402XXXXXXXX1234".
    .replace(/\b\d{6,}\b/g, '') // Referencias largas.
    .replace(/\s+/g, ' ') // Espacios repetidos.
    .trim();
  // Si quedó vacío, usamos el concepto original.
  if (texto === '') texto = concepto.trim();
  // Si está casi todo en mayúsculas, lo pasamos a "Tipo Título".
  const letras = texto.replace(/[^A-Za-zÁÉÍÓÚÑÜáéíóúñü]/g, '');
  // Mayúsculas entre las letras.
  const mayusculas = letras.replace(/[^A-ZÁÉÍÓÚÑÜ]/g, '').length;
  // Más del 70 % en mayúsculas: lo pasamos a título.
  if (letras.length > 0 && mayusculas / letras.length > 0.7) {
    // Minúsculas y la primera letra de cada palabra en mayúscula.
    texto = texto.toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, espacio: string, letra: string) => espacio + letra.toUpperCase());
  }
  // Como mucho 60 caracteres.
  return texto.length > 60 ? `${texto.slice(0, 59).trim()}…` : texto;
}

// Convierte las filas elegidas del extracto en movimientos de la app.
export function crearMovimientosImportados(
  filas: MovimientoExtracto[], // Filas que el usuario quiere añadir (ya revisadas).
  coincidencias: Record<string, Coincidencia>, // Resultado de buscarCoincidencias.
  recurrentes: Recurrente[], // Fijos (para tomar su categoría si se enlazan).
  cuentaId: string | null, // Cuenta del extracto.
  crearId: () => string, // Función que crea ids únicos.
): Movimiento[] {
  // Una entrada por fila.
  return filas.map((fila) => {
    // Fijo enlazado (si lo hay).
    const recurrenteId = coincidencias[fila.id]?.estado === 'fijo' ? coincidencias[fila.id].recurrenteId : null;
    // Datos del fijo.
    const fijo = recurrentes.find((r) => r.id === recurrenteId);
    // Devolvemos el movimiento.
    return {
      id: crearId(), // Id nuevo.
      tipo: fila.tipo, // Gasto o ingreso.
      importe: fila.importe, // Importe.
      fecha: fila.fecha, // Fecha.
      categoriaId: fijo?.categoriaId ?? fila.categoriaId, // Categoría (la del fijo si se enlaza).
      cuentaId, // Cuenta del extracto.
      nota: limpiarConcepto(fila.concepto), // Concepto legible.
      recurrenteId: fijo ? fijo.id : null, // Fijo enlazado (o null).
      origen: 'extracto', // Viene de un extracto: no cambia el saldo de la cuenta.
    };
  });
}
