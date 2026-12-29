// =============================================================================
// TRANSFERENCIAS ENTRE CUENTAS · FORMULARIO
// -----------------------------------------------------------------------------
// Revisa lo escrito en el formulario y prepara la transferencia que se guarda.
// Son funciones puras (con pruebas): la pantalla solo pinta lo que devuelven.
// =============================================================================

// Lectura de importes escritos a mano.
import { parsearImporte, redondear } from '@/compartido/formato';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Tipo Cuenta.
import type { Cuenta } from '@/features/cuentas/tipos';
// Cómo cambian los saldos.
import { aplicarTransferenciaACuentas } from './calculos';
// Tipo Transferencia.
import type { Transferencia } from './tipos';

// Lo que se escribe en el formulario.
export interface CamposTransferencia {
  importe: string; // Cantidad, tal como se escribe.
  desdeId: string | null; // Cuenta de origen elegida.
  hastaId: string | null; // Cuenta de destino elegida.
  fecha: string; // Día ('AAAA-MM-DD').
  nota: string; // Texto libre.
}

// El error de cada campo (null = está bien).
export interface ErroresTransferencia {
  importe: string | null; // Error del importe.
  desde: string | null; // Error del origen.
  hasta: string | null; // Error del destino.
}

// Importe escrito, redondeado a céntimos (null si no es un importe mayor que 0).
function importeValido(texto: string): number | null {
  // Lo que se entiende del texto.
  const leido = parsearImporte(texto);
  // Redondeado a céntimos.
  const importe = leido === null ? 0 : redondear(leido);
  // Solo vale si es mayor que 0.
  return importe > 0 ? importe : null;
}

// Revisa los campos. `existente` es la transferencia que se edita (undefined al crear).
export function revisarTransferencia(campos: CamposTransferencia, existente?: Transferencia): ErroresTransferencia {
  // Un lado vacío solo vale si ya estaba vacío (su cuenta se borró).
  const falta = (id: string | null, antes: string | null | undefined): boolean => !id && antes !== null;
  // Errores de cada campo.
  return {
    // El importe, mayor que 0.
    importe: importeValido(campos.importe) === null ? t('Escribe un importe mayor que 0, por ejemplo 12,50') : null,
    // Hay que elegir de dónde sale.
    desde: falta(campos.desdeId, existente?.desdeId) ? t('Elige la cuenta de origen') : null,
    // Hay que elegir a dónde llega, y que sea otra.
    hasta: falta(campos.hastaId, existente?.hastaId)
      ? t('Elige la cuenta de destino')
      : campos.hastaId && campos.hastaId === campos.desdeId
        ? t('Elige dos cuentas distintas')
        : null,
  };
}

// Prepara la transferencia que se guarda (null si hay errores).
export function prepararTransferencia(campos: CamposTransferencia, existente: Transferencia | undefined, nuevoId: () => string): Transferencia | null {
  // Con algún error no hay nada que guardar.
  if (Object.values(revisarTransferencia(campos, existente)).some((error) => error !== null)) return null;
  // Transferencia lista.
  return {
    ...existente, // Conservamos cualquier otro dato.
    id: existente?.id ?? nuevoId(), // Id.
    importe: importeValido(campos.importe) as number, // Importe.
    fecha: campos.fecha, // Fecha.
    desdeId: campos.desdeId, // Origen.
    hastaId: campos.hastaId, // Destino.
    nota: campos.nota.trim(), // Nota sin espacios sobrantes.
  };
}

// Primera cuenta distinta de una dada (null si no hay).
export function otraDistinta(cuentas: Cuenta[], id: string | null): string | null {
  // La primera que no sea esa.
  return cuentas.find((c) => c.id !== id)?.id ?? null;
}

