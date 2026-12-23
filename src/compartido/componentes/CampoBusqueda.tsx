// =============================================================================
// CAMPO DE BÚSQUEDA
// -----------------------------------------------------------------------------
// Caja gris con una lupa a la izquierda y, cuando hay algo escrito, una
// "X" a la derecha para borrarlo (como la barra de búsqueda del iPhone).
// =============================================================================

// useState guarda si el campo tiene el foco.
import { useState } from 'react';
// Componentes básicos de React Native.
import { Platform, Pressable, TextInput, View, type ViewStyle } from 'react-native';

// Valores del tema visual.
import { crearEstilos, espacio, radio, tipografia, useTema } from '../tema';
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
  // ¿Tiene el foco? (anillo del color de la marca).
  const [enfocado, setEnfocado] = useState(false);
  // Caja con lupa, entrada y X.
  return (
    <View style={[estilos.caja, enfocado && estilos.cajaEnfocada]}>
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
        onFocus={() => setEnfocado(true)} // Al entrar, se enciende el anillo.
        onBlur={() => setEnfocado(false)} // Al salir, se apaga.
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
  // Cápsula gris (sin bordes ni sombras hundidas).
  caja: {
    backgroundColor: c.relleno, // Relleno gris.
    ...(Platform.OS === 'web' ? ({ transitionProperty: 'box-shadow', transitionDuration: '150ms' } as ViewStyle) : null), // El anillo aparece con un fundido.
    flexDirection: 'row', // Lupa, entrada y X en fila.
    alignItems: 'center', // Centrados.
    gap: espacio.s, // Separación.
    borderRadius: radio.total, // Píldora.
    paddingHorizontal: espacio.m + 2, // Relleno lateral.
  },
  // Con el foco: anillo del color de la marca.
  cajaEnfocada: { boxShadow: `0 0 0 2px ${c.primario}` },
  // Entrada que ocupa el espacio sobrante.
  entrada: {
    flex: 1, // Ocupa el sitio libre.
    paddingVertical: espacio.s + 3, // Relleno vertical.
    fontSize: tipografia.campo, // 16 px: sin zoom al escribir.
    color: c.texto, // Color del texto.
    outlineWidth: 0, // Sin contorno (móvil).
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null), // Web: sin el recuadro negro del navegador (el anillo del foco lo dibuja la caja).
  },
}));
