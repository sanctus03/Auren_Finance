// =============================================================================
// VENTANA DEL CÓDIGO (CREAR O COMPROBAR)
// -----------------------------------------------------------------------------
// Ventana a pantalla completa que se abre desde Ajustes para:
//   - "crear": elegir un código nuevo. Con PIN: escribir 6 cifras y repetirlas.
//     Con contraseña: escribirla dos veces. Se puede cambiar entre PIN y
//     contraseña. Rechaza códigos demasiado fáciles (123456, 000000...).
//   - "comprobar": escribir el código actual (para cambiarlo o quitarlo).
// Quien la abre recibe el código con onListo y devuelve un mensaje de error
// (por ejemplo, "Código incorrecto") o null si todo fue bien.
// =============================================================================

// Hooks de React.
import { useState } from 'react';
// Componentes básicos de React Native.
import { ActivityIndicator, Modal, Text, TextInput, View } from 'react-native';
// Márgenes seguros.
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
// Tema visual.
import { crearEstilos, espacio, radio, tipografia, useTema } from '@/compartido/tema';
// Comprobaciones de los códigos.
import { LONGITUD_PIN, problemaContrasena, problemaPin } from './cifrado';
// Tipo de código.
import type { TipoCodigo } from './seguridad';
// Teclado del PIN.
import { TecladoPin } from './TecladoPin';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Propiedades de la ventana.
interface Props {
  visible: boolean; // ¿Se ve?
  modo: 'crear' | 'comprobar'; // Crear un código nuevo o comprobar el actual.
  tipo: TipoCodigo; // Tipo de partida (PIN o contraseña).
  titulo: string; // Título de arriba.
  onListo: (codigo: string, tipo: TipoCodigo) => Promise<string | null>; // Devuelve un error o null.
  onCerrar: () => void; // Cancelar.
}

// Componente VentanaCodigo.
export function VentanaCodigo(props: Props) {
  // Ventana a pantalla completa; su contenido solo existe mientras se ve y empieza de cero al cambiar de modo.
  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onCerrar}>
      {props.visible ? <Contenido key={`${props.modo}-${props.titulo}`} {...props} /> : null}
    </Modal>
  );
}

