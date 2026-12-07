// =============================================================================
// SELECTOR DE COLOR
// -----------------------------------------------------------------------------
// Fila de colores para elegir uno: cada color es un disco liso y la
// elegida lleva un aro fino y una marca. Lo usan el formulario de categorías
// propias y el de objetivos de ahorro.
// =============================================================================

// Componentes básicos de React Native.
import { Pressable, View } from 'react-native';

// Icono.
import { Icono } from './Icono';
// Tema visual.
import { crearEstilos, espacio, radio, useTema } from '../tema';
// Traducción de los textos.
import { t } from '../idioma/traducir';

// Propiedades del selector.
interface Props {
  colores: readonly string[]; // Colores que se pueden elegir (#RRGGBB).
  valor: string; // Color elegido.
  onCambiar: (color: string) => void; // Al elegir uno.
}

// Componente del selector.
export function SelectorColor({ colores: opciones, valor, onCambiar }: Props) {
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos.
  const estilos = useEstilos();
  // Dibujamos la fila.
  return (
    <View style={estilos.rejilla}>
      {opciones.map((opcion) => {
        // ¿Es el elegido?
        const elegido = opcion === valor;
        // Círculo de color.
        return (
          <Pressable
            key={opcion} // Clave única.
            onPress={() => onCambiar(opcion)} // Elegirlo.
            accessibilityRole="radio" // Opción de una lista: se anuncia como «botón de opción» (elegida o no).
            accessibilityLabel={t('Color {0}', opcion)} // Texto leído.
            aria-checked={elegido} // ¿Elegido?
            style={[estilos.opcion, { backgroundColor: opcion }, elegido && { boxShadow: `0 0 0 2px ${colores.tarjeta}, 0 0 0 3.5px ${colores.texto}` }]} // Estilo: disco liso, con un aro fino si está elegido.
          >
            {elegido ? <Icono nombre="checkmark" tamano={18} color={colores.blanco} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

// Estilos (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Rejilla que salta de línea.
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s },
  // Círculo de un color: disco liso con un contorno finísimo (el aro de elegido se dibuja aparte).
  opcion: {
    width: 36, // Ancho.
    height: 36, // Alto.
    borderRadius: radio.total, // Redondo.
    alignItems: 'center', // Centrado.
    justifyContent: 'center', // Centrado.
    boxShadow: `inset 0 0 0 0.5px ${c.contorno}`, // Contorno de medio píxel (por si el color se parece al fondo).
    margin: 3, // Hueco para que el aro de elegido no se corte.
  },
}));
