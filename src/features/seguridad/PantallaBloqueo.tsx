// =============================================================================
// PANTALLA DE BLOQUEO
// -----------------------------------------------------------------------------
// Aparece al abrir la app (y al volver a ella pasado el tiempo elegido) si has
// puesto un código. Mientras se ve, los datos siguen cifrados: la llave para
// leerlos solo se obtiene con tu código o con Face ID.
//
//   - PIN: seis puntos y teclado de números; al escribir la sexta cifra se
//     comprueba sola.
//   - Contraseña: un campo de texto oculto y el botón "Desbloquear".
//   - Face ID / huella: si está activado, se pide SOLO al abrir la app (y cada
//     vez que vuelves a ella bloqueada). Si lo cancelas, queda el botón para
//     reintentarlo y el código.
//   - Tras 5 códigos incorrectos hay que esperar antes de volver a probar.
//   - "¿Has olvidado el código?": la única salida es borrar los datos de este
//     dispositivo y recuperar una copia de seguridad (nadie, ni siquiera la
//     app, puede saltarse el cifrado).
// =============================================================================

// Hooks de React.
import { useEffect, useState } from 'react';
// Componentes básicos de React Native y AppState (avisa cuando la app vuelve a primer plano).
import { ActivityIndicator, AppState, Image, Platform, Pressable, Text, TextInput, View, type ViewStyle } from 'react-native';
// Márgenes seguros (muesca y barra de inicio del iPhone).
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { Icono } from '@/compartido/componentes/Icono';
// Fondo con las manchas de luz (en el móvil; en la web va en el propio estilo).
import { FondoAura } from '@/compartido/cristal/FondoAura';
// Tema visual.
import { crearEstilos, elevacion, espacio, fondoAura, radio, tipografia, useTema } from '@/compartido/tema';
// Confirmaciones.
import { confirmar } from '@/compartido/utilidades';
// Longitud del PIN.
import { LONGITUD_PIN } from './cifrado';
// Estado del bloqueo.
import { INTENTOS_SIN_ESPERA, useSeguridad } from './seguridad';
// Teclado del PIN.
import { TecladoPin } from './TecladoPin';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Logo de la app.
const LOGO = require('../../../assets/logo.png');

// Convierte segundos en "m:ss" (por ejemplo 75 → "1:15").
function minutosYSegundos(segundos: number): string {
  // Minutos enteros.
  const minutos = Math.floor(segundos / 60);
  // Segundos restantes, siempre con dos cifras.
  const resto = String(segundos % 60).padStart(2, '0');
  // Texto final.
  return `${minutos}:${resto}`;
}

