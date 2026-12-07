// =============================================================================
// BARRA DE PESTAÑAS FLOTANTE DE CRISTAL
// -----------------------------------------------------------------------------
// Sustituye a la barra de pestañas de siempre por una cápsula de cristal que
// flota sobre el contenido (como la de iOS):
//   - Lo que pasa por detrás se ve desenfocado (cristal de verdad: solo flota
//     lo que es cristal).
//   - UNA sola pastilla de selección se desliza hasta la pestaña activa con la
//     curva de iOS (unos 420 ms).
//   - La pestaña activa pasa a su icono relleno y al color de la marca; las
//     demás, en gris.
// Rendimiento: en la web el deslizamiento es una transición CSS de transform
// (lo hace el navegador en la tarjeta gráfica, aunque la pestaña nueva aún se
// esté dibujando); en el móvil es un Animated con el driver nativo. Con
// «Reducir movimiento» la pastilla salta sin deslizarse.
// =============================================================================

// useEffect anima la pastilla; useState guarda el ancho medido y el valor animado.
import { useEffect, useState } from 'react';
// Componentes y utilidades de React Native.
import { Animated, Easing, Platform, Text, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';
// Tipo de las propiedades que el navegador de pestañas pasa a la barra.
import type { BottomTabBarProps } from 'expo-router/js-tabs';

// Tema visual y utilidades del cristal.
import { crearEstilos, curvas, espacio, radio, useTema, vidrio } from '../tema';
// ¿Hay que reducir el movimiento?
import { useMovimientoReducido } from '../efectos/efectos';
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from '../componentes/Pulsable';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '../idioma/traducir';

// Lo que tarda la pastilla en deslizarse (milisegundos).
const DURACION = 420;

// Alto de la cápsula.
export const ALTO_BARRA = 64;
// Relleno interior de la cápsula (entre el borde y la pastilla de selección).
const RELLENO = 5;
// Ancho máximo de la cápsula (en tablets y ordenadores no se estira de más).
const ANCHO_MAXIMO = 520;

// Distancia de la cápsula al borde de abajo: encima de la barra de inicio del iPhone (o 12 px si no hay).
export function separacionInferior(margenInferior: number): number {
  // Con barra de inicio, un poco por encima; sin ella, 12 px.
  return margenInferior > 0 ? Math.round(margenInferior * 0.55) : 12;
}

// Espacio total que ocupa la barra desde abajo (para que el contenido no quede tapado).
export function huecoBarraPestanas(margenInferior: number): number {
  // Separación + alto de la cápsula.
  return separacionInferior(margenInferior) + ALTO_BARRA;
}

// Componente de la barra (lo usa src/app/(pestanas)/_layout.tsx en "tabBar").
export function BarraPestanas({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // ¿Sin animaciones?
  const reducido = useMovimientoReducido();
  // Ancho de la cápsula (se mide al dibujarla).
  const [ancho, setAncho] = useState(0);
  // Número de pestañas.
  const numero = state.routes.length;
  // Ancho de cada pestaña.
  const anchoPestana = ancho > 0 ? (ancho - RELLENO * 2) / numero : 0;
  // Posición de la pastilla: la pestaña activa por el ancho de cada una.
  const destino = state.index * anchoPestana;
  // Valor animado de la posición (solo en el móvil).
  const [posicion] = useState(() => new Animated.Value(destino));

  // En el móvil, la pastilla se desliza hasta la pestaña activa con la curva de iOS.
  useEffect(() => {
    // En la web lo hace la transición CSS.
    if (Platform.OS === 'web') return;
    // Sin movimiento: salto directo.
    if (reducido) {
      // Posición final al momento.
      posicion.setValue(destino);
      // Nada más.
      return;
    }
    // Deslizamiento con la curva de iOS.
    Animated.timing(posicion, { toValue: destino, duration: DURACION, easing: Easing.bezier(0.32, 0.72, 0, 1), useNativeDriver: true }).start();
  }, [destino, posicion, reducido]);

  // Guarda el ancho de la cápsula al medirla.
  function alMedir(evento: LayoutChangeEvent) {
    // Ancho medido.
    setAncho(evento.nativeEvent.layout.width);
  }

  // Estilo de la posición de la pastilla: en la web, transición CSS; en el móvil, el valor animado.
  const estiloPosicion =
    Platform.OS === 'web'
      ? ({
          transform: [{ translateX: destino }], // Posición final...
          transitionProperty: reducido ? 'none' : 'transform', // ...a la que llega deslizándose...
          transitionDuration: `${DURACION}ms`, // ...en unos 420 ms...
          transitionTimingFunction: curvas.ios, // ...con la curva de iOS.
        } as ViewStyle)
      : { transform: [{ translateX: posicion }] };

  // Dibujamos la barra.
  return (
    <View
      style={[estilos.zona, { bottom: separacionInferior(insets.bottom) }]} // Flota sobre el borde de abajo.
      pointerEvents="box-none" // Solo la cápsula recibe toques.
      role="navigation" // Zona de navegación (los lectores de pantalla la encuentran entre las «zonas» de la página).
      accessibilityLabel={t('Secciones de la app')} // Nombre de la zona.
    >
      {/* Cápsula de cristal. */}
      <View
        style={estilos.pildora} // Cristal, desenfoque y sombra.
        onLayout={alMedir} // Mide el ancho.
        accessibilityRole="tablist" // Es una lista de pestañas.
      >
        {/* Pastilla única de la pestaña activa (cuando ya se conoce el ancho). */}
        {anchoPestana > 0 ? (
          <Animated.View pointerEvents="none" style={[estilos.seleccion, { width: anchoPestana }, estiloPosicion]} />
        ) : null}
        {/* Una pestaña por ruta. */}
        {state.routes.map((ruta, indice) => {
          // Opciones de la pestaña (título, icono...).
          const { options } = descriptors[ruta.key];
          // ¿Es la activa?
          const activa = indice === state.index;
          // Texto de la pestaña.
          const etiqueta = typeof options.tabBarLabel === 'string' ? options.tabBarLabel : (options.title ?? ruta.name);
          // Color del icono y del texto.
          const color = activa ? colores.primario : colores.textoSecundario;
          // Al tocar: avisamos (por si alguien lo quiere cancelar) y cambiamos de pestaña.
          const alTocar = () => {
            // Aviso "tabPress" (lo usa, por ejemplo, el "subir arriba al tocar otra vez").
            const evento = emitter.emit({ type: 'tabPress', target: ruta.key, canPreventDefault: true });
            // Si no es la activa y nadie lo ha cancelado, cambiamos.
            if (!activa && !evento.defaultPrevented) navigateToTab(ruta.key);
          };
          // Pestaña pulsable.
          return (
            <Pulsable
              key={ruta.key} // Clave única.
              onPress={alTocar} // Cambia de pestaña.
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: ruta.key })} // Pulsación larga.
              accessibilityRole="tab" // Es una pestaña.
              aria-selected={activa} // ¿Elegida?
              accessibilityLabel={options.tabBarAccessibilityLabel ?? etiqueta} // Texto leído.
              style={estilos.pestana} // Estilo (se hunde un poco al pulsar).
            >
              {/* Icono: relleno y del color de la marca si está activa; de contorno y gris si no. */}
              <View>{options.tabBarIcon?.({ focused: activa, color, size: 24 })}</View>
              {/* Nombre de la pestaña. */}
              <Text style={[estilos.etiqueta, { color }]} numberOfLines={1}>
                {etiqueta}
              </Text>
            </Pulsable>
          );
        })}
      </View>
    </View>
  );
}

