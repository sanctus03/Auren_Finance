// =============================================================================
// HUECO EN LA ESQUINA
// -----------------------------------------------------------------------------
// Píxeles que la cabecera de una tarjeta deja libres a la derecha porque encima
// hay algo (en Inicio, las tres rayas para ordenar los bloques). Es 0 en todas
// partes salvo donde se indique.
// =============================================================================

// Contexto de React: un valor que leen los componentes de dentro.
import { createContext } from 'react';

// Sin nada encima, sin hueco.
export const HuecoEsquina = createContext(0);
