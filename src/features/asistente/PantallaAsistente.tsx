// =============================================================================
// PANTALLA DEL ASISTENTE (CHAT)
// -----------------------------------------------------------------------------
// Un chat para preguntar dudas de la app, de tus números, de ahorro, inversión,
// impuestos o seguridad. Funciona sin internet y sin inteligencia artificial
// externa: las respuestas salen de la base de conocimiento de esta carpeta y de
// tus propios datos, calculados en el móvil. Nada sale del dispositivo.
//
//   - Arriba, la conversación (tus mensajes a la derecha y los del asistente a
//     la izquierda).
//   - Debajo de la última respuesta, preguntas sugeridas para tocar.
//   - Abajo, la caja para escribir y el botón de enviar.
//
// La conversación solo vive mientras la pantalla está abierta: no se guarda.
// Con el modo privado (el ojo de la cabecera) los mensajes se ven sin cifras,
// sin perder la conversación; al apagarlo vuelven a verse.
// Se abre desde la tarjeta "Asistente" de Inicio.
// =============================================================================

// Navegación.
import { router } from 'expo-router';
// Hooks de React.
import { useCallback, useMemo, useRef, useState } from 'react';
// Componentes básicos de React Native.
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
// Márgenes de la zona segura (la barra de abajo del iPhone).
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Icono.
import { Icono } from '@/compartido/componentes/Icono';
// Fecha de hoy.
import { hoyTexto } from '@/compartido/fechas';
// Idioma elegido y traducción.
import { idiomaDeLaApp, t } from '@/compartido/idioma/traducir';
// Tema visual.
import { anchoMaximo, crearEstilos, espacio, esPaletaOscura, radio, tinte, tipografia, useTema, vidrio } from '@/compartido/tema';
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from '@/compartido/componentes/Pulsable';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Cuentas con el valor de su cartera de inversión.
import { useCuentasValoradas } from '@/datos/useCuentasValoradas';
// Formato de dinero (el de verdad: aquí se guarda cada mensaje con y sin cifras).
import { formatearMoneda } from '@/compartido/formato';
// Modo privado: el asistente no dice tus cifras.
import { ocultarImporte, taparCifras, usePrivado } from '@/features/privacidad/privacidad';
// Motor del asistente.
import { LONGITUD_MAXIMA, responder, sugerenciasIniciales, type Contexto } from './asistente';
// Burbuja de un mensaje.
import { BurbujaMensaje } from './BurbujaMensaje';
// Rutas del botón "Ir a...".
import { datosDestino } from './destinos';
// Datos que usan las respuestas.
import type { DatosAsistente } from './respuestas';
// Tipos del asistente.
import type { Destino, Sugerencia } from './tipos';

// Un mensaje de la conversación.
interface Mensaje {
  id: number; // Número de orden (para React).
  autor: 'usuario' | 'asistente'; // Quién lo escribe.
  texto: string; // Contenido, con las cifras.
  textoPrivado: string; // Lo que se ve con el modo privado.
  ir?: Destino; // Botón "Ir a..." (solo respuestas).
  sugerencias: Sugerencia[]; // Preguntas sugeridas después de este mensaje.
}

// Mensaje de bienvenida del asistente.
function bienvenida(): Mensaje {
  // Saludo con lo que sabe hacer (no lleva cifras).
  const saludo = '¡Hola! Soy el **asistente** de la app. Pregúntame lo que quieras sobre **tus números** (cuánto puedes gastar, en qué gastas más), **cómo usar la app** o dudas de **ahorro, inversión, impuestos y seguridad**.\nTodo se responde en este dispositivo, sin internet: lo que preguntas no sale de él.';
  // Saludo y las primeras sugerencias.
  return {
    id: 0, // Primero.
    autor: 'asistente', // Lo dice el asistente.
    texto: saludo, // Texto.
    textoPrivado: saludo, // El mismo en privado.
    sugerencias: sugerenciasIniciales(), // Ideas para empezar.
  };
}

