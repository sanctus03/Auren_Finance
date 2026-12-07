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
// Se abre desde la tarjeta "Asistente" de Inicio.
// =============================================================================

// Navegación.
import { router } from 'expo-router';
// Hooks de React.
import { useCallback, useMemo, useRef, useState } from 'react';
// Componentes básicos de React Native.
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
// Márgenes de la zona segura (la barra de abajo del iPhone).
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Icono.
import { Icono } from '@/compartido/componentes/Icono';
// Fecha de hoy.
import { hoyTexto } from '@/compartido/fechas';
// Idioma elegido y traducción.
import { idiomaDeLaApp, t } from '@/compartido/idioma/traducir';
// Tema visual.
import { anchoMaximo, BRILLO_TECLA, crearEstilos, degradadoGel, espacio, esPaletaOscura, hueco, radio, reflejoCristal, sombraGel, sombraTecla, tipografia, useTema } from '@/compartido/tema';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Formato de dinero.
import { useMoneda } from '@/datos/useMoneda';
// Modo privado: el asistente no dice tus cifras.
import { usePrivado } from '@/features/privacidad/privacidad';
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
  texto: string; // Contenido.
  ir?: Destino; // Botón "Ir a..." (solo respuestas).
  sugerencias: Sugerencia[]; // Preguntas sugeridas después de este mensaje.
}

// Mensaje de bienvenida del asistente.
function bienvenida(): Mensaje {
  // Saludo con lo que sabe hacer y las primeras sugerencias.
  return {
    id: 0, // Primero.
    autor: 'asistente', // Lo dice el asistente.
    texto: '¡Hola! Soy el **asistente** de la app. Pregúntame lo que quieras sobre **tus números** (cuánto puedes gastar, en qué gastas más), **cómo usar la app** o dudas de **ahorro, inversión, impuestos y seguridad**.\nTodo se responde en tu móvil, sin internet: tus datos no salen de aquí.', // Texto.
    sugerencias: sugerenciasIniciales(), // Ideas para empezar.
  };
}

// Componente de la pantalla. Si se enciende (o se apaga) el modo privado con el chat abierto
// (por ejemplo, al bloquearse la app), la conversación empieza de cero: las respuestas
// anteriores podían llevar cifras. Se consigue dándole al chat una "clave" distinta.
export default function PantallaAsistente() {
  // ¿Modo privado? (las cifras de las respuestas salen como «•••• €»).
  const privado = usePrivado();
  // El chat, con una clave que cambia con el modo privado.
  return <ChatAsistente key={privado ? 'privado' : 'normal'} privado={privado} />;
}

