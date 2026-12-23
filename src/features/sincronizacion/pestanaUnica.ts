// =============================================================================
// UNA SOLA PESTAÑA ABIERTA
// -----------------------------------------------------------------------------
// Dos pestañas del mismo navegador comparten los datos guardados. Si las dos
// escribieran a la vez, una pisaría a la otra. Por eso solo una puede tener la
// app abierta: la que consigue el "cerrojo" del navegador (Web Locks). La otra
// enseña un aviso con el botón «Usar aquí», que roba el cerrojo y recarga.
// =============================================================================

// Nombres de almacenamiento (app real o prueba).
import { NOMBRES } from '@/compartido/entorno';
// create crea el estado que leen las pantallas.
import { create } from 'zustand';

// Guardar ya los cambios pendientes (la pestaña que pierde el sitio los escribe antes de pararse).
import { vaciarPendientes } from '@/features/seguridad/boveda';

// Nombre del cerrojo.
const NOMBRE = NOMBRES.pestana;
// Espera antes de recargar, para que la otra pestaña termine de guardar (milisegundos).
const ESPERA_RECARGA = 600;

// Situación de esta pestaña.
export const usePestana = create<{ estado: 'comprobando' | 'principal' | 'otra' }>(() => ({ estado: 'comprobando' }));

// Gestor de cerrojos del navegador (no existe en navegadores antiguos ni en la app nativa).
function cerrojos(): LockManager | undefined {
  // Lo devolvemos si existe.
  return typeof navigator !== 'undefined' ? navigator.locks : undefined;
}

// Promesa que no termina nunca: mientras tanto, el cerrojo sigue siendo nuestro.
const paraSiempre = () => new Promise<never>(() => undefined);

// Otra pestaña nos ha quitado el sitio.
function perdido(): void {
  // Guardamos lo que quedara pendiente.
  vaciarPendientes().catch(() => undefined);
  // Esta pestaña se para y enseña el aviso.
  usePestana.setState({ estado: 'otra' });
}

// Intenta ser la pestaña principal. "alGanar" se ejecuta solo si lo consigue (ahí se cargan los datos).
export function reclamarPestana(alGanar: () => void): void {
  // Gestor de cerrojos.
  const gestor = cerrojos();
  // Sin Web Locks no se puede comprobar: seguimos como siempre.
  if (!gestor) {
    // Somos la principal.
    usePestana.setState({ estado: 'principal' });
    // Cargamos los datos.
    alGanar();
    // Nada más.
    return;
  }
  // Pedimos el cerrojo solo si está libre.
  gestor
    .request(NOMBRE, { ifAvailable: true }, (cerrojo) => {
      // Ocupado: hay otra pestaña.
      if (!cerrojo) {
        // Enseñamos el aviso.
        usePestana.setState({ estado: 'otra' });
        // Terminamos.
        return undefined;
      }
      // Es nuestro.
      usePestana.setState({ estado: 'principal' });
      // Cargamos los datos.
      alGanar();
      // Lo retenemos mientras la pestaña siga abierta.
      return paraSiempre();
    })
    .catch(perdido); // Si nos lo roban, la petición falla.
}

// «Usar aquí»: quita el cerrojo a la otra pestaña y recarga para leer los datos más recientes.
export function usarAqui(): void {
  // Gestor de cerrojos.
  cerrojos()
    ?.request(NOMBRE, { steal: true }, () => {
      // Recargamos al momento siguiente (la otra pestaña ya habrá guardado).
      setTimeout(() => location.reload(), ESPERA_RECARGA);
      // Retenemos el cerrojo hasta que se recargue.
      return paraSiempre();
    })
    .catch(perdido); // Si nos lo vuelven a robar, aviso otra vez.
}
