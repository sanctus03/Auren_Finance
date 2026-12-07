// =============================================================================
// SUSCRIPCIONES DETECTADAS · AVISO TRAS IMPORTAR UN EXTRACTO
// -----------------------------------------------------------------------------
// Al terminar de importar el extracto del banco, si en tus movimientos hay
// cargos que se repiten cada mes y aún no son gastos fijos, lo dice y lleva a
// la pestaña Plan para revisarlos. Si no hay ninguno, no se ve nada.
// =============================================================================

// Navegación.
import { router } from 'expo-router';
// useMemo evita repetir cálculos.
import { useMemo } from 'react';
// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { Icono } from '@/compartido/componentes/Icono';
// Fechas.
import { hoyTexto } from '@/compartido/fechas';
// Traducción de los textos.
import { t } from '@/compartido/idioma/traducir';
// Tema visual.
import { crearEstilos, espacio, radio, tinte, useTema } from '@/compartido/tema';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Detección.
import { detectarSuscripciones } from './detectar';

// Componente del aviso.
export function AvisoSuscripciones() {
  // Colores y textos del modo actual.
  const { colores, texto, oscuro } = useTema();
  // Estilos.
  const estilos = useEstilos();
  // Datos del almacén.
  const movimientos = useAlmacen((estado) => estado.movimientos); // Movimientos.
  const recurrentes = useAlmacen((estado) => estado.recurrentes); // Gastos fijos.
  const ignoradas = useAlmacen((estado) => estado.suscripcionesIgnoradas); // Descartadas.
  // Cuántas suscripciones hay por revisar.
  const cantidad = useMemo(() => detectarSuscripciones(movimientos, recurrentes, ignoradas, hoyTexto()).length, [movimientos, recurrentes, ignoradas]);
  // Sin ninguna, nada.
  if (cantidad === 0) return null;
  // Dibujamos el aviso.
  return (
    <View style={[estilos.caja, tinte(colores.primario, oscuro)]}>
      {/* Icono y texto. */}
      <View style={estilos.fila}>
        <Icono nombre="sparkles" tamano={20} color={colores.primario} />
        <Text style={[texto.secundario, estilos.flexible, { color: colores.texto }]}>
          {cantidad === 1 ? t('Hemos visto 1 cargo que se repite cada mes: puede ser una suscripción.') : t('Hemos visto {0} cargos que se repiten cada mes: pueden ser suscripciones.', cantidad)}
        </Text>
      </View>
      {/* Ir a Plan. */}
      <Boton titulo={t('Revisarlas en Plan')} icono="calendar-outline" variante="secundario" compacto onPress={() => router.navigate('/plan')} />
    </View>
  );
}

// Estilos (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos(() => ({
  // Caja teñida.
  caja: { gap: espacio.s, padding: espacio.m, borderRadius: radio.m },
  // Icono y texto.
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  // Ocupa el espacio sobrante.
  flexible: { flex: 1 },
}));
