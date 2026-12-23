// =============================================================================
// TARJETA DE ESTADO (CABECERA DE AJUSTES)
// -----------------------------------------------------------------------------
// Primera tarjeta de Ajustes: el logo, el nombre de la app, su versión y, de un
// vistazo, cómo está protegida:
//   - "Datos cifrados": tus datos se guardan cifrados en este dispositivo.
//   - "Con código" o "Sin código": si la app pide un código para abrirse.
//   - "Face ID": si se desbloquea con la cara o la huella.
// Si no hay código, recuerda que conviene poner uno (más abajo, en Seguridad).
// =============================================================================

// Constants da acceso a la configuración de la app (la versión).
import Constants from 'expo-constants';
// Componentes básicos de React Native.
import { Image, Text, View } from 'react-native';

// Componentes compartidos.
import { Icono, type NombreIcono } from '@/compartido/componentes/Icono';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Tema visual.
import { crearEstilos, elevacion, espacio, esPaletaOscura, radio, tinte, tipografia, useTema } from '@/compartido/tema';
// ¿Hay cifrado en esta plataforma?
import { SEGURIDAD_DISPONIBLE } from '@/features/seguridad/plataforma';
// Estado del bloqueo.
import { useSeguridad } from '@/features/seguridad/seguridad';
// ¿Hay sincronización aquí?
import { SINCRONIZACION_DISPONIBLE } from '@/features/sincronizacion/disponible';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Imagen del logo (la misma de la cabecera de Inicio).
const LOGO = require('../../../assets/logo.png');

// Versión de la app para mostrar: la de app.json sin el ".0" final ('1.6.0' → '1.6'; '1.6.5' se queda igual).
export function versionCorta(version: string | undefined): string {
  // Si no se conoce, la primera; si acaba en ".0", se quita.
  return (version ?? '1.0.0').replace(/\.0$/, '');
}

// Componente de la tarjeta.
export function TarjetaEstado() {
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Estado del bloqueo.
  const codigoActivo = useSeguridad((s) => s.codigoActivo); // ¿Hay código?
  const biometriaActiva = useSeguridad((s) => s.biometriaActiva); // ¿Face ID?
  // Dibujamos la tarjeta.
  return (
    <Tarjeta>
      {/* Fila del logo, el nombre y la versión. */}
      <View style={estilos.fila}>
        {/* Logo. */}
        <Image source={LOGO} style={estilos.logo} accessibilityIgnoresInvertColors />
        {/* Nombre y versión. */}
        <View style={estilos.flexible}>
          <Text style={estilos.nombre}>Auren Finance</Text>
          <Text style={estilos.version}>{t('Versión {0}', versionCorta(Constants.expoConfig?.version))}</Text>
        </View>
      </View>
      {/* Chapas del estado de la seguridad. */}
      <View style={estilos.chapas}>
        {/* Cifrado (si la plataforma lo tiene). */}
        {SEGURIDAD_DISPONIBLE ? <Chapa icono="lock-closed" texto={t('Datos cifrados')} color={colores.ingreso} /> : null}
        {/* Código. */}
        <Chapa
          icono={codigoActivo ? 'keypad' : 'alert-circle-outline'}
          texto={codigoActivo ? t('Con código') : t('Sin código')}
          color={codigoActivo ? colores.ingreso : colores.aviso}
        />
        {/* Face ID / huella (solo si está activado). */}
        {biometriaActiva ? <Chapa icono="finger-print" texto={t('Face ID')} color={colores.ingreso} /> : null}
        {/* Sincronizado entre dispositivos. */}
        {SINCRONIZACION_DISPONIBLE ? <Chapa icono="sync-outline" texto={t('En tus dispositivos')} color={colores.primario} /> : null}
      </View>
      {/* Consejo si no hay código. */}
      {!codigoActivo && SEGURIDAD_DISPONIBLE ? (
        <Text style={estilos.consejo}>{t('Consejo: pon un código en «Seguridad y privacidad» para que nadie más pueda abrir la app.')}</Text>
      ) : null}
    </Tarjeta>
  );
}

// Una cápsula pequeña teñida con icono y texto de color.
function Chapa({ icono, texto, color }: { icono: NombreIcono; texto: string; color: string }) {
  // Colores del modo actual (para saber si es oscuro).
  const { colores } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Cápsula tranquila: relleno teñido del color (sin borde ni sombra).
  return (
    <View style={[estilos.chapa, tinte(color, esPaletaOscura(colores))]}>
      {/* Icono. */}
      <Icono nombre={icono} tamano={13} color={color} />
      {/* Texto. */}
      <Text style={[estilos.chapaTexto, { color }]}>{texto}</Text>
    </View>
  );
}

// Estilos (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Logo con el nombre al lado.
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio.m },
  // Logo con esquinas redondeadas y una sombra suave.
  logo: { width: 52, height: 52, borderRadius: radio.m, boxShadow: elevacion(c, 1) },
  // Ocupa lo que sobra.
  flexible: { flex: 1 },
  // Nombre de la app.
  nombre: { fontSize: tipografia.subtitulo, fontWeight: '800', color: c.texto, letterSpacing: -0.2 },
  // Versión.
  version: { fontSize: tipografia.pequeno, color: c.textoSecundario, fontWeight: '600', marginTop: 2 },
  // Chapas en fila (pasan a la línea siguiente si no caben).
  chapas: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.xs + 2 },
  // Cada chapa: una cápsula pequeña (el tinte lo pone el componente).
  chapa: {
    flexDirection: 'row', // Icono y texto en fila.
    alignItems: 'center', // Centrados.
    gap: 4, // Separación.
    borderRadius: radio.total, // Cápsula.
    paddingHorizontal: espacio.s + 2, // Relleno lateral.
    paddingVertical: 5, // Relleno vertical.
  },
  // Texto de la chapa.
  chapaTexto: { fontSize: 12, fontWeight: '700' },
  // Consejo.
  consejo: { fontSize: tipografia.pequeno, color: c.textoSecundario },
}));
