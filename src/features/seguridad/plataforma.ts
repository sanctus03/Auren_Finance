// =============================================================================
// SEGURIDAD · QUÉ HAY DISPONIBLE (VERSIÓN iOS Y ANDROID NATIVOS)
// -----------------------------------------------------------------------------
// En la app nativa (Expo Go o compilada) todavía no hay cifrado ni bloqueo:
// necesitan librerías nativas (llavero del sistema, Face ID nativo) que se
// añadirán cuando la app se publique en las tiendas. Los datos siguen en el
// almacenamiento privado de la app (AsyncStorage), que el sistema ya separa
// del resto de apps. La versión web está en plataforma.web.ts.
// =============================================================================

// Nombres de almacenamiento (app real o prueba).
import { NOMBRES } from '@/compartido/entorno';
// En la app nativa el cifrado y el bloqueo aún no están disponibles.
export const SEGURIDAD_DISPONIBLE = false;

// Clave con la que se guardan los datos (la misma de siempre).
export const CLAVE_DATOS_ANTIGUOS = NOMBRES.datos; // 'cuentas-claras-datos' en la app real.

// En la app nativa no hay datos antiguos que pasar al cifrado.
export const datosAntiguos = {
  // Nada que leer.
  leer: (): string | null => null,
  // Nada que borrar.
  borrar: (): void => undefined,
};