// Cuentas que se proponen al crear una transferencia. `desde` es la cuenta desde la que se abre.
export function proponerCuentas(cuentas: Cuenta[], transferencias: Transferencia[], desde?: string): { desdeId: string | null; hastaId: string | null } {
  // ¿Existe todavía esa cuenta?
  const existe = (id: string | null | undefined): id is string => cuentas.some((c) => c.id === id);
  // De la más reciente apuntada a la más antigua.
  const ultimas = [...transferencias].reverse();
  // Última transferencia cuyas dos cuentas siguen existiendo.
  const ultima = ultimas.find((x) => existe(x.desdeId) && existe(x.hastaId));
  // Origen propuesto: el pedido, el de la última transferencia o la primera cuenta.
  const desdeId = existe(desde) ? desde : (ultima?.desdeId ?? cuentas[0]?.id ?? null);
  // Destino propuesto: el de la última que salió de ese origen, o la primera cuenta distinta.
  const hastaId = ultimas.find((x) => x.desdeId === desdeId && x.hastaId !== desdeId && existe(x.hastaId))?.hastaId ?? otraDistinta(cuentas, desdeId);
  // Las dos.
  return { desdeId, hastaId };
}

// Lo que se enseña antes de guardar.
export interface PreviaTransferencia {
  filas: { cuenta: Cuenta; final: number }[]; // Saldo actual (en la cuenta) y saldo final.
  enNegativo: Cuenta | undefined; // La cuenta de origen, si va a quedarse en negativo.
  conExtracto: Cuenta[]; // Cuentas elegidas cuyo extracto ya cubre la fecha.
}

// Cómo quedarán las cuentas con lo escrito. `cuentas` son las valoradas (como se enseñan) y
// `existente` la transferencia que se edita (undefined al crear).
export function previsualizarTransferencia(cuentas: Cuenta[], campos: CamposTransferencia, existente?: Transferencia): PreviaTransferencia {
  // Lo elegido.
  const { desdeId, hastaId, fecha, nota } = campos;
  // Importe escrito como número.
  const importe = parsearImporte(campos.importe);
  // ¿Existe todavía esa cuenta?
  const existe = (id: string | null): boolean => cuentas.some((c) => c.id === id);
  // Cuentas elegidas cuyo saldo viene de un extracto que ya cubre esta fecha (solo al crear).
  const conExtracto = existente
    ? []
    : cuentas.filter((c) => (c.id === desdeId || c.id === hastaId) && c.extractoHasta && fecha <= c.extractoHasta);
  // Sin un importe válido, sin ninguna cuenta elegida o con dos iguales no hay saldos que enseñar.
  if (importe === null || !(importe > 0) || !(existe(desdeId) || existe(hastaId)) || desdeId === hastaId) return { filas: [], enNegativo: undefined, conExtracto };
  // Saldos sin la transferencia que se edita (para no contarla dos veces).
  const sinLaExistente = existente ? aplicarTransferenciaACuentas(cuentas, existente, -1) : cuentas;
  // Saldos con lo escrito.
  const despues = aplicarTransferenciaACuentas(sinLaExistente, { id: existente?.id ?? '', importe, fecha, desdeId, hastaId, nota }, 1);
  // Las dos cuentas elegidas y, al editar, las que cambien.
  const filas = cuentas
    .map((c) => ({ cuenta: c, final: despues.find((d) => d.id === c.id)?.saldo ?? c.saldo })) // Antes y después.
    .filter(({ cuenta, final }) => cuenta.id === desdeId || cuenta.id === hastaId || Math.round(final * 100) !== Math.round(cuenta.saldo * 100))
    .sort((a, b) => Number(b.cuenta.id === desdeId) - Number(a.cuenta.id === desdeId)); // La de origen, primero.
  // Cuenta de origen si se va a quedar en negativo.
  const enNegativo = filas.find(({ cuenta, final }) => cuenta.id === desdeId && Math.round(final * 100) < 0)?.cuenta;
  // Todo lo que pinta la pantalla.
  return { filas, enNegativo, conExtracto };
}
