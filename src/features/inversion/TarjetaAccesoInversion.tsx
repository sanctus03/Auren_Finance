// =============================================================================
// ACCESO A LA PANTALLA DE INVERSIÓN (EN INICIO)
// -----------------------------------------------------------------------------
// Una baldosa de cristal en Inicio (al lado de la del asistente) con el dinero
// invertido, que abre la pantalla de inversión y mercados.
// =============================================================================

// Navegación.
import { router } from 'expo-router';
// Hook para no repetir cálculos.
import { useMemo } from 'react';

// Baldosa de acceso.
import { BaldosaAcceso } from '@/compartido/componentes/BaldosaAcceso';
// Tema visual.
import { useTema } from '@/compartido/tema';
// Cuentas con el valor de su cartera de inversión.
import { useCuentasValoradas } from '@/datos/useCuentasValoradas';
// Formato de dinero.
import { useMoneda } from '@/datos/useMoneda';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Resumen de inversiones.
import { resumirInversiones } from './calculos';

// Componente TarjetaAccesoInversion.
export function TarjetaAccesoInversion() {
  // Colores del modo actual.
  const { colores } = useTema();
  // Función para mostrar importes.
  const dinero = useMoneda();
  // Cuentas del usuario.
  const cuentas = useCuentasValoradas(); // Cuentas (con el valor de su cartera).
  // Resumen de las inversiones.
  const resumen = useMemo(() => resumirInversiones(cuentas), [cuentas]);
  // Tarjeta con una fila pulsable.
  return (
    <BaldosaAcceso
      icono="stats-chart" // Icono de gráfico.
      color={colores.inversion} // Morado de la inversión.
      titulo={t('Inversión y mercados')} // Título.
      detalle={t('Bolsas, divisas y cripto en directo')} // Qué hay dentro.
      cifra={resumen.cuentas.length > 0 ? dinero(resumen.total) : undefined} // Dinero invertido (si hay).
      onPress={() => router.push('/inversion')} // Abrir la pantalla.
    />
  );
}
