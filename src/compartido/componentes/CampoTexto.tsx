// =============================================================================
// CAMPO DE TEXTO
// -----------------------------------------------------------------------------
// Caja para que el usuario escriba (nombre, importe, nota...). Muestra una
// etiqueta encima, el texto de ayuda opcional y un mensaje de error en rojo.
// =============================================================================

// useState guarda si el campo tiene el foco (para dibujar su anillo).
import { useState } from 'react';
// Componentes y tipos de React Native.
import { Platform, Text, TextInput, View, type KeyboardTypeOptions, type TextInputProps, type ViewStyle } from 'react-native';

// Valores del tema visual.
import { crearEstilos, espacio, radio, tipografia, useTema } from '../tema';

// Propiedades del campo.
interface Props {
  etiqueta: string; // Texto que aparece encima de la caja.
  valor: string; // Texto escrito actualmente.
  onCambiar: (texto: string) => void; // Se ejecuta cada vez que el usuario escribe.
  placeholder?: string; // Texto gris de ejemplo cuando está vacío.
  teclado?: KeyboardTypeOptions; // Tipo de teclado: normal, numérico, decimal...
  error?: string | null; // Mensaje de error (si lo hay, se muestra en rojo).
  ayuda?: string; // Texto de ayuda gris debajo de la caja.
  sufijo?: string; // Texto fijo a la derecha, por ejemplo '€' o '%'.
  multilinea?: boolean; // Si es true, permite varias líneas.
  oculto?: string | null; // Si se indica, se ve en lugar del valor mientras no se está escribiendo (y no está vacío).
  secreto?: boolean; // Si es true, oculta lo escrito (contraseñas).
  autocompletar?: TextInputProps['autoComplete']; // Qué puede rellenar el gestor de contraseñas.
  sinCorreccion?: boolean; // Si es true, sin mayúsculas ni autocorrección (correo, códigos).
  onEnviar?: () => void; // Al pulsar «Intro».
  onSalir?: () => void; // Al dejar de escribir en el campo (perder el foco).
  seleccionarAlEnfocar?: boolean; // Si es true, al tocar la caja se selecciona todo (lo que se escriba lo sustituye).
}

// Componente CampoTexto.
export function CampoTexto({ etiqueta, valor, onCambiar, placeholder, teclado, error, ayuda, sufijo, multilinea, oculto, secreto, autocompletar, sinCorreccion, onEnviar, onSalir, seleccionarAlEnfocar }: Props) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // ¿Tiene el foco? (entonces se dibuja un anillo del color de la marca).
  const [enfocado, setEnfocado] = useState(false);
  // Devolvemos el campo.
  return (
    // Columna con etiqueta, caja y mensajes.
    <View style={estilos.contenedor}>
      {/* Etiqueta encima de la caja. */}
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      {/* Fila con la caja de texto y el sufijo. Con el foco, anillo de la marca; si hay error, anillo rojo. */}
      <View style={[estilos.caja, enfocado && estilos.cajaEnfocada, error ? estilos.cajaError : null]}>
        {/* Caja donde se escribe. */}
        <TextInput
          value={oculto && !enfocado && valor !== '' ? oculto : valor} // Texto actual (o lo que lo tapa).
          onChangeText={onCambiar} // Aviso al escribir.
          placeholder={placeholder} // Texto de ejemplo.
          placeholderTextColor={colores.textoSecundario} // Color del texto de ejemplo.
          keyboardType={teclado} // Tipo de teclado.
          multiline={multilinea} // Varias líneas o una.
          secureTextEntry={secreto} // Oculta las contraseñas.
          autoComplete={autocompletar} // Pista para el gestor de contraseñas.
          autoCapitalize={sinCorreccion ? 'none' : undefined} // Sin mayúscula automática.
          autoCorrect={sinCorreccion ? false : undefined} // Sin autocorrección.
          onSubmitEditing={onEnviar} // «Intro».
          selectTextOnFocus={seleccionarAlEnfocar} // Todo seleccionado al entrar.
          accessibilityLabel={etiqueta} // Nombre del campo para lectores de pantalla.
          onFocus={() => setEnfocado(true)} // Al entrar, se enciende el anillo.
          onBlur={() => { // Al perder el foco.
            setEnfocado(false); // Al salir, se apaga.
            onSalir?.(); // Y se avisa a quien lo haya pedido.
          }}
          style={[estilos.entrada, multilinea && estilos.entradaMultilinea]} // Estilos.
        />
        {/* Sufijo opcional (€, %...). */}
        {sufijo ? <Text style={estilos.sufijo}>{sufijo}</Text> : null}
      </View>
      {/* Mensaje de error si existe; si no, el texto de ayuda si existe. */}
      {error ? <Text style={estilos.error}>{error}</Text> : ayuda ? <Text style={texto.secundario}>{ayuda}</Text> : null}
    </View>
  );
}

// Estilos del componente (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Separación entre etiqueta, caja y mensajes.
  contenedor: { gap: espacio.xs },
  // Etiqueta en gris y seminegrita.
  etiqueta: { fontSize: tipografia.pequeno, fontWeight: '600', color: c.textoSecundario },
  // Caja con relleno gris, sin bordes ni sombras hundidas, con esquinas redondeadas.
  caja: {
    backgroundColor: c.relleno, // Relleno gris.
    flexDirection: 'row', // Entrada y sufijo en fila.
    alignItems: 'center', // Centrados verticalmente.
    borderRadius: radio.s, // Esquinas redondeadas (12).
    paddingHorizontal: espacio.m, // Relleno lateral.
    ...(Platform.OS === 'web' ? ({ transitionProperty: 'box-shadow', transitionDuration: '150ms' } as ViewStyle) : null), // El anillo aparece con un fundido.
  },
  // Con el foco: anillo del color de la marca (se ve también con el teclado en la web).
  cajaEnfocada: { boxShadow: `0 0 0 2px ${c.primario}` },
  // Anillo rojo cuando hay error.
  cajaError: { boxShadow: `0 0 0 1.5px ${c.gasto}` },
  // La entrada ocupa todo el ancho disponible.
  entrada: {
    flex: 1, // Ocupa el sitio libre.
    minWidth: 0, // En web puede encoger y el sufijo (€) no se sale.
    paddingVertical: espacio.m, // Relleno vertical.
    fontSize: tipografia.campo, // 16 px: el iPhone no amplía la página al escribir.
    color: c.texto, // Color del texto.
    outlineWidth: 0, // Sin contorno (móvil).
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null), // Web: sin el recuadro negro del navegador (el anillo del foco lo dibuja la caja).
  },
  // Altura mínima si es de varias líneas.
  entradaMultilinea: { minHeight: 72, textAlignVertical: 'top' },
  // Sufijo en gris.
  sufijo: { fontSize: tipografia.normal, color: c.textoSecundario, marginLeft: espacio.s },
  // Texto de error en rojo.
  error: { fontSize: tipografia.pequeno, color: c.gasto },
}));
