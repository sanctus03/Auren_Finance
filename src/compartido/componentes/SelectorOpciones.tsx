// =============================================================================
// SELECTOR DE OPCIONES
// -----------------------------------------------------------------------------
// Fila de "píldoras" pulsables para elegir una opción entre varias (tipo de
// cuenta, categoría, cuenta asociada...). La opción elegida se resalta.
// =============================================================================

// Componentes básicos de React Native.
import { Pressable, Text, View } from 'react-native';

// Valores del tema visual.
import { BRILLO_TECLA, crearEstilos, espacio, radio, sombraTecla, tipografia, useTema } from '../tema';
// Componente de icono y su tipo.
import { Icono, type NombreIcono } from './Icono';
// Rebote de gelatina al soltar.
import { transicionGelatina } from '../efectos/gelatina';

// Una opción del selector. T es el tipo del valor (texto, null...).
export interface Opcion<T> {
  valor: T; // Valor interno que se guarda al elegirla.
  etiqueta: string; // Texto que ve el usuario.
  icono?: NombreIcono; // Icono opcional.
  color?: string; // Color opcional del icono (y del resaltado).
}

// Propiedades del selector.
interface Props<T> {
  etiqueta?: string; // Título opcional encima de las opciones.
  opciones: Opcion<T>[]; // Lista de opciones.
  valor: T; // Valor elegido actualmente.
  onCambiar: (valor: T) => void; // Se ejecuta al elegir otra opción.
}

// Componente SelectorOpciones. <T,> indica que funciona con cualquier tipo de valor.
export function SelectorOpciones<T,>({ etiqueta, opciones, valor, onCambiar }: Props<T>) {
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Devolvemos el selector.
  return (
    // Columna con la etiqueta y las opciones.
    <View style={estilos.contenedor}>
      {/* Etiqueta opcional. */}
      {etiqueta ? <Text style={estilos.etiqueta}>{etiqueta}</Text> : null}
      {/* Opciones en filas que saltan de línea si no caben. */}
      <View style={estilos.opciones}>
        {/* Dibujamos cada opción. */}
        {opciones.map((opcion) => {
          // ¿Es la opción elegida?
          const elegida = opcion.valor === valor;
          // Color de resaltado: el de la opción o el principal.
          const color = opcion.color ?? colores.primario;
          // Devolvemos la píldora.
          return (
            // Píldora pulsable. key ayuda a React a identificar cada elemento de la lista.
            <Pressable
              key={String(opcion.valor) + opcion.etiqueta} // Clave única.
              onPress={() => onCambiar(opcion.valor)} // Al pulsar, avisamos del nuevo valor.
              accessibilityRole="radio" // Opción de una lista: se anuncia como «botón de opción» (elegida o no).
              aria-checked={elegida} // Indica si está elegida.
              style={({ pressed }) => [
                estilos.pildora, // Píldora de cristal.
                elegida && { borderColor: color + '80', backgroundColor: color + '1F', boxShadow: sombraTecla(colores, color) }, // Tecla tintada (con canto de su color) si está elegida.
                pressed && estilos.pulsada, // Se hunde al pulsar.
              ]}
            >
              {/* Icono opcional. */}
              {opcion.icono ? <Icono nombre={opcion.icono} tamano={16} color={opcion.color ?? colores.textoSecundario} /> : null}
              {/* Texto de la opción, en negrita si está elegida. */}
              <Text style={[estilos.texto, elegida && estilos.textoElegido]}>{opcion.etiqueta}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// Estilos del componente (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Separación entre etiqueta y opciones.
  contenedor: { gap: espacio.s },
  // Etiqueta en gris.
  etiqueta: { fontSize: tipografia.pequeno, fontWeight: '600', color: c.textoSecundario },
  // Opciones en fila con salto de línea.
  opciones: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s },
  // Píldora: una tecla de cristal en relieve (franja de luz arriba y canto gris por debajo).
  pildora: {
    flexDirection: 'row', // Icono y texto en fila.
    alignItems: 'center', // Centrados.
    gap: espacio.xs, // Separación.
    paddingVertical: espacio.s, // Relleno vertical.
    paddingHorizontal: espacio.m, // Relleno horizontal.
    borderRadius: radio.total, // Forma de píldora.
    borderWidth: 1, // Borde.
    borderColor: c.cristalBorde, // Canto luminoso.
    backgroundColor: c.cristal, // Cristal.
    backgroundImage: BRILLO_TECLA, // Franja de luz arriba.
    boxShadow: sombraTecla(c, c.textoSecundario), // Relieve con canto gris.
    ...transicionGelatina(), // Rebote de gelatina al soltar (en la web).
  },
  // Al pulsar se hunde (como una tecla).
  pulsada: { transform: [{ scale: 0.97 }, { translateY: 2 }] },
  // Texto normal.
  texto: { fontSize: tipografia.pequeno, color: c.texto },
  // Texto en negrita para la opción elegida.
  textoElegido: { fontWeight: '700' },
}));
