// =============================================================================
// NAVEGACIÓN PRINCIPAL (RAÍZ DE LA APP)
// -----------------------------------------------------------------------------
// Este es el primer componente que se dibuja. El orden es: una sola pestaña →
// bloqueo → carga de datos → sesión → primera sincronización → la app. Sin
// iniciar sesión no se monta la navegación. Hace siete cosas:
//   0. Arranca la seguridad: si hay código, muestra la pantalla de bloqueo y
//      los datos (cifrados) no se leen hasta desbloquear. Al salir de la app
//      la tapa con una cortina y la bloquea según el tiempo elegido.
//   1. Mantiene la pantalla de carga (splash) hasta que se leen los datos.
//   2. Suma los intereses diarios de las cuentas remuneradas al abrir la app
//      (y cada vez que vuelve a primer plano).
//   3. Aplica el modo claro u oscuro a toda la navegación (cabeceras, fondos y
//      barra de estado del móvil).
//   4. Define una "pila" (Stack) de pantallas: las pestañas son la base y los
//      formularios se abren encima como ventanas (modales).
//   5. En la web, pinta el fondo de la página con el color del modo elegido y
//      el "aura" (manchas de luz que se ven a través del cristal). Se pinta
//      una sola vez en la página: es la forma más barata de tener el aura.
//   6. En la web, mide las "zonas seguras" de la pantalla (la barra de inicio y
//      las esquinas redondeadas del iPhone) para que la barra de pestañas y las
//      cabeceras no queden cortadas al usarla como app desde la pantalla de inicio.
// =============================================================================

// Stack es el navegador de pantallas apiladas; ThemeProvider y los temas de navegación dan color a todo.
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
// Botón «atrás» de la cabecera (para darle un nombre que se entienda).
import { HeaderBackButton } from 'expo-router/react-navigation';
// SplashScreen controla la pantalla de carga inicial.
import * as SplashScreen from 'expo-splash-screen';
// StatusBar controla la barra de estado del móvil (hora, batería...).
import { StatusBar } from 'expo-status-bar';
// useEffect ejecuta código cuando cambian ciertos valores; useMemo guarda cálculos; ReactNode es "algo que se dibuja".
import { useEffect, useMemo, type ComponentProps, type ReactNode } from 'react';
// AppState avisa cuando la app pasa a primer plano; Platform dice si estamos en la web.
import { AppState, Platform, StyleSheet, View } from 'react-native';
// SafeAreaProvider mide los márgenes que el móvil reserva (barra de inicio, muesca, esquinas).
import { SafeAreaProvider } from 'react-native-safe-area-context';

