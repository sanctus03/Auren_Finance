// =============================================================================
// CARTERA DE INVERSIÓN · TIPOS DE DATOS
// -----------------------------------------------------------------------------
// Una cuenta de tipo «inversión» puede tener una cartera: posiciones (fondos,
// ETF, acciones, cripto...). El valor de la cuenta es su efectivo (cuenta.saldo)
// más el valor de sus posiciones a precio de mercado.
// =============================================================================

// Tipo que dice qué nombres de icono son válidos.
import type { NombreIcono } from '@/compartido/componentes/Icono';
// Códigos de las monedas de la app.
import type { CodigoMoneda } from '@/compartido/formato';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Clases de posición: las del contrato con el servidor de precios.
import type { TipoPosicion } from './precios/contrato';

// Se usan desde aquí en toda la app.
export type { TipoPosicion };

// Longitud máxima del nombre que se guarda del informe.
export const LARGO_NOMBRE_INFORME = 120;

// Una inversión concreta dentro de una cuenta.
export interface Posicion {
  id: string; // Identificador único.
  cuentaId: string; // Cuenta de inversión a la que pertenece.
  nombre: string; // Nombre de la inversión.
  nombreInforme?: string; // Nombre tal como venía en el informe: sirve para reconocerla al volver a importar.
  tipo: TipoPosicion; // Fondo, ETF, acción...
  isin?: string; // Código internacional del valor: 12 caracteres, en mayúsculas.
  simbolo?: string; // Símbolo de mercado (por ejemplo 'SAN.MC' o 'BTC-EUR').
  participaciones: number | null; // Cuántas se tienen. null = aún no se saben (o valor fijo sin mercado).
  estimadas?: boolean; // true si las participaciones salieron del peso que trae el PDF.
  valorReferencia: number; // Valor TOTAL la última vez que se editó o importó, en la moneda de la app.
  fechaReferencia: string; // Día (AAAA-MM-DD) de ese valor.
  precioCompra?: number | null; // Precio medio pagado por participación, en la moneda de la app (opcional).
}

// Último precio conocido de un valor (solo se guarda en este dispositivo).
export interface PrecioMercado {
  clave: string; // La de clavePrecio().
  precio: number; // Por participación, ya convertido a la moneda pedida.
  moneda: CodigoMoneda; // Moneda pedida (la de la app).
  precioOriginal: number; // Precio en la moneda en la que cotiza.
  monedaOriginal: string; // Moneda en la que cotiza.
  fecha: string; // Día (AAAA-MM-DD) del precio.
  cambioDia: number | null; // Cambio en % respecto al día anterior.
  fuente: string; // De dónde sale: 'quefondos', 'yahoo' o 'finect'.
}

// Precios conocidos, por su clave.
export type Precios = Record<string, PrecioMercado>;

// Nombre e icono de cada tipo de posición en pantalla.
export const TIPOS_POSICION: { valor: TipoPosicion; etiqueta: string; icono: NombreIcono }[] = [
  { valor: 'fondo', get etiqueta() { return t('Fondo'); }, icono: 'pie-chart' }, // Fondo de inversión.
  { valor: 'etf', get etiqueta() { return t('ETF'); }, icono: 'layers' }, // Fondo cotizado.
  { valor: 'accion', get etiqueta() { return t('Acción'); }, icono: 'business' }, // Acción de una empresa.
  { valor: 'cripto', get etiqueta() { return t('Cripto'); }, icono: 'logo-bitcoin' }, // Criptomoneda.
  { valor: 'otro', get etiqueta() { return t('Otro'); }, icono: 'ellipsis-horizontal-circle' }, // Cualquier otra.
];

// Información de un tipo de posición (si no existe, «Otro»).
export function infoTipoPosicion(tipo: TipoPosicion) {
  // El primero que coincide; si no, el último de la lista.
  return TIPOS_POSICION.find((info) => info.valor === tipo) ?? TIPOS_POSICION[TIPOS_POSICION.length - 1];
}
