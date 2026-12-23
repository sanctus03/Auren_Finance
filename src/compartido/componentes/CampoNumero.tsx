// =============================================================================
// CAMPO NUMÉRICO COMPACTO
// -----------------------------------------------------------------------------
// Caja pequeña para escribir un número (un porcentaje o un importe) con un
// símbolo fijo a la derecha ("%" o "€"). Se usa en el reparto, donde cada
// sección tiene dos cajas: una en porcentaje y otra en euros.
//
// Mientras el usuario escribe se respeta lo que teclea (por ejemplo "12," a
// medias). Al salir de la caja se muestra el número ya bien formateado.
// =============================================================================

// useState guarda lo que se está escribiendo.
import { useState } from 'react';
// Componentes básicos de React Native.
import { Platform, Text, TextInput, View, type ViewStyle } from 'react-native';

// Convertir texto en número y número en texto.
import { numeroATexto, parsearImporte } from '../formato';
// Tema visual.
import { crearEstilos, espacio, fuenteCifras, radio, tipografia, useTema } from '../tema';

// Propiedades del campo.
interface Props {
  valor: number; // Número actual.
  onCambiar: (valor: number) => void; // Se ejecuta con cada número válido que se escribe.
  sufijo: string; // Símbolo fijo a la derecha ("%" o "€").
  etiqueta: string; // Descripción para lectores de pantalla.
  deshabilitado?: boolean; // Si es true, no se puede escribir.
  oculto?: string | null; // Si se indica, se ve en lugar del número mientras no se está escribiendo.
}

// Componente CampoNumero.
export function CampoNumero({ valor, onCambiar, sufijo, etiqueta, deshabilitado, oculto }: Props) {
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // ¿Tiene el foco? (anillo del color de la marca).
  const [enfocado, setEnfocado] = useState(false);
  // Texto que se está escribiendo (null = el usuario no está escribiendo en esta caja).
  const [borrador, setBorrador] = useState<string | null>(null);
  // Lo que se ve: lo que se escribe o, si no, el valor formateado.
  const mostrado = borrador ?? numeroATexto(valor);

  // Se ejecuta con cada tecla.
  function cambiarTexto(texto: string) {
    // Guardamos lo escrito tal cual.
    setBorrador(texto);
    // Caja vacía = 0.
    if (texto.trim() === '') return onCambiar(0);
    // Intentamos entender el número.
    const numero = parsearImporte(texto);
    // Si es válido, avisamos del nuevo valor.
    if (numero !== null) onCambiar(numero);
  }

  // Dibujamos la caja.
  return (
    <View style={[estilos.caja, enfocado && estilos.cajaEnfocada, deshabilitado && estilos.deshabilitada]}>
      {/* Caja de texto numérica. */}
      <TextInput
        value={oculto && !enfocado ? oculto : mostrado} // Texto visible (o lo que lo tapa).
        onChangeText={cambiarTexto} // Al escribir.
        onFocus={() => {
          // Al entrar, empezamos a editar...
          setBorrador(numeroATexto(valor));
          // ...y se enciende el anillo.
          setEnfocado(true);
        }}
        onBlur={() => {
          // Al salir, volvemos a mostrar el valor formateado...
          setBorrador(null);
          // ...y se apaga el anillo.
          setEnfocado(false);
        }}
        keyboardType="decimal-pad" // Teclado numérico con coma.
        editable={!deshabilitado} // Bloqueada si está deshabilitada.
        selectTextOnFocus // Al tocar, se selecciona todo para escribir encima.
        accessibilityLabel={etiqueta} // Descripción.
        placeholderTextColor={colores.textoSecundario} // Color del texto de ejemplo.
        style={estilos.entrada} // Estilo.
      />
      {/* Símbolo a la derecha. */}
      <Text style={estilos.sufijo}>{sufijo}</Text>
    </View>
  );
}

// Estilos del componente (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Caja con relleno gris (sin bordes ni sombras hundidas), en fila con el símbolo.
  caja: {
    backgroundColor: c.relleno, // Relleno gris.
    flexDirection: 'row', // Número y símbolo en fila.
    alignItems: 'center', // Centrados.
    borderRadius: radio.s, // Esquinas (12).
    ...(Platform.OS === 'web' ? ({ transitionProperty: 'box-shadow', transitionDuration: '150ms' } as ViewStyle) : null), // El anillo aparece con un fundido.
    paddingHorizontal: espacio.m, // Relleno lateral.
    flex: 1, // Ocupa el espacio que le den.
    minWidth: 0, // Puede encogerse.
  },
  // Con el foco: anillo del color de la marca.
  cajaEnfocada: { boxShadow: `0 0 0 2px ${c.primario}` },
  // Aspecto apagado cuando está deshabilitada.
  deshabilitada: { opacity: 0.5 },
  // El número ocupa el espacio sobrante y va alineado a la derecha.
  entrada: {
    flex: 1, // Ocupa el sitio.
    minWidth: 0, // Puede encogerse.
    paddingVertical: espacio.s + 2, // Relleno vertical.
    fontSize: tipografia.campo, // Tamaño de letra (16 px: el iPhone no amplía la página al escribir).
    fontWeight: '600', // Seminegrita.
    fontFamily: fuenteCifras, // Cifras redondeadas.
    fontVariant: ['tabular-nums'], // Números de ancho fijo.
    color: c.texto, // Color del texto.
    outlineWidth: 0, // Sin contorno (móvil).
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null), // Web: sin el recuadro negro del navegador (el anillo del foco lo dibuja la caja).
    textAlign: 'right', // Número a la derecha, junto al símbolo.
  },
  // Símbolo en gris.
  sufijo: { fontSize: tipografia.normal, color: c.textoSecundario, marginLeft: espacio.xs, fontWeight: '600' },
}));
