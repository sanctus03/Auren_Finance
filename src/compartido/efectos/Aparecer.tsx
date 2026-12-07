// =============================================================================
// APARECER (ANIMACIÓN DE ENTRADA)
// -----------------------------------------------------------------------------
// Envuelve un bloque para que, al aparecer, suba 12 px desde abajo mientras se
// hace visible (380 ms, con la curva de salida del tema). Sin giros ni cambios
// de tamaño. La pantalla (Pantalla.tsx) lo pone a cada bloque con un pequeño
// retraso entre uno y otro (35 ms, hasta 6 bloques), para que entren en cascada.
//
// Solo se reproduce la PRIMERA vez que el bloque se monta:
//   - Las pestañas ocultas se guardan con <Activity>: al volver a verlas, el
//     navegador reiniciaría cualquier animación CSS que siga puesta. Por eso, al
//     acabar (o si la pestaña se oculta antes de acabar), se quita la animación.
//
// Rendimiento:
//   - En la web es una animación CSS: la hace el navegador en la tarjeta
//     gráfica, sin usar JavaScript mientras dura.
//   - En el móvil usa Animated con el «driver nativo».
//   - Al terminar, el bloque queda sin ninguna transformación (no deja capas extra).
// Con «Reducir movimiento» (del móvil o de Ajustes) es una caja normal.
// =============================================================================

// ReactNode es "algo que se dibuja"; los efectos arrancan la animación; useState guarda el valor animado.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
// Animated anima en el móvil; Easing da la curva; Platform distingue la web; StyleSheet crea estilos; View es una caja.
import { Animated, Easing, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

// Curva del tema.
import { curvas } from '../tema';
// Saber si hay que reducir el movimiento.
import { useMovimientoReducido } from './efectos';

// Duración de la entrada en milisegundos.
const DURACION = 380;
// Cuánto sube al entrar, en píxeles.
const SUBIDA = 12;
// Si el bloque se vuelve a ver pasado este tiempo desde que se montó, ya no se anima (es una pestaña que vuelve).
const MARGEN_REVISTA = 100;

// Propiedades.
interface Props {
  children: ReactNode; // Lo que aparece.
  retraso?: number; // Milisegundos de espera antes de empezar (para la cascada).
  estilo?: StyleProp<ViewStyle>; // Estilos extra de la caja.
}

// Componente Aparecer.
export function Aparecer({ children, retraso = 0, estilo }: Props) {
  // ¿Hay que reducir el movimiento?
  const reducido = useMovimientoReducido();
  // ¿Ya terminó la entrada? (entonces es una caja normal).
  const [terminada, setTerminada] = useState(false);
  // Momento en que se montó (0 = aún no).
  const montada = useRef(0);
  // Antes de pintar: si el bloque vuelve a verse tras haberse ocultado (pestaña congelada), quitamos la
  // animación para que el navegador no la reinicie. Los efectos «de diseño» se repiten al volver a verse.
  useLayoutEffect(() => {
    // Solo en la web (en el móvil la animación nativa no se reinicia).
    if (Platform.OS !== 'web') return;
    // Primera vez: apuntamos cuándo se montó.
    if (montada.current === 0) montada.current = Date.now();
    // Si vuelve a verse mucho después de montarse, es una pestaña que regresa: sin animación.
    else if (Date.now() - montada.current > MARGEN_REVISTA) setTerminada(true);
  }, []);
  // Al montar, apuntamos cuándo termina la entrada (retraso + duración + un margen). Solo importa en la web.
  useEffect(() => {
    // En el móvil la animación nativa ya acaba quieta: no hace falta.
    if (Platform.OS !== 'web') return;
    // Temporizador de fin.
    const temporizador = setTimeout(() => setTerminada(true), retraso + DURACION + 80);
    // Si el bloque desaparece antes (o se oculta la pestaña), lo cancelamos.
    return () => clearTimeout(temporizador);
  }, [retraso]);
  // Sin movimiento: una caja normal.
  if (reducido) return <View style={estilo}>{children}</View>;
  // En la web: animación CSS mientras dura (el retraso va en línea; el resto en la clase
  // precompilada) y, al terminar, la misma caja sin animación (mismo tipo: no se rehace nada dentro).
  if (Platform.OS === 'web') {
    // Caja con o sin la animación.
    return <View style={[terminada ? null : estilosWeb.aparecer, !terminada && retraso > 0 ? ({ animationDelay: `${retraso}ms` } as ViewStyle) : null, estilo]}>{children}</View>;
  }
  // En el móvil: animación nativa.
  return (
    <AparecerNativo retraso={retraso} estilo={estilo}>
      {children}
    </AparecerNativo>
  );
}

// Versión del móvil con Animated (driver nativo).
function AparecerNativo({ children, retraso = 0, estilo }: Props) {
  // Progreso de la animación: 0 = escondido, 1 = en su sitio.
  const [progreso] = useState(() => new Animated.Value(0));
  // Al montar, animamos de 0 a 1.
  useEffect(() => {
    // Animación con su curva y retraso.
    const animacion = Animated.timing(progreso, {
      toValue: 1, // Hasta el final.
      duration: DURACION, // Duración.
      delay: retraso, // Espera para la cascada.
      easing: Easing.bezier(0.22, 1, 0.36, 1), // Misma curva que la de salida del tema.
      useNativeDriver: true, // La hace el móvil sin pasar por JavaScript.
    });
    // Arranca.
    animacion.start();
    // Si el bloque desaparece antes de acabar, la paramos.
    return () => animacion.stop();
  }, [progreso, retraso]);
  // Estilos animados: transparencia y subida.
  const animado = {
    opacity: progreso, // De invisible a visible.
    transform: [{ translateY: progreso.interpolate({ inputRange: [0, 1], outputRange: [SUBIDA, 0] }) }], // Sube 12 px.
  };
  // Caja animada.
  return <Animated.View style={[estilo, animado]}>{children}</Animated.View>;
}

// Estilos de la web. "animationKeyframes" es propio de React Native Web (crea la animación CSS);
// "as ViewStyle" solo calma al comprobador de tipos, que no lo conoce.
const estilosWeb = StyleSheet.create({
  // Entrada: de 12 px más abajo e invisible a su sitio.
  aparecer: {
    animationKeyframes: [
      {
        // Punto de partida: 12 px más abajo e invisible.
        '0%': { opacity: 0, transform: `translateY(${SUBIDA}px)` },
        // Final: en su sitio (sin transformación).
        '100%': { opacity: 1, transform: 'none' },
      },
    ],
    animationDuration: `${DURACION}ms`, // Duración.
    animationTimingFunction: curvas.salida, // Curva de salida del tema.
    animationFillMode: 'backwards', // Durante el retraso ya está escondida; al acabar no deja nada aplicado.
  } as ViewStyle,
});
