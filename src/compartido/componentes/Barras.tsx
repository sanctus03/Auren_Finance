// =============================================================================
// BARRAS DE PROGRESO EN 3D
// -----------------------------------------------------------------------------
//   - BarraProgreso: una barra que se llena según una proporción (0 a 1).
//   - BarraSegmentada: una barra dividida en trozos de colores (el reparto),
//     con una pequeña separación entre trozos.
// Estilo 1.7.6: carril en cápsula de gris translúcido (`relleno`) y relleno de
// color liso con un degradado muy ligero (`rellenoBarra`). Sin tubos de gel,
// brillos ni resplandores.
// =============================================================================

// Componentes básicos de React Native.
import { View } from 'react-native';

// Utilidad para limitar números.
import { limitar } from '../utilidades';
// Valores del tema visual.
import { crearEstilos, radio, rellenoBarra } from '../tema';

// Propiedades de la barra simple.
interface PropsProgreso {
  proporcion: number; // Cuánto está llena: 0 = vacía, 1 = llena.
  color: string; // Color de la parte llena.
  alto?: number; // Altura en píxeles (10 por defecto).
}

// Barra que se llena según una proporción.
export function BarraProgreso({ proporcion, color, alto = 10 }: PropsProgreso) {
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Convertimos la proporción en porcentaje entre 0 y 100 (nunca se sale de la barra).
  const porcentaje = limitar(proporcion, 0, 1) * 100;
  // Devolvemos la barra.
  return (
    // Carril de la barra.
    <View style={[estilos.fondo, { height: alto }]}>
      {/* Relleno liso con el ancho proporcional y el color indicado (sin nada si está vacía). */}
      {porcentaje > 0 ? <View style={[estilos.lleno, { width: `${porcentaje}%` }, rellenoBarra(color)]} /> : null}
    </View>
  );
}

// Propiedades de la barra segmentada.
interface PropsSegmentada {
  segmentos: { valor: number; color: string }[]; // Trozos: su tamaño relativo y su color.
  alto?: number; // Altura en píxeles (14 por defecto).
}

// Barra dividida en trozos de colores proporcionales a sus valores.
export function BarraSegmentada({ segmentos, alto = 14 }: PropsSegmentada) {
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Devolvemos la barra.
  return (
    // Carril con los trozos dentro (separados por un hueco de 2 píxeles).
    <View style={[estilos.fila, { height: alto }]}>
      {/* Cada trozo ocupa espacio según su valor (flex reparte el ancho proporcionalmente). */}
      {segmentos
        .filter((segmento) => segmento.valor > 0) // Ignoramos los trozos vacíos.
        .map((segmento, indice) => (
          // Trozo con su color; flex = su valor.
          <View key={indice} style={[estilos.trozo, { flex: segmento.valor }, rellenoBarra(segmento.color)]} />
        ))}
    </View>
  );
}

// Estilos de las barras (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Carril gris con esquinas totalmente redondeadas; overflow oculta lo que se salga.
  fondo: {
    backgroundColor: c.relleno, // Gris translúcido del tema.
    width: '100%', // Todo el ancho.
    borderRadius: radio.total, // Píldora.
    overflow: 'hidden', // Nada se sale.
  },
  // Parte llena: cápsula de color.
  lleno: { height: '100%', borderRadius: radio.total },
  // Carril con los trozos en fila, separados entre sí, y un relleno fino para que se vean dentro.
  fila: {
    backgroundColor: c.relleno, // Gris translúcido del tema.
    width: '100%', // Todo el ancho.
    flexDirection: 'row', // Trozos en fila.
    gap: 2, // Separación entre trozos.
    padding: 1.5, // Los trozos quedan dentro del carril.
    borderRadius: radio.total, // Píldora.
    overflow: 'hidden', // Nada se sale.
  },
  // Cada trozo con esquinas redondeadas.
  trozo: { borderRadius: radio.total },
}));
