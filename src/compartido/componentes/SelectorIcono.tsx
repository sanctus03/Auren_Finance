// =============================================================================
// SELECTOR DE ICONO (REJILLA DE TECLAS DE CRISTAL)
// -----------------------------------------------------------------------------
// Rejilla de iconos para elegir uno: cada icono es una tecla de cristal en
// relieve y el elegido se tiñe del color indicado. Lo usan el formulario de
// categorías propias y el de objetivos de ahorro.
// =============================================================================

// Componentes básicos de React Native.
import { Pressable, View } from 'react-native';

// Icono y su tipo.
import { Icono, type NombreIcono } from './Icono';
// Tema visual.
import { BRILLO_TECLA, crearEstilos, espacio, radio, sombraTecla, useTema } from '../tema';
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
          <Pressable
            key={opcion} // Clave única.
            onPress={() => onCambiar(opcion)} // Elegirlo.
            accessibilityRole="radio" // Opción de una lista: se anuncia como «botón de opción» (elegida o no).
            accessibilityLabel={t('Icono {0}', opcion.replace('mi:', ''))} // Texto leído.
            aria-checked={elegido} // ¿Elegido?
            style={({ pressed }) => [
              estilos.opcion, // Base.
              elegido && { borderColor: color, backgroundColor: color + '1F', boxShadow: sombraTecla(colores, color) }, // Resaltado con el color elegido (canto teñido).
              pressed && estilos.pulsado, // Al pulsar.
            ]}
          >
            <Icono nombre={opcion} tamano={22} color={elegido ? color : colores.textoSecundario} />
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
  // Botón de un icono: una tecla de cristal en relieve.
  opcion: {
    width: 46, // Ancho.
    height: 46, // Alto.
    borderRadius: radio.m, // Esquinas.
    borderWidth: 1.5, // Borde.
    borderColor: c.cristalBorde, // Canto luminoso.
    backgroundColor: c.cristal, // Cristal.
    backgroundImage: BRILLO_TECLA, // Franja de luz arriba.
    boxShadow: sombraTecla(c, c.textoSecundario), // Relieve con canto gris.
    alignItems: 'center', // Centrado.
    justifyContent: 'center', // Centrado.
  },
  // Al pulsar: se hunde.
  pulsado: { opacity: 0.85, transform: [{ translateY: 2 }] },
}));
