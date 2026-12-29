// =============================================================================
// MIGRACIÓN DE LOS DATOS GUARDADOS
// -----------------------------------------------------------------------------
// Cuando cambia la forma en que la app guarda los datos, los datos que ya
// estaban guardados en el móvil se tienen que adaptar al formato nuevo. Esta
// función se ejecuta sola al abrir la app si los datos son de una versión
// anterior. Así nadie pierde nada al actualizar.
//
//   Versión 1 → 2:
//     - El reparto pasa de { gasto, ahorro, inversion } a una lista de secciones
//       (para poder añadir secciones personalizadas).
//     - Se añade la apariencia (modo claro, oscuro o automático).
//
//   Versión 2 → 3:
//     - Se añaden las categorías propias del usuario (empiezan vacías).
//
//   Versión 3 → 4:
//     - Se añade el idioma de la app. Quien ya usaba la app la tenía en
//       español, así que sigue en español (aunque su móvil esté en inglés);
//       puede cambiarlo en Ajustes → Apariencia.
//
//   Versión 4 → 5 (app 1.7):
//     - Se añaden los objetivos de ahorro, los presupuestos por categoría, las
//       suscripciones descartadas (todo empieza vacío), el diseño de Inicio (el
//       de siempre) y el modo privado al abrir (apagado).
//
//   Versión 5 → 6:
//     - El ojo del modo privado pasa a guardarse (la app se abre como se dejó).
//       Quien tenía «Ocultar las cifras al abrir la app» empieza esta primera vez
//       con las cifras ocultas, y la opción se apaga: a partir de ahí manda el
//       ojo (se puede volver a activar en Ajustes).
//
//   Versión 6 → 7 (app 2.0, sincronización):
//     - Se añade la lista de conflictos pendientes (empieza vacía). No se toca
//       ningún otro dato: la cuenta y la nube se configuran después, al entrar.
//
//   Versión 7 → 8 (app 2.1, carteras de inversión):
//     - Se añaden las posiciones de inversión y los precios de mercado (vacíos).
//
//   Versión 8 → 9 (app 2.2, transferencias entre cuentas):
//     - Se añade la lista de transferencias (empieza vacía).
// =============================================================================

// Tipo de la apariencia.
import type { Apariencia } from '@/compartido/tema';
// Lectura de repartos en cualquier formato.
import { leerRepartoOInicial } from '@/features/reparto/calculos';
// Lectura del diseño de Inicio (lo deja siempre válido).
import { leerDiseno } from '@/features/inicio/diseno';

// Versión actual del formato de los datos guardados.
export const VERSION_DATOS = 9;

// Comprueba que la apariencia guardada es una de las válidas (si no, "automático").
export function leerApariencia(valor: unknown): Apariencia {
  // Solo aceptamos los tres valores conocidos.
  return valor === 'claro' || valor === 'oscuro' ? valor : 'sistema';
}

// Adapta los datos guardados con una versión anterior al formato actual.
// Recibe los datos tal cual estaban guardados y la versión con la que se guardaron.
export function migrarDatos(guardados: unknown, version: number): Record<string, unknown> {
  // Copiamos los datos guardados (o un objeto vacío si no había nada).
  const datos: Record<string, unknown> = typeof guardados === 'object' && guardados !== null ? { ...guardados } : {};
  // De la versión 1 a la 2: reparto en secciones y apariencia.
  if (version < 2) {
    // Convertimos el reparto antiguo en la lista de secciones (o usamos el inicial).
    datos.reparto = leerRepartoOInicial(datos.reparto);
    // Añadimos la apariencia por defecto (automático: sigue al móvil).
    datos.apariencia = leerApariencia(datos.apariencia);
  }
  // De la versión 2 a la 3: categorías propias (empiezan vacías).
  if (version < 3) {
    // Si no hay lista de categorías propias, la creamos vacía.
    if (!Array.isArray(datos.categoriasPropias)) datos.categoriasPropias = [];
  }
  // De la versión 3 a la 4: idioma (si no había uno válido, español, que es como ya veía la app).
  if (version < 4) {
    // Inglés solo si ya estaba elegido; si no, español.
    datos.idioma = datos.idioma === 'en' ? 'en' : 'es';
  }
  // De la versión 4 a la 5: novedades de la 1.7 (todo vacío o como siempre).
  if (version < 5) {
    // Listas nuevas: si no existen, vacías.
    for (const campo of ['objetivos', 'presupuestos', 'suscripcionesIgnoradas']) if (!Array.isArray(datos[campo])) datos[campo] = [];
    // Diseño de Inicio válido (el de siempre si no había).
    datos.inicio = leerDiseno(datos.inicio);
    // Modo privado al abrir: solo si ya estaba activado.
    datos.privadoAlAbrir = datos.privadoAlAbrir === true;
  }
  // De la versión 5 a la 6: el ojo se recuerda.
  if (version < 6) {
    // Quien abría la app en privado sigue viéndola oculta: nada queda a la vista por sorpresa.
    datos.modoPrivado = datos.privadoAlAbrir === true;
    // Desde ahora manda el ojo.
    datos.privadoAlAbrir = false;
  }
  // De la versión 6 a la 7: sincronización (sin conflictos pendientes).
  if (version < 7) {
    // La lista empieza vacía.
    if (!Array.isArray(datos.conflictos)) datos.conflictos = [];
  }
  // De la versión 7 a la 8: carteras de inversión.
  if (version < 8) {
    // Sin inversiones todavía.
    if (!Array.isArray(datos.posiciones)) datos.posiciones = [];
    // Ni precios consultados.
    if (typeof datos.precios !== 'object' || datos.precios === null) datos.precios = {};
  }
  // De la versión 8 a la 9: transferencias entre cuentas.
  if (version < 9) {
    // Sin transferencias todavía.
    if (!Array.isArray(datos.transferencias)) datos.transferencias = [];
  }
  // Devolvemos los datos ya adaptados.
  return datos;
}
