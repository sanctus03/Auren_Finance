// =============================================================================
// PULSABLE (1.7.6)
// -----------------------------------------------------------------------------
// MÓDULO PROFUNDO: la única forma de dibujar algo que se toca. Su interfaz es
// pequeña (onPress, variante, style, children) y esconde todo el efecto de
// pulsar para que no se repita en cada pantalla:
//   - 'boton'   : se hunde (escala 0,97 en 100 ms) y vuelve con un muelle suave.
//   - 'fila'    : fila de lista como en iOS: se resalta con el gris `relleno`, sin escala.
//   - 'tarjeta' : se hunde y se inclina hacia el dedo (inclinación 3D).
//   - Con «Reducir movimiento» no hay escala ni giro: solo se aclara (los botones y
//     tarjetas) o se resalta (las filas).
//   - En la web, la transición de vuelta la hace el navegador (CSS, sin JavaScript).
//   - Sombra más corta mientras se pulsa, si quien lo usa la pide (`sombraPulsada`).
// Pasa tal cual el resto de propiedades de Pressable (accessibilityRole, aria-*, hitSlop...).
// Los cálculos de estilo son puros y están en `efectos/presion.ts` (con sus pruebas).
// =============================================================================

// ReactNode es "cualquier cosa dibujable"; ReactNode y StyleProp tipan los hijos y los estilos.
import type { ReactNode } from 'react';
// Pressable detecta toques; los tipos describen sus propiedades y los estilos.
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

// Colores del modo actual y sombra elevada (para la sombra corta).
import { elevacion, useTema } from '../tema';
// ¿Hay que reducir el movimiento?
import { useMovimientoReducido } from '../efectos/efectos';
// Piezas puras del efecto de pulsar.
import { DURACION_VUELTA, estiloPulsado, transicionPresion, type VariantePulsable } from '../efectos/presion';
// Inclinación 3D de las tarjetas.
import { useInclinacion3D } from '../efectos/useInclinacion3D';

// Propiedades: las de Pressable, salvo style y children, que aquí pueden depender de «pulsado».
export interface PropsPulsable extends Omit<PressableProps, 'style' | 'children'> {
  variante?: VariantePulsable; // Tipo de superficie (por defecto, botón).
  style?: StyleProp<ViewStyle> | ((pulsado: boolean) => StyleProp<ViewStyle>); // Estilo fijo o según esté pulsado.
  children?: ReactNode | ((pulsado: boolean) => ReactNode); // Contenido fijo o según esté pulsado.
  sombraPulsada?: boolean | string; // true = sombra corta de material; texto = esa sombra; sin valor = no cambia.
  grados?: number; // Solo tarjetas: inclinación máxima en grados (por defecto, 3).
  escala?: number; // Hundimiento (por defecto, el de todos: 0,97).
  duracionVuelta?: number; // Milisegundos de la vuelta al soltar en la web (por defecto, 380).
  sinEfecto?: boolean; // true = sin efecto de pulsar (por ejemplo, el segmento de un selector segmentado).
}

// Componente Pulsable.
export function Pulsable({
  variante = 'boton',
  style,
  children,
  sombraPulsada,
  grados = 3,
  escala,
  duracionVuelta = DURACION_VUELTA,
  sinEfecto,
  onPressIn,
  onPressOut,
  ...resto
}: PropsPulsable) {
  // Colores del modo actual.
  const { colores } = useTema();
  // ¿Sin animaciones?
  const reducido = useMovimientoReducido();
  // Inclinación 3D (solo se aplica en las tarjetas; el hook se llama siempre para respetar las reglas de React).
  const { ref, alPulsar, alSoltar, transformacion } = useInclinacion3D(grados, escala);
  // ¿Es una tarjeta que se inclina?
  const inclina = variante === 'tarjeta' && !sinEfecto;
  // Sombra corta ya resuelta (true = la de material pulsado).
  const sombra = sombraPulsada === true ? elevacion(colores, 1, true) : sombraPulsada || undefined;
  // Devolvemos el Pressable con el efecto.
  return (
    <Pressable
      {...resto} // Accesibilidad, aria-*, hitSlop, disabled...
      ref={inclina ? ref : undefined} // Para medir dónde está la tarjeta (inclinación hacia el dedo).
      onPressIn={(evento) => {
        // La tarjeta se hunde y se inclina hacia el dedo.
        if (inclina) alPulsar(evento);
        // Y se avisa a quien lo usa.
        onPressIn?.(evento);
      }}
      onPressOut={(evento) => {
        // La tarjeta vuelve a su sitio.
        if (inclina) alSoltar();
        // Y se avisa a quien lo usa.
        onPressOut?.(evento);
      }}
      style={({ pressed }) => [
        sinEfecto ? null : transicionPresion(duracionVuelta), // Transición de vuelta (web).
        typeof style === 'function' ? style(pressed) : style, // Estilo de quien lo usa.
        inclina ? { transform: transformacion } : null, // Inclinación y hundimiento de las tarjetas.
        sinEfecto ? null : estiloPulsado({ variante, pulsado: pressed, reducido, relleno: colores.relleno, sombraPulsada: sombra, escala }), // Efecto mientras se pulsa.
      ]}
    >
      {({ pressed }) => (typeof children === 'function' ? children(pressed) : children)}
    </Pressable>
  );
}
