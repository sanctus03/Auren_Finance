// =============================================================================
// PRESUPUESTOS · AVISOS EN MOVIMIENTOS
// -----------------------------------------------------------------------------
// Arriba de la pestaña Movimientos: un aviso por cada categoría de este mes
// que llega al 80 % de su límite (naranja) o se pasa (rojo). Tocar un aviso
// abre la pantalla de presupuestos. Si todo va bien, no se ve nada.
// =============================================================================

// Navegación.
import { router } from 'expo-router';
// useMemo evita repetir cálculos.
import { useMemo } from 'react';
// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Icono.
import { Icono } from '@/compartido/componentes/Icono';
// Fechas.
import { mesActual } from '@/compartido/fechas';
// Porcentajes.
import { formatearPorcentaje } from '@/compartido/formato';
// Traducción de los textos.
import { t } from '@/compartido/idioma/traducir';
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from '@/compartido/componentes/Pulsable';
// Tema visual.
import { crearEstilos, espacio, radio, tinte, useTema } from '@/compartido/tema';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Formato de dinero (oculto en modo privado).
import { useMoneda } from '@/datos/useMoneda';
// Datos de la categoría.
import { buscarCategoria } from '@/features/movimientos/categorias';
// Seguimiento y avisos.
import { avisosPresupuesto, seguimientoPresupuestos } from './calculos';
// Color de cada situación.
import { colorPresupuesto } from './FilaPresupuesto';

// Componente de los avisos.
export function AvisosPresupuesto() {
  // Colores y textos del modo actual.
  const { colores, texto, oscuro } = useTema();
  // Estilos.
  const estilos = useEstilos();
  // Formato de dinero.
  const dinero = useMoneda();
  // Datos del almacén.
  const presupuestos = useAlmacen((estado) => estado.presupuestos); // Límites.
  const movimientos = useAlmacen((estado) => estado.movimientos); // Movimientos.
  // Avisos de este mes (los pasados primero).
  const avisos = useMemo(() => avisosPresupuesto(seguimientoPresupuestos(presupuestos, movimientos, mesActual())), [presupuestos, movimientos]);
  // Sin avisos, nada.
  if (avisos.length === 0) return null;
  // Dibujamos los avisos.
  return (
    <View style={estilos.lista}>
      {avisos.map((aviso) => {
        // Datos de la categoría.
        const categoria = buscarCategoria(aviso.categoriaId);
        // Color del aviso.
        const color = colorPresupuesto(aviso.estado, colores);
        // Texto del aviso.
        const mensaje =
          aviso.estado === 'pasado'
            ? t('Te has pasado en {0} este mes: {1} de {2}.', categoria.nombre, dinero(aviso.gastado), dinero(aviso.limite))
            : t('Llevas el {0} de tu límite en {1}: te quedan {2}.', formatearPorcentaje(aviso.proporcion), categoria.nombre, dinero(aviso.restante));
        // Aviso pulsable.
        return (
          <Pulsable
            key={aviso.categoriaId} // Clave.
            onPress={() => router.push('/presupuestos')} // Abre los presupuestos.
            accessibilityRole="button" // Botón.
            accessibilityLabel={mensaje} // Texto leído.
            style={[estilos.aviso, tinte(color, oscuro)]} // Aspecto teñido y efecto de pulsar.
          >
            <Icono nombre={aviso.estado === 'pasado' ? 'alert-circle' : 'warning-outline'} tamano={20} color={color} />
            <Text style={[texto.secundario, estilos.flexible, { color: colores.texto }]}>{mensaje}</Text>
          </Pulsable>
        );
      })}
    </View>
  );
}

// Estilos (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos(() => ({
  // Lista de avisos.
  lista: { gap: espacio.s },
  // Un aviso.
  aviso: { flexDirection: 'row', alignItems: 'center', gap: espacio.s, padding: espacio.m, borderRadius: radio.m, },
  // Ocupa el espacio sobrante.
  flexible: { flex: 1 },
}));
