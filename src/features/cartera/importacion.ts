// =============================================================================
// CARTERA DE INVERSIÓN · PREPARAR LA IMPORTACIÓN DEL INFORME
// -----------------------------------------------------------------------------
// El informe solo trae pesos en %. Con el valor total de la cartera (lo escribe
// el usuario) se reparte cada importe; con el precio de mercado, las
// participaciones (estimadas). Lo que ya había en la cuenta se reconoce por
// ISIN, por el nombre que traía en el informe o por su nombre, para no perder
// lo que el usuario puso a mano.
// =============================================================================

// Monedas y traducción.
import type { CodigoMoneda } from '@/compartido/formato';
import { t } from '@/compartido/idioma/traducir';

// Cálculos de la cartera.
import { clavePrecio, redondearParticipaciones } from './calculos';
// Catálogo de fondos conocidos.
import { isinPorNombre, normalizarNombre } from './catalogo';
// Reglas compartidas con la sincronización.
import { mismoCodigo, mismoNombreInforme } from './mismaInversion';
// Informe leído del PDF.
import type { InformeCartera, PosicionInforme } from './informeMorningstar';
// Tipos.
import { LARGO_NOMBRE_INFORME, type Posicion, type Precios } from './tipos';

// Nombre con el que Morningstar junta lo que no identifica.
const SIN_IDENTIFICAR = 'miscellaneous';

// El nombre del informe que se guarda en la posición (el genérico, siempre escrito igual).
function nombreDeInforme(nombre: string): string {
  // «Miscellaneous» en cualquier forma es el mismo; el resto, tal cual (recortado como en las copias).
  return normalizarNombre(nombre) === SIN_IDENTIFICAR ? 'Miscellaneous' : nombre.slice(0, LARGO_NOMBRE_INFORME);
}

// Nombre de una posición en pantalla (el guardado no cambia; solo se traduce el genérico de Morningstar).
export function nombreVisible(nombre: string): string {
  // «Miscellaneous» se explica en el idioma de la app.
  return normalizarNombre(nombre) === SIN_IDENTIFICAR ? t('Otros (sin identificar en el PDF)') : nombre;
}

// Lo que el usuario haya elegido en pantalla para un nombre del informe.
export type EleccionValor = { isin?: string; simbolo?: string };

// Lo que hace falta para preparar la importación.
export interface EntradaImportacion {
  informe: InformeCartera; // Informe leído.
  valorTotal: number; // Valor de toda la cartera, en la moneda de la app.
  cuentaId: string; // Cuenta en la que se importa.
  actuales: Posicion[]; // Posiciones que hay ahora (de cualquier cuenta).
  isines: Record<string, EleccionValor>; // Elecciones del usuario, por nombre del informe.
  precios: Precios; // Precios conocidos.
  moneda: CodigoMoneda; // Moneda de la app.
  hoy: string; // Hoy (AAAA-MM-DD).
  crearId: () => string; // Crea ids nuevos.
}

// Resultado.
export interface ImportacionPreparada {
  posiciones: Posicion[]; // Las que quedan en la cuenta.
  nuevas: number; // Cuántas no estaban.
  cambiadas: number; // Cuántas estaban y cambian.
  quitadas: number; // Cuántas estaban y ya no vienen.
  sinMercado: number; // Cuántas quedan con valor fijo (sin ISIN ni símbolo).
}

// Reparte el total según los pesos, en céntimos y sin que sobre ni falte uno.
function repartirImportes(posiciones: PosicionInforme[], sumaPesos: number, valorTotal: number): number[] {
  // Total en céntimos.
  const total = Math.round(valorTotal * 100);
  // Parte de cada una, redondeada.
  const partes = posiciones.map((p) => Math.round((total * p.peso) / sumaPesos));
  // Posición de la más grande.
  const mayor = partes.reduce((elegida, parte, i) => (parte > partes[elegida] ? i : elegida), 0);
  // Lo que sobra o falta por el redondeo va a la mayor.
  partes[mayor] += total - partes.reduce((suma, parte) => suma + parte, 0);
  // De vuelta a la moneda.
  return partes.map((parte) => parte / 100);
}

// Campos que pueden cambiar al volver a importar.
const COMPARADOS = ['nombre', 'tipo', 'isin', 'simbolo', 'participaciones', 'estimadas', 'valorReferencia'] as const;

