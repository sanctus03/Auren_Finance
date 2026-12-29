// =============================================================================
// PRECIOS · EL CONTRATO ENTRE LA APP Y LA FUNCIÓN
// -----------------------------------------------------------------------------
// Qué se admite en una petición de precios: cómo es un ISIN y un símbolo, qué
// monedas y qué tipos hay, y cuántos valores caben. Lo usan el servidor y la
// app (a través de src/features/cartera/precios/contrato.ts), así no hay copias
// que se puedan separar. Sin nada de Deno ni de Expo.
// =============================================================================

// Monedas que admite la app.
export const MONEDAS_ADMITIDAS = ['EUR', 'USD', 'GBP', 'MXN', 'COP', 'ARS', 'CLP', 'PEN'] as const;

// Tipos de posición.
export const TIPOS_ADMITIDOS = ['fondo', 'etf', 'accion', 'cripto', 'otro'] as const;
export type TipoPosicion = (typeof TIPOS_ADMITIDOS)[number]; // Uno de ellos.

// Valores que admite el servidor en cada petición.
export const VALORES_POR_PETICION = 60;

// ¿Tiene forma de ISIN? País, 9 letras o números y un dígito (sin mirar si ese dígito cuadra).
export function tieneFormaIsin(texto: string): boolean {
  return /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(texto); // Solo la forma.
}

// ¿Es un ISIN con su dígito de control correcto?
export function esIsin(texto: string): boolean {
  // Primero, la forma.
  if (!tieneFormaIsin(texto)) return false;
  // Las letras se convierten en números (A=10 … Z=35).
  const cifras = [...texto].map((c) => parseInt(c, 36)).join('');
  // Algoritmo de Luhn: se dobla una cifra de cada dos empezando por la derecha.
  let suma = 0;
  for (let i = 0; i < cifras.length; i++) { // Cifra a cifra.
    const n = Number(cifras[cifras.length - 1 - i]) * (i % 2 === 1 ? 2 : 1); // Cifra, doblada si toca.
    suma += n > 9 ? n - 9 : n; // Sumamos sus dígitos.
  }
  // Correcto si la suma termina en 0.
  return suma % 10 === 0;
}

// ¿Es un símbolo de mercado aceptable? (sin '/', '?', '@', ':' ni espacios).
export function esSimbolo(texto: string): boolean {
  return /^[A-Z0-9][A-Z0-9.\-=^]{0,19}$/.test(texto); // Solo esos caracteres, empezando por letra o número.
}

// ¿Se puede pedir el precio de esta clave? Un ISIN o un símbolo.
export function esClave(texto: string): boolean {
  return esIsin(texto) || esSimbolo(texto); // Cualquiera de los dos.
}