// Componente de la pantalla.
export default function PantallaAsistente() {
  // ¿Modo privado? (los mensajes se ven sin cifras).
  const privado = usePrivado();
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Márgenes de la zona segura.
  const margenes = useSafeAreaInsets();
  // Moneda elegida.
  const moneda = useAlmacen((estado) => estado.moneda);
  // Datos del almacén.
  const cuentas = useCuentasValoradas(); // Cuentas (con el valor de su cartera).
  const movimientos = useAlmacen((estado) => estado.movimientos); // Gastos e ingresos.
  const recurrentes = useAlmacen((estado) => estado.recurrentes); // Ingresos mensuales y gastos fijos.
  const reparto = useAlmacen((estado) => estado.reparto); // Reparto.
  const baseReparto = useAlmacen((estado) => estado.baseReparto); // Base del reparto.
  // Mensajes de la conversación (solo en memoria).
  const [mensajes, setMensajes] = useState<Mensaje[]>(() => [bienvenida()]);
  // Texto que se está escribiendo.
  const [borrador, setBorrador] = useState('');
  // Contexto para entender preguntas encadenadas ("¿y el mes pasado?").
  const contexto = useRef<Contexto>({});
  // Lista con scroll (para bajar al último mensaje).
  const lista = useRef<ScrollViewInstance>(null);

  // Datos que usan las respuestas (se renuevan si cambia algo).
  const datos = useMemo<DatosAsistente>(
    () => ({ cuentas, movimientos, recurrentes, reparto, baseReparto, hoy: hoyTexto(), dinero: (importe) => formatearMoneda(importe, moneda) }), // Datos.
    [cuentas, movimientos, recurrentes, reparto, baseReparto, moneda], // Dependencias.
  );

  // Envía una pregunta y añade la respuesta.
  const enviar = useCallback(
    (textoPregunta: string) => {
      // Pregunta sin espacios sobrantes.
      const pregunta = textoPregunta.trim();
      // Si está vacía, nada.
      if (!pregunta) return;
      // Respuesta del asistente.
      const respuesta = responder(pregunta, datos, contexto.current);
      // La misma respuesta para el modo privado: si se pregunta en privado, calculada sin cifras;
      // si no, la de verdad con las cifras tapadas (por si se enciende el ojo después).
      const respuestaPrivada = privado
        ? responder(pregunta, { ...datos, dinero: () => ocultarImporte(moneda) }, contexto.current).texto // En privado.
        : taparCifras(respuesta.texto); // Tapada.
      // La pregunta en privado: tal cual si ya se escribió así; si no, con sus cifras tapadas.
      const preguntaPrivada = privado ? pregunta : taparCifras(pregunta);
      // Si se entendió, la guardamos como contexto de la siguiente.
      if (respuesta.confianza !== 'baja') contexto.current = { anterior: respuesta.consulta ?? pregunta, ultimaEntrada: respuesta.entradaId };
      // Añadimos la pregunta y la respuesta.
      setMensajes((anteriores) => {
        // Siguiente número.
        const siguiente = anteriores.length;
        // Lista nueva.
        return [
          ...anteriores, // Lo de antes.
          { id: siguiente, autor: 'usuario', texto: pregunta, textoPrivado: preguntaPrivada, sugerencias: [] }, // Pregunta.
          { id: siguiente + 1, autor: 'asistente', texto: respuesta.texto, textoPrivado: respuestaPrivada, ir: respuesta.ir, sugerencias: respuesta.sugerencias }, // Respuesta.
        ];
      });
      // Vaciamos la caja.
      setBorrador('');
    },
    [datos, moneda, privado], // Depende de los datos, la moneda y el modo privado.
  );

  // Abre la pantalla de la que habla una respuesta.
  const irA = useCallback((destino: Destino) => {
    // Ruta y tipo del destino.
    const { ruta, pestana } = datosDestino(destino);
    // Las pestañas cierran el chat (vuelve atrás hasta las pestañas y cambia a esa); el resto se abre encima.
    if (pestana) router.dismissTo(ruta);
    else router.push(ruta);
  }, []);

  // Último mensaje (sus sugerencias son las que se ven).
  const ultimo = mensajes[mensajes.length - 1];
  // ¿Se puede enviar?
  const puedeEnviar = borrador.trim().length > 0;

  // Dibujamos la pantalla.
  return (
    // En el iPhone, el contenido sube con el teclado.
    <KeyboardAvoidingView style={estilos.contenedor} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 96 : 0}>
      {/* Conversación con scroll; al crecer, baja sola al final. */}
      <ScrollView
        ref={lista} // Referencia para bajar.
        contentContainerStyle={estilos.contenido} // Márgenes.
        keyboardShouldPersistTaps="handled" // Se pueden tocar sugerencias con el teclado abierto.
        onContentSizeChange={() => lista.current?.scrollToEnd({ animated: true })} // Bajar al último mensaje.
      >
        {/* Columna centrada con ancho máximo. */}
        <View style={estilos.columna}>
          {/* En inglés, aviso de que las respuestas van en español. */}
          {idiomaDeLaApp() === 'en' ? <Text style={estilos.aviso}>{t('El asistente responde en español.')}</Text> : null}
          {/* Con el modo privado, aviso de que no dice cifras. */}
          {privado ? <Text style={estilos.aviso}>{t('Modo privado: el asistente no dice tus cifras. Apágalo con el ojo de arriba.')}</Text> : null}
          {/* Mensajes. */}
          {mensajes.map((mensaje) => (
            // Burbuja de cada mensaje.
            <BurbujaMensaje key={mensaje.id} autor={mensaje.autor} texto={privado ? mensaje.textoPrivado : mensaje.texto} ir={mensaje.ir} onIr={irA} />
          ))}
          {/* Sugerencias de la última respuesta. */}
          {ultimo.sugerencias.length > 0 ? (
            // Chips en varias líneas.
            <View style={estilos.sugerencias}>
              {ultimo.sugerencias.map((sugerencia) => (
                // Cada sugerencia se envía al tocarla.
                <Pulsable
                  key={sugerencia.id} // Clave.
                  onPress={() => enviar(sugerencia.pregunta)} // Enviar.
                  accessibilityRole="button" // Es un botón.
                  accessibilityLabel={sugerencia.pregunta} // Texto para lectores de pantalla.
                  testID="sugerencia-asistente" // Para las pruebas.
                  style={estilos.chip} // Estilo con efecto de pulsar.
                >
                  {/* Texto de la sugerencia. */}
                  <Text style={estilos.textoChip}>{sugerencia.pregunta}</Text>
                </Pulsable>
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* Barra inferior para escribir. */}
      <View style={[estilos.barra, { paddingBottom: espacio.s + margenes.bottom }]}>
        {/* Fila centrada con la caja y el botón. */}
        <View style={estilos.filaBarra}>
          {/* Caja de texto. */}
          <TextInput
            value={borrador} // Texto escrito.
            onChangeText={setBorrador} // Al escribir.
            placeholder={t('Escribe tu duda...')} // Ejemplo.
            placeholderTextColor={colores.textoSecundario} // Color del ejemplo.
            maxLength={LONGITUD_MAXIMA} // Límite de longitud.
            multiline // Puede ocupar varias líneas.
            submitBehavior="blurAndSubmit" // Intro envía (y baja el teclado para leer la respuesta).
            blurOnSubmit // Lo mismo en la versión web.
            returnKeyType="send" // Tecla "Enviar".
            onSubmitEditing={() => enviar(borrador)} // Enviar con la tecla.
            accessibilityLabel={t('Escribe tu duda...')} // Nombre para lectores de pantalla.
            testID="entrada-asistente" // Para las pruebas.
            style={estilos.entrada} // Estilo.
          />
          {/* Botón de enviar. */}
          <Pulsable
            onPress={() => enviar(borrador)} // Enviar.
            disabled={!puedeEnviar} // Apagado si no hay texto.
            accessibilityRole="button" // Es un botón.
            accessibilityLabel={t('Enviar')} // Nombre para lectores de pantalla.
            aria-disabled={!puedeEnviar} // Si está apagado.
            testID="enviar-asistente" // Para las pruebas.
            style={[estilos.enviar, !puedeEnviar && estilos.enviarApagado]} // Estilo con efecto de pulsar.
          >
            {/* Icono de avión de papel. */}
            <Icono nombre="send" tamano={18} color={colores.sobrePrimario} />
          </Pulsable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

// Estilos de la pantalla (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Ocupa todo el alto con el fondo de la app.
  contenedor: { flex: 1, backgroundColor: c.fondo },
  // Márgenes de la conversación.
  contenido: { padding: espacio.l, paddingBottom: espacio.xl },
  // Columna centrada con separación entre mensajes.
  columna: { width: '100%', maxWidth: anchoMaximo, alignSelf: 'center', gap: espacio.m },
  // Aviso del idioma, pequeño y centrado.
  aviso: { fontSize: tipografia.pequeno, color: c.textoSecundario, textAlign: 'center' },
  // Sugerencias: en fila, saltando de línea, alineadas con las burbujas del asistente.
  sugerencias: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s, paddingLeft: 26 + espacio.s },
  // Cada sugerencia: una cápsula teñida del color de la app (sin bordes ni brillos).
  chip: {
    ...tinte(c.primario, esPaletaOscura(c)), // Tinte suave de la marca.
    borderRadius: radio.total, // Cápsula.
    paddingVertical: espacio.s, // Relleno vertical.
    paddingHorizontal: espacio.m, // Relleno lateral.
    maxWidth: '100%', // Nunca más ancha que la fila.
  },
  // Texto de la sugerencia.
  textoChip: { color: c.primario, fontSize: tipografia.pequeno + 1, fontWeight: '600' },
  // Barra inferior de cristal (flota sobre la conversación).
  barra: { ...vidrio(c), paddingTop: espacio.s, paddingHorizontal: espacio.l },
  // Caja y botón en fila, centrados y con ancho máximo.
  filaBarra: { flexDirection: 'row', alignItems: 'flex-end', gap: espacio.s, width: '100%', maxWidth: anchoMaximo, alignSelf: 'center' },
  // Caja de texto redondeada (16 px de letra para que el iPhone no haga zoom).
  entrada: {
    flex: 1, // Ocupa el ancho disponible.
    minHeight: 42, // Alto mínimo.
    maxHeight: 120, // Como mucho unas 5 líneas.
    backgroundColor: c.relleno, // Relleno gris suave sobre el cristal.
    borderRadius: 21, // Cápsula.
    paddingHorizontal: espacio.l, // Relleno lateral.
    paddingTop: 11, // Relleno arriba.
    paddingBottom: 11, // Relleno abajo.
    fontSize: 16, // Tamaño de letra.
    color: c.texto, // Color del texto.
  },
  // Botón redondo de enviar: círculo liso del color de la marca.
  enviar: {
    width: 42, // Ancho.
    height: 42, // Alto.
    borderRadius: radio.total, // Redondo.
    backgroundColor: c.primario, // Color de la marca.
    alignItems: 'center', // Icono centrado en horizontal.
    justifyContent: 'center', // Y en vertical.
  },
  // Apagado cuando no hay nada que enviar.
  enviarApagado: { opacity: 0.4 },
}));
