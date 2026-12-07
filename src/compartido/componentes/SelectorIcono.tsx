// =============================================================================
// SELECTOR DE ICONO
// -----------------------------------------------------------------------------
// Rejilla de iconos para elegir uno: cada icono va en un cuadrado gris redondeado
// y el elegido se tiñe del color indicado. Lo usan el formulario de
// categorías propias y el de objetivos de ahorro.
// =============================================================================

// Componentes básicos de React Native.
import { View } from 'react-native';

// Icono y su tipo.
import { Icono, type NombreIcono } from './Icono';
// Tema visual.
import { crearEstilos, esPaletaOscura, espacio, radio, tinte, useTema } from '../tema';
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from './Pulsable';
// Traducción de los textos.
import { t } from '../idioma/traducir';

// Propiedades del selector.
interface Props {
  iconos: readonly NombreIcono[]; // Iconos que se pueden elegir.
  valor: NombreIcono | null; // Icono elegido (o ninguno).
  color: string; // Color del elegido (#RRGGBB).
  onCambiar: (icono: NombreIcono) => void; // Al elegir uno.
}

// Componente del selector.
export function SelectorIcono({ iconos, valor, color, onCambiar }: Props) {
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos.
  const estilos = useEstilos();
  // Dibujamos la rejilla.
  return (
    <View style={estilos.rejilla}>
      {iconos.map((opcion) => {
        // ¿Es el elegido?
        const elegido = opcion === valor;
        // Botón del icono.
        return (
          <Pulsable
            key={opcion} // Clave única.
            onPress={() => onCambiar(opcion)} // Elegirlo.
            accessibilityRole="radio" // Opción de una lista: se anuncia como «botón de opción» (elegida o no).
            accessibilityLabel={t('Icono {0}', opcion.replace('mi:', ''))} // Texto leído.
            aria-checked={elegido} // ¿Elegido?
            style={[
              estilos.opcion, // Base.
              elegido && { ...tinte(color, esPaletaOscura(colores)), boxShadow: `inset 0 0 0 1.5px ${color}` }, // Resaltado: tinte del color elegido con un aro fino.
            ]}
          >
            <Icono nombre={opcion} tamano={22} color={elegido ? color : colores.textoSecundario} />
          </Pulsable>
        );
      })}
    </View>
  );
}

// Estilos (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Rejilla que salta de línea.
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s },
  // Botón de un icono: cuadrado gris redondeado.
  opcion: {
    width: 46, // Ancho.
    height: 46, // Alto.
    borderRadius: radio.s, // Esquinas (12).
    backgroundColor: c.relleno, // Relleno gris.
    alignItems: 'center', // Centrado.
    justifyContent: 'center', // Centrado.
  },
}));
