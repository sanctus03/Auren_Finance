// =============================================================================
// BOTÓN
// -----------------------------------------------------------------------------
// Botón reutilizable con cuatro estilos (todos con forma de cápsula, como iOS):
//   - primario:   del color de la marca, con un degradado muy ligero, una
//                 sombra suave de su color y un filo de luz arriba: la acción
//                 principal.
//   - secundario: teñido del color de la marca (al 12 %), con el texto de ese
//                 color y sin sombra: para acciones normales.
//   - peligro:    igual pero en rojo, para acciones que borran datos.
//   - texto:      solo texto, para acciones discretas (enlaces).
// Al pulsarlo se hunde un 3 % y vuelve con un muelle suave (con «Reducir
// movimiento» solo se aclara).
// =============================================================================

// Componentes básicos de React Native.
import { Text } from 'react-native';

// Valores del tema visual.
import { crearEstilos, esPaletaOscura, espacio, radio, sombraDeColor, tinte, tipografia, useTema, type Colores } from '../tema';
// Componente de icono y su tipo.
import { Icono, type NombreIcono } from './Icono';
// Efecto de pulsar.
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from './Pulsable';

// Estilos de botón disponibles.
type Variante = 'primario' | 'secundario' | 'peligro' | 'texto';

// Propiedades del botón.
interface Props {
  titulo: string; // Texto del botón.
  onPress: () => void; // Función que se ejecuta al pulsarlo.
  variante?: Variante; // Estilo (primario por defecto).
  icono?: NombreIcono; // Icono opcional a la izquierda del texto.
  deshabilitado?: boolean; // Si es true, el botón se ve apagado y no responde.
  compacto?: boolean; // Si es true, el botón es más pequeño.
}

// Color del texto e icono según el estilo del botón y la paleta del modo actual.
function colorTexto(variante: Variante, c: Colores): string {
  // Primario: el color pensado para ir encima del color principal.
  if (variante === 'primario') return c.sobrePrimario;
  // Peligro: rojo.
  if (variante === 'peligro') return c.gasto;
  // Secundario y texto: el color principal.
  return c.primario;
}

// Componente Botón.
export function Boton({ titulo, onPress, variante = 'primario', icono, deshabilitado, compacto }: Props) {
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Color que tendrán el texto y el icono.
  const color = colorTexto(variante, colores);
  // Devolvemos el botón.
  return (
    // Pulsable detecta toques y pone el efecto de pulsar (se hunde un 3 %, o se aclara sin movimiento).
    <Pulsable
      onPress={onPress} // Acción al pulsar.
      disabled={deshabilitado} // Desactivado si así se indica.
      accessibilityRole="button" // Indica a los lectores de pantalla que es un botón.
      accessibilityLabel={titulo} // Texto que leerán los lectores de pantalla.
      aria-disabled={deshabilitado} // Indica si está desactivado.
      sombraPulsada={variante === 'primario' ? `${FILO_BOTON}, ${sombraDeColor(colores, colores.primario, 1, 3, -1)}` : undefined} // La sombra del principal se acorta al hundirse.
      style={[
        estilos.base, // Estilo común.
        compacto && estilos.compacto, // Más pequeño si es compacto.
        estilos[variante], // Estilo propio de la variante.
        deshabilitado && estilos.deshabilitado, // Apagado si está desactivado.
      ]}
    >
      {/* Icono opcional. */}
      {icono ? <Icono nombre={icono} tamano={compacto ? 16 : 18} color={color} /> : null}
      {/* Texto del botón con su color. */}
      <Text style={[estilos.etiqueta, compacto && estilos.textoCompacto, { color }]}>{titulo}</Text>
    </Pulsable>
  );
}

// Filo de luz de un botón de color (blanco al 22 %: es luz física sobre el canto).
const FILO_BOTON = 'inset 0 1px 0 rgba(255, 255, 255, 0.22)';

// Estilos del componente (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Fila centrada con icono y texto, forma de cápsula y relleno (50 px de alto).
  base: {
    flexDirection: 'row', // Icono y texto en fila.
    alignItems: 'center', // Centrados verticalmente.
    justifyContent: 'center', // Y horizontalmente.
    gap: espacio.s, // Separación entre icono y texto.
    minHeight: 50, // Alto cómodo para el dedo.
    paddingHorizontal: espacio.xl, // Relleno a los lados.
    borderRadius: radio.total, // Forma de cápsula (como los botones de iOS).
  },
  // Versión pequeña.
  compacto: { minHeight: 36, paddingHorizontal: espacio.m + 2 },
  // Botón principal: color de la marca con degradado muy ligero, filo de luz y sombra suave de su color.
  primario: {
    backgroundColor: c.primario, // Color de la marca.
    backgroundImage: 'linear-gradient(180deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0) 100%)', // Un punto más claro arriba.
    boxShadow: `${FILO_BOTON}, ${sombraDeColor(c, c.primario, 6, 16, -4)}`, // Filo de luz y sombra suave de su color (en oscuro, negra con un toque de color).
  },
  // Botón secundario: tinte del color de la marca, sin sombra.
  secundario: tinte(c.primario, esPaletaOscura(c)),
  // Botón de peligro: tinte rojo, sin sombra.
  peligro: tinte(c.gasto, esPaletaOscura(c)),
  // Sin fondo.
  texto: { backgroundColor: 'transparent', paddingHorizontal: espacio.s },
  // Desactivado.
  deshabilitado: { opacity: 0.4 },
  // Estilo del texto del botón: 17 seminegrita.
  etiqueta: { fontSize: tipografia.subtitulo, fontWeight: '600' },
  // Texto más pequeño para la versión compacta.
  textoCompacto: { fontSize: tipografia.normal },
}));