// Estilos (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Zona de abajo donde flota la cápsula (no tapa toques fuera de ella).
  zona: { position: 'absolute', left: espacio.m, right: espacio.m, alignItems: 'center' },
  // Cápsula de cristal fino: relleno translúcido, desenfoque, filo de luz, contorno y sombra suave.
  pildora: {
    ...vidrio(c, 'grueso'), // Cristal de verdad (solo lo que flota), el más tupido: no deja leer lo de detrás.
    width: '100%', // Todo el ancho...
    maxWidth: ANCHO_MAXIMO, // ...hasta el máximo.
    height: ALTO_BARRA, // Alto fijo.
    borderRadius: radio.total, // Forma de cápsula.
    flexDirection: 'row', // Pestañas en fila.
    alignItems: 'center', // Centradas en vertical.
    padding: RELLENO, // Relleno interior.
  },
  // Pastilla de selección: un gris suave que se desliza bajo la pestaña activa.
  seleccion: {
    position: 'absolute', // Encima del fondo, debajo de los iconos.
    left: RELLENO, // Empieza tras el relleno.
    top: RELLENO, // Arriba.
    bottom: RELLENO, // Abajo.
    borderRadius: radio.total, // Cápsula.
    backgroundColor: c.relleno, // Gris suave.
  },
  // Cada pestaña ocupa lo mismo.
  pestana: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center', gap: 2 },
  // Nombre de la pestaña: pequeño, sin cortes en letras con "rabito".
  etiqueta: { fontSize: 10.5, fontWeight: '600', lineHeight: 13 },
}));
