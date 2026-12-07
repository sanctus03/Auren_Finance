// =============================================================================
// BARRA DE PESTAÑAS FLOTANTE DE CRISTAL
// -----------------------------------------------------------------------------
// Sustituye a la barra de pestañas de siempre por una "píldora" de cristal que
// flota sobre el contenido (como la de iOS 26):
//   - Lo que pasa por detrás se ve desenfocado.
//   - Una burbuja de cristal marca la pestaña activa y se desliza con un
//     pequeño rebote cuando cambias de pestaña.
//   - El icono de la pestaña activa se rellena y crece un poco.
// Rendimiento: en la web el deslizamiento es una transición CSS (lo hace el
// navegador en la tarjeta gráfica, aunque la pestaña nueva aún se esté
// dibujando); en el móvil es un muelle de Animated con el driver nativo.
// =============================================================================

// useEffect anima la burbuja; useState guarda el ancho medido y el valor animado.
import { useEffect, useState } from 'react';
// Componentes y utilidades de React Native.
import { Animated, Platform, Pressable, Text, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';
// Tipo de las propiedades que el navegador de pestañas pasa a la barra.
import type { BottomTabBarProps } from 'expo-router/js-tabs';

// Tema visual y utilidades del cristal.
import { crearEstilos, desenfoque, espacio, radio, REFLEJO_LENTE, reflejoCristal, sombraCristal, sombraLente, useTema } from '../tema';
// ¿Hay que reducir el movimiento?
import { useMovimientoReducido } from '../efectos/efectos';
// Rebote de gelatina.
import { transicionGelatina } from '../efectos/gelatina';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '../idioma/traducir';

// Alto de la píldora.
export const ALTO_BARRA = 64;
// Relleno interior de la píldora (entre el borde y la burbuja).
const RELLENO = 5;
// Ancho máximo de la píldora (en tablets y ordenadores no se estira de más).
const ANCHO_MAXIMO = 520;

// Distancia de la píldora al borde de abajo: encima de la barra de inicio del iPhone (o 12 px si no hay).
export function separacionInferior(margenInferior: number): number {
  // Con barra de inicio, un poco por encima; sin ella, 12 px.
  return margenInferior > 0 ? Math.round(margenInferior * 0.55) : 12;
}

// Espacio total que ocupa la barra desde abajo (para que el contenido no quede tapado).
export function huecoBarraPestanas(margenInferior: number): number {
  // Separación + alto de la píldora.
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
  // Ancho de la píldora (se mide al dibujarla).
  const [ancho, setAncho] = useState(0);
  // Número de pestañas.
  const numero = state.routes.length;
  // Ancho de cada pestaña.
  const anchoPestana = ancho > 0 ? (ancho - RELLENO * 2) / numero : 0;
  // Posición de la burbuja: la pestaña activa por el ancho de cada una.
  const destino = state.index * anchoPestana;
  // Valor animado de la posición (solo en el móvil).
  const [posicion] = useState(() => new Animated.Value(destino));

  // En el móvil, la burbuja se desliza con un muelle hasta la pestaña activa.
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
    // Muelle con un pequeño rebote.
    Animated.spring(posicion, { toValue: destino, useNativeDriver: true, speed: 18, bounciness: 7 }).start();
  }, [destino, posicion, reducido]);

  // Guarda el ancho de la píldora al medirla.
  function alMedir(evento: LayoutChangeEvent) {
    // Ancho medido.
    setAncho(evento.nativeEvent.layout.width);
  }

  // Estilo de la posición de la burbuja: en la web, transición CSS; en el móvil, el valor animado.
  const estiloPosicion =
    Platform.OS === 'web'
      ? ({
          transform: [{ translateX: destino }], // Posición final...
          transitionProperty: reducido ? 'none' : 'transform', // ...a la que llega deslizándose...
          transitionDuration: '460ms', // ...en casi medio segundo...
          transitionTimingFunction: 'cubic-bezier(0.34, 1.4, 0.64, 1)', // ...con un pequeño rebote al final.
        } as ViewStyle)
      : { transform: [{ translateX: posicion }] };

  // Dibujamos la barra.
  return (
    <View
      style={[estilos.zona, { bottom: separacionInferior(insets.bottom) }]} // Flota sobre el borde de abajo.
      pointerEvents="box-none" // Solo la píldora recibe toques.
      role="navigation" // Zona de navegación (los lectores de pantalla la encuentran entre las «zonas» de la página).
      accessibilityLabel={t('Secciones de la app')} // Nombre de la zona.
    >
      {/* Píldora de cristal. */}
      <View
        style={[estilos.pildora, desenfoque(colores, 26) as ViewStyle, { boxShadow: sombraCristal(colores, 3) } as ViewStyle]} // Cristal, desenfoque y sombra.
        onLayout={alMedir} // Mide el ancho.
        accessibilityRole="tablist" // Es una lista de pestañas.
      >
        {/* Burbuja de la pestaña activa (cuando ya se conoce el ancho). */}
        {anchoPestana > 0 ? (
          <Animated.View pointerEvents="none" style={[estilos.burbuja, { width: anchoPestana }, estiloPosicion]} />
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
            <Pressable
              key={ruta.key} // Clave única.
              onPress={alTocar} // Cambia de pestaña.
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: ruta.key })} // Pulsación larga.
              accessibilityRole="tab" // Es una pestaña.
              aria-selected={activa} // ¿Elegida?
              accessibilityLabel={options.tabBarAccessibilityLabel ?? etiqueta} // Texto leído.
              style={({ pressed }) => [estilos.pestana, pressed && estilos.pulsada]} // Estilo.
            >
              {/* Icono (relleno si está activa) que crece un poco al elegirla. */}
              <View style={[estilos.icono, activa && !reducido && estilos.iconoActivo]}>
                {options.tabBarIcon?.({ focused: activa, color, size: 23 })}
              </View>
              {/* Nombre de la pestaña. */}
              <Text style={[estilos.etiqueta, { color }, activa && estilos.etiquetaActiva]} numberOfLines={1}>
                {etiqueta}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// Estilos (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Zona de abajo donde flota la píldora (no tapa toques fuera de ella).
  zona: { position: 'absolute', left: espacio.m, right: espacio.m, alignItems: 'center' },
  // Píldora de cristal.
  pildora: {
    width: '100%', // Todo el ancho...
    maxWidth: ANCHO_MAXIMO, // ...hasta el máximo.
    height: ALTO_BARRA, // Alto fijo.
    borderRadius: radio.total, // Forma de píldora.
    flexDirection: 'row', // Pestañas en fila.
    alignItems: 'center', // Centradas en vertical.
    padding: RELLENO, // Relleno interior.
    backgroundColor: c.cristalBarra, // Cristal.
    backgroundImage: reflejoCristal(c), // Reflejos del cristal (velo arriba, esquina y luz que sale por abajo).
    borderWidth: 1, // Canto fino...
    borderColor: c.cristalBorde, // ...luminoso.
  },
  // Burbuja que marca la pestaña activa: una lente de cristal en 3D tintada del color de la marca.
  burbuja: {
    position: 'absolute', // Encima del fondo, debajo de los iconos.
    left: RELLENO, // Empieza tras el relleno.
    top: RELLENO, // Arriba.
    bottom: RELLENO, // Abajo.
    borderRadius: radio.total, // Píldora.
    backgroundColor: c.primarioSuave, // Tinte suave de la marca.
    borderWidth: 1, // Canto...
    borderColor: c.cristalBorde, // ...luminoso.
    backgroundImage: REFLEJO_LENTE, // Reflejo de canica arriba a la izquierda.
    boxShadow: sombraLente(c, c.primario), // Volumen: brillo arriba, borde de abajo teñido y sombra corta.
  },
  // Cada pestaña ocupa lo mismo.
  pestana: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center', gap: 2, ...transicionGelatina() },
  // Mientras se pulsa, se encoge un poco (como si se hundiera).
  pulsada: { transform: [{ scale: 0.92 }] },
  // Caja del icono (con transición del tamaño en la web, con rebote).
  icono: transicionGelatina(420), // El icono elegido crece con un rebote de gelatina.
  // Icono de la pestaña activa: algo más grande.
  iconoActivo: { transform: [{ scale: 1.08 }] },
  // Nombre de la pestaña: pequeño, sin cortes en letras con "rabito".
  etiqueta: { fontSize: 10.5, fontWeight: '600', lineHeight: 13 },
  // Nombre de la pestaña activa en negrita.
  etiquetaActiva: { fontWeight: '800' },
}));