// Componente PantallaBloqueo.
export function PantallaBloqueo() {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Márgenes seguros.
  const margenes = useSafeAreaInsets();
  // Datos del bloqueo.
  const tipoCodigo = useSeguridad((s) => s.tipoCodigo); // PIN o contraseña.
  const biometriaActiva = useSeguridad((s) => s.biometriaActiva); // ¿Face ID?
  const intentosFallidos = useSeguridad((s) => s.intentosFallidos); // Fallos seguidos.
  const esperaHasta = useSeguridad((s) => s.esperaHasta); // Hasta cuándo esperar.
  // Lo escrito (PIN o contraseña).
  const [valor, setValor] = useState('');
  // Se está comprobando (PBKDF2 tarda medio segundo).
  const [comprobando, setComprobando] = useState(false);
  // Contador que hace temblar los puntos al fallar.
  const [temblor, setTemblor] = useState(0);
  // Último intento fallido (para mostrar "Código incorrecto").
  const [fallo, setFallo] = useState(false);
  // Hora actual (se actualiza cada segundo mientras hay que esperar).
  const [ahora, setAhora] = useState(() => Date.now());

  // Segundos que faltan para poder volver a probar.
  const segundosEspera = Math.max(0, Math.ceil((esperaHasta - ahora) / 1000));
  // ¿Hay que esperar?
  const esperando = segundosEspera > 0;

  // Mientras haya que esperar, actualizamos la hora cada segundo para la cuenta atrás.
  useEffect(() => {
    // Si no hay espera, no hace falta.
    if (esperaHasta <= Date.now()) return;
    // Cada segundo, la hora actual.
    const reloj = setInterval(() => setAhora(Date.now()), 1000);
    // Al terminar, paramos el reloj.
    return () => clearInterval(reloj);
  }, [esperaHasta]);

  // Face ID automático: al aparecer esta pantalla con la app a la vista, se pide
  // Face ID sin tener que tocar el botón. Solo una vez por cada vez que entras en
  // la app: si lo cancelas, no se vuelve a abrir solo hasta que salgas y vuelvas.
  useEffect(() => {
    // Sin Face ID activado, no hay nada que pedir.
    if (!biometriaActiva) return;
    // ¿Ya se ha pedido en esta visita a la app?
    let pedido = false;
    // Temporizador del pequeño retraso antes de pedirlo.
    let espera: ReturnType<typeof setTimeout> | null = null;
    // Pide Face ID si la app está a la vista y aún no se ha pedido.
    const pedir = () => {
      // Si ya se pidió o la app no está a la vista (Safari no lo dejaría), nada.
      if (pedido || AppState.currentState !== 'active') return;
      // Apuntamos que ya se ha pedido.
      pedido = true;
      // Esperamos un instante a que la pantalla se dibuje y lo pedimos (si se cancela, queda el botón).
      espera = setTimeout(() => void useSeguridad.getState().desbloquearConBiometria(), 350);
    };
    // Al aparecer la pantalla, lo pedimos.
    pedir();
    // Escuchamos cuándo se sale de la app y cuándo se vuelve.
    const suscripcion = AppState.addEventListener('change', (estado) => {
      // Al volver a la app, lo pedimos (si no se pidió ya en esta visita).
      if (estado === 'active') pedir();
      // Al salir, la próxima vuelta lo volverá a pedir.
      else pedido = false;
    });
    // Al desbloquear (esta pantalla desaparece): dejamos de escuchar y anulamos lo pendiente.
    return () => {
      // Dejamos de escuchar.
      suscripcion.remove();
      // Anulamos el retraso pendiente.
      if (espera) clearTimeout(espera);
    };
  }, [biometriaActiva]);

  // Prueba el código escrito.
  async function probar(codigo: string) {
    // Si está vacío, comprobando o hay que esperar, no hacemos nada.
    if (!codigo || comprobando || esperando) return;
    // Empezamos a comprobar.
    setComprobando(true);
    // Probamos el código.
    const correcto = await useSeguridad.getState().desbloquearConCodigo(codigo);
    // Ya no estamos comprobando.
    setComprobando(false);
    // Si es correcto, la app se abre sola (esta pantalla desaparece).
    if (correcto) return;
    // Si no: borramos lo escrito, temblor y aviso.
    setValor('');
    // Temblor.
    setTemblor((n) => n + 1);
    // Aviso.
    setFallo(true);
    // Hora actual para la posible cuenta atrás.
    setAhora(Date.now());
  }

  // Al escribir en el teclado del PIN: si se completan las 6 cifras, se comprueba solo.
  function cambiarPin(nuevo: string) {
    // Guardamos lo escrito.
    setValor(nuevo);
    // Quitamos el aviso de fallo al empezar a escribir de nuevo.
    if (nuevo.length === 1) setFallo(false);
    // Si está completo, lo probamos.
    if (nuevo.length === LONGITUD_PIN) probar(nuevo);
  }

  // Desbloquea con Face ID.
  async function conBiometria() {
    // Si hay que esperar, no.
    if (esperando) return;
    // Lo intentamos (si se cancela, se puede usar el código).
    await useSeguridad.getState().desbloquearConBiometria();
  }

  // Código olvidado: borrar todo tras dos confirmaciones.
  async function olvidado() {
    // Primera confirmación: explicación.
    const primera = await confirmar(
      t('¿Has olvidado el código?'), // Título.
      t('Tus datos están cifrados con tu código: sin él nadie puede leerlos, tampoco la app. La única opción es borrar los datos de este dispositivo y después recuperar una copia de seguridad.'), // Mensaje.
      t('Continuar'), // Botón.
    );
    // Si no acepta, nada.
    if (!primera) return;
    // Segunda confirmación: no se puede deshacer.
    const segunda = await confirmar(t('Borrar todos los datos'), t('Se borrarán todas tus cuentas y movimientos de este dispositivo. No se puede deshacer.'), t('Borrar todo'));
    // Si acepta, borramos y la app empieza de cero.
    if (segunda) await useSeguridad.getState().borrarTodoYEmpezar();
  }

  // Mensaje bajo el título.
  const mensaje = esperando
    ? t('Demasiados intentos. Vuelve a probar en {0}.', minutosYSegundos(segundosEspera)) // Espera.
    : fallo && intentosFallidos > 0 && intentosFallidos < INTENTOS_SIN_ESPERA
      ? t('{0}. Te quedan {1} intentos antes de tener que esperar.', tipoCodigo === 'pin' ? t('Código incorrecto') : t('Contraseña incorrecta'), INTENTOS_SIN_ESPERA - intentosFallidos) // Fallo.
      : tipoCodigo === 'pin'
        ? t('Introduce tu código') // PIN.
        : t('Introduce tu contraseña'); // Contraseña.

  // Botón de Face ID (si está activado).
  const botonBiometria = biometriaActiva ? (
    <Pressable onPress={conBiometria} accessibilityRole="button" accessibilityLabel={t('Desbloquear con Face ID o huella')} style={estilos.botonBio}>
      {/* Icono de reconocimiento facial. */}
      <Icono nombre="scan-outline" tamano={30} color={colores.primario} />
    </Pressable>
  ) : null;

  // Dibujamos la pantalla.
  return (
    <View style={[estilos.pantalla, { paddingTop: margenes.top + espacio.xl, paddingBottom: margenes.bottom + espacio.l }]}>
      {/* Manchas de luz detrás del cristal (solo en el móvil; en la web las pinta el estilo). */}
      <FondoAura />
      {/* Cabecera: logo, candado y mensaje. */}
      <View style={estilos.cabecera}>
        {/* Logo de la app. */}
        <Image source={LOGO} style={estilos.logo} accessibilityLabel="Auren Finance" />
        {/* Candado y título. */}
        <View style={estilos.titulo}>
          {/* Candado. */}
          <Icono nombre="lock-closed" tamano={16} color={colores.textoSecundario} />
          {/* Nombre. */}
          <Text style={texto.subtitulo}>{t('Auren Finance')}</Text>
        </View>
        {/* Mensaje (rojo si hay fallo o espera). */}
        <Text style={[texto.normal, estilos.mensaje, (fallo || esperando) && { color: colores.gasto }]} accessibilityLiveRegion="polite">
          {mensaje}
        </Text>
        {/* Indicador mientras se comprueba. */}
        <View style={estilos.indicador}>{comprobando ? <ActivityIndicator color={colores.primario} /> : null}</View>
      </View>

      {/* Entrada del código: teclado (PIN) o campo de contraseña. */}
      {tipoCodigo === 'pin' ? (
        <TecladoPin valor={valor} onCambiar={cambiarPin} deshabilitado={esperando || comprobando} temblor={temblor} izquierda={botonBiometria} />
      ) : (
        <View style={estilos.contrasena}>
          {/* Campo de contraseña oculto. */}
          <TextInput
            value={valor} // Lo escrito.
            onChangeText={(t) => {
              // Guardamos lo escrito.
              setValor(t);
              // Quitamos el aviso de fallo.
              setFallo(false);
            }}
            secureTextEntry // Oculta lo que se escribe.
            autoFocus // Teclado abierto al aparecer.
            autoCapitalize="none" // Sin mayúscula automática.
            autoCorrect={false} // Sin autocorrección.
            autoComplete="current-password" // El llavero del móvil puede rellenarla.
            editable={!esperando && !comprobando} // No editable durante la espera.
            onSubmitEditing={() => probar(valor)} // "Intro" desbloquea.
            placeholder={t('Contraseña')} // Texto de ejemplo.
            placeholderTextColor={colores.textoSecundario} // Color del ejemplo.
            accessibilityLabel={t('Contraseña')} // Texto leído.
            style={estilos.campo} // Estilo.
          />
          {/* Botón de desbloquear. */}
          <Boton titulo={t('Desbloquear')} icono="lock-open-outline" onPress={() => probar(valor)} deshabilitado={!valor || esperando || comprobando} />
          {/* Face ID (si está activado). */}
          {biometriaActiva ? (
            <Boton titulo={t('Usar Face ID o huella')} icono="scan-outline" variante="secundario" onPress={conBiometria} deshabilitado={esperando} />
          ) : null}
        </View>
      )}

      {/* Código olvidado. */}
      <Boton titulo={t('¿Has olvidado el código?')} variante="texto" compacto onPress={olvidado} />
    </View>
  );
}

