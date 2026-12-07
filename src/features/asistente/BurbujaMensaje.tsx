// =============================================================================
// ASISTENTE · BURBUJA DE UN MENSAJE
// -----------------------------------------------------------------------------
// Un mensaje del chat:
//   - Los tuyos, a la derecha y con el color de la app.
//   - Los del asistente, a la izquierda en una tarjeta, con las palabras
//     importantes en negrita y, si la respuesta habla de una pantalla, un botón
//     para ir a ella.
// =============================================================================

// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Botón de la app.
import { Boton } from '@/compartido/componentes/Boton';
// Tema visual.
import { crearEstilos, elevacion, espacio, tipografia } from '@/compartido/tema';
// Texto y ruta del botón "Ir a...".
import { datosDestino } from './destinos';
// Negritas del mensaje.
import { partirNegritas } from './formatoMensaje';
// Tipos del asistente.
import type { Destino } from './tipos';
// Burbuja de cristal de color con un icono.
import { GemaIcono } from '@/compartido/componentes/GemaIcono';

// Propiedades de la burbuja.
interface Props {
  autor: 'usuario' | 'asistente'; // Quién lo escribe.
  texto: string; // Contenido.
  ir?: Destino; // Pantalla de la que habla la respuesta (opcional).
  onIr?: (destino: Destino) => void; // Al tocar el botón "Ir a...".
}

// Componente BurbujaMensaje.
export function BurbujaMensaje({ autor, texto, ir, onIr }: Props) {
  // Estilos del modo actual.
  const estilos = useEstilos();
  // ¿Lo ha escrito el usuario?
  const propio = autor === 'usuario';
  // Botón "Ir a..." (solo en respuestas del asistente que lo tengan).
  const destino = !propio && ir && onIr ? datosDestino(ir) : null;
  // Dibujamos la burbuja.
  return (
    // Fila que pega la burbuja a la derecha (usuario) o a la izquierda (asistente).
    <View style={[estilos.fila, propio ? estilos.filaPropia : null]}>
      {/* Icono del asistente a la izquierda de sus mensajes. */}
      {!propio ? (
        // Círculo con el icono.
        <GemaIcono icono="sparkles" tamano={26} tamanoIcono={14} />
      ) : null}
      {/* Burbuja con el texto. */}
      <View
        style={[estilos.burbuja, propio ? estilos.burbujaPropia : estilos.burbujaAsistente]} // Estilo según el autor.
        accessibilityRole="text" // Es texto.
        testID={propio ? 'mensaje-usuario' : 'mensaje-asistente'} // Para las pruebas.
      >
        {/* Texto con sus negritas (los saltos de línea se respetan). */}
        <Text style={[estilos.texto, propio ? estilos.textoPropio : null]} selectable>
          {partirNegritas(texto).map((trozo, posicion) => (
            // Cada trozo, en negrita o normal.
            <Text key={posicion} style={trozo.negrita ? estilos.negrita : null}>
              {trozo.texto}
            </Text>
          ))}
        </Text>
        {/* Botón "Ir a..." si la respuesta lo tiene. */}
        {destino ? (
          // Contenedor para alinear el botón a la izquierda.
          <View style={estilos.boton}>
            {/* Botón compacto que abre la pantalla. */}
            <Boton titulo={destino.titulo} icono="arrow-forward" variante="secundario" compacto onPress={() => ir && onIr?.(ir)} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

// Estilos del componente (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Fila del mensaje: avatar y burbuja, pegados a la izquierda.
  fila: { flexDirection: 'row', alignItems: 'flex-end', gap: espacio.s },
  // Los mensajes propios, pegados a la derecha.
  filaPropia: { justifyContent: 'flex-end' },
  // Burbuja: como mucho el 85 % del ancho, con esquinas redondeadas.
  burbuja: { maxWidth: '85%', paddingVertical: espacio.m, paddingHorizontal: espacio.m + 2, borderRadius: 20, gap: espacio.s },
  // Burbuja propia: color liso de la app, con la esquina de abajo a la derecha casi recta (la «cola»).
  burbujaPropia: { backgroundColor: c.primario, borderBottomRightRadius: 6 },
  // Burbuja del asistente: relleno gris suave, con la esquina de abajo a la izquierda casi recta (la «cola»).
  burbujaAsistente: { backgroundColor: c.elevada, boxShadow: elevacion(c, 1), borderBottomLeftRadius: 6, flexShrink: 1 },
  // Texto normal del mensaje.
  texto: { fontSize: tipografia.normal, lineHeight: 21, color: c.texto },
  // Texto sobre el color de la app.
  textoPropio: { color: c.sobrePrimario },
  // Palabras destacadas.
  negrita: { fontWeight: '700' },
  // El botón no ocupa todo el ancho.
  boton: { alignSelf: 'flex-start' },
}));