// Fecha de hoy.
import { hoyTexto } from '@/compartido/fechas';
// Tema (modo claro u oscuro) y el aura del fondo.
import { fondoAura, useTema } from '@/compartido/tema';
// Almacén de datos y hook que avisa cuando los datos guardados ya se han cargado.
import { useAlmacen, useDatosCargados } from '@/datos/almacen';
// Cortina de privacidad y pantalla de error de los datos.
import { CortinaPrivacidad, PantallaErrorDatos } from '@/features/seguridad/Cortinas';
// Pantalla de bloqueo.
import { PantallaBloqueo } from '@/features/seguridad/PantallaBloqueo';
// ¿Hay cifrado y bloqueo en esta plataforma?
import { SEGURIDAD_DISPONIBLE } from '@/features/seguridad/plataforma';
// ¿Puede funcionar aquí la sincronización?
import { SINCRONIZACION_DISPONIBLE } from '@/features/sincronizacion/disponible';
// Aviso de novedades al abrir.
import { HojaNovedades } from '@/features/novedades/HojaNovedades';
import { useRevisarNovedades } from '@/features/novedades/useRevisarNovedades';
// Estado del bloqueo.
import { useSeguridad } from '@/features/seguridad/seguridad';
// Bloqueo automático al salir de la app.
import { useBloqueoAutomatico } from '@/features/seguridad/useBloqueoAutomatico';
// Sincronización: una sola pestaña, la sesión, las pantallas de la cuenta y el controlador.
import { detenerSync } from '@/features/sincronizacion/controlador';
import { DialogoBorrado } from '@/features/sincronizacion/DialogoBorrado';
import { PantallaCodigoRecuperacion } from '@/features/sincronizacion/PantallaCodigoRecuperacion';
import { PantallaEntrada } from '@/features/sincronizacion/PantallaEntrada';
import { PantallaOtraCuenta } from '@/features/sincronizacion/PantallaOtraCuenta';
import { PantallaOtraPestana } from '@/features/sincronizacion/PantallaOtraPestana';
import { PantallaPrimeraVez } from '@/features/sincronizacion/PantallaPrimeraVez';
import { PantallaRecuperar } from '@/features/sincronizacion/PantallaRecuperar';
import { reclamarPestana, usePestana } from '@/features/sincronizacion/pestanaUnica';
import { useSesion } from '@/features/sincronizacion/sesion';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Copia automática en Dropbox: arranque y vuelta de la página de Dropbox.
import { iniciarCopiaNube } from '@/features/copia-nube/copiaAutomatica';
import { useVueltaDropbox } from '@/features/copia-nube/useVueltaDropbox';
// Tickets adjuntos: borra las fotos cifradas que ya no usa ningún movimiento (al importarlo y al abrir la app).
import { limpiarTicketsHuerfanos } from '@/features/tickets/sincronizar';
// Botón del ojo (y otras acciones) a la derecha de las cabeceras de la pila.
import { AccionesCabecera } from '@/features/privacidad/AccionesCabecera';
// Precios de mercado de las carteras de inversión.
import { useActualizarPrecios } from '@/features/cartera/precios/useActualizarPrecios';
// Modo privado: al salir de la app, si se eligió, se ocultan las cifras.
import { iniciarModoPrivadoAlSalir } from '@/features/privacidad/privacidad';

// Pedimos que la pantalla de carga no se oculte sola: la ocultaremos nosotros.
SplashScreen.preventAutoHideAsync();

// Preparamos la copia en la nube ANTES que la seguridad: así lee (y borra) de la dirección el código de
// vuelta de Dropbox enseguida y se apunta al aviso de "app desbloqueada" antes de que llegue.
iniciarCopiaNube();

// Modo privado al volver a la app (si se eligió en Ajustes).
iniciarModoPrivadoAlSalir();

// Antes de leer nada, comprobamos que esta es la única pestaña con la app abierta.
reclamarPestana(() => {
  // Arrancamos la seguridad: lee si hay código y prepara la llave de los datos.
  if (SEGURIDAD_DISPONIBLE) useSeguridad.getState().iniciar();
  // Si esta plataforma no tiene cifrado (app nativa o navegador muy antiguo), la app abre directamente.
  else useSeguridad.setState({ estado: 'abierta' });
});

// No dibuja nada: mientras está montado mantiene al día los precios de las carteras.
function PreciosAlDia() {
  // Pide al abrir, al volver y cada 30 minutos (en el móvil nativo no hace nada).
  useActualizarPrecios();
  // Sin nada en pantalla.
  return null;
}

