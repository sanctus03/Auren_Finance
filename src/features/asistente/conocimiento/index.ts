// =============================================================================
// ASISTENTE · BASE DE CONOCIMIENTO COMPLETA
// -----------------------------------------------------------------------------
// Junta todas las dudas de esta carpeta en una sola lista. Para añadir una duda,
// escríbela en el archivo de su tema (o crea uno nuevo y añádelo aquí).
// =============================================================================

// Tipos del asistente.
import type { Entrada } from '../tipos';
// Uso general de la app.
import { APP } from './app';
// Cartera de inversión con precios de mercado.
import { CARTERA } from './cartera';
// Saludos y charla.
import { CHARLA } from './charla';
// Cuentas, intereses y previsión.
import { CUENTAS } from './cuentas';
// Finanzas personales.
import { FINANZAS } from './finanzas';
// Impuestos: IRPF, tramos y otros impuestos.
import { IMPUESTOS } from './impuestos';
// Impuestos del dinero invertido.
import { IMPUESTOS_INVERSION } from './impuestosInversion';
// Inversión y pantalla de mercados.
import { INVERSION, MERCADOS } from './inversion';
// Gastos, ingresos, categorías y extractos.
import { MOVIMIENTOS } from './movimientos';
// Plan mensual, reparto, capacidad y resumen.
import { PLAN } from './plan';
// Problemas y soluciones.
import { PROBLEMAS } from './problemas';
// Declaración de la renta, modelos y situaciones habituales.
import { RENTA } from './renta';
// Seguridad y copias.
import { SEGURIDAD } from './seguridad';
// Preguntas sobre tus números y calculadoras.
import { CALCULADORAS, TUS_DATOS } from './tusDatos';

// Todas las entradas. El orden solo importa para desempatar: las primeras ganan.
export const BASE_CONOCIMIENTO: Entrada[] = [
  ...TUS_DATOS, // Tus números (lo más preguntado).
  ...CALCULADORAS, // Cálculos.
  ...CHARLA, // Saludos y charla.
  ...APP, // Uso general.
  ...CUENTAS, // Cuentas.
  ...CARTERA, // Cartera de inversión.
  ...MOVIMIENTOS, // Movimientos.
  ...PLAN, // Plan y reparto.
  ...SEGURIDAD, // Seguridad.
  ...PROBLEMAS, // Problemas.
  ...MERCADOS, // Pantalla de mercados.
  ...FINANZAS, // Finanzas personales.
  ...INVERSION, // Inversión.
  ...IMPUESTOS, // Impuestos.
  ...RENTA, // Declaración de la renta.
  ...IMPUESTOS_INVERSION, // Impuestos de las inversiones.
];
