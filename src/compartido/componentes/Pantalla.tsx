// =============================================================================
// PANTALLA
// -----------------------------------------------------------------------------
// Contenedor base de todas las pantallas. Se encarga de:
//   - El fondo: transparente para que se vea el aura de detrás (dos luces suaves
//     arriba; en el móvil dibuja el aura aquí mismo; en la web la pinta la página).
//   - El título grande de 34 px (solo en las pestañas con "titulo"): va DENTRO
//     del desplazamiento y se va con él, como en iOS. Cuando ya no se ve (más
//     de 40 px), aparece con un fundido la barra compacta de cristal con el
//     título pequeño centrado. En Inicio ("centro": el logo) el logo flota y
//     el cristal aparece tras 8 px de desplazamiento.
//   - El desplazamiento vertical (scroll). Tocar otra vez la pestaña en la que
//     estás te sube arriba del todo, como en el iPhone.
//   - La entrada en cascada: cada bloque sube 12 px y se funde, con 35 ms de
//     retraso respecto al anterior (solo la primera vez que se abre).
//   - El hueco de abajo para que la barra de pestañas flotante y el botón "+"
//     no tapen el final del contenido.
// =============================================================================

// Herramientas de React para recorrer los bloques, leer contextos y guardar valores.
import { Children, Fragment, isValidElement, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
// Componentes básicos de React Native.
import { ScrollView, Text, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
// Márgenes que el móvil reserva (barra de inicio del iPhone).
import { useSafeAreaInsets } from 'react-native-safe-area-context';
// useScrollToTop sube arriba al volver a tocar la pestaña activa.
import { useScrollToTop } from 'expo-router';
// Contexto que solo existe dentro de las pestañas (para saber si hay barra de pestañas abajo).
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';

// Valores del tema visual.
import { anchoMaximo, crearEstilos, espacio } from '../tema';
// Cabecera de cristal, sus altos y los umbrales de desplazamiento.
import { ALTO_CABECERA, ALTO_CABECERA_LOGO, CabeceraCristal, UMBRAL_LOGO, UMBRAL_TITULO } from '../cristal/CabeceraCristal';
// Fondo con el aura (solo en el móvil).
import { FondoAura } from '../cristal/FondoAura';
// Indicador de sincronización y marca de versión de prueba (cabecera de las pestañas).
import { IndicadorSync } from '@/features/sincronizacion/IndicadorSync';
import { MarcaPrueba } from '@/features/sincronizacion/MarcaPrueba';
// Animación de entrada.
import { Aparecer } from '../efectos/Aparecer';
// Hueco que ocupa la barra de pestañas flotante.
import { huecoBarraPestanas } from '../cristal/BarraPestanas';

// Milisegundos entre la entrada de un bloque y la del siguiente.
const PASO_CASCADA = 35;
// Como mucho se retrasan los 6 primeros bloques (el resto entra a la vez, ya fuera de la vista).
const MAXIMO_CASCADA = 6;
// Desplazamiento entre el que el título grande pasa por debajo de la marca «Prueba» (entonces se esconde).
const TITULO_BAJO_MARCA = { desde: 8, hasta: 90 };
// Pasado este tiempo desde que se abre la pantalla, lo que aparezca nuevo entra sin retraso.
const VENTANA_CASCADA = 900;

// Propiedades de la pantalla.
interface Props {
  children: ReactNode; // Contenido principal de la pantalla.
  flotante?: ReactNode; // Elemento que flota encima (por ejemplo, el botón "+").
  titulo?: string; // Título grande (pestañas): se va con el desplazamiento y deja paso al título pequeño de la barra.
  centro?: ReactNode; // Algo centrado en la barra en lugar del título (el logo de Inicio).
  accion?: ReactNode; // Botón a la derecha de la barra (siempre visible).
  cascadaPropia?: boolean; // El contenido anima él su entrada: no se envuelve bloque a bloque.
}

// Convierte los hijos en una lista plana de bloques (deshace los <>...</>) con una clave estable para cada uno.
function aplanar(hijos: ReactNode, prefijo = ''): { clave: string; elemento: ReactNode }[] {
  // Lista resultante.
  const lista: { clave: string; elemento: ReactNode }[] = [];
  // Children.toArray quita los vacíos (null, false) y da a cada hijo una clave según su posición.
  Children.toArray(hijos).forEach((hijo) => {
    // Clave del hijo dentro de esta lista.
    const clave = prefijo + (isValidElement(hijo) ? String(hijo.key) : String(lista.length));
    // Si es un grupo <>...</>, añadimos sus bloques uno a uno (con su clave encadenada).
    if (isValidElement(hijo) && hijo.type === Fragment) lista.push(...aplanar((hijo as ReactElement<{ children?: ReactNode }>).props.children, clave + '/'));
    // Si no, el bloque tal cual.
    else lista.push({ clave, elemento: hijo });
  });
  // Devolvemos la lista.
  return lista;
}

// Componente Pantalla.
export function Pantalla({ children, flotante, titulo, centro, accion, cascadaPropia }: Props) {
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Márgenes del móvil.
  const margenes = useSafeAreaInsets();
  // ¿Está dentro de las pestañas? (entonces hay barra flotante abajo).
  const enPestanas = useContext(BottomTabBarHeightContext) !== undefined;
  // ¿Tiene cabecera de cristal propia?
  const conCabecera = Boolean(titulo || centro);
  // ¿El contenido ya ha bajado lo bastante? (para enseñar el cristal de la barra).
  const [bajado, setBajado] = useState(false);
  // ¿El título grande está pasando justo por donde está la marca «Prueba»?
  const [tapariaTitulo, setTapariaTitulo] = useState(false);
  // Referencia al scroll (para subir arriba al tocar otra vez la pestaña).
  const scroll = useRef<ScrollViewInstance>(null);
  // Última posición del scroll (para devolverla al volver a una pestaña congelada, que se saca de la página).
  const ultimaPosicion = useRef(0);
  // Al volver a verse (las pestañas ocultas se sacan de la página y pierden la posición), la recuperamos.
  // Los efectos "de diseño" se vuelven a ejecutar cada vez que una pestaña congelada se ve de nuevo.
  useLayoutEffect(() => {
    // Posición guardada.
    const y = ultimaPosicion.current;
    // Si había bajado, volvemos a ese punto sin animación (antes de que se pinte).
    if (y > 0) scroll.current?.scrollTo({ y, animated: false });
  }, []);
  // ¿Seguimos en el primer momento? (la cascada solo se hace al abrir la pantalla).
  const [enCascada, setEnCascada] = useState(true);
  // Pasado un momento, lo que aparezca nuevo (por ejemplo, al desplegar algo) entra sin retraso.
  useEffect(() => {
    // Temporizador que apaga la cascada.
    const temporizador = setTimeout(() => setEnCascada(false), VENTANA_CASCADA);
    // Si la pantalla se cierra antes, lo cancelamos.
    return () => clearTimeout(temporizador);
  }, []);
  // Al volver a tocar la pestaña activa, sube arriba ("as" solo adapta el tipo de la referencia).
  useScrollToTop(scroll as Parameters<typeof useScrollToTop>[0]);

  // Al desplazar: solo cambia el estado cuando cruza el borde (no en cada píxel, para no redibujar).
  function alDesplazar(evento: NativeSyntheticEvent<NativeScrollEvent>) {
    // Si la pantalla está oculta (alto 0), el aviso es del navegador al sacarla: no cuenta.
    if (evento.nativeEvent.layoutMeasurement.height === 0) return;
    // Guardamos la posición.
    ultimaPosicion.current = evento.nativeEvent.contentOffset.y;
    // ¿Ha bajado más que el umbral? (el título grande, o 8 px si hay logo).
    const ahora = evento.nativeEvent.contentOffset.y > (centro ? UMBRAL_LOGO : UMBRAL_TITULO);
    // Solo si cambia.
    if (ahora !== bajado) setBajado(ahora);
    // Posición actual.
    const y = evento.nativeEvent.contentOffset.y;
    // ¿La marca quedaría encima del título grande? (solo en las pantallas que lo tienen).
    const tapa = Boolean(titulo) && y > TITULO_BAJO_MARCA.desde && y < TITULO_BAJO_MARCA.hasta;
    // Solo si cambia.
    if (tapa !== tapariaTitulo) setTapariaTitulo(tapa);
  }

  // Hueco de arriba: la barra compacta (si hay); el título grande ya cuenta como contenido.
  const huecoArriba = conCabecera ? margenes.top + (centro ? ALTO_CABECERA_LOGO : ALTO_CABECERA) : 0;
  // Hueco de abajo: la barra de pestañas (si hay), el botón flotante (si hay) y un margen.
  const huecoAbajo = (enPestanas ? huecoBarraPestanas(margenes.bottom) : margenes.bottom) + (flotante ? 76 : 0) + espacio.xl;
  // Bloques del contenido.
  const bloques = aplanar(children);

  // Devolvemos la estructura de la pantalla.
  return (
    // Contenedor exterior que ocupa toda la pantalla.
    <View style={estilos.contenedor}>
      {/* Aura de fondo (solo en el móvil). */}
      <FondoAura />
      {/* Zona con scroll. keyboardShouldPersistTaps permite tocar botones con el teclado abierto. */}
      <ScrollView
        ref={scroll} // Para subir arriba.
        role="main" // Contenido principal de la pantalla (los lectores de pantalla saltan aquí directamente).
        contentContainerStyle={[estilos.contenido, { paddingTop: huecoArriba + (titulo ? 0 : espacio.s), paddingBottom: huecoAbajo }]} // Huecos.
        keyboardShouldPersistTaps="handled" // Toques con el teclado abierto.
        onScroll={conCabecera || enPestanas ? alDesplazar : undefined} // Con cabecera o en pestañas.
        scrollEventThrottle={conCabecera || enPestanas ? 16 : undefined} // Avisos cada fotograma (solo cambia el estado al cruzar el umbral).
      >
        {/* Título grande: forma parte del contenido y se va con el desplazamiento (único encabezado de la pantalla). */}
        {titulo ? (
          <View style={estilos.filaTitulo}>
            <Text style={estilos.tituloGrande} numberOfLines={1} accessibilityRole="header">
              {titulo}
            </Text>
          </View>
        ) : null}
        {/* Columna centrada con ancho máximo (para tablets y web). */}
        <View style={estilos.columna}>
          {/* Cada bloque entra con su animación, en cascada (salvo si el contenido ya lo hace él). */}
          {cascadaPropia
            ? children // Tal cual.
            : bloques.map(({ clave, elemento }, indice) => (
                <Aparecer key={clave} retraso={enCascada ? Math.min(indice, MAXIMO_CASCADA) * PASO_CASCADA : 0}>
                  {elemento}
                </Aparecer>
              ))}
        </View>
      </ScrollView>
      {/* Barra compacta de cristal (pestañas): transparente en reposo. */}
      {conCabecera ? (
        <CabeceraCristal
          titulo={titulo} // Título pequeño.
          centro={centro} // Logo.
          izquierda={
            !enPestanas ? undefined : centro ? ( // Fuera de las pestañas no hay nada a la izquierda.
              <View style={estilos.apilado}>
                <MarcaPrueba />
                <IndicadorSync />
              </View> // Con logo en el centro (Inicio) van uno encima de otro, para no taparlo.
            ) : (
              // Mientras el título pasa por debajo, la marca se esconde (conserva su hueco: nada se mueve).
              <View style={tapariaTitulo ? estilos.invisible : null} aria-hidden={tapariaTitulo}>
                <MarcaPrueba />
              </View>
            )
          } // «Prueba» (y en Inicio también el estado).
          derecha={
            enPestanas && !centro ? (
              <View style={estilos.derecha}>
                <IndicadorSync compacto={bajado || tapariaTitulo} />
                {accion}
              </View>
            ) : (
              accion
            )
          } // Estado de la sincronización y botón de la pantalla.
          conFondo={bajado} // Cristal.
        />
      ) : null}
      {/* Elemento flotante, si lo hay. */}
      {flotante}
    </View>
  );
}

// Estilos del componente.
const useEstilos = crearEstilos((c) => ({
  // Ocupa todo el alto disponible; transparente para que se vea el aura.
  contenedor: { flex: 1, backgroundColor: 'transparent' },
  // «Prueba» y el indicador apilados a la izquierda del logo, los dos del mismo ancho.
  apilado: { alignItems: 'stretch', gap: 4 },
  // Oculta sin dejar de ocupar su sitio.
  invisible: { opacity: 0 },
  // Indicador y botón de la cabecera en fila.
  derecha: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  // Margen lateral del contenido (arriba y abajo se calculan según la cabecera y la barra).
  contenido: { paddingHorizontal: espacio.l },
  // Fila del título grande, con el mismo ancho máximo que la columna.
  filaTitulo: { width: '100%', maxWidth: anchoMaximo, alignSelf: 'center', paddingHorizontal: 4, paddingTop: espacio.xs, paddingBottom: espacio.m },
  // Título grande de 34 px en negrita y con el espaciado cerrado (como los títulos grandes de iOS).
  tituloGrande: { fontSize: 34, fontWeight: '700', color: c.texto, letterSpacing: -0.8 },
  // Columna con separación entre bloques, centrada y con ancho máximo.
  columna: { width: '100%', maxWidth: anchoMaximo, alignSelf: 'center', gap: espacio.l },
}));
