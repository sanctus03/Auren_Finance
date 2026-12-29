// =============================================================================
// PRECIOS DE MERCADO · CUÁNDO SE PIDEN
// -----------------------------------------------------------------------------
// Se monta una sola vez. Pide precios al abrir, al volver a la app, cada 30
// minutos mientras se ve y cuando cambian los valores o la moneda.
// =============================================================================

// Ciclo de vida de React.
import { useEffect, useRef } from 'react';

// Datos de la app.
import { useAlmacen } from '@/datos/almacen';

// La actualización.
import { actualizarPrecios, firmaDe, MINIMO_NORMAL } from './actualizador';

// Mantiene los precios al día.
export function useActualizarPrecios(): void {
  // Qué hay que pedir ('' si no hay valores con mercado).
  const firma = useAlmacen((estado) => firmaDe(estado.posiciones, estado.moneda));
  // Lo último visto, para no repetir al montar.
  const anterior = useRef(firma);

  // Al montar, al volver y cada 30 minutos.
  useEffect(() => {
    void actualizarPrecios(); // Al abrir.
    const visible = () => typeof document === 'undefined' || document.visibilityState === 'visible'; // ¿Se ve la app?
    const alVolver = () => { // Cambio de visibilidad.
      if (visible()) void actualizarPrecios(); // De vuelta en primer plano.
    };
    // Forzado: si no, por unos segundos se saltaría su propio turno.
    const reloj = setInterval(() => {
      if (visible()) void actualizarPrecios({ forzar: true }); // El reloj solo pide con la app a la vista.
    }, MINIMO_NORMAL); // Cada 30 minutos.
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', alVolver); // Solo en web.
    return () => { // Al desmontar.
      clearInterval(reloj); // Fuera el reloj.
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', alVolver); // Y la escucha.
    };
  }, []); // Solo una vez.

  // Cuando cambian los valores o la moneda (también al terminar de cargar los datos).
  useEffect(() => {
    if (anterior.current === firma) return; // Sin cambios.
    anterior.current = firma; // Recordamos lo nuevo.
    void actualizarPrecios({ forzar: true }); // Se pide ya.
  }, [firma]); // Cada vez que cambia.
}