// El chat en sí.
function ChatAsistente({ privado }: { privado: boolean }) {
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Márgenes de la zona segura.
  const margenes = useSafeAreaInsets();
  // Formato de importes.
  const dinero = useMoneda();
  // Datos del almacén.
  const cuentas = useAlmacen((estado) => estado.cuentas); // Cuentas.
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
    () => ({ cuentas, movimientos, recurrentes, reparto, baseReparto, hoy: hoyTexto(), dinero }), // Datos.
    [cuentas, movimientos, recurrentes, reparto, baseReparto, dinero], // Dependencias.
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
      // Si se entendió, la guardamos como contexto de la siguiente.
      if (respuesta.confianza !== 'baja') contexto.current = { anterior: respuesta.consulta ?? pregunta, ultimaEntrada: respuesta.entradaId };
      // Añadimos la pregunta y la respuesta.
      setMensajes((anteriores) => {
        // Siguiente número.
        const siguiente = anteriores.length;
        // Lista nueva.
        return [
          ...anteriores, // Lo de antes.
          { id: siguiente, autor: 'usuario', texto: pregunta, sugerencias: [] }, // Pregunta.
          { id: siguiente + 1, autor: 'asistente', texto: respuesta.texto, ir: respuesta.ir, sugerencias: respuesta.sugerencias }, // Respuesta.
        ];
      });
      // Vaciamos la caja.
      setBorrador('');
    },
    [datos], // Depende de los datos.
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
          {privado ? <Text style={estilos.aviso}>{t('Modo privado: el asistente no dice tus cifras. Apágalo con el ojo de Inicio.')}</Text> : null}
          {/* Mensajes. */}
          {mensajes.map((mensaje) => (
            // Burbuja de cada mensaje.
            <BurbujaMensaje key={mensaje.id} autor={mensaje.autor} texto={mensaje.texto} ir={mensaje.ir} onIr={irA} />
          ))}
          {/* Sugerencias de la última respuesta. */}
          {ultimo.sugerencias.length > 0 ? (
            // Chips en varias líneas.
            <View style={estilos.sugerencias}>
              {ultimo.sugerencias.map((sugerencia) => (
                // Cada sugerencia se envía al tocarla.
                <Pressable
                  key={sugerencia.id} // Clave.
                  onPress={() => enviar(sugerencia.pregunta)} // Enviar.
                  accessibilityRole="button" // Es un botón.
                  accessibilityLabel={sugerencia.pregunta} // Texto para lectores de pantalla.
                  testID="sugerencia-asistente" // Para las pruebas.
                  style={({ pressed }) => [estilos.chip, pressed && estilos.pulsado]} // Estilo.
                >
                  {/* Texto de la sugerencia. */}
                  <Text style={estilos.textoChip}>{sugerencia.pregunta}</Text>
                </Pressable>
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
          <Pressable
            onPress={() => enviar(borrador)} // Enviar.
            disabled={!puedeEnviar} // Apagado si no hay texto.
            accessibilityRole="button" // Es un botón.
            accessibilityLabel={t('Enviar')} // Nombre para lectores de pantalla.
            aria-disabled={!puedeEnviar} // Si está apagado.
            testID="enviar-asistente" // Para las pruebas.
            style={({ pressed }) => [estilos.enviar, !puedeEnviar && estilos.enviarApagado, pressed && estilos.pulsado]} // Estilo.
          >
            {/* Icono de avión de papel. */}
            <Icono nombre="send" tamano={18} color={colores.sobrePrimario} />
          </Pressable>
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
  // Cada sugerencia: una tecla de cristal teñida del color de la app (con su canto 3D).
  chip: {
    backgroundColor: c.primarioSuave, // Tinte suave de la marca.
    backgroundImage: BRILLO_TECLA, // Franja de luz arriba.
    borderWidth: 1, // Canto...
    borderColor: c.cristalBorde, // ...luminoso.
    boxShadow: sombraTecla(c, c.primario), // Relieve con canto teñido.
    borderRadius: radio.total, // Píldora.
    paddingVertical: espacio.s, // Relleno vertical.
    paddingHorizontal: espacio.m, // Relleno lateral.
    maxWidth: '100%', // Nunca más ancha que la fila.
  },
  // Texto de la sugerencia.
  textoChip: { color: c.primario, fontSize: tipografia.pequeno + 1, fontWeight: '600' },
  // Algo transparente mientras se pulsa.
  pulsado: { opacity: 0.6 },
  // Barra inferior de cristal con borde arriba.
  barra: { borderTopWidth: 1, borderTopColor: c.cristalBorde, backgroundColor: c.cristalBarra, backgroundImage: reflejoCristal(c), paddingTop: espacio.s, paddingHorizontal: espacio.l },
  // Caja y botón en fila, centrados y con ancho máximo.
  filaBarra: { flexDirection: 'row', alignItems: 'flex-end', gap: espacio.s, width: '100%', maxWidth: anchoMaximo, alignSelf: 'center' },
  // Caja de texto redondeada (16 px de letra para que el iPhone no haga zoom).
  entrada: {
    flex: 1, // Ocupa el ancho disponible.
    minHeight: 42, // Alto mínimo.
    maxHeight: 120, // Como mucho unas 5 líneas.
    ...hueco(c), // Hundida en el cristal (fondo, borde y sombras).
    borderRadius: 21, // Píldora.
    paddingHorizontal: espacio.l, // Relleno lateral.
    paddingTop: 11, // Relleno arriba.
    paddingBottom: 11, // Relleno abajo.
    fontSize: 16, // Tamaño de letra.
    color: c.texto, // Color del texto.
  },
  // Botón redondo de enviar: gota de gel de la marca con su canto 3D.
  enviar: {
    width: 42, // Ancho.
    height: 42, // Alto.
    borderRadius: radio.total, // Redondo.
    backgroundColor: c.primario, // Color de la marca.
    backgroundImage: degradadoGel(c.primario, esPaletaOscura(c)), // Relieve de gel.
    boxShadow: sombraGel(c.primario), // Brillo, canto y sombra de color.
    alignItems: 'center', // Icono centrado en horizontal.
    justifyContent: 'center', // Y en vertical.
  },
  // Apagado cuando no hay nada que enviar.
  enviarApagado: { opacity: 0.4 },
}));
