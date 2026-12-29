// =============================================================================
// CARTERA DE INVERSIÓN · TEXTOS DE LAS PANTALLAS
// -----------------------------------------------------------------------------
// Pequeñas funciones que escriben igual en todas las pantallas los importes con
// signo, los precios de mercado y sus fechas, y el estado de la actualización.
// =============================================================================

// Formato de dinero y porcentajes.
import { formatearMoneda, numeroATexto, porcentajeATexto, simboloMoneda, ESPACIO_FIJO, type CodigoMoneda } from '@/compartido/formato';
// Fecha corta ('23 dic 2026').
import { fechaCorta } from '@/compartido/fechas';
// Traducción de los textos al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Motivos por los que no se han podido pedir precios.
import type { MotivoErrorPrecios } from './precios/api';

// Signo delante de una cifra: nada depende solo del color.
const signo = (numero: number): string => (numero < 0 ? '−' : '+');

// Importe con su signo; `dinero` es la función de useMoneda (así se tapa en modo privado).
export function importeConSigno(importe: number, dinero: (valor: number) => string): string {
  return `${signo(importe)}${dinero(Math.abs(importe))}`; // «+12,30 €» o «−4,00 €».
}

// Porcentaje con su signo (los porcentajes no se tapan).
export function porcentajeConSigno(porcentaje: number): string {
  return `${signo(porcentaje)}${porcentajeATexto(Math.abs(porcentaje))}`; // «+0,21 %».
}

// Precio de mercado por participación. Es un dato público: se ve también en modo privado.
export function textoPrecio(precio: number, moneda: CodigoMoneda): string {
  // Los precios muy pequeños (algunas criptomonedas) necesitan más decimales.
  if (precio < 1) return `${numeroATexto(precio, 6)}${ESPACIO_FIJO}${simboloMoneda(moneda)}`;
  return formatearMoneda(precio, moneda); // El resto, como un importe normal.
}

// Día de un precio sin el año ('23 dic').
export function diaCorto(fecha: string): string {
  return fechaCorta(fecha).replace(/ \d{4}$/, ''); // Se quita el año del final.
}

// «Precios del 23 dic», o el rango si unos valores van por detrás de otros.
export function textoFechasPrecios(fechas: { antigua: string; reciente: string } | null): string | null {
  if (!fechas) return null; // Sin precios no se dice nada.
  // Todos del mismo día.
  if (fechas.antigua === fechas.reciente) return t('Precios del {0}', diaCorto(fechas.reciente));
  // Los fondos publican con uno o dos días de retraso.
  return t('Precios del {0} al {1}', diaCorto(fechas.antigua), diaCorto(fechas.reciente));
}

// Frase que explica por qué no hay precios nuevos.
export function textoErrorPrecios(motivo: MotivoErrorPrecios | null): string {
  // Sin internet.
  if (motivo === 'sin-conexion') return t('Sin conexión: se muestran los últimos precios guardados.');
  // Sesión caducada.
  if (motivo === 'sesion') return t('Tu sesión ha caducado: vuelve a entrar para actualizar los precios.');
  // App de iOS o Android, sin cuenta.
  if (motivo === 'no-disponible') return t('Los precios solo se consultan en la web app, con tu cuenta.');
  // Cualquier otro fallo del servidor.
  return t('No se han podido actualizar: se muestran los últimos precios guardados.');
}
