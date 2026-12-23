// =============================================================================
// MARCA «PRUEBA»
// -----------------------------------------------------------------------------
// Cápsula pequeña y discreta para no confundir esta versión de prueba con la
// app real. Se ve en la cabecera de las pestañas y en las pantallas de entrada,
// SOLO en la copia de prueba (en la app real no dibuja nada).
// =============================================================================

// ¿Es la copia de prueba?
import { ES_PRUEBA } from '@/compartido/entorno';
// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Tema visual.
import { crearEstilos, esPaletaOscura, espacio, radio, tinte, useTema } from '@/compartido/tema';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Componente MarcaPrueba.
export function MarcaPrueba() {
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // En la app real no hay marca.
  if (!ES_PRUEBA) return null;
  // Cápsula teñida de ámbar.
  return (
    <View style={[estilos.capsula, tinte(colores.aviso, esPaletaOscura(colores))]}>
      <Text style={[estilos.texto, { color: colores.aviso }]}>{t('Prueba')}</Text>
    </View>
  );
}

// Estilos de la marca.
const useEstilos = crearEstilos(() => ({
  // Forma de cápsula.
  capsula: { borderRadius: radio.total, paddingHorizontal: espacio.s, paddingVertical: 3, alignItems: 'center' },
  // Letra pequeña.
  texto: { fontSize: 11, fontWeight: '700' },
}));
