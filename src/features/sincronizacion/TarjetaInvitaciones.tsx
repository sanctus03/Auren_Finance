// =============================================================================
// TARJETA «INVITAR A ALGUIEN» (EN AJUSTES → SINCRONIZACIÓN)
// -----------------------------------------------------------------------------
// Solo la ve quien puede invitar. Crea un enlace de un solo uso para mandarlo
// (por ejemplo, por WhatsApp) y enseña los que aún no se han usado, para poder
// cancelarlos. Sin conexión no se puede crear ni cancelar.
// =============================================================================

// Hooks de React.
import { useCallback, useState, useSyncExternalStore } from 'react';
// Avisa cada vez que se vuelve a la pantalla.
import { useFocusEffect } from 'expo-router';
// Componentes básicos de React Native.
import { ActivityIndicator, Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { HojaInferior } from '@/compartido/componentes/HojaInferior';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Fecha corta.
import { fechaCorta, hoyTexto } from '@/compartido/fechas';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Tema visual.
import { crearEstilos, espacio, radio, useTema } from '@/compartido/tema';

// Operaciones de las invitaciones.
import { cancelarInvitacion, crearInvitacion, listarInvitaciones, type InvitacionPendiente } from './invitaciones';
// Sesión (dice si esta cuenta puede invitar) y los errores en palabras.
import { mensajeDeError, useSesion } from './sesion';

// ¿Dice el navegador que hay red?
function hayRed(): boolean {
  // Solo es seguro el «no».
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

// Avisa cuando se va o vuelve la red (y devuelve cómo dejar de escuchar).
function suscribirRed(avisar: () => void): () => void {
  // Solo en el navegador.
  if (typeof window === 'undefined' || !window.addEventListener) return () => undefined;
  // Al volver...
  window.addEventListener('online', avisar);
  // ...y al irse.
  window.addEventListener('offline', avisar);
  // Dejar de escuchar.
  return () => {
    window.removeEventListener('online', avisar);
    window.removeEventListener('offline', avisar);
  };
}

// Componente TarjetaInvitaciones.
export function TarjetaInvitaciones() {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // ¿Puede invitar esta cuenta?
  const invitador = useSesion((s) => s.invitador);
  // ¿Hay conexión? Se relee también al volver a una pestaña que estaba oculta.
  const conectado = useSyncExternalStore(suscribirRed, hayRed, hayRed);
  // Invitaciones sin usar.
  const [pendientes, setPendientes] = useState<InvitacionPendiente[]>([]);
  // Enlace recién creado (null = hoja cerrada).
  const [enlace, setEnlace] = useState<string | null>(null);
  // Trabajando.
  const [ocupado, setOcupado] = useState(false);
  // Problema de la última acción.
  const [error, setError] = useState<string | null>(null);
  // Resultado de «Copiar».
  const [copiado, setCopiado] = useState<string | null>(null);

  // Trae la lista de pendientes.
  const cargar = useCallback(() => {
    // Sin permiso o sin red no se pide.
    if (!invitador || !conectado) return;
    // Si falla, se queda la lista que había.
    listarInvitaciones()
      .then(setPendientes)
      .catch(() => undefined);
  }, [invitador, conectado]);

  // Al volver a Ajustes: se comprueba si puede invitar y se refresca la lista (puede haberse usado alguna).
  useFocusEffect(
    useCallback(() => {
      // Pregunta al servidor (sin red se queda lo último sabido).
      void useSesion.getState().comprobarInvitador();
      // Y la lista.
      cargar();
    }, [cargar]),
  );

  // Quien no puede invitar no ve nada.
  if (!invitador) return null;

  // Crea el enlace y abre la hoja.
  async function crear() {
    // Empezamos.
    setOcupado(true);
    setError(null);
    setCopiado(null);
    // Puede fallar sin conexión.
    try {
      setEnlace(await crearInvitacion());
      cargar();
    } catch (fallo) {
      setError(mensajeDeError(fallo));
    }
    // Terminado.
    setOcupado(false);
  }

  // Cancela una pendiente.
  async function cancelar(huella: string) {
    // Sin errores viejos.
    setError(null);
    // Puede fallar sin conexión.
    try {
      await cancelarInvitacion(huella);
      cargar();
    } catch (fallo) {
      setError(mensajeDeError(fallo));
    }
  }

  // Abre el menú de compartir del móvil.
  function compartir(direccion: string) {
    // Cerrar el menú sin elegir da un error que no importa.
    navigator.share({ title: 'Auren Finance', text: t('Te invito a Auren Finance.'), url: direccion }).catch(() => undefined);
  }

  // Copia el enlace.
  async function copiar(direccion: string) {
    // El navegador puede no dejar.
    try {
      await navigator.clipboard.writeText(direccion);
      setCopiado(t('Enlace copiado.'));
    } catch {
      setCopiado(t('No se ha podido copiar: mantén pulsado el enlace y cópialo.'));
    }
  }

  // Dibujamos la tarjeta.
  return (
    <Tarjeta titulo={t('Invitar a alguien')} icono="person-add-outline">
      {/* Qué es. */}
      <Text style={texto.secundario}>{t('Cada persona tiene su cuenta y solo ve sus datos.')}</Text>
      {/* Crear. */}
      {ocupado ? (
        <ActivityIndicator color={colores.primario} />
      ) : (
        <Boton titulo={t('Crear enlace de invitación')} icono="link-outline" variante="secundario" deshabilitado={!conectado} onPress={() => void crear()} />
      )}
      {/* Sin conexión. */}
      {!conectado ? <Text style={texto.secundario}>{t('Sin conexión: para invitar hace falta internet.')}</Text> : null}
      {/* Problema. */}
      {error ? <Text style={[texto.secundario, { color: colores.gasto }]} accessibilityLiveRegion="polite">{error}</Text> : null}
      {/* Pendientes de usar. */}
      {pendientes.map((pendiente) => (
        <View key={pendiente.codigo_hash} style={estilos.fila}>
          <Text style={[texto.secundario, estilos.flexible]}>{t('Invitación sin usar · caduca el {0}', fechaCorta(hoyTexto(new Date(pendiente.caduca_en))))}</Text>
          <Boton titulo={t('Cancelar')} variante="texto" compacto deshabilitado={!conectado} onPress={() => void cancelar(pendiente.codigo_hash)} />
        </View>
      ))}
      {/* Hoja con el enlace recién creado. */}
      <HojaInferior visible={enlace !== null} titulo={t('Enlace de invitación')} onCerrar={() => setEnlace(null)}>
        {/* El enlace, seleccionable. */}
        <Text style={[texto.normal, estilos.enlace]} selectable>
          {enlace}
        </Text>
        <Text style={texto.secundario}>{t('Sirve una vez y caduca en 7 días.')}</Text>
        {/* Compartir solo donde el navegador sabe. */}
        {typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? (
          <Boton titulo={t('Compartir')} icono="share-outline" onPress={() => compartir(enlace ?? '')} />
        ) : null}
        <Boton titulo={t('Copiar')} icono="copy-outline" variante="secundario" onPress={() => void copiar(enlace ?? '')} />
        {copiado ? <Text style={texto.secundario} accessibilityLiveRegion="polite">{copiado}</Text> : null}
      </HojaInferior>
    </Tarjeta>
  );
}

// Estilos de la tarjeta.
const useEstilos = crearEstilos((c) => ({
  // Fecha y «Cancelar» en la misma línea.
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  // Ocupa lo que sobra.
  flexible: { flex: 1 },
  // Caja del enlace.
  enlace: { backgroundColor: c.relleno, borderRadius: radio.s, padding: espacio.m },
}));
