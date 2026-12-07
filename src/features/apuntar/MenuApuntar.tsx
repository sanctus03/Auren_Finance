// =============================================================================
// MENÚ "¿QUÉ QUIERES APUNTAR?"
// -----------------------------------------------------------------------------
// Hoja de cristal que sube desde abajo al tocar el botón "+" (o "Más" en los
// accesos rápidos de Inicio). Enseña una rejilla de baldosas de cristal, una
// por cada cosa que se puede crear: gasto, ingreso, gasto fijo, ingreso
// mensual, extracto del banco y cuenta. Al tocar una, se cierra la hoja y se
// abre su formulario.
// =============================================================================

// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Hoja que sube desde abajo.
import { HojaInferior } from '@/compartido/componentes/HojaInferior';
// Tema visual.
import { crearEstilos, elevacion, espacio, radio, tipografia, useTema } from '@/compartido/tema';
// Traducción de los textos.
import { t } from '@/compartido/idioma/traducir';
// Opciones del menú.
import { OPCIONES_APUNTAR, type OpcionApuntar } from './opciones';
// Burbuja de cristal de color con un icono.
import { GemaIcono } from '@/compartido/componentes/GemaIcono';
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from '@/compartido/componentes/Pulsable';

// Propiedades.
interface Props {
  visible: boolean; // ¿Se ve el menú?
  onCerrar: () => void; // Cierra el menú.
}

// Componente del menú.
export function MenuApuntar({ visible, onCerrar }: Props) {
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Al elegir una opción: cerramos la hoja y abrimos su formulario.
  function elegir(opcion: OpcionApuntar) {
    // Cerramos.
    onCerrar();
    // Abrimos el formulario.
    opcion.abrir();
  }
  // Hoja con la rejilla.
  return (
    <HojaInferior visible={visible} titulo={t('¿Qué quieres apuntar?')} onCerrar={onCerrar}>
      {/* Rejilla de baldosas (dos por fila). */}
      <View style={estilos.rejilla}>
        {OPCIONES_APUNTAR.map((opcion) => (
          <Baldosa key={opcion.id} opcion={opcion} onPress={() => elegir(opcion)} />
        ))}
      </View>
    </HojaInferior>
  );
}

// Una baldosa de cristal con su gema de color, el nombre y la explicación.
function Baldosa({ opcion, onPress }: { opcion: OpcionApuntar; onPress: () => void }) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Color de la opción.
  const color = opcion.color(colores);
  // Baldosa pulsable.
  return (
    <Pulsable
      onPress={onPress} // Abre el formulario.
      accessibilityRole="button" // Es un botón.
      accessibilityLabel={`${opcion.titulo}. ${opcion.detalle}`} // Texto leído.
      style={estilos.baldosa} // Estilo y efecto de pulsar.
    >
      {/* Gema de color con el icono. */}
      <GemaIcono icono={opcion.icono} color={color} tamano={38} tamanoIcono={20} estilo={estilos.gema} />
      {/* Nombre. */}
      <Text style={estilos.titulo} numberOfLines={1}>
        {opcion.titulo}
      </Text>
      {/* Explicación. */}
      <Text style={texto.secundario} numberOfLines={2}>
        {opcion.detalle}
      </Text>
    </Pulsable>
  );
}

// Estilos (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Rejilla: filas de dos baldosas.
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s + 2, paddingBottom: espacio.xs },
  // Baldosa elevada sobre la hoja (casi media fila).
  baldosa: {
    backgroundColor: c.elevada, // Superficie que va encima de la hoja.
    boxShadow: elevacion(c, 1), // Filo de luz y sombras reales.
    flexBasis: '47%', // Casi la mitad (el resto es la separación).
    flexGrow: 1, // Rellena la fila.
    borderRadius: radio.l, // Redondeada.
    padding: espacio.m + 2, // Relleno.
    gap: 4, // Separación.
    // Se hunde al pulsar y vuelve con un muelle suave (en la web).
  },
  // Gema del icono.
  gema: { marginBottom: espacio.xs }, // Separación con el nombre.
  // Nombre de la opción.
  titulo: { fontSize: tipografia.normal, fontWeight: '600', color: c.texto },
}));