// Contenido de la ventana.
function Contenido({ modo, tipo: tipoInicial, titulo, onListo, onCerrar }: Props) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Márgenes seguros.
  const margenes = useSafeAreaInsets();
  // Tipo elegido (en "crear" se puede cambiar).
  const [tipo, setTipo] = useState<TipoCodigo>(tipoInicial);
  // Paso de la creación del PIN: escribir o repetir.
  const [paso, setPaso] = useState<'escribir' | 'repetir'>('escribir');
  // PIN escrito en el primer paso (para comparar al repetir).
  const [primero, setPrimero] = useState('');
  // Lo escrito ahora.
  const [valor, setValor] = useState('');
  // Repetición de la contraseña.
  const [repeticion, setRepeticion] = useState('');
  // Mensaje de error.
  const [error, setError] = useState<string | null>(null);
  // Contador para hacer temblar los puntos.
  const [temblor, setTemblor] = useState(0);
  // Se está guardando o comprobando.
  const [ocupado, setOcupado] = useState(false);

  // Muestra un error, borra lo escrito y hace temblar los puntos.
  function fallar(mensaje: string) {
    // Mensaje.
    setError(mensaje);
    // Borramos lo escrito.
    setValor('');
    // Temblor.
    setTemblor((n) => n + 1);
  }

  // Entrega el código a quien abrió la ventana y espera su respuesta.
  async function entregar(codigo: string) {
    // Ocupado (PBKDF2 tarda medio segundo).
    setOcupado(true);
    // Pedimos que lo use; devuelve un error o null.
    const problema = await onListo(codigo, tipo);
    // Ya no estamos ocupados.
    setOcupado(false);
    // Si hubo un problema, lo mostramos (si no, quien la abrió la cerrará).
    if (problema) fallar(problema);
  }

  // Al escribir en el teclado del PIN.
  function cambiarPin(nuevo: string) {
    // Guardamos lo escrito.
    setValor(nuevo);
    // Al empezar a escribir, quitamos el error.
    if (nuevo.length === 1) setError(null);
    // Hasta completar las 6 cifras no hacemos nada más.
    if (nuevo.length < LONGITUD_PIN) return;
    // Comprobar el código actual: lo entregamos tal cual.
    if (modo === 'comprobar') return void entregar(nuevo);
    // Crear, primer paso: comprobamos que no sea demasiado fácil.
    if (paso === 'escribir') {
      // ¿Es demasiado fácil?
      const problema = problemaPin(nuevo);
      // Si lo es, avisamos.
      if (problema) return fallar(problema);
      // Si vale, lo guardamos y pedimos repetirlo.
      setPrimero(nuevo);
      // Vaciamos lo escrito.
      setValor('');
      // Paso de repetir.
      return setPaso('repetir');
    }
    // Crear, segundo paso: debe coincidir con el primero.
    if (nuevo !== primero) {
      // Volvemos al primer paso.
      setPaso('escribir');
      // Avisamos.
      return fallar(t('Los códigos no coinciden. Vuelve a empezar.'));
    }
    // Coinciden: lo entregamos.
    void entregar(nuevo);
  }

  // Al pulsar "Guardar" o "Continuar" con la contraseña.
  function enviarContrasena() {
    // Comprobar: la entregamos tal cual.
    if (modo === 'comprobar') return void entregar(valor);
    // Crear: debe ser suficientemente fuerte.
    const problema = problemaContrasena(valor);
    // Si no lo es, avisamos.
    if (problema) return setError(problema);
    // Debe coincidir con la repetición.
    if (valor !== repeticion) return setError(t('Las contraseñas no coinciden.'));
    // La entregamos.
    void entregar(valor);
  }

  // Cambia entre PIN y contraseña (solo al crear).
  function cambiarTipo() {
    // El otro tipo.
    setTipo((t) => (t === 'pin' ? 'contrasena' : 'pin'));
    // Empezamos de cero.
    setPaso('escribir');
    // Sin nada escrito.
    setValor('');
    // Sin repetición.
    setRepeticion('');
    // Sin error.
    setError(null);
  }

  // Instrucción según el modo, el tipo y el paso.
  const instruccion =
    modo === 'comprobar'
      ? tipo === 'pin'
        ? t('Escribe tu código actual') // Comprobar PIN.
        : t('Escribe tu contraseña actual') // Comprobar contraseña.
      : tipo === 'pin'
        ? paso === 'escribir'
          ? t('Elige un código de {0} cifras', LONGITUD_PIN) // Crear PIN.
          : t('Repite el código') // Repetir PIN.
        : t('Elige una contraseña de al menos 8 caracteres'); // Crear contraseña.

  // Dibujamos la ventana.
  return (
    <View style={[estilos.pantalla, { paddingTop: margenes.top + espacio.s, paddingBottom: margenes.bottom + espacio.l }]}>
      {/* Cabecera: Cancelar y título. */}
      <View style={estilos.cabecera}>
        {/* Cancelar. */}
        <Boton titulo={t('Cancelar')} variante="texto" compacto onPress={onCerrar} />
        {/* Título. */}
        <Text style={[texto.subtitulo, estilos.titulo]} numberOfLines={1}>
          {titulo}
        </Text>
        {/* Hueco para centrar el título. */}
        <View style={estilos.huecoCabecera} />
      </View>
      {/* Instrucción y error. */}
      <View style={estilos.textos}>
        {/* Instrucción. */}
        <Text style={[texto.normal, estilos.centrado]}>{instruccion}</Text>
        {/* Error o indicador. */}
        <View style={estilos.linea}>
          {ocupado ? (
            <ActivityIndicator color={colores.primario} />
          ) : error ? (
            <Text style={[texto.secundario, estilos.centrado, { color: colores.gasto }]}>{error}</Text>
          ) : null}
        </View>
      </View>
      {/* Entrada: teclado o campos de contraseña. */}
      {tipo === 'pin' ? (
        <TecladoPin valor={valor} onCambiar={cambiarPin} deshabilitado={ocupado} temblor={temblor} />
      ) : (
        <View style={estilos.campos}>
          {/* Contraseña. */}
          <TextInput
            value={valor} // Lo escrito.
            onChangeText={setValor} // Al escribir.
            secureTextEntry // Oculta.
            autoFocus // Teclado abierto.
            autoCapitalize="none" // Sin mayúsculas automáticas.
            autoCorrect={false} // Sin autocorrección.
            autoComplete={modo === 'crear' ? 'new-password' : 'current-password'} // El llavero puede sugerirla o rellenarla.
            placeholder={t('Contraseña')} // Ejemplo.
            placeholderTextColor={colores.textoSecundario} // Color del ejemplo.
            accessibilityLabel={t('Contraseña')} // Texto leído.
            style={estilos.campo} // Estilo.
          />
          {/* Repetición (solo al crear). */}
          {modo === 'crear' ? (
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
              onSubmitEditing={enviarContrasena} // "Intro" guarda.
              style={estilos.campo} // Estilo.
            />
          ) : null}
          {/* Botón de guardar o continuar. */}
          <Boton titulo={modo === 'crear' ? t('Guardar') : t('Continuar')} onPress={enviarContrasena} deshabilitado={!valor || ocupado} />
        </View>
      )}
      {/* Cambiar de tipo (solo al crear). */}
      {modo === 'crear' ? (
        <Boton
          titulo={tipo === 'pin' ? t('Prefiero una contraseña (más segura)') : t('Prefiero un código de {0} cifras', LONGITUD_PIN)}
          variante="texto"
          compacto
          onPress={cambiarTipo}
        />
      ) : (
        <View />
      )}
    </View>
  );
}

// Estilos de la ventana.
const useEstilos = crearEstilos((c) => ({
  // Pantalla completa en columna.
  pantalla: { flex: 1, backgroundColor: c.fondo, alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: espacio.l },
  // Cabecera en fila.
  cabecera: { flexDirection: 'row', alignItems: 'center', width: '100%', maxWidth: 520 },
  // Título centrado.
  titulo: { flex: 1, textAlign: 'center' },
  // Hueco del ancho del botón Cancelar.
  huecoCabecera: { width: 80 },
  // Instrucción y error.
  textos: { alignItems: 'center', gap: espacio.s, maxWidth: 360 },
  // Texto centrado.
  centrado: { textAlign: 'center' },
  // Línea de altura fija para el error (así no salta el contenido).
  linea: { minHeight: 36, justifyContent: 'center' },
  // Campos de la contraseña.
  campos: { width: '100%', maxWidth: 360, gap: espacio.m },
  // Campo de contraseña.
  campo: {
    backgroundColor: c.relleno, // Relleno gris suave, sin bordes ni sombras hundidas.
    borderRadius: radio.m, // Esquinas.
    paddingHorizontal: espacio.m, // Relleno lateral.
    paddingVertical: espacio.m, // Relleno vertical.
    fontSize: tipografia.subtitulo, // Letra grande.
    color: c.texto, // Color.
  },
}));
