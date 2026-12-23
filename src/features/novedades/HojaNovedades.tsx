// =============================================================================
// NOVEDADES · LA HOJA
// -----------------------------------------------------------------------------
// Sale al abrir la app (ya desbloqueada y con la sesión iniciada) si hay
// actualizaciones que aún no se han visto en este dispositivo, y desde
// Ajustes → «Ver novedades» con todas. Cerrarla la da por vista.
// =============================================================================

// Componentes básicos de React Native.
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { HojaInferior } from '@/compartido/componentes/HojaInferior';
// Tema visual.
import { crearEstilos, espacio, useTema } from '@/compartido/tema';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Versión sin el «.0» final.
import { versionCorta } from '@/features/configuracion/TarjetaEstado';

// Qué se ha visto.
import { useNovedades } from './estado';
// La lista.
import { novedadesPendientes } from './novedades';

// Componente HojaNovedades.
export function HojaNovedades() {
  // Textos y colores del modo actual.
  const { texto, colores } = useTema();
  // Estilos.
  const estilos = useEstilos();
  // Alto de la ventana (la lista se desplaza si no cabe).
  const { height } = useWindowDimensions();
  // Lo visto y si se está repasando.
  const vista = useNovedades((s) => s.vista);
  const repasando = useNovedades((s) => s.repasando);
  const marcarVistas = useNovedades((s) => s.marcarVistas);
  // Lo que toca enseñar: todas al repasar; si no, las que faltan.
  const lista = novedadesPendientes(repasando ? null : vista);
  // Sin nada, no se dibuja.
  if (lista.length === 0) return null;
  // La hoja.
  return (
    <HojaInferior visible titulo={t('Novedades de la {0}', versionCorta(lista[0].version))} onCerrar={marcarVistas}>
      <ScrollView style={{ maxHeight: height * 0.6 }} contentContainerStyle={estilos.lista}>
        {lista.map((novedad) => (
          <View key={novedad.numero} style={estilos.entrada}>
            {/* Título de la actualización. */}
            <Text style={texto.subtitulo} accessibilityRole="header">
              {novedad.titulo()}
            </Text>
            {/* Sus cambios. */}
            {novedad.cambios().map((cambio) => (
              <View key={cambio} style={estilos.cambio}>
                <Text style={[texto.normal, { color: colores.primario }]} aria-hidden>
                  •
                </Text>
                <Text style={[texto.normal, estilos.flexible]}>{cambio}</Text>
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
      <Boton titulo={t('Entendido')} onPress={marcarVistas} />
    </HojaInferior>
  );
}

// Estilos.
const useEstilos = crearEstilos(() => ({
  // Separación entre actualizaciones.
  lista: { gap: espacio.l },
  // Título y cambios.
  entrada: { gap: espacio.s },
  // Punto y texto.
  cambio: { flexDirection: 'row', gap: espacio.s, alignItems: 'flex-start' },
  // Ocupa lo que sobra.
  flexible: { flex: 1 },
}));
