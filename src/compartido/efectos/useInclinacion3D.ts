// =============================================================================
// INCLINACIÓN 3D AL TOCAR
// -----------------------------------------------------------------------------
// Hace que una tarjeta se incline un poco hacia donde la tocas, como una lámina
// que cede bajo el dedo, con perspectiva real y ángulos pequeños. Al soltar
// vuelve a su sitio. Se usa en el bloque del «Dinero total» y en todas las
// tarjetas que se pueden tocar (con menos inclinación).
//
// Devuelve:
//   - ref: hay que ponerla en la tarjeta (para medir dónde está).
//   - alPulsar / alSoltar: para onPressIn y onPressOut del Pressable.
//   - transformacion: la inclinación y el hundimiento a aplicar en «transform».
//   - inclinada: true mientras se toca (para acortar la sombra, por ejemplo).
// En la web, el giro se suaviza con una transición CSS (sin JavaScript). Con
// «Reducir movimiento» no hay giro ni escala (la tarjeta usa un resaltado).
// =============================================================================

// useRef guarda la referencia a la tarjeta; useState guarda la inclinación actual.
import { useRef, useState } from 'react';
// Tipos de React Native para el evento de toque y la vista medible.
import type { GestureResponderEvent, HostInstance } from 'react-native';

// ¿Hay que reducir el movimiento?
import { useMovimientoReducido } from './efectos';
// Escala de una superficie pulsada (la misma que el resto de cosas que se pulsan).
import { ESCALA_PULSADA } from './presion';

// Inclinación máxima por defecto en grados (en cada eje).
const GRADOS = 5;
// Distancia de la perspectiva en píxeles (cuanto mayor, más suave el 3D).
const PERSPECTIVA = 900;

// Estado de la inclinación: x e y van de -1 a 1 (centro = 0); null = sin tocar.
type Inclinacion = { x: number; y: number } | null;

// Hook de inclinación. "grados" es la inclinación máxima y "escala" lo que se hunde al tocar.
export function useInclinacion3D(grados: number = GRADOS, escala: number = ESCALA_PULSADA) {
  // Referencia a la tarjeta.
  const ref = useRef<HostInstance>(null);
  // Inclinación actual.
  const [inclinacion, setInclinacion] = useState<Inclinacion>(null);
  // ¿Sin animaciones?
  const reducido = useMovimientoReducido();

  // Al tocar: nos hundimos al momento y, en cuanto medimos la tarjeta, nos inclinamos hacia el dedo.
  function alPulsar(evento: GestureResponderEvent) {
    // Posición del dedo en la pantalla.
    const { pageX, pageY } = evento.nativeEvent;
    // De inmediato, hundida y sin inclinar (la medición llega un instante después).
    setInclinacion({ x: 0, y: 0 });
    // Medimos la tarjeta en la pantalla (posición y tamaño).
    ref.current?.measure((_x, _y, ancho, alto, izquierda, arriba) => {
      // Si no se pudo medir, nos quedamos como estamos.
      if (!ancho || !alto) return;
      // Punto tocado entre -1 y 1 en cada eje (0 = centro).
      const x = Math.max(-1, Math.min(1, ((pageX - izquierda) / ancho) * 2 - 1));
      // Lo mismo en vertical.
      const y = Math.max(-1, Math.min(1, ((pageY - arriba) / alto) * 2 - 1));
      // Guardamos la inclinación.
      setInclinacion({ x, y });
    });
  }

  // Al soltar: vuelve a su sitio.
  function alSoltar() {
    // Sin inclinación.
    setInclinacion(null);
  }

  // Transformación: perspectiva, giro hacia el dedo y hundimiento (las mismas piezas siempre, para que se anime).
  const transformacion =
    inclinacion && !reducido
      ? [
          { perspective: PERSPECTIVA }, // Profundidad.
          { rotateX: `${(-inclinacion.y * grados).toFixed(2)}deg` }, // Tocar abajo inclina el borde de abajo hacia dentro.
          { rotateY: `${(inclinacion.x * grados).toFixed(2)}deg` }, // Tocar a la derecha inclina el borde derecho hacia dentro.
          { scale: escala }, // Se hunde un poco.
        ]
      : [{ perspective: PERSPECTIVA }, { rotateX: '0deg' }, { rotateY: '0deg' }, { scale: 1 }]; // En reposo (o sin movimiento).

  // Devolvemos lo necesario.
  return { ref, alPulsar, alSoltar, transformacion, inclinada: inclinacion !== null };
}