// Prepara las posiciones que quedarán en la cuenta (no guarda nada).
export function prepararImportacionCartera(entrada: EntradaImportacion): ImportacionPreparada {
  // Datos de la entrada.
  const { informe, valorTotal, cuentaId, actuales, isines, precios, moneda, hoy, crearId } = entrada;
  // Las posiciones que ya tiene la cuenta.
  const deLaCuenta = actuales.filter((p) => p.cuentaId === cuentaId);
  // Importe de cada posición del informe.
  const importes = repartirImportes(informe.posiciones, informe.sumaPesos, valorTotal);
  // ISIN previsto de cada una (elegido o del catálogo).
  const previstos = informe.posiciones.map((p) => isines[p.nombre]?.isin ?? isinPorNombre(p.nombre));
  // Las actuales que aún no se han emparejado.
  const libres = new Set(deLaCuenta);
  // Pareja de cada posición del informe.
  const parejas: (Posicion | undefined)[] = informe.posiciones.map(() => undefined);
  // Empareja con la primera libre que cumpla la condición.
  const emparejar = (i: number, igual: (actual: Posicion) => boolean): void => {
    // Ya tiene pareja.
    if (parejas[i]) return;
    // Buscamos entre las libres.
    const hallada = [...libres].find(igual);
    // Si la hay, queda ocupada.
    if (hallada) libres.delete(hallada);
    // Apuntamos la pareja.
    parejas[i] = hallada;
  };
  // Primero por ISIN...
  previstos.forEach((isin, i) => isin && emparejar(i, (a) => mismoCodigo(a, { isin })));
  // ...después por el nombre que traía en un informe anterior (aguanta que el usuario la haya renombrado)...
  informe.posiciones.forEach((p, i) => emparejar(i, (a) => mismoNombreInforme(a, { nombreInforme: nombreDeInforme(p.nombre) })));
  // ...y al final por nombre.
  informe.posiciones.forEach((p, i) => emparejar(i, (a) => normalizarNombre(a.nombre) === normalizarNombre(p.nombre)));
  // Nombres que trae este informe (reducidos, para comparar).
  const delInforme = new Set(informe.posiciones.map((p) => normalizarNombre(p.nombre)));
  // ¿El nombre lo escribió el usuario? Si se sabe cómo venía en el informe, es suyo cuando ya no coincide;
  // si no (datos anteriores), cuando no es de este informe ni del catálogo.
  const esPropio = ({ nombre, nombreInforme }: Posicion): boolean =>
    nombreInforme ? normalizarNombre(nombre.slice(0, LARGO_NOMBRE_INFORME)) !== normalizarNombre(nombreInforme) : !delInforme.has(normalizarNombre(nombre)) && !isinPorNombre(nombre);
  // Recuentos.
  let nuevas = 0;
  // Cambiadas.
  let cambiadas = 0;
  // Montamos cada posición.
  const posiciones = informe.posiciones.map((leida, i) => {
    // La que ya estaba (si la había).
    const actual = parejas[i];
    // Lo elegido en pantalla, si eligió algo.
    const elegido = isines[leida.nombre]?.isin || isines[leida.nombre]?.simbolo ? isines[leida.nombre] : undefined;
    // Identificación: lo elegido ahora; si no, lo que ya tenía; si no tenía, la del catálogo.
    const valor: EleccionValor = elegido ?? (actual?.isin || actual?.simbolo ? actual : { isin: previstos[i] });
    // Tipo: el que ya tenía; si es un fondo del catálogo que venía sin tipo, «fondo»; si no, el del informe.
    const tipo = actual?.tipo ?? (leida.tipo === 'otro' && valor.isin && valor.isin === isinPorNombre(leida.nombre) ? 'fondo' : leida.tipo);
    // Importe que le toca.
    const importe = importes[i];
    // Clave para buscar su precio.
    const clave = clavePrecio({ tipo, isin: valor.isin, simbolo: valor.simbolo });
    // Precio conocido en la moneda de la app.
    const precio = clave && precios[clave]?.moneda === moneda && precios[clave].precio > 0 ? precios[clave] : null;
    // Participaciones estimadas (null si aún no hay precio o no tiene mercado).
    const participaciones = precio ? redondearParticipaciones(importe / precio.precio) : null;
    // Posición resultante.
    const posicion: Posicion = {
      id: actual?.id ?? crearId(), // Mismo id si ya estaba.
      cuentaId, // Cuenta.
      nombre: actual && esPropio(actual) ? actual.nombre : leida.nombre, // El del usuario, si lo cambió; si no, el del informe.
      nombreInforme: nombreDeInforme(leida.nombre), // Cómo venía en el informe.
      tipo, // Tipo.
      ...(valor.isin ? { isin: valor.isin } : {}), // ISIN, si lo hay.
      ...(valor.simbolo ? { simbolo: valor.simbolo } : {}), // Símbolo, si lo hay.
      participaciones, // Participaciones.
      ...(participaciones !== null ? { estimadas: true } : {}), // Salen del peso: son estimadas.
      valorReferencia: importe, // Importe repartido.
      fechaReferencia: hoy, // De hoy.
      ...(actual?.precioCompra !== undefined ? { precioCompra: actual.precioCompra } : {}), // Precio de compra que puso el usuario.
    };
    // Si no estaba, es nueva.
    if (!actual) nuevas++;
    // Si estaba igual, se deja tal cual (ni cambia de fecha).
    else if (COMPARADOS.every((campo) => actual[campo] === posicion[campo])) {
      // Si solo faltaba apuntar cómo venía en el informe, se apunta sin contarla como cambiada.
      return actual.nombreInforme === posicion.nombreInforme ? actual : { ...actual, nombreInforme: posicion.nombreInforme };
    }
    // Si algo difiere, cuenta como cambiada.
    else cambiadas++;
    // La posición nueva o cambiada.
    return posicion;
  });
  // Resultado con sus recuentos.
  return { posiciones, nuevas, cambiadas, quitadas: libres.size, sinMercado: posiciones.filter((p) => !clavePrecio(p)).length };
}
