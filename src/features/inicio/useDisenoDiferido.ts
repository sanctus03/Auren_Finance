// =============================================================================
// INICIO A TU GUSTO · GUARDAR EL DISEÑO UN MOMENTO DESPUÉS
// -----------------------------------------------------------------------------
// En la hoja «Personalizar Inicio» y en la propia página de Inicio los cambios
// se ven al momento, pero se
// guardan cuando pasa medio segundo sin tocar nada: guardar cifra los datos y
// redibuja Inicio por detrás, y eso no debe coincidir con un arrastre. Lo
// pendiente se guarda ya si se cierra la hoja (o la pantalla) o se oculta la
// página.
// =============================================================================

// Ganchos de React.
import { useEffect, useMemo, useState } from 'react';

// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Diseño de Inicio.
import { leerDiseno, type DisenoInicio } from './diseno';

// Espera sin tocar nada antes de guardar (milisegundos).
const ESPERA = 500;

// Lleva la cuenta de lo pendiente. «enseñar» pone en pantalla el diseño sin guardar (o null).
function crearGuardado(ensenar: (diseno: DisenoInicio | null) => void) {
  // Diseño aún sin guardar.
  let pendiente: DisenoInicio | null = null;
  // Reloj de la espera.
  let reloj: ReturnType<typeof setTimeout> | undefined;
  // ¿Hay un bloque cogido?
  let arrastrando = false;

  // Escribe lo pendiente (una sola vez).
  function guardarYa() {
    clearTimeout(reloj); // Fuera la espera.
    if (!pendiente) return; // Nada pendiente.
    const diseno = pendiente; // Lo que se guarda.
    pendiente = null; // Ya no está pendiente.
    useAlmacen.getState().cambiarDisenoInicio(diseno); // Se escribe.
    ensenar(null); // Se enseña lo guardado.
  }

  // Vuelve a empezar la espera (con la página oculta no se espera).
  function programar() {
    clearTimeout(reloj); // Fuera la anterior.
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') guardarYa(); // Oculta: ya.
    else reloj = setTimeout(guardarYa, ESPERA); // Visible: dentro de un momento.
  }

  return { // Lo que se usa fuera.
    guardarYa, // Guardar ya.
    // Aplica un cambio sobre lo último que se ve.
    cambiar(cambio: (actual: DisenoInicio) => DisenoInicio) {
      const actual = pendiente ?? leerDiseno(useAlmacen.getState().inicio); // Lo último.
      const nuevo = cambio(actual); // Con el cambio.
      if (nuevo === actual) return; // Igual: nada.
      pendiente = nuevo; // Por guardar.
      ensenar(nuevo); // Se ve al momento.
      if (!arrastrando) programar(); // La espera, salvo arrastrando.
    },
    // Al coger un bloque se para la espera; al soltarlo vuelve a empezar.
    arrastrar(cogido: boolean) {
      arrastrando = cogido; // Se apunta.
      if (cogido) clearTimeout(reloj); // Espera parada.
      else if (pendiente) programar(); // Vuelve a contar.
    },
  };
}

// Gancho del diseño (hoja e Inicio).
export function useDisenoDiferido() {
  // Diseño guardado (puede cambiar desde fuera, por la sincronización).
  const guardado = useAlmacen((estado) => estado.inicio);
  const limpio = useMemo(() => leerDiseno(guardado), [guardado]); // Sin piezas raras.
  // Diseño cambiado y aún sin guardar (null = no hay).
  const [sinGuardar, setSinGuardar] = useState<DisenoInicio | null>(null);
  const [{ cambiar, arrastrar, guardarYa }] = useState(() => crearGuardado(setSinGuardar)); // Creado una vez.

  // Se guarda ya al ocultarse la página y al cerrarse la hoja o la pantalla.
  useEffect(() => {
    // En el móvil nativo no hay página: basta con el cierre de la hoja.
    const web = typeof window !== 'undefined' && typeof window.addEventListener === 'function' && typeof document !== 'undefined';
    const alOcultarse = () => { // Al cambiar la visibilidad.
      if (document.visibilityState === 'hidden') guardarYa(); // Solo al ocultarse.
    };
    // En captura de «window»: antes que el guardado cifrado de la app, que así ya lo recoge.
    if (web) {
      window.addEventListener('visibilitychange', alOcultarse, true); // Al ocultarse.
      window.addEventListener('pagehide', guardarYa, true); // Al cerrar la página.
    }
    return () => { // Al cerrarse la hoja.
      if (web) { // En la web.
        window.removeEventListener('visibilitychange', alOcultarse, true); // Se deja de escuchar.
        window.removeEventListener('pagehide', guardarYa, true); // Igual.
      }
      guardarYa(); // Se guarda lo pendiente.
    };
  }, [guardarYa]); // Siempre la misma función.

  return { diseno: sinGuardar ?? limpio, cambiar, arrastrar, guardarYa }; // Lo que se ve, cómo cambiarlo y guardarlo ya.
}
