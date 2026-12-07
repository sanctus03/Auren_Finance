// =============================================================================
// TRADUCCIÓN DE LOS TEXTOS DE LA APP
// -----------------------------------------------------------------------------
// Los textos de la app están escritos en español directamente en el código,
// envueltos en t(...):
//
//     <Text>{t('Añadir cuenta')}</Text>
//     t('Saldo de {0}', cuenta.nombre)   // {0}, {1}... se sustituyen por los valores.
//
// t() busca el texto en el diccionario del idioma elegido (por ahora solo
// inglés, en en.ts) y devuelve la traducción. Si el idioma es español, o si un
// texto aún no está traducido, devuelve el original en español.
//
// El idioma actual lo fija el almacén de datos (fijarIdioma) al arrancar y cada
// vez que cambias el idioma en Ajustes → Apariencia. Las pantallas se
// vuelven a dibujar solas porque useTema está atento al idioma.
// =============================================================================

// Tipo con los idiomas disponibles.
import type { Idioma } from './idiomas';
// Diccionario español → inglés.
import { en } from './en';

// Idioma que se está usando ahora mismo (español hasta que el almacén diga otra cosa).
let idiomaActual: Idioma = 'es';

// Cambia el idioma de los textos (lo llama el almacén de datos).
export function fijarIdioma(idioma: Idioma): void {
  // Guardamos el idioma nuevo.
  idiomaActual = idioma;
}

// Devuelve el idioma actual ('es' o 'en').
export function idiomaDeLaApp(): Idioma {
  // Idioma guardado.
  return idiomaActual;
}

// Espacio que no se puede partir: el de «10 %» (así el «%» nunca baja solo a la línea siguiente).
const ANTES_DE_PORCENTAJE = /\u0020%/g;

// Traduce un texto al idioma actual y sustituye {0}, {1}... por los valores dados.
export function t(texto: string, ...valores: (string | number)[]): string {
  // En inglés buscamos la traducción; si no existe (o en español), usamos el original.
  const traducido = idiomaActual === 'en' ? (en[texto] ?? texto) : texto;
  // Con valores: cada {n} se cambia por el valor n (o nada, si falta). Sin valores, el texto tal cual.
  const completo = valores.length === 0 ? traducido : traducido.replace(/\{(\d+)\}/g, (_, posicion: string) => String(valores[Number(posicion)] ?? ''));
  // El espacio de antes de cada «%» pasa a ser un espacio fijo (solo si hay alguno, para no copiar el texto).
  return completo.includes(' %') ? completo.replace(ANTES_DE_PORCENTAJE, '\u00A0%') : completo;
}