// Estilos de la pantalla.
const useEstilos = crearEstilos((c) => ({
  // Pantalla completa con el contenido repartido en columna. Es opaca (tapa la
  // app por completo) pero lleva las manchas de luz del cristal (en la web,
  // como imagen de fondo; en el móvil, con <FondoAura />).
  pantalla: {
    flex: 1, // Toda la pantalla.
    backgroundColor: c.fondo, // Color de fondo opaco.
    alignItems: 'center', // Centrado.
    justifyContent: 'space-between', // Cabecera arriba, teclado abajo.
    paddingHorizontal: espacio.l, // Márgenes laterales.
    ...(Platform.OS === 'web' ? ({ backgroundImage: fondoAura(c) } as ViewStyle) : null), // Aura en la web.
  },
  // Cabecera centrada.
  cabecera: { alignItems: 'center', gap: espacio.s, maxWidth: 360 },
  // Logo con sombra suave (parece flotar).
  logo: { width: 68, height: 68, borderRadius: radio.l, boxShadow: elevacion(c, 2) },
  // Candado y nombre en fila.
  titulo: { flexDirection: 'row', alignItems: 'center', gap: espacio.xs },
  // Mensaje centrado.
  mensaje: { textAlign: 'center', minHeight: 40 },
  // Hueco fijo para el indicador (así no salta el contenido).
  indicador: { height: 24 },
  // Botón de Face ID en el teclado.
  botonBio: { width: 76, height: 76, alignItems: 'center', justifyContent: 'center' },
  // Columna de la contraseña.
  contrasena: { width: '100%', maxWidth: 360, gap: espacio.m },
  // Campo de la contraseña.
  campo: {
    backgroundColor: c.relleno, // Relleno gris suave, sin bordes ni sombras hundidas.
    borderRadius: radio.m, // Esquinas.
    paddingHorizontal: espacio.m, // Relleno lateral.
    paddingVertical: espacio.m, // Relleno vertical.
    fontSize: tipografia.subtitulo, // Letra grande.
    color: c.texto, // Color del texto.
  },
}));
