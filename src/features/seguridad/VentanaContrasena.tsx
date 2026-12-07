// =============================================================================
// VENTANA DE CONTRASEÑA (COPIAS DE SEGURIDAD CIFRADAS)
// -----------------------------------------------------------------------------
// Ventana centrada que pide una contraseña:
//   - Para CREAR (cifrar una copia): dos campos que deben coincidir y un mínimo
//     de 8 caracteres.
//   - Para ABRIR (descifrar una copia): un solo campo.
// Al crear puede venir ya rellenada (con la contraseña de la última copia).
// Mientras se cifra o descifra muestra un indicador. Opcionalmente, al terminar
// enseña un "paso final" con un botón (por ejemplo, "Guardar archivo": el
// navegador solo deja abrir el menú Compartir justo después de un toque).
// =============================================================================

// Hooks de React.
import { useState } from 'react';
// Componentes básicos de React Native.
import { ActivityIndicator, Modal, Pressable, Text, TextInput, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { Icono } from '@/compartido/componentes/Icono';
// Tema visual.
import { crearEstilos, espacio, hueco, radio, sombraCristal, tipografia, useTema } from '@/compartido/tema';
// Comprobación de la contraseña.
import { problemaContrasena } from './cifrado';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Paso final opcional (cuando ya está todo listo).
export interface PasoFinal {
  texto: string; // Mensaje.
  boton: string; // Texto del botón.
  onPulsar: () => void; // Acción del botón.
}

// Propiedades de la ventana.
interface Props {
  visible: boolean; // ¿Se ve?
  titulo: string; // Título.
  explicacion: string; // Texto bajo el título.
  crear: boolean; // true = crear (dos campos); false = abrir (un campo).
  textoBoton: string; // Texto del botón principal.
  onEnviar: (contrasena: string) => Promise<string | null>; // Devuelve un error o null.
  onCerrar: () => void; // Cancelar.
  pasoFinal?: PasoFinal | null; // Paso final (si ya está listo).
  inicial?: string | null; // Contraseña con la que empiezan rellenos los campos (la de la última copia), o null.
}

// Componente VentanaContrasena.
export function VentanaContrasena(props: Props) {
  // Ventana transparente; el contenido solo existe mientras se ve (empieza siempre vacío).
  return (
    <Modal visible={props.visible} transparent animationType="fade" onRequestClose={props.onCerrar}>
      {props.visible ? <Contenido {...props} /> : null}
    </Modal>
  );
}

// Contenido de la ventana.
function Contenido({ titulo, explicacion, crear, textoBoton, onEnviar, onCerrar, pasoFinal, inicial }: Props) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Contraseña escrita (o la recordada de la última copia).
  const [contrasena, setContrasena] = useState(inicial ?? '');
  // Repetición (también rellena si hay contraseña recordada).
  const [repeticion, setRepeticion] = useState(inicial ?? '');
  // ¿Siguen puestas las contraseñas recordadas? (al escribir algo, el aviso desaparece).
  const recordada = Boolean(inicial) && contrasena === inicial && repeticion === inicial;
  // Error.
  const [error, setError] = useState<string | null>(null);
  // Ocupado (cifrando o descifrando).
  const [ocupado, setOcupado] = useState(false);

  // Comprueba y envía la contraseña.
  async function enviar() {
    // Al crear, debe ser suficientemente fuerte y coincidir.
    if (crear) {
      // ¿Es débil?
      const problema = problemaContrasena(contrasena);
      // Si lo es, avisamos.
      if (problema) return setError(problema);
      // ¿Coinciden?
      if (contrasena !== repeticion) return setError(t('Las contraseñas no coinciden.'));
    }
    // Sin error.
    setError(null);
    // Ocupado.
    setOcupado(true);
    // Enviamos y esperamos la respuesta (error o null).
    const problema = await onEnviar(contrasena);
    // Ya no estamos ocupados.
    setOcupado(false);
    // Si hubo un problema, lo mostramos.
    if (problema) setError(problema);
  }

  // Dibujamos la ventana.
  return (
    <View style={estilos.pantalla}>
      {/* Fondo oscuro: al tocarlo se cierra. */}
      <Pressable style={estilos.fondo} onPress={onCerrar} accessibilityLabel={t('Cerrar')} />
      {/* Caja central. */}
      <View style={estilos.caja}>
        {/* Candado y título. */}
        <View style={estilos.cabecera}>
          {/* Candado. */}
          <Icono nombre="lock-closed-outline" color={colores.primario} />
          {/* Título. */}
          <Text style={[texto.subtitulo, estilos.flexible]}>{titulo}</Text>
        </View>
        {/* Paso final (si ya está todo listo). */}
        {pasoFinal ? (
          <>
            {/* Mensaje. */}
            <Text style={texto.normal}>{pasoFinal.texto}</Text>
            {/* Botón. */}
            <Boton titulo={pasoFinal.boton} icono="share-outline" onPress={pasoFinal.onPulsar} />
            {/* Cerrar. */}
            <Boton titulo={t('Cerrar')} variante="texto" compacto onPress={onCerrar} />
          </>
        ) : (
          <>
            {/* Explicación. */}
            <Text style={texto.secundario}>{explicacion}</Text>
            {/* Aviso si los campos vienen rellenos con la contraseña de la última copia. */}
            {recordada ? (
              <View style={estilos.aviso}>
                {/* Llave. */}
                <Icono nombre="key-outline" color={colores.primario} tamano={16} />
                {/* Texto. */}
                <Text style={[texto.secundario, estilos.flexible]}>{t('Rellenada con la contraseña de tu última copia. Puedes cambiarla.')}</Text>
              </View>
            ) : null}
            {/* Contraseña. */}
            <TextInput
              value={contrasena} // Lo escrito.
              onChangeText={setContrasena} // Al escribir.
              secureTextEntry // Oculta.
              autoFocus={!recordada} // Teclado abierto (salvo si ya viene rellena: basta con pulsar el botón).
              autoCapitalize="none" // Sin mayúsculas automáticas.
              autoCorrect={false} // Sin autocorrección.
              autoComplete={crear ? 'new-password' : 'current-password'} // El llavero puede sugerirla o rellenarla.
              placeholder={t('Contraseña de la copia')} // Ejemplo.
              placeholderTextColor={colores.textoSecundario} // Color del ejemplo.
              accessibilityLabel={t('Contraseña de la copia')} // Texto leído.
              onSubmitEditing={crear ? undefined : enviar} // "Intro" envía al abrir.
              style={estilos.campo} // Estilo.
            />
            {/* Repetición (solo al crear). */}
            {crear ? (
              <TextInput
                value={repeticion} // Lo escrito.
                onChangeText={setRepeticion} // Al escribir.
                secureTextEntry // Oculta.
                autoCapitalize="none" // Sin mayúsculas automáticas.
                autoCorrect={false} // Sin autocorrección.
                autoComplete="new-password" // Contraseña nueva.
                placeholder={t('Repite la contraseña')} // Ejemplo.
                placeholderTextColor={colores.textoSecundario} // Color del ejemplo.
                accessibilityLabel={t('Repite la contraseña')} // Texto leído.
                onSubmitEditing={enviar} // "Intro" envía.
                style={estilos.campo} // Estilo.
              />
            ) : null}
            {/* Error. */}
            {error ? <Text style={[texto.secundario, { color: colores.gasto }]}>{error}</Text> : null}
            {/* Botones: cancelar y principal (o indicador mientras se trabaja). */}
            <View style={estilos.botones}>
              {/* Cancelar. */}
              <Boton titulo={t('Cancelar')} variante="texto" compacto onPress={onCerrar} />
              {/* Principal o indicador. */}
              {ocupado ? <ActivityIndicator color={colores.primario} /> : <Boton titulo={textoBoton} compacto onPress={enviar} deshabilitado={!contrasena} />}
            </View>
          </>
        )}
      </View>
    </View>
  );
}

// Estilos de la ventana.
const useEstilos = crearEstilos((c) => ({
  // Pantalla completa con la caja en el centro.
  pantalla: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: espacio.l },
  // Fondo oscuro semitransparente.
  fondo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.sombra, opacity: 0.5 },
  // Caja central.
  caja: { width: '100%', maxWidth: 420, backgroundColor: c.tarjeta, borderWidth: 1, borderColor: c.cristalBorde, boxShadow: sombraCristal(c, 3), borderRadius: radio.l, padding: espacio.l, gap: espacio.m },
  // Cabecera en fila.
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  // Texto que ocupa el espacio sobrante.
  flexible: { flex: 1 },
  // Campo de contraseña.
  campo: {
    ...hueco(c), // Hundido en la caja (fondo, borde y sombras).
    borderRadius: radio.m, // Esquinas.
    paddingHorizontal: espacio.m, // Relleno lateral.
    paddingVertical: espacio.m, // Relleno vertical.
    fontSize: tipografia.campo, // Letra (16 px: el iPhone no amplía la página al escribir).
    color: c.texto, // Color.
  },
  // Aviso de contraseña recordada: icono y texto en fila.
  aviso: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  // Fila de botones a la derecha.
  botones: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: espacio.s },
}));
