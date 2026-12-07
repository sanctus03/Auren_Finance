// =============================================================================
// WIDGET DE MERCADOS (VERSIÓN WEB)
// -----------------------------------------------------------------------------
// Marco (iframe) con el resumen de mercados de TradingView. Va aislado:
//   - Es otra web (tradingview-widget.com): el navegador no le deja leer nada
//     de la app, ni la app ejecuta código suyo.
//   - "sandbox" le quita además el permiso de cambiar la página de la app o
//     abrir ventanas emergentes engañosas; solo puede abrir pestañas nuevas
//     cuando tocas un valor (para ver su gráfico en TradingView).
//   - "no-referrer": TradingView no sabe desde qué página se le llama.
// La política de seguridad de la web (CSP) solo permite marcos de TradingView.
//
// Sin conexión (1.7.5): antes quedaba una caja en blanco. Ahora se explica que
// los mercados necesitan internet y el marco se carga solo al volver la
// conexión. Mientras carga se ve «Cargando mercados…».
// =============================================================================

// useEffect escucha los avisos de conexión; useState guarda si hay conexión y si ya cargó.
import { useEffect, useState } from 'react';
// Componentes básicos de React Native (en la web se convierten en HTML).
import { ActivityIndicator, Text, View } from 'react-native';
// Icono.
import { Icono } from '@/compartido/componentes/Icono';

// Tema (claro u oscuro), espacios y estilos.
import { crearEstilos, espacio, useTema } from '@/compartido/tema';
// Idioma elegido.
import { useAlmacen } from '@/datos/almacen';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Dirección del widget.
import { urlWidgetMercados } from './mercados';

// Alto del widget (píxeles): lista de valores y gráfico.
const ALTO = 560;

// ¿Hay conexión a internet ahora mismo? (si el navegador no lo sabe, suponemos que sí).
function hayConexion(): boolean {
  // navigator.onLine es false cuando el móvil no tiene ninguna red.
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

// Componente WidgetMercados.
export function WidgetMercados() {
  // Colores y textos del modo actual, y si es oscuro.
  const { colores, texto, oscuro } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Idioma de la app (el widget sale en el mismo).
  const idioma = useAlmacen((estado) => estado.idioma);
  // ¿Hay conexión? (cambia sola al perderla o recuperarla).
  const [conectado, setConectado] = useState(hayConexion);
  // ¿Ha terminado de cargar el marco?
  const [cargado, setCargado] = useState(false);
  // Escuchamos los avisos del navegador al perder o recuperar la conexión.
  useEffect(() => {
    // Al recuperarla: hay conexión y el marco se vuelve a cargar (empieza sin cargar).
    const alConectar = () => {
      setCargado(false); // Vuelve a «Cargando…».
      setConectado(true); // Hay conexión.
    };
    // Al perderla: se enseña el aviso.
    const alDesconectar = () => setConectado(false);
    // Nos apuntamos a los dos avisos.
    window.addEventListener('online', alConectar);
    window.addEventListener('offline', alDesconectar);
    // Al salir de la pantalla, dejamos de escuchar.
    return () => {
      window.removeEventListener('online', alConectar);
      window.removeEventListener('offline', alDesconectar);
    };
  }, []);
  // Sin conexión: aviso en lugar de una caja en blanco.
  if (!conectado) {
    return (
      <View style={estilos.aviso} accessibilityLiveRegion="polite">
        {/* Icono de sin red. */}
        <Icono nombre="cloud-offline-outline" tamano={28} color={colores.textoSecundario} />
        {/* Qué pasa. */}
        <Text style={[texto.normal, estilos.centrado]}>{t('Sin conexión a internet')}</Text>
        {/* Qué hacer y qué sigue funcionando. */}
        <Text style={[texto.secundario, estilos.centrado]}>{t('Los mercados se cargarán solos en cuanto vuelva la conexión. El resto de la app funciona sin internet.')}</Text>
      </View>
    );
  }
  // Con conexión: el marco y, encima, «Cargando…» hasta que termine de cargar.
  return (
    <View style={estilos.caja}>
      <iframe
        src={urlWidgetMercados(idioma, oscuro)} // Dirección del widget con su configuración.
        title={t('Mercados en directo (TradingView)')} // Nombre para los lectores de pantalla.
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" // Solo lo imprescindible (su propio origen, no el de la app).
        referrerPolicy="no-referrer" // Sin decir desde dónde se abre.
        loading="lazy" // Se carga al verse.
        onLoad={() => setCargado(true)} // Ya se puede quitar el «Cargando…».
        style={{ width: '100%', height: ALTO, border: 'none', display: 'block', background: 'transparent' }} // Todo el ancho, sin borde.
      />
      {/* «Cargando mercados…» encima del marco mientras carga (no deja tocar nada debajo). */}
      {cargado ? null : (
        <View style={estilos.cargando} accessibilityLiveRegion="polite">
          {/* Ruedecita de espera. */}
          <ActivityIndicator color={colores.primario} />
          {/* Texto. */}
          <Text style={texto.secundario}>{t('Cargando mercados…')}</Text>
        </View>
      )}
    </View>
  );
}

// Estilos del componente (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos(() => ({
  // Caja del marco (para poner el «Cargando…» encima).
  caja: { position: 'relative', minHeight: ALTO },
  // «Cargando…»: arriba del todo del marco, centrado.
  cargando: { position: 'absolute', top: espacio.xl, left: 0, right: 0, alignItems: 'center', gap: espacio.s },
  // Aviso sin conexión: centrado, con aire.
  aviso: { alignItems: 'center', gap: espacio.s, paddingVertical: espacio.xl, paddingHorizontal: espacio.m },
  // Texto centrado.
  centrado: { textAlign: 'center' },
}));
