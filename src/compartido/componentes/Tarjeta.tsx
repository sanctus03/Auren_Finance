// =============================================================================
// TARJETA DE MATERIAL
// -----------------------------------------------------------------------------
// Caja con esquinas redondeadas que agrupa información relacionada. Es una
// superficie de MATERIAL (1.7.6): casi opaca, limpia, con un filo de luz de medio
// píxel arriba y sombras reales (una corta de contacto y otra amplia y difusa)
// que la despegan del fondo. Puede llevar:
//   - Un título (con un símbolo sencillo del color de su sección delante) y un
//     elemento a la derecha del título (por ejemplo, un enlace "Ver todo").
//   - onPress: entonces toda la tarjeta se puede tocar: al apoyar el dedo se
//     hunde un 3 %, se inclina un poco hacia el dedo (3D) y su sombra se acorta;
//     al soltar vuelve con un muelle suave.
// =============================================================================

// Tipos de React y lectura de contextos.
import { useContext, type ReactNode } from 'react';
// Componentes y tipos de React Native.
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';

// Valores del tema visual.
import { crearEstilos, espacio, material, radio, useTema } from '../tema';
// Sitio que hay que dejar libre en la esquina (las tres rayas de Inicio).
import { HuecoEsquina } from './HuecoEsquina';
// Cosa que se toca (efecto de pulsar e inclinación 3D).
import { Pulsable } from './Pulsable';
// Icono y su tipo.
import { Icono, type NombreIcono } from './Icono';

// Propiedades de la tarjeta.
interface Props {
  children: ReactNode; // Contenido de la tarjeta.
  titulo?: string; // Título opcional.
  icono?: NombreIcono; // Símbolo opcional a la izquierda del título.
  acento?: string; // Color del símbolo (el de la marca si no se indica).
  derecha?: ReactNode; // Elemento opcional a la derecha del título.
  estilo?: StyleProp<ViewStyle>; // Estilos adicionales opcionales.
  onPress?: () => void; // Si se indica, toda la tarjeta se puede tocar.
  etiquetaAccesible?: string; // Texto que leen los lectores de pantalla al tocarla (si se puede tocar).
}

// Componente Tarjeta.
export function Tarjeta({ children, titulo, icono, acento, derecha, estilo, onPress, etiquetaAccesible }: Props) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Hueco a la derecha de la cabecera (0 casi siempre).
  const hueco = useContext(HuecoEsquina);
  // Contenido: cabecera (si hay) y lo de dentro.
  const contenido = (
    <>
      {/* Si hay título o elemento derecho, dibujamos la cabecera. */}
      {titulo || derecha ? (
        // Fila con el título a la izquierda y el elemento a la derecha.
        <View style={[estilos.cabecera, { paddingRight: hueco }]}>
          {/* Símbolo y título juntos. */}
          <View style={estilos.titulo}>
            {/* Símbolo sencillo del color de la sección (si lo hay). */}
            {icono ? <Icono nombre={icono} tamano={18} color={acento ?? colores.primario} /> : null}
            {/* Título de la tarjeta. */}
            {titulo ? (
              <Text style={[texto.subtitulo, estilos.textoTitulo]} numberOfLines={2}>
                {titulo}
              </Text>
            ) : null}
          </View>
          {/* Elemento derecho. */}
          {derecha}
        </View>
      ) : null}
      {/* Contenido de la tarjeta. */}
      {children}
    </>
  );
  // Tarjeta que se puede tocar: se hunde, se inclina hacia el dedo (máx. 3 grados) y acorta su sombra.
  if (onPress) {
    // Versión pulsable: Pulsable pone el efecto (también sin movimiento: resaltado en lugar de escala).
    return (
      <Pulsable
        variante="tarjeta" // Se hunde y se inclina.
        sombraPulsada // Sombra más corta mientras se pulsa.
        onPress={onPress} // Acción.
        accessibilityRole="button" // Es un botón.
        accessibilityLabel={etiquetaAccesible ?? titulo} // Texto leído.
        style={[estilos.tarjeta, estilo]} // Material y estilos de fuera.
      >
        {contenido}
      </Pulsable>
    );
  }
  // Tarjeta normal.
  return <View style={[estilos.tarjeta, estilo]}>{contenido}</View>;
}

// Estilos del componente (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Superficie de material, redondeada y con relleno interior.
  tarjeta: {
    ...material(c, 1), // Relleno casi opaco y sombras reales.
    borderRadius: radio.l, // Esquinas redondeadas.
    padding: espacio.l, // Relleno interior.
    gap: espacio.m, // Separación entre los elementos de dentro.
  },
  // Cabecera en fila con los extremos separados.
  cabecera: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: espacio.s },
  // Símbolo y título en fila; ocupa el espacio sobrante.
  titulo: { flexDirection: 'row', alignItems: 'center', gap: espacio.s, flexShrink: 1 },
  // El título puede encogerse si no cabe.
  textoTitulo: { flexShrink: 1 },
}));
