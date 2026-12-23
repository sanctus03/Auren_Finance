// =============================================================================
// EL CORREO QUE VA A SUPABASE
// -----------------------------------------------------------------------------
// La app real y la copia de prueba comparten el proyecto de Supabase. Para que
// sean cuentas distintas, la prueba añade «+prueba» antes de la @ a lo que manda
// al servidor (y a lo que usa para derivar las claves). En pantalla se ve el
// correo normal. En la app real las dos funciones solo limpian el texto.
// =============================================================================

// ¿Es la copia de prueba?
import { ES_PRUEBA } from '@/compartido/entorno';

// La marca de la prueba.
const MARCA = '+prueba';

// El correo de la cuenta: en minúsculas, sin espacios y, en la prueba, con «+prueba» (una sola vez).
export function correoDeCuenta(correo: string, esPrueba: boolean = ES_PRUEBA): string {
  // Como siempre.
  const limpio = correo.trim().toLowerCase();
  // Posición de la arroba.
  const arroba = limpio.lastIndexOf('@');
  // App real, sin arroba o ya marcado: tal cual.
  if (!esPrueba || arroba < 0 || limpio.slice(0, arroba).endsWith(MARCA)) return limpio;
  // Con la marca antes de la arroba.
  return `${limpio.slice(0, arroba)}${MARCA}${limpio.slice(arroba)}`;
}

// El correo tal como lo escribió la persona (sin la marca de la prueba).
export function correoVisible(correo: string, esPrueba: boolean = ES_PRUEBA): string {
  // En la prueba se quita la marca de antes de la arroba.
  return esPrueba ? correo.replace(/\+prueba(?=@[^@]*$)/, '') : correo;
}
