// =============================================================================
// INDICADOR DE SINCRONIZACIÓN (CABECERA DE LAS PESTAÑAS)
// -----------------------------------------------------------------------------
// Icono y una palabra: «Sincronizado», «Subiendo…», «3 pendientes», «Sin
// conexión», «Error» o «2 por revisar». Al tocarlo se abre Ajustes, donde
// está el detalle. Las pestañas solo existen con sesión iniciada.
// =============================================================================

// Navegación.
import { router } from 'expo-router';
// Componentes básicos de React Native.
import { Text } from 'react-native';

// Componentes compartidos.
import { Icono } from '@/compartido/componentes/Icono';
import { Pulsable } from '@/compartido/componentes/Pulsable';
// Tema visual.
import { crearEstilos, esPaletaOscura, radio, tinte, useTema } from '@/compartido/tema';
// Datos de la app (conflictos).
import { useAlmacen } from '@/datos/almacen';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// ¿Hay sincronización aquí?
import { SINCRONIZACION_DISPONIBLE } from './disponible';
// Texto del estado.
import { describirEstado } from './textos';
// Estado de la sincronización.
import { useSync } from './estadoSync';

// Componente IndicadorSync.
export function IndicadorSync({ compacto = false }: { compacto?: boolean }) { // compacto: solo el icono.
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Estado de la sincronización.
  const estado = useSync((s) => s.visible);
  // Conflictos pendientes.
  const conflictos = useAlmacen((s) => s.conflictos.length);
  // Sin sincronización (app nativa) no hay indicador.
  if (!SINCRONIZACION_DISPONIBLE) return null;
  // En palabras.
  const palabras = describirEstado(estado, conflictos);
  // Color según el tono.
  const color = { bien: colores.ingreso, neutro: colores.textoSecundario, aviso: colores.aviso, mal: colores.gasto }[palabras.tono];
  // Cápsula pulsable.
  return (
    <Pulsable
      onPress={() => router.navigate('/configuracion')} // Abre el detalle.
      accessibilityRole="button" // Es un botón.
      accessibilityLabel={t('Sincronización: {0}. Ver el detalle', palabras.corto)} // Texto leído.
      hitSlop={8} // Zona táctil ampliada.
      style={[estilos.capsula, tinte(color, esPaletaOscura(colores))]} // Teñida del color del estado.
    >
      <Icono nombre={palabras.icono} tamano={14} color={color} />
      {compacto ? null : ( // Con el título de la barra a la vista no cabe la palabra (el lector la sigue diciendo).
        <Text style={[estilos.texto, { color }]} numberOfLines={1}>
          {palabras.corto}
        </Text>
      )}
    </Pulsable>
  );
}

// Estilos del indicador.
const useEstilos = crearEstilos(() => ({
  // Icono y texto en una cápsula.
  capsula: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: radio.total, paddingHorizontal: 8, paddingVertical: 5 },
  // Letra pequeña.
  texto: { fontSize: 12, fontWeight: '700' },
}));
