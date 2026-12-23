// =============================================================================
// PREFERENCIAS VISIBLES SIN DESBLOQUEAR (VERSIÓN WEB)
// -----------------------------------------------------------------------------
// La pantalla de bloqueo se dibuja ANTES de poder leer los datos (que están
// cifrados). Para que salga en tu idioma y en tu modo claro u oscuro, se guarda
// aparte una copia de esas dos preferencias, que no son datos sensibles.
// La versión para la app nativa está en preferencias.ts.
// =============================================================================

// Nombres de almacenamiento (app real o prueba).
import { NOMBRES } from '@/compartido/entorno';
// Clave con la que se guarda la copia en el navegador.
const CLAVE = NOMBRES.preferencias; // 'auric-preferencias' en la app real.

// Preferencias que se copian.
export interface PreferenciasVisibles {
  apariencia?: string; // Modo claro, oscuro o automático.
  idioma?: string; // Idioma de la app.
}

// Lee la copia de las preferencias (vacía si no hay o no se puede leer).
export function leerPreferencias(): PreferenciasVisibles {
  // localStorage puede fallar (modo privado): devolvemos vacío.
  try {
    // Texto guardado.
    const texto = globalThis.localStorage?.getItem(CLAVE);
    // Si no hay, vacío.
    if (!texto) return {};
    // Lo interpretamos.
    const valor: unknown = JSON.parse(texto);
    // Debe ser un objeto.
    if (typeof valor !== 'object' || valor === null) return {};
    // Copiamos solo los dos campos de texto.
    const { apariencia, idioma } = valor as Record<string, unknown>;
    // Devolvemos los que sean texto.
    return {
      apariencia: typeof apariencia === 'string' ? apariencia : undefined, // Apariencia.
      idioma: typeof idioma === 'string' ? idioma : undefined, // Idioma.
    };
  } catch {
    // Sin acceso o texto dañado.
    return {};
  }
}

// Guarda la copia de las preferencias.
export function guardarPreferencias(preferencias: PreferenciasVisibles): void {
  // Ignoramos errores (no es imprescindible).
  try {
    // Guardamos como texto JSON.
    globalThis.localStorage?.setItem(CLAVE, JSON.stringify(preferencias));
  } catch {
    // Nada que hacer.
  }
}

// Borra la copia (al borrar todos los datos).
export function borrarPreferencias(): void {
  // Ignoramos errores.
  try {
    // Borramos la clave.
    globalThis.localStorage?.removeItem(CLAVE);
  } catch {
    // Nada que hacer.
  }
}
