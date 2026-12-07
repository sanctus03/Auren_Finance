// =============================================================================
// CAMPO DE BÚSQUEDA
// -----------------------------------------------------------------------------
// Caja de cristal con una lupa a la izquierda y, cuando hay algo escrito, una
// "X" a la derecha para borrarlo (como la barra de búsqueda del iPhone).
// =============================================================================

// Componentes básicos de React Native.
import { Pressable, TextInput, View } from 'react-native';

// Valores del tema visual.
import { crearEstilos, espacio, hueco, radio, tipografia, useTema } from '../tema';
// Icono.
import { Icono } from './Icono';
// Traducción de los textos.
import { t } from '@/compartido/idioma/traducir';

// Propiedades.
interface Props {
  valor: string; // Texto escrito.
  onCambiar: (texto: string) => void; // Al escribir o borrar.
  placeholder: string; // Texto gris de ayuda cuando está vacío.
}

// Componente del campo.
export function CampoBusqueda({ valor, onCambiar, placeholder }: Props) {
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Caja con lupa, entrada y X.
  return (
    <View style={estilos.caja}>
      {/* Lupa. */}
      <Icono nombre="search" tamano={18} color={colores.textoSecundario} />
      {/* Entrada de texto. */}
      <TextInput
        value={valor} // Texto actual.
        onChangeText={onCambiar} // Avisa al escribir.
        placeholder={placeholder} // Ayuda.
        placeholderTextColor={colores.textoSecundario} // Color de la ayuda.
        style={estilos.entrada} // Estilo.
        returnKeyType="search" // Tecla "Buscar" en el teclado.
        autoCorrect={false} // Sin autocorrector ni corrector ortográfico (molestan al buscar y así lo escrito no sale del móvil).
        autoComplete="off" // El navegador no guarda un historial de lo que buscas.
        accessibilityLabel={placeholder} // Texto leído.
        maxLength={60} // Límite razonable.
      />
      {/* X para borrar (solo con algo escrito). */}
      {valor ? (
        <Pressable onPress={() => onCambiar('')} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('Borrar búsqueda')}>
          {/* Círculo con X. */}
          <Icono nombre="close-circle" tamano={18} color={colores.textoSecundario} />
        </Pressable>
      ) : null}
    </View>
  );
}

// Estilos (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Píldora hundida en el cristal.
  caja: {
    ...hueco(c), // Hundida en el cristal (fondo, borde y sombras).
    flexDirection: 'row', // Lupa, entrada y X en fila.
    alignItems: 'center', // Centrados.
    gap: espacio.s, // Separación.
    borderRadius: radio.total, // Píldora.
    paddingHorizontal: espacio.m + 2, // Relleno lateral.
  },
  // Entrada que ocupa el espacio sobrante.
  entrada: { flex: 1, paddingVertical: espacio.s + 3, fontSize: tipografia.campo, color: c.texto }, // 16 px: sin zoom al escribir.
}));
