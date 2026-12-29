// =============================================================================
// ELEMENTOS DE LISTA
// -----------------------------------------------------------------------------
//   - FilaLista: una fila con icono de color, título, subtítulo y un valor a la
//     derecha. Se usa para cuentas, movimientos, ingresos y gastos fijos.
//   - FilaDato: una fila sencilla "etiqueta ........ valor" para resúmenes.
//   - EstadoVacio: mensaje amable cuando todavía no hay datos.
//   - BotonFlotante: el botón redondo "+" (56 px, color de la marca con una sombra
//     suave de su color) que flota en la esquina inferior, justo encima de la
//     barra de pestañas.
//   - Separador: una línea finísima para separar filas dentro de una tarjeta
//     (con «sangria» empieza donde empieza el texto, como en los Ajustes de iOS).
// =============================================================================

// useContext lee un contexto; ReactNode es "algo que se dibuja".
import { useContext, type ReactNode } from 'react';
// Componentes básicos de React Native.
import { StyleSheet, Text, View } from 'react-native';
// Márgenes que el móvil reserva abajo (barra de inicio del iPhone).
import { useSafeAreaInsets } from 'react-native-safe-area-context';
// Contexto que solo existe dentro de las pestañas (para saber si hay barra de pestañas abajo).
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';

// Valores del tema visual.
import { crearEstilos, espacio, fuenteCifras, radio, sombraDeColor, tipografia, useTema } from '../tema';
// Hueco que ocupa la barra de pestañas flotante.
import { huecoBarraPestanas } from '../cristal/BarraPestanas';
// Componente de icono y su tipo.
import { Icono, type NombreIcono } from './Icono';
// Azulejo de color con un icono.
import { GemaIcono } from './GemaIcono';
// Efecto de pulsar.
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from './Pulsable';

// Lado del azulejo de las filas (en píxeles).
const LADO_AZULEJO = 36;

// -----------------------------------------------------------------------------
// FilaLista
// -----------------------------------------------------------------------------
// Propiedades de la fila.
interface PropsFila {
  icono: NombreIcono; // Icono de la izquierda.
  colorIcono: string; // Color del azulejo del icono.
  titulo: string; // Texto principal.
  subtitulo?: string; // Texto secundario debajo del título.
  lineasSubtitulo?: number; // Líneas que puede ocupar el subtítulo antes de cortarse con "..." (1 si no se dice).
  lineasTitulo?: number; // Líneas que puede ocupar el título (1 si no se dice).
  valor?: string; // Texto a la derecha (normalmente un importe).
  colorValor?: string; // Color del valor (verde, rojo...).
  detalleValor?: string; // Segunda línea, más pequeña, bajo el valor (por ejemplo, el % del día).
  colorDetalle?: string; // Color de esa segunda línea.
  extra?: ReactNode; // Elemento adicional a la derecha (por ejemplo, un botón).
  onPress?: () => void; // Acción al tocar la fila (opcional).
}

