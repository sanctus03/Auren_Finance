// =============================================================================
// BOTÓN
// -----------------------------------------------------------------------------
// Botón reutilizable con cuatro estilos:
//   - primario:   botón "de gel" del color de la marca, con relieve (más claro
//                 arriba, más oscuro abajo) y brillo: la acción principal.
//   - secundario: cristal tintado del color de la marca, para acciones normales.
//   - peligro:    cristal tintado de rojo, para acciones que borran datos.
//   - texto:      solo texto, para acciones discretas (enlaces).
// Al pulsarlo se hunde un poco (efecto 3D); en la web, con una transición suave.
// =============================================================================

// Componentes básicos de React Native.
import { Pressable, Text } from 'react-native';

// Valores del tema visual.
import { BRILLO_TECLA, crearEstilos, degradadoGel, espacio, esPaletaOscura, radio, sombraGel, sombraTecla, tipografia, useTema, type Colores } from '../tema';
// Componente de icono y su tipo.
import { Icono, type NombreIcono } from './Icono';
// Rebote de gelatina al soltar.
import { transicionGelatina } from '../efectos/gelatina';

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
    // Pressable detecta toques; "pressed" indica si se está pulsando en este momento.
    <Pressable
      onPress={onPress} // Acción al pulsar.
      disabled={deshabilitado} // Desactivado si así se indica.
      accessibilityRole="button" // Indica a los lectores de pantalla que es un botón.
      accessibilityLabel={titulo} // Texto que leerán los lectores de pantalla.
      aria-disabled={deshabilitado} // Indica si está desactivado.
      style={({ pressed }) => [
        estilos.base, // Estilo común.
        compacto && estilos.compacto, // Más pequeño si es compacto.
        estilos[variante], // Estilo propio de la variante.
        pressed && estilos.pulsado, // Hundido mientras se pulsa.
        pressed && variante === 'primario' && estilos.primarioPulsado, // El gel pierde su canto al hundirse.
        pressed && variante === 'secundario' && estilos.secundarioPulsado, // La tecla clara también.
        pressed && variante === 'peligro' && estilos.peligroPulsado, // Y la roja.
        deshabilitado && estilos.deshabilitado, // Muy transparente si está desactivado.
      ]}
    >
      {/* Icono opcional. */}
      {icono ? <Icono nombre={icono} tamano={compacto ? 16 : 18} color={color} /> : null}
      {/* Texto del botón con su color. */}
      <Text style={[estilos.etiqueta, compacto && estilos.textoCompacto, { color }]}>{titulo}</Text>
    </Pressable>
  );
}

// Estilos del componente (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Fila centrada con icono y texto, esquinas redondeadas y relleno.
  base: {
    flexDirection: 'row', // Icono y texto en fila.
    alignItems: 'center', // Centrados verticalmente.
    justifyContent: 'center', // Y horizontalmente.
    gap: espacio.s, // Separación entre icono y texto.
    paddingVertical: espacio.m + 2, // Relleno arriba y abajo.
    paddingHorizontal: espacio.l, // Relleno a los lados.
    borderRadius: radio.total, // Forma de píldora (como los botones de iOS).
    borderWidth: 1, // Canto fino (cada variante le da color).
    borderColor: 'transparent', // Sin canto por defecto.
    // En la web, se hunde al pulsar y vuelve con un rebote de gelatina.
    ...transicionGelatina(380),
  },
  // Versión pequeña.
  compacto: { paddingVertical: espacio.s, paddingHorizontal: espacio.m },
  // Tecla de gel del color de la marca: franja de brillo arriba, su canto más oscuro asomando por debajo y sombra de color.
  primario: {
    backgroundColor: c.primario, // Color de la marca.
    backgroundImage: degradadoGel(c.primario, esPaletaOscura(c)), // Relieve.
    borderColor: 'rgba(255, 255, 255, 0.18)', // Canto claro.
    boxShadow: sombraGel(c.primario), // Brillo, canto 3D y sombra de color.
  },
  // Gel hundido: el canto casi desaparece y baja un poco más (como una tecla).
  primarioPulsado: { boxShadow: sombraGel(c.primario, true), transform: [{ scale: 0.98 }, { translateY: 2 }] },
  // Tecla de cristal tintado del color de la marca.
  secundario: {
    backgroundColor: c.primarioSuave, // Tinte suave.
    backgroundImage: BRILLO_TECLA, // Franja de luz arriba.
    borderColor: c.cristalBorde, // Canto luminoso.
    boxShadow: sombraTecla(c, c.primario), // Relieve con canto teñido.
  },
  // Tecla clara hundida.
  secundarioPulsado: { boxShadow: sombraTecla(c, c.primario, true), transform: [{ scale: 0.98 }, { translateY: 2 }] },
  // Tecla de cristal tintado de rojo.
  peligro: {
    backgroundColor: c.gastoSuave, // Tinte rojo suave.
    backgroundImage: BRILLO_TECLA, // Franja de luz arriba.
    borderColor: c.cristalBorde, // Canto luminoso.
    boxShadow: sombraTecla(c, c.gasto), // Relieve con canto rojo.
  },
  // Tecla roja hundida.
  peligroPulsado: { boxShadow: sombraTecla(c, c.gasto, true), transform: [{ scale: 0.98 }, { translateY: 2 }] },
  // Sin fondo.
  texto: { backgroundColor: 'transparent', paddingHorizontal: espacio.s },
  // Mientras se pulsa: se hunde (más pequeño y un poco más abajo).
  pulsado: { transform: [{ scale: 0.97 }, { translateY: 1 }], opacity: 0.92 },
  // Desactivado.
  deshabilitado: { opacity: 0.4 },
  // Estilo del texto del botón: tamaño normal y negrita.
  etiqueta: { fontSize: tipografia.normal, fontWeight: '700' },
  // Texto más pequeño para la versión compacta.
  textoCompacto: { fontSize: tipografia.pequeno },
}));
