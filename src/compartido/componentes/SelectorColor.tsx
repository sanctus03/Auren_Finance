// =============================================================================
// SELECTOR DE COLOR (CANICAS DE CRISTAL)
// -----------------------------------------------------------------------------
// Fila de colores para elegir uno: cada color es una canica de cristal y la
// elegida lleva un aro y una marca. Lo usan el formulario de categorías
// propias y el de objetivos de ahorro.
// =============================================================================

// Componentes básicos de React Native.
import { Pressable, View } from 'react-native';

// Icono.
import { Icono } from './Icono';
// Tema visual.
import { canica, crearEstilos, espacio, radio, useTema } from '../tema';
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
            style={[estilos.opcion, { backgroundColor: opcion }, elegido && { borderColor: colores.texto }]} // Estilo.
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
  // Círculo de un color: una canica de cristal de ese color (reflejo arriba y sombra corta).
  opcion: {
    width: 36, // Ancho.
    height: 36, // Alto.
    borderRadius: radio.total, // Redondo.
    borderWidth: 3, // Aro (se ve al elegirlo).
    borderColor: 'transparent', // Sin aro si no está elegido.
    alignItems: 'center', // Centrado.
    justifyContent: 'center', // Centrado.
    ...canica(c), // Reflejo de canica, borde de abajo oscuro y sombra.
  },
}));
