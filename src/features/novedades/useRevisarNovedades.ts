// =============================================================================
// NOVEDADES · INSTALACIÓN NUEVA
// -----------------------------------------------------------------------------
// Quien instala la app de cero no necesita que le cuenten «lo nuevo»: se da por
// visto. Quien viene de una versión anterior (sin marca, pero con datos) sí lo
// ve. Se mira al cargar los datos, antes de entrar en la cuenta: así lo que
// llegue después de la nube no cuenta como «datos de antes».
// =============================================================================

// useEffect ejecuta código al cambiar un valor.
import { useEffect } from 'react';

// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// ¿Hay algo apuntado?
import { hayDatosLocales } from '@/features/sincronizacion/campos';

// La marca de este dispositivo.
import { useNovedades } from './estado';

// Da por vistas las novedades si no hay marca ni datos.
export function revisarInstalacionNueva(): void {
  // Marca actual.
  const { vista, marcarVistas } = useNovedades.getState();
  // Sin marca y sin nada apuntado: instalación nueva.
  if (vista === null && !hayDatosLocales(useAlmacen.getState())) marcarVistas();
}

// Lo comprueba cuando los datos están cargados.
export function useRevisarNovedades(datosListos: boolean): void {
  useEffect(() => {
    // Con los datos cargados.
    if (datosListos) revisarInstalacionNueva();
  }, [datosListos]);
}
