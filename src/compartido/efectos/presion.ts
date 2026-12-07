// =============================================================================
// EFECTO DE PULSAR (1.7.6)
// -----------------------------------------------------------------------------
// Todo lo que se puede tocar (botones, filas, accesos rápidos, opciones...)
// responde igual, como en iOS: al apoyar el dedo se hunde un poco (escala 0,97
// en 100 ms) y al soltar vuelve con un muelle suave (unos 380 ms, sin rebote
// exagerado). Solo se animan transform, opacity y box-shadow.
//   - En la web es una transición CSS: la hace el navegador en la tarjeta
//     gráfica, sin JavaScript. La transición que cuenta es la del estado al que
//     se llega: al pulsar manda la rápida; al soltar, la del muelle.
//   - En el móvil el estilo cambia de golpe (sin coste extra).
//   - Con «Reducir movimiento» no hay escala: solo se aclara un poco (opacidad).
// Este archivo guarda las piezas puras (medidas y estilos); NADIE las usa a mano:
// el componente `Pulsable` (componentes/Pulsable.tsx) es el módulo profundo que
// las junta y el único sitio que debe dibujar algo pulsable.
// =============================================================================

// Platform distingue la web; ViewStyle es el tipo de un estilo de caja.
import { Platform, type ViewStyle } from 'react-native';

// Curvas de movimiento del tema.
import { curvas } from '../tema';

// Lo que tarda en volver al soltar (milisegundos).
const DURACION_SOLTAR = 380;
// Lo que tarda en hundirse al apoyar el dedo (milisegundos).
const DURACION_PULSAR = 100;
// Escala de una superficie pulsada.
export const ESCALA_PULSADA = 0.97;
// Opacidad de una superficie pulsada cuando no hay movimiento (resaltado en lugar de escala).
const OPACIDAD_PULSADA = 0.7;
// Duración por defecto de la vuelta al soltar (la usa también Pulsable).
export const DURACION_VUELTA = DURACION_SOLTAR;

// Transición «de vuelta» (solo web): es la que se usa al soltar. "duracion" en milisegundos.
export function transicionPresion(duracion = DURACION_VUELTA): ViewStyle {
  // Fuera de la web no hay transición CSS.
  if (Platform.OS !== 'web') return {};
  // Anima lo que cambia al pulsar, con el muelle suave; el puntero indica que se puede tocar.
  return {
    transitionProperty: 'transform, opacity, box-shadow', // Solo estas tres cosas.
    transitionDuration: `${duracion}ms`, // Cuánto tarda en volver.
    transitionTimingFunction: curvas.muelle, // Muelle suave.
    cursor: 'pointer', // Mano al pasar el ratón.
  } as ViewStyle;
}

// Estilo de una superficie mientras se pulsa (null si no se pulsa). "reducido" = sin movimiento; "escala" = hundimiento.
function estiloPresion(pulsado: boolean, reducido: boolean, escala: number = ESCALA_PULSADA): ViewStyle | null {
  // Sin pulsar no hay nada que añadir: manda la transición de vuelta.
  if (!pulsado) return null;
  // Al hundirse, la transición es la rápida (solo web).
  const hundirse = (Platform.OS === 'web' ? { transitionDuration: `${DURACION_PULSAR}ms`, transitionTimingFunction: 'ease-out' } : {}) as ViewStyle;
  // Sin movimiento: solo se aclara.
  if (reducido) return { opacity: OPACIDAD_PULSADA, ...hundirse };
  // Con movimiento: se encoge un poco.
  return { transform: [{ scale: escala }], ...hundirse };
}

// Tipos de cosa pulsable: botón (se hunde), fila de lista (se resalta como en iOS) o tarjeta (se hunde e inclina).
export type VariantePulsable = 'boton' | 'fila' | 'tarjeta';

// Datos que decide el estilo de una superficie pulsada.
export interface OpcionesPulsado {
  variante: VariantePulsable; // Tipo de superficie.
  pulsado: boolean; // ¿Hay un dedo encima?
  reducido: boolean; // ¿«Reducir movimiento»?
  relleno: string; // Color del resaltado de las filas (el gris translúcido del tema).
  sombraPulsada?: string; // Sombra más corta mientras se pulsa (si quien llama la pide).
  escala?: number; // Hundimiento de los botones (por defecto, el de todos).
}

// Estilo que se añade MIENTRAS se pulsa (null si no se pulsa): el resolutor puro que usa Pulsable.
export function estiloPulsado({ variante, pulsado, reducido, relleno, sombraPulsada, escala }: OpcionesPulsado): ViewStyle | null {
  // Sin pulsar no hay nada que añadir.
  if (!pulsado) return null;
  // Sombra corta si se pidió (la superficie se acerca al fondo).
  const sombra = (sombraPulsada ? { boxShadow: sombraPulsada } : {}) as ViewStyle;
  // Fila: resaltado de fondo, con o sin movimiento (no es movimiento, es color).
  if (variante === 'fila') return { backgroundColor: relleno, ...sombra };
  // Tarjeta: el hundimiento y el giro los pone la inclinación 3D; aquí solo la sombra y, sin movimiento, el resaltado.
  if (variante === 'tarjeta') return { ...sombra, ...(reducido ? estiloPresion(true, true) : null) };
  // Botón: se hunde (o se aclara sin movimiento) y acorta la sombra.
  return { ...estiloPresion(true, reducido, escala), ...sombra };
}
