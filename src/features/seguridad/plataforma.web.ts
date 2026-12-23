// =============================================================================
// SEGURIDAD · QUÉ HAY DISPONIBLE (VERSIÓN WEB)
// -----------------------------------------------------------------------------
// En la web app (la que se instala en el iPhone desde Safari) están el cifrado
// de los datos, el bloqueo con código y, si el móvil lo permite, Face ID.
// La versión para iOS y Android nativos está en plataforma.ts.
// =============================================================================

// Nombres de almacenamiento (app real o prueba).
import { NOMBRES } from '@/compartido/entorno';
// Herramientas de cifrado del navegador.
import { cifradoDisponible } from './cifrado';
// ¿Hay IndexedDB?
import { BASE_DATOS_DISPONIBLE } from './baseDatosLocal';

// El cifrado y el bloqueo funcionan si el navegador tiene Web Crypto e IndexedDB.
export const SEGURIDAD_DISPONIBLE = cifradoDisponible() && BASE_DATOS_DISPONIBLE;

// Clave con la que la versión 1.5 (y anteriores) guardaba los datos SIN cifrar en el navegador.
export const CLAVE_DATOS_ANTIGUOS = NOMBRES.datos; // 'cuentas-claras-datos' en la app real.

// Almacén de los datos antiguos sin cifrar (localStorage), para pasarlos al cifrado y borrarlos.
export const datosAntiguos = {
  // Lee los datos antiguos (null si no hay).
  leer: (): string | null => {
    // localStorage puede no existir o dar error (modo privado): lo tratamos como vacío.
    try {
      // Texto guardado.
      return globalThis.localStorage?.getItem(CLAVE_DATOS_ANTIGUOS) ?? null;
    } catch {
      // Sin acceso.
      return null;
    }
  },
  // Borra los datos antiguos sin cifrar.
  borrar: (): void => {
    // Ignoramos errores (si no se puede borrar, se intentará la próxima vez).
    try {
      // Borramos la clave.
      globalThis.localStorage?.removeItem(CLAVE_DATOS_ANTIGUOS);
    } catch {
      // Nada que hacer.
    }
  },
};