// Fila de lista con icono, textos y valor.
export function FilaLista({ icono, colorIcono, titulo, subtitulo, lineasSubtitulo = 1, lineasTitulo = 1, valor, colorValor, detalleValor, colorDetalle, extra, onPress }: PropsFila) {
  // Textos del modo actual.
  const { texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Contenido de la fila: icono, textos y valor.
  const contenido = (
    <>
      {/* Azulejo del color de la categoría con el icono en blanco. */}
      <GemaIcono icono={icono} color={colorIcono} tamano={LADO_AZULEJO} tamanoIcono={20} />
      {/* Textos en columna que ocupan el espacio central. */}
      <View style={estilos.textos}>
        {/* Título; numberOfLines corta con "..." si es muy largo. */}
        <Text style={[texto.normal, estilos.titulo]} numberOfLines={lineasTitulo}>
          {titulo}
        </Text>
        {/* Subtítulo opcional (en una línea, o en las que se pidan). */}
        {subtitulo ? (
          <Text style={texto.secundario} numberOfLines={lineasSubtitulo}>
            {subtitulo}
          </Text>
        ) : null}
      </View>
      {/* Valor de la derecha, si lo hay. */}
      {valor ? (
        // Columna alineada a la derecha: el valor y, si lo hay, su detalle.
        <View style={estilos.derecha}>
          {/* Valor. */}
          <Text style={[estilos.valor, colorValor ? { color: colorValor } : null]}>{valor}</Text>
          {/* Detalle bajo el valor. */}
          {detalleValor ? <Text style={[texto.secundario, colorDetalle ? { color: colorDetalle } : null]}>{detalleValor}</Text> : null}
        </View>
      ) : null}
    </>
  );
  // Sin elemento extra: toda la fila es un botón (o una fila quieta si no hay acción).
  if (!extra) {
    // Pulsable para que la fila se pueda tocar (se resalta como en iOS); si no hay onPress, no hace nada.
    return (
      <Pulsable
        variante="fila" // Resaltado de fila de lista.
        onPress={onPress} // Acción al tocar.
        disabled={!onPress} // Desactivada si no hay acción.
        accessibilityRole={onPress ? 'button' : undefined} // Botón solo si es pulsable.
        style={estilos.fila} // Estilo.
      >
        {contenido}
      </Pulsable>
    );
  }
  // Con elemento extra (por ejemplo, la casilla de «pagado»): la fila es una caja con DOS controles uno al
  // lado del otro, el botón de la fila y el extra. Antes el extra iba DENTRO del botón de la fila, y un
  // control dentro de otro confunde a los lectores de pantalla (no se sabe cuál se pulsa).
  return (
    // Caja de la fila (mismo aspecto que antes).
    <View style={estilos.fila}>
      {/* Botón con el icono, los textos y el valor. */}
      <Pulsable
        variante="fila" // Resaltado de fila de lista.
        onPress={onPress} // Acción al tocar.
        disabled={!onPress} // Desactivada si no hay acción.
        accessibilityRole={onPress ? 'button' : undefined} // Botón solo si es pulsable.
        style={estilos.filaPrincipal} // Ocupa todo menos el extra.
      >
        {contenido}
      </Pulsable>
      {/* Elemento extra, al lado (no dentro). */}
      {extra}
    </View>
  );
}

// -----------------------------------------------------------------------------
// FilaDato
// -----------------------------------------------------------------------------
// Propiedades de la fila de dato.
interface PropsDato {
  etiqueta: string; // Texto de la izquierda.
  valor: string; // Texto de la derecha.
  color?: string; // Color opcional del valor.
  destacado?: boolean; // Si es true, se muestra en negrita y más grande.
  punto?: string; // Color opcional de un puntito a la izquierda de la etiqueta.
}

// Fila "etiqueta ........ valor".
export function FilaDato({ etiqueta, valor, color, destacado, punto }: PropsDato) {
  // Textos del modo actual.
  const { texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Devolvemos la fila.
  return (
    // Fila con los extremos separados.
    <View style={estilos.dato}>
      {/* Etiqueta (con su puntito de color si lo hay). */}
      <View style={estilos.etiquetaDato}>
        {/* Puntito de color. */}
        {punto ? <View style={[estilos.punto, { backgroundColor: punto }]} /> : null}
        {/* Texto de la etiqueta. */}
        <Text style={[texto.normal, estilos.flexible, destacado && estilos.negrita]}>{etiqueta}</Text>
      </View>
      {/* Valor con color opcional. */}
      <Text style={[texto.normal, estilos.negrita, destacado && estilos.grande, color ? { color } : null]}>{valor}</Text>
    </View>
  );
}

// -----------------------------------------------------------------------------
// Separador
// -----------------------------------------------------------------------------
// Línea finísima horizontal. Con "sangria" empieza donde empieza el texto de una fila (tras el azulejo).
export function Separador({ sangria = false }: { sangria?: boolean }) {
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Devolvemos la línea.
  return <View style={[estilos.separador, sangria && estilos.separadorSangria]} />;
}

// -----------------------------------------------------------------------------
// EstadoVacio
// -----------------------------------------------------------------------------
// Propiedades del estado vacío.
interface PropsVacio {
  icono: NombreIcono; // Icono grande.
  titulo: string; // Mensaje principal.
  mensaje: string; // Explicación.
  children?: ReactNode; // Botones opcionales debajo.
}

// Mensaje para cuando no hay datos todavía.
export function EstadoVacio({ icono, titulo, mensaje, children }: PropsVacio) {
  // Colores y textos del modo actual.
  const { texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Devolvemos el bloque centrado.
  return (
    // Columna centrada.
    <View style={estilos.vacio}>
      {/* Icono grande en un azulejo. */}
      <GemaIcono icono={icono} tamano={72} tamanoIcono={34} estilo={estilos.circuloVacio} />
      {/* Título. */}
      <Text style={[texto.subtitulo, estilos.centrado]}>{titulo}</Text>
      {/* Explicación. */}
      <Text style={[texto.secundario, estilos.centrado]}>{mensaje}</Text>
      {/* Botones opcionales. */}
      {children ? <View style={estilos.botonesVacio}>{children}</View> : null}
    </View>
  );
}

// -----------------------------------------------------------------------------
// BotonFlotante
// -----------------------------------------------------------------------------
// Propiedades del botón flotante.
interface PropsFlotante {
  onPress: () => void; // Acción al pulsar.
  etiqueta: string; // Descripción para lectores de pantalla.
  icono?: NombreIcono; // Icono (un "+" por defecto).
}

// Botón redondo que flota en la esquina inferior derecha.
export function BotonFlotante({ onPress, etiqueta, icono = 'add' }: PropsFlotante) {
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Márgenes del móvil.
  const margenes = useSafeAreaInsets();
  // ¿Está en una pestaña? (entonces flota encima de la barra de pestañas).
  const enPestanas = useContext(BottomTabBarHeightContext) !== undefined;
  // Distancia al borde de abajo.
  const abajo = (enPestanas ? huecoBarraPestanas(margenes.bottom) : margenes.bottom) + espacio.m;
  // Devolvemos el botón.
  return (
    // Botón redondo pulsable.
    <Pulsable
      onPress={onPress} // Acción.
      accessibilityRole="button" // Es un botón.
      accessibilityLabel={etiqueta} // Descripción.
      sombraPulsada={`inset 0 1px 0 rgba(255, 255, 255, 0.22), ${sombraDeColor(colores, colores.primario, 1, 3, -1)}, 0 1px 2px ${colores.sombraContacto}`} // La sombra se acorta al hundirse.
      style={[estilos.flotante, { bottom: abajo }]} // Estilo (se hunde al pulsar).
    >
      {/* Icono grande. */}
      <Icono nombre={icono} tamano={28} color={colores.sobrePrimario} />
    </Pulsable>
  );
}

// Estilos de los componentes de este archivo (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Fila con icono, textos y valor (con esquinas para el resaltado al pulsar).
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio.m, paddingVertical: espacio.s, paddingHorizontal: espacio.xs, marginHorizontal: -espacio.xs, borderRadius: radio.s },
  // Parte pulsable de una fila con extra: icono, textos y valor en fila, ocupando todo el ancho que deja el extra.
  filaPrincipal: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: espacio.m, borderRadius: radio.m },
  // Columna de textos que ocupa el espacio central.
  textos: { flex: 1, gap: 2 },
  // Título de la fila en seminegrita.
  titulo: { fontWeight: '600' },
  // Columna del valor y su detalle, pegada a la derecha.
  derecha: { alignItems: 'flex-end', gap: 2 },
  // Valor de la derecha en negrita.
  valor: { fontSize: tipografia.normal, fontWeight: '600', color: c.texto, fontFamily: fuenteCifras, fontVariant: ['tabular-nums'] }, // Cifras redondeadas de ancho fijo.
  // Fila de dato con extremos separados.
  dato: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: espacio.s },
  // Etiqueta del dato (con puntito opcional).
  etiquetaDato: { flexDirection: 'row', alignItems: 'center', gap: espacio.s, flex: 1 },
  // Puntito de color.
  punto: { width: 10, height: 10, borderRadius: 5 },
  // Elemento que ocupa el espacio sobrante.
  flexible: { flexShrink: 1 },
  // Texto en negrita.
  negrita: { fontWeight: '700' },
  // Texto más grande.
  grande: { fontSize: tipografia.subtitulo },
  // Línea separadora.
  separador: { height: StyleSheet.hairlineWidth, backgroundColor: c.separador },
  // Línea que empieza donde empieza el texto de la fila (tras el azulejo y su separación).
  separadorSangria: { marginLeft: LADO_AZULEJO + espacio.m },
  // Bloque vacío centrado con relleno.
  vacio: { alignItems: 'center', gap: espacio.s, paddingVertical: espacio.xl, paddingHorizontal: espacio.l },
  // Separación bajo el azulejo del estado vacío.
  circuloVacio: { marginBottom: espacio.xs }, // Separación con el título.
  // Columna de botones del estado vacío.
  botonesVacio: { alignSelf: 'stretch', gap: espacio.s, marginTop: espacio.s },
  // Texto centrado.
  centrado: { textAlign: 'center' },
  // Botón flotante redondo del color principal, en la esquina inferior derecha.
  flotante: {
    position: 'absolute', // Posición fija sobre el contenido.
    right: espacio.l + 2, // Separación del borde derecho.
    width: 56, // Ancho.
    height: 56, // Alto.
    borderRadius: radio.total, // Redondo.
    backgroundColor: c.primario, // Color principal.
    backgroundImage: 'linear-gradient(180deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0) 100%)', // Un punto más claro arriba.
    boxShadow: `inset 0 1px 0 rgba(255, 255, 255, 0.22), ${sombraDeColor(c, c.primario, 6, 16, -4)}, 0 2px 4px ${c.sombraContacto}`, // Filo de luz, sombra de su color (negra con un toque de color en oscuro) y de contacto.
    alignItems: 'center', // Icono centrado horizontalmente.
    justifyContent: 'center', // Y verticalmente.
  },
}));
