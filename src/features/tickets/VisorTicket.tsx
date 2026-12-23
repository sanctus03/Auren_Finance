// =============================================================================
// TICKETS ADJUNTOS · VISOR A PANTALLA COMPLETA
// -----------------------------------------------------------------------------
// Muestra la foto de un ticket ocupando toda la pantalla sobre un fondo oscuro,
// con un botón para cerrar. La foto se descifra solo mientras se ve y no se
// puede sacar de la app (no hay botón de compartir: fuera de la app iría sin
// cifrar).
// =============================================================================

// Componentes básicos de React Native.
import { ActivityIndicator, Image, Modal, Pressable, Text, View } from 'react-native';
// Márgenes del móvil (la isla dinámica y la barra de inicio).
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Icono.
import { Icono } from '@/compartido/componentes/Icono';
// Tema visual.
import { crearEstilos, espacio, radio } from '@/compartido/tema';
// Traducción de los textos.
import { t } from '@/compartido/idioma/traducir';
// Foto descifrada.
import { useFotoTicket } from './useFotoTicket';

// Propiedades del visor.
interface Props {
  foto: { id: string; bytes?: Uint8Array } | null; // Foto que se ve (null = visor cerrado).
  onCerrar: () => void; // Al cerrar.
}

// Componente del visor (la ventana solo existe mientras hay foto).
export function VisorTicket({ foto, onCerrar }: Props) {
  // Ventana a pantalla completa con fundido.
  return (
    <Modal visible={foto !== null} transparent animationType="fade" onRequestClose={onCerrar}>
      {/* El contenido solo existe mientras se ve (así la foto se descifra solo entonces). */}
      {foto ? <Contenido foto={foto} onCerrar={onCerrar} /> : null}
    </Modal>
  );
}

// Contenido del visor: la foto y el botón de cerrar.
function Contenido({ foto, onCerrar }: { foto: { id: string; bytes?: Uint8Array }; onCerrar: () => void }) {
  // Estilos.
  const estilos = useEstilos();
  // Márgenes del móvil.
  const margenes = useSafeAreaInsets();
  // Foto descifrada.
  const { uri, error, falta } = useFotoTicket(foto.id, foto.bytes);
  // Dibujamos.
  return (
    <View style={[estilos.fondo, { paddingTop: margenes.top + espacio.s, paddingBottom: margenes.bottom + espacio.s }]}>
      {/* Botón de cerrar arriba a la derecha. */}
      <Pressable onPress={onCerrar} accessibilityRole="button" accessibilityLabel={t('Cerrar')} hitSlop={10} style={estilos.cerrar}>
        {/* Aspa. */}
        <Icono nombre="close" tamano={26} color="#FFFFFF" />
      </Pressable>
      {/* Foto, cargando o error. */}
      <View style={estilos.zona}>
        {uri ? (
          // La foto entera, sin recortar.
          <Image source={{ uri }} style={estilos.foto} resizeMode="contain" accessibilityLabel={t('Foto del ticket')} />
        ) : error ? (
          // No se ha podido leer.
          <Text style={estilos.error}>{t('No se ha podido abrir la foto.')}</Text>
        ) : falta === 'sin-conexion' ? (
          // No está aquí y no hay internet.
          <Text style={estilos.error}>{t('Sin conexión: esta foto está en otro dispositivo o en la nube. Se verá cuando vuelva internet.')}</Text>
        ) : falta === 'no-esta' ? (
          // El otro dispositivo aún no la ha subido.
          <Text style={estilos.error}>{t('Esta foto todavía no está en la nube. Aparecerá cuando el dispositivo que la hizo la suba.')}</Text>
        ) : (
          // Descargando o descifrando.
          <>
            <ActivityIndicator color="#FFFFFF" />
            {falta === 'descargando' ? <Text style={estilos.error}>{t('Descargando…')}</Text> : null}
          </>
        )}
      </View>
    </View>
  );
}

// Estilos del visor (siempre oscuro, como el visor de fotos del móvil).
const useEstilos = crearEstilos(() => ({
  // Fondo negro casi opaco.
  fondo: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.94)', paddingHorizontal: espacio.m },
  // Botón de cerrar redondo.
  cerrar: {
    alignSelf: 'flex-end', // A la derecha.
    width: 44, // Ancho.
    height: 44, // Alto.
    borderRadius: radio.total, // Redondo.
    alignItems: 'center', // Centrado.
    justifyContent: 'center', // Centrado.
    backgroundColor: 'rgba(255, 255, 255, 0.14)', // Cristal claro.
  },
  // Zona de la foto (ocupa el resto).
  zona: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // Foto a todo el espacio.
  foto: { width: '100%', height: '100%' },
  // Texto de error.
  error: { color: '#FFFFFF', textAlign: 'center' },
}));