// Componente raíz de la navegación.
export default function LayoutRaiz() {
  // ¿Se han cargado ya los datos del dispositivo?
  const cargados = useDatosCargados();
  // Colores del modo actual y si es oscuro.
  const { colores, oscuro } = useTema();
  // Estado del bloqueo: iniciando, bloqueada, abierta o error.
  const estadoSeguridad = useSeguridad((s) => s.estado);
  // Bloqueo automático al salir; true = hay que tapar la app (está en segundo plano).
  const cortina = useBloqueoAutomatico();
  // ¿Es esta la pestaña principal?
  const pestana = usePestana((s) => s.estado);
  // Qué toca ver según la sesión.
  const sesion = useSesion((s) => s.estado);
  // ¿Con sesión y ya dentro?
  const dentro = sesion === 'dentro';
  // Instalación nueva: las novedades se dan por vistas (se mira con los datos cargados, antes de entrar).
  useRevisarNovedades(cargados && estadoSeguridad === 'abierta');
  // Al volver de conectar Dropbox, abrimos Ajustes para enseñar el resultado.
  useVueltaDropbox(cargados && estadoSeguridad === 'abierta' && dentro);

  // Con los datos cargados, miramos quién está dentro.
  useEffect(() => {
    // Solo una vez, con los datos listos y en la pestaña principal.
    if (!cargados || estadoSeguridad !== 'abierta' || pestana !== 'principal' || sesion !== 'cargando') return;
    // Donde no puede funcionar (app nativa o navegador sin cifrado) se abre como siempre, sin cuenta:
    // nadie se queda sin sus datos.
    if (SINCRONIZACION_DISPONIBLE) void useSesion.getState().iniciar();
    else useSesion.setState({ estado: 'dentro' });
  }, [cargados, estadoSeguridad, pestana, sesion]);

  // La sincronización solo está en marcha dentro, desbloqueada y en la pestaña principal.
  const sincronizar = dentro && cargados && estadoSeguridad === 'abierta' && pestana === 'principal';
  useEffect(() => {
    // Si no toca, nada.
    if (!sincronizar) return;
    // Arrancamos.
    void useSesion.getState().conectar();
    // Al bloquear, salir o perder la pestaña, se para.
    return detenerSync;
  }, [sincronizar]);

  // Fondo de las pantallas: en la web, transparente (se ve el aura de la página); en el móvil, el color del modo
  // (cada pantalla dibuja allí su aura).
  const fondoPantallas = Platform.OS === 'web' ? 'transparent' : colores.fondo;
  // Tema de la navegación con nuestros colores (fondos de pantalla, cabeceras y bordes).
  const temaNavegacion = useMemo(() => {
    // Partimos del tema oscuro o claro de la navegación.
    const base = oscuro ? DarkTheme : DefaultTheme;
    // Sustituimos sus colores por los nuestros.
    return {
      ...base, // Resto de ajustes del tema base.
      colors: {
        ...base.colors, // Colores que no cambiamos.
        primary: colores.primario, // Color principal.
        background: fondoPantallas, // Fondo de las pantallas.
        card: fondoPantallas, // Fondo de cabeceras.
        text: colores.texto, // Textos.
        border: colores.borde, // Bordes.
      },
    };
  }, [colores, oscuro, fondoPantallas]);

  // Cuando haya algo que enseñar (los datos, la pantalla de bloqueo o un error), ocultamos la pantalla de carga.
  useEffect(() => {
    // Solo si ya hay algo que enseñar.
    if (cargados || estadoSeguridad === 'bloqueada' || estadoSeguridad === 'error' || pestana === 'otra') SplashScreen.hideAsync();
  }, [cargados, estadoSeguridad, pestana]);

  // En la web, pintamos el fondo de la página con el color del modo (se ve al estirar la página).
  useEffect(() => {
    // Solo en la web, donde existe "document".
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    // Color de fondo de la página.
    document.body.style.backgroundColor = colores.fondo;
    // Aura: dos luces muy suaves arriba (verde y azul) que se funden con el fondo liso (ninguna con "sólida").
    document.body.style.backgroundImage = fondoAura(colores);
    // Las luces se pintan una sola vez, arriba (no se repiten hacia abajo).
    document.body.style.backgroundRepeat = 'no-repeat';
    // Indicamos al navegador si la página es clara u oscura (barras de desplazamiento, formularios...).
    document.documentElement.style.colorScheme = oscuro ? 'dark' : 'light';
  }, [colores, oscuro]);

  // Cuando los datos estén listos, sumamos los intereses pendientes de las cuentas remuneradas.
  useEffect(() => {
    // Hasta que no se carguen los datos y se haya iniciado sesión no se calcula nada.
    if (!cargados || !dentro) return;
    // Calculamos los intereses hasta ayer.
    useAlmacen.getState().aplicarIntereses(hoyTexto());
    // Borramos las fotos de tickets que se quedaron sin movimiento.
    limpiarTicketsHuerfanos();
    // Si la app se queda abierta en segundo plano y vuelve otro día, también los calculamos.
    const suscripcion = AppState.addEventListener('change', (estado) => {
      // Solo cuando la app vuelve a primer plano.
      if (estado === 'active') useAlmacen.getState().aplicarIntereses(hoyTexto());
    });
    // Al cerrar, dejamos de escuchar.
    return () => suscripcion.remove();
  }, [cargados, dentro]);

  // En la web, Expo Router da siempre márgenes 0, así que en el iPhone la barra de pestañas quedaba
  // debajo de la barra de inicio y cortada por las esquinas. Este SafeAreaProvider lee los márgenes
  // reales que da el navegador (env(safe-area-inset-...)) y la barra de pestañas los respeta.
  // En el móvil (iOS y Android), Expo Router ya mide las zonas seguras: dibujamos tal cual.
  const envolver = (contenido: ReactNode) => (Platform.OS === 'web' ? <SafeAreaProvider>{contenido}</SafeAreaProvider> : contenido);

  // Con la app abierta en otra pestaña, aquí no se enseña nada más.
  if (pestana === 'otra') return envolver(<PantallaOtraPestana />);
  // Si los datos cifrados no se pueden leer, pantalla de error.
  if (estadoSeguridad === 'error') return envolver(<PantallaErrorDatos />);
  // Mientras no se han cargado los datos: pantalla de bloqueo (si hace falta el código) o nada (pantalla de carga).
  if (!cargados) return estadoSeguridad === 'bloqueada' ? envolver(<PantallaBloqueo />) : null;

  // Navegación de la app (con sus colores, la barra de estado y la pila de pantallas).
  const navegacion = (
    <ThemeProvider value={temaNavegacion}>
      {/* Barra de estado: iconos claros en modo oscuro y oscuros en modo claro. */}
      <StatusBar style={oscuro ? 'light' : 'dark'} />
      {/* Pila de pantallas con estilos comunes para las cabeceras. */}
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: fondoPantallas }, // Cabecera transparente (web) o del color del fondo (móvil).
          headerShadowVisible: false, // Sin línea de sombra bajo la cabecera.
          headerTintColor: colores.primario, // Color del botón "atrás".
          headerBackTitle: t('Volver'), // Nombre del botón "atrás" en el móvil (no el interno «(pestanas)»).
          // En la web el lector de pantalla diría «(pestanas), back»: usamos el mismo botón con la etiqueta «Volver».
          ...(Platform.OS === 'web'
            ? {
                // Recibe lo mismo que el botón de siempre (si se puede volver, su color y su dirección).
                headerLeft: (props: { canGoBack?: boolean; tintColor?: ComponentProps<typeof HeaderBackButton>['tintColor']; href?: string }) =>
                  // Solo cuando hay una pantalla a la que volver.
                  props.canGoBack ? <HeaderBackButton tintColor={props.tintColor} href={props.href} onPress={() => router.back()} accessibilityLabel={t('Volver')} /> : null,
              }
            : null),
          headerTitleStyle: { color: colores.texto, fontWeight: '800' }, // Título en negrita.
          contentStyle: { backgroundColor: fondoPantallas }, // Fondo de las pantallas.
          headerRight: () => <AccionesCabecera />, // El ojo del modo privado, en todas las pantallas de la pila.
        }}
      >
        {/* Las pestañas: sin cabecera propia (cada pestaña tiene la suya). */}
        <Stack.Screen name="(pestanas)" options={{ headerShown: false }} />
        {/* Pantalla de una cuenta (saldo, previsión y movimientos), como pantalla normal. */}
        <Stack.Screen name="cuenta/[id]" options={{ title: t('Cuenta') }} />
        {/* Formulario de cuenta, como ventana modal. */}
        <Stack.Screen name="editar-cuenta/[id]" options={{ presentation: 'modal', title: t('Cuenta') }} />
        {/* Formulario de movimiento, como ventana modal. */}
        <Stack.Screen name="movimiento/[id]" options={{ presentation: 'modal', title: t('Movimiento') }} />
        {/* Formulario de transferencia entre cuentas, como ventana modal. */}
        <Stack.Screen name="transferencia/[id]" options={{ presentation: 'modal', title: t('Transferencia') }} />
        {/* Formulario de ingreso mensual o gasto fijo, como ventana modal. */}
        <Stack.Screen name="recurrente/[id]" options={{ presentation: 'modal', title: t('Plan mensual') }} />
        {/* Formulario de categoría propia (icono de la galería y color), como ventana modal. */}
        <Stack.Screen name="categoria/[id]" options={{ presentation: 'modal', title: t('Categoría') }} />
        {/* Importar el extracto del banco en PDF (ventana que sube desde abajo). */}
        <Stack.Screen name="importar-extracto" options={{ presentation: 'modal', title: t('Importar extracto') }} />
        {/* Alta o edición de una inversión, como ventana modal (el título lo pone el formulario). */}
        <Stack.Screen name="posicion/[id]" options={{ presentation: 'modal', title: t('Inversión') }} />
        {/* Importar la cartera desde el PDF, como ventana modal. */}
        <Stack.Screen name="importar-cartera" options={{ presentation: 'modal', title: t('Importar cartera') }} />
        {/* Objetivos de ahorro, como pantalla normal. */}
        <Stack.Screen name="objetivos" options={{ title: t('Objetivos de ahorro') }} />
        {/* Formulario de objetivo de ahorro, como ventana modal. */}
        <Stack.Screen name="objetivo/[id]" options={{ presentation: 'modal', title: t('Objetivo') }} />
        {/* Presupuestos por categoría, como pantalla normal. */}
        <Stack.Screen name="presupuestos" options={{ title: t('Presupuestos') }} />
        {/* Inversión y mercados, como pantalla normal. */}
        <Stack.Screen name="inversion" options={{ title: t('Inversión y mercados') }} />
        {/* Chat del asistente (solo se abre desde Inicio), como pantalla normal. */}
        <Stack.Screen name="asistente" options={{ title: t('Asistente') }} />
        {/* Cambios hechos a la vez en dos dispositivos, para elegir. */}
        <Stack.Screen name="conflictos" options={{ title: t('Cambios por revisar') }} />
      </Stack>
    </ThemeProvider>
  );

  // ¿Está bloqueada ahora mismo?
  const bloqueada = estadoSeguridad === 'bloqueada';

  // Lo que se ve según la sesión: sin estar dentro no se monta la navegación.
  const contenido =
    sesion === 'dentro' ? (
      <>
        {navegacion}
        {/* Pregunta antes de un borrado masivo. */}
        <DialogoBorrado />
        {/* Novedades de la versión (una vez). */}
        {bloqueada ? null : <HojaNovedades />}
        {/* Precios de las carteras, solo desbloqueada y dentro. */}
        {bloqueada ? null : <PreciosAlDia />}
      </>
    ) : sesion === 'fuera' ? (
      <PantallaEntrada />
    ) : sesion === 'recuperando' ? (
      <PantallaRecuperar />
    ) : sesion === 'codigo-nuevo' ? (
      <PantallaCodigoRecuperacion />
    ) : sesion === 'primera-vez' ? (
      <PantallaPrimeraVez />
    ) : sesion === 'otra-cuenta' ? (
      <PantallaOtraCuenta />
    ) : null;

  // La navegación y, encima, la pantalla de bloqueo (si se ha bloqueado al salir) o la cortina de privacidad.
  // La navegación sigue montada debajo (al desbloquear vuelves a la misma pantalla en la que estabas), pero
  // mientras está bloqueada se OCULTA del todo: no se ve y tampoco la pueden leer VoiceOver ni otros lectores
  // de pantalla (si no, alguien podría oír tus saldos "a través" de la pantalla de bloqueo).
  return envolver(
    <View style={estilos.raiz}>
      {/* La app (oculta para la vista y para los lectores de pantalla mientras está bloqueada). */}
      <View
        style={[estilos.raiz, bloqueada && estilos.oculta]} // Sin dibujar mientras está bloqueada.
        aria-hidden={bloqueada} // Web: fuera del árbol de accesibilidad.
        accessibilityElementsHidden={bloqueada} // iPhone: VoiceOver no la lee.
        importantForAccessibility={bloqueada ? 'no-hide-descendants' : 'auto'} // Android: TalkBack no la lee.
      >
        {contenido}
      </View>
      {/* Encima, si toca: bloqueo o cortina. */}
      {bloqueada ? (
        <View style={StyleSheet.absoluteFill}>
          <PantallaBloqueo />
        </View>
      ) : cortina ? (
        <CortinaPrivacidad />
      ) : null}
    </View>,
  );
}

// Estilos de la raíz.
const estilos = StyleSheet.create({
  // Ocupa toda la pantalla (para poder poner el bloqueo encima).
  raiz: { flex: 1 },
  // La app mientras está bloqueada: no se dibuja (sigue en memoria para volver a la misma pantalla).
  oculta: { display: 'none' },
});
