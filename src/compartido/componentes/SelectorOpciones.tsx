// =============================================================================
// SELECTOR DE OPCIONES
// -----------------------------------------------------------------------------
// Para elegir una opción entre varias (tipo de cuenta, categoría, cuenta
// asociada...). Tiene dos aspectos (1.7.6):
//   - Control SEGMENTADO (como el de iOS): si hay pocas opciones y con textos
//     cortos, caben en una sola fila dentro de un carril gris; la elegida es una
//     pastilla blanca que flota con una sombra suave.
//   - PASTILLAS sueltas: si hay muchas o son largas, saltan de línea; las no
//     elegidas son grises y la elegida va en el color de la marca.
// =============================================================================

// Componentes básicos de React Native.
import { Platform, Text, View, type ViewStyle } from 'react-native';

// Valores del tema visual.
import { crearEstilos, curvas, esPaletaOscura, espacio, radio, tipografia, useTema } from '../tema';
// Componente de icono y su tipo.
import { Icono, type NombreIcono } from './Icono';
// Efecto de pulsar.
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from './Pulsable';

// Una opción del selector. T es el tipo del valor (texto, null...).
export interface Opcion<T> {
  valor: T; // Valor interno que se guarda al elegirla.
  etiqueta: string; // Texto que ve el usuario.
  icono?: NombreIcono; // Icono opcional.
  color?: string; // Color opcional del icono.
}

// Propiedades del selector.
interface Props<T> {
  etiqueta?: string; // Título opcional encima de las opciones.
  opciones: Opcion<T>[]; // Lista de opciones.
  valor: T; // Valor elegido actualmente.
  onCambiar: (valor: T) => void; // Se ejecuta al elegir otra opción.
}

// Máximo de opciones para el control segmentado.
const MAXIMO_SEGMENTOS = 4;
// Máximo de «caracteres» (texto + iconos) para que quepan en una fila en un móvil estrecho.
const MAXIMO_CARACTERES = 30;

// ¿Caben las opciones en un control segmentado de una sola fila?
function cabenEnUnaFila<T>(opciones: Opcion<T>[]): boolean {
  // Muy pocas o demasiadas: pastillas.
  if (opciones.length < 2 || opciones.length > MAXIMO_SEGMENTOS) return false;
  // Largo total: cada letra cuenta uno y cada icono, tres.
  const largo = opciones.reduce((suma, o) => suma + o.etiqueta.length + (o.icono ? 3 : 0), 0);
  // Caben si el texto total es corto.
  return largo <= MAXIMO_CARACTERES;
}

// Componente SelectorOpciones. <T,> indica que funciona con cualquier tipo de valor.
export function SelectorOpciones<T,>({ etiqueta, opciones, valor, onCambiar }: Props<T>) {
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // ¿Control segmentado o pastillas?
  const segmentado = cabenEnUnaFila(opciones);
  // Devolvemos el selector.
  return (
    // Columna con la etiqueta y las opciones.
    <View style={estilos.contenedor}>
      {/* Etiqueta opcional. */}
      {etiqueta ? <Text style={estilos.etiqueta}>{etiqueta}</Text> : null}
      {/* Opciones: en una fila dentro del carril, o sueltas con salto de línea. */}
      <View style={segmentado ? estilos.carril : estilos.pastillas} role="radiogroup">
        {/* Dibujamos cada opción. */}
        {opciones.map((opcion) => {
          // ¿Es la opción elegida?
          const elegida = opcion.valor === valor;
          // Color del icono: el de la opción, el del texto sobre el color de la marca si está elegida (pastillas) o gris.
          const colorIcono = !segmentado && elegida ? colores.sobrePrimario : (opcion.color ?? colores.textoSecundario);
          // Devolvemos la opción.
          return (
            // Opción pulsable. key ayuda a React a identificar cada elemento de la lista.
            <Pulsable
              sinEfecto={segmentado} // Las pastillas se hunden al pulsar; los segmentos del control no.
              key={String(opcion.valor) + opcion.etiqueta} // Clave única.
              onPress={() => onCambiar(opcion.valor)} // Al pulsar, avisamos del nuevo valor.
              accessibilityRole="radio" // Opción de una lista: se anuncia como «botón de opción» (elegida o no).
              aria-checked={elegida} // Indica si está elegida.
              style={[
                segmentado ? estilos.segmento : estilos.pastilla, // Forma según el aspecto.
                elegida && (segmentado ? estilos.segmentoElegido : estilos.pastillaElegida), // Pastilla blanca o color de la marca.
              ]}
            >
              {/* Icono opcional. */}
              {opcion.icono ? <Icono nombre={opcion.icono} tamano={16} color={colorIcono} /> : null}
              {/* Texto de la opción. */}
              <Text style={[estilos.texto, !segmentado && elegida && estilos.textoSobreColor]} numberOfLines={1}>
                {opcion.etiqueta}
              </Text>
            </Pulsable>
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
  // Carril gris del control segmentado.
  carril: { flexDirection: 'row', backgroundColor: c.relleno, borderRadius: radio.s, padding: 2 },
  // Una parte del control segmentado: ocupa lo mismo que las demás, con la pastilla que se enciende.
  segmento: {
    flex: 1, // Todas iguales.
    flexDirection: 'row', // Icono y texto en fila.
    alignItems: 'center', // Centrados.
    justifyContent: 'center', // Centrados.
    gap: espacio.xs, // Separación.
    minHeight: 32, // Alto cómodo.
    paddingHorizontal: espacio.s, // Relleno a los lados.
    borderRadius: radio.s - 2, // Esquinas concéntricas con el carril.
    backgroundColor: 'transparent', // Sin pastilla.
    // En la web, la pastilla blanca aparece con un fundido suave (curva de iOS).
    ...(Platform.OS === 'web' ? ({ transitionProperty: 'background-color, box-shadow', transitionDuration: '220ms', transitionTimingFunction: curvas.ios, cursor: 'pointer' } as ViewStyle) : null),
  },
  // Parte elegida: pastilla que flota con una sombra suave.
  segmentoElegido: {
    backgroundColor: c.elevada, // Blanco (o grafito claro).
    boxShadow: esPaletaOscura(c) ? '0 3px 8px rgba(0, 0, 0, 0.4), 0 3px 1px rgba(0, 0, 0, 0.2)' : '0 3px 8px rgba(0, 0, 0, 0.12), 0 3px 1px rgba(0, 0, 0, 0.04)', // Sombra de la pastilla.
  },
  // Pastillas sueltas en filas que saltan de línea.
  pastillas: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s },
  // Pastilla suelta: cápsula gris.
  pastilla: {
    flexDirection: 'row', // Icono y texto en fila.
    alignItems: 'center', // Centrados.
    gap: espacio.xs, // Separación.
    minHeight: 36, // Alto cómodo.
    paddingHorizontal: espacio.m + 2, // Relleno horizontal.
    borderRadius: radio.total, // Forma de cápsula.
    backgroundColor: c.relleno, // Gris.
  },
  // Pastilla elegida: color de la marca.
  pastillaElegida: { backgroundColor: c.primario },
  // Texto normal.
  texto: { fontSize: tipografia.pequeno, fontWeight: '500', color: c.texto, flexShrink: 1 },
  // Texto sobre el color de la marca.
  textoSobreColor: { color: c.sobrePrimario, fontWeight: '600' },
}));
