// =============================================================================
// INTERRUPTOR CON TEXTO
// -----------------------------------------------------------------------------
// Fila con un título, una explicación opcional y un interruptor sí/no a la
// derecha (por ejemplo, "Descontar IRPF"). El interruptor es como el de un
// iPhone (1.7.6): carril de 51×31 que se pone verde al encenderlo y bola blanca
// con sombra que se desliza con la curva de iOS. Usa los colores del modo actual.
// =============================================================================

// useEffect y useState animan la bola en el móvil.
import { useEffect, useState } from 'react';
// Componentes básicos de React Native.
import { Animated, Easing, Platform, Pressable, Text, View, type ViewStyle } from 'react-native';

// Tema visual.
import { crearEstilos, curvas, esPaletaOscura, espacio, useTema } from '../tema';
// ¿Hay que reducir el movimiento?
import { useMovimientoReducido } from '../efectos/efectos';

// Medidas del interruptor de iOS (en píxeles).
const ANCHO = 51; // Ancho del carril.
const ALTO = 31; // Alto del carril.
const BOLA = 27; // Diámetro de la bola.
const MARGEN = 2; // Hueco entre la bola y el carril.
const RECORRIDO = ANCHO - BOLA - MARGEN * 2; // Lo que se desplaza la bola (20).
// Lo que tarda la bola en cambiar de lado (milisegundos).
const DURACION = 300;

// Propiedades del interruptor.
interface Props {
  titulo: string; // Texto principal.
  descripcion?: string; // Explicación opcional debajo.
  valor: boolean; // Encendido (true) o apagado (false).
  onCambiar: (valor: boolean) => void; // Se ejecuta al tocarlo.
}

// Componente Interruptor.
export function Interruptor({ titulo, descripcion, valor, onCambiar }: Props) {
  // Textos del modo actual.
  const { texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // ¿Sin animaciones?
  const reducido = useMovimientoReducido();
  // Posición animada de la bola en el móvil (0 = apagado, 1 = encendido).
  const [posicion] = useState(() => new Animated.Value(valor ? 1 : 0));
  // En el móvil, la bola se desliza hasta su sitio cuando cambia el valor.
  useEffect(() => {
    // En la web lo hace la transición CSS.
    if (Platform.OS === 'web') return;
    // Animación con la curva de iOS (o salto directo sin movimiento).
    Animated.timing(posicion, { toValue: valor ? 1 : 0, duration: reducido ? 0 : DURACION, easing: Easing.bezier(0.32, 0.72, 0, 1), useNativeDriver: true }).start();
  }, [valor, reducido, posicion]);
  // Transición CSS de la web (carril y bola).
  const transicionWeb = (propiedad: string) =>
    (Platform.OS === 'web' && !reducido ? { transitionProperty: propiedad, transitionDuration: `${DURACION}ms`, transitionTimingFunction: curvas.ios } : null) as ViewStyle | null;
  // Desplazamiento de la bola: transición CSS en la web, valor animado en el móvil.
  const desplazamiento = Platform.OS === 'web' ? { transform: [{ translateX: valor ? RECORRIDO : 0 }] } : { transform: [{ translateX: posicion.interpolate({ inputRange: [0, 1], outputRange: [0, RECORRIDO] }) }] };
  // Dibujamos la fila.
  return (
    <View style={estilos.fila}>
      {/* Textos a la izquierda. */}
      <View style={estilos.textos}>
        {/* Título. */}
        <Text style={[texto.normal, estilos.titulo]}>{titulo}</Text>
        {/* Explicación (si la hay). */}
        {descripcion ? <Text style={texto.secundario}>{descripcion}</Text> : null}
      </View>
      {/* Interruptor a la derecha. */}
      <Pressable
        onPress={() => onCambiar(!valor)} // Al tocarlo, cambia.
        accessibilityRole="switch" // Es un interruptor.
        aria-checked={valor} // ¿Encendido?
        accessibilityLabel={titulo} // Descripción para lectores de pantalla.
        style={[estilos.carril, valor && estilos.carrilEncendido, transicionWeb('background-color')]} // Carril verde si está encendido.
      >
        {/* Bola blanca con sombra. */}
        <Animated.View style={[estilos.bola, desplazamiento, transicionWeb('transform')]} />
      </Pressable>
    </View>
  );
}

// Estilos del componente.
const useEstilos = crearEstilos((c) => ({
  // Fila con los textos y el interruptor.
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio.m },
  // Textos que ocupan el espacio sobrante.
  textos: { flex: 1, gap: 2 },
  // Título en seminegrita.
  titulo: { fontWeight: '600' },
  // Carril apagado: gris translúcido.
  carril: { width: ANCHO, height: ALTO, borderRadius: ALTO / 2, backgroundColor: c.relleno, padding: MARGEN, justifyContent: 'center' },
  // Carril encendido: verde.
  carrilEncendido: { backgroundColor: c.ingreso },
  // Bola blanca con sombra suave.
  bola: {
    width: BOLA, // Ancho.
    height: BOLA, // Alto.
    borderRadius: BOLA / 2, // Redonda.
    backgroundColor: c.blanco, // Blanca.
    boxShadow: esPaletaOscura(c) ? '0 3px 8px rgba(0, 0, 0, 0.3), 0 3px 1px rgba(0, 0, 0, 0.12)' : '0 3px 8px rgba(0, 0, 0, 0.15), 0 3px 1px rgba(0, 0, 0, 0.06)', // Sombra de la bola.
  },
}));
