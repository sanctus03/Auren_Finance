// =============================================================================
// MODO CLARO U OSCURO DEL MÓVIL (O DEL NAVEGADOR)
// -----------------------------------------------------------------------------
// Sustituye a useColorScheme de react-native. En la web, ese hook guarda el valor
// al montarse y solo escucha cambios: las pestañas ocultas (<Activity>) dejan de
// escuchar y, al volver, se suscriben otra vez pero no releen el valor, así que
// se quedaban en claro aunque el móvil ya estuviera en oscuro.
// useSyncExternalStore sí relee el valor al volver a suscribirse.
// Hay una sola escucha del móvil para toda la app (muchos componentes usan el tema).
// =============================================================================

// useSyncExternalStore deja a un componente "escuchar" un valor que vive fuera de React.
import { useSyncExternalStore } from 'react';
// Appearance dice si el móvil está en claro u oscuro; Platform distingue la web.
import { Appearance, Platform } from 'react-native';

// Los dos modos posibles ya normalizados.
type ModoSistema = 'light' | 'dark';

// Pregunta al móvil; todo lo que no sea oscuro (null, sin preferencia...) cuenta como claro.
function consultarSistema(): ModoSistema {
  // Solo 'dark' es oscuro.
  return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
}

// Último valor conocido (compartido por toda la app).
let modoActual: ModoSistema = consultarSistema();
// Funciones a las que avisar cuando cambia.
const oyentes = new Set<() => void>();
// ¿Está ya puesta la escucha del móvil?
let preparado = false;

// Vuelve a preguntar al móvil y avisa solo si el valor ha cambiado.
export function releerModoSistema(): void {
  // Valor de ahora mismo.
  const nuevo = consultarSistema();
  // Si es el mismo, no se molesta a nadie.
  if (nuevo === modoActual) return;
  // Guardamos el nuevo.
  modoActual = nuevo;
  // Avisamos.
  oyentes.forEach((avisar) => avisar());
}

// Pone la escucha del móvil una sola vez.
function prepararEscucha() {
  // Solo la primera vez.
  if (preparado) return;
  // Marcamos que ya está puesta.
  preparado = true;
  // Aviso normal de cambio de modo.
  Appearance.addChangeListener(releerModoSistema);
  // En el iPhone, una web app en segundo plano puede no recibir ese aviso.
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    // Por eso se relee al volver a verse la app...
    document.addEventListener('visibilitychange', releerModoSistema);
    // ...y al recuperar la página desde la memoria del navegador.
    window.addEventListener('pageshow', releerModoSistema);
  }
  // Por si cambió entre que se cargó la app y esta primera escucha.
  releerModoSistema();
}

// Apunta a un componente a los cambios (y devuelve cómo borrarlo).
export function suscribirModoSistema(avisar: () => void): () => void {
  // Escucha compartida (solo la primera vez en toda la app).
  prepararEscucha();
  // Lo apuntamos.
  oyentes.add(avisar);
  // Función para borrarlo al desmontar u ocultar.
  return () => {
    // Lo borramos.
    oyentes.delete(avisar);
  };
}

// Último valor conocido.
export function leerModoSistema(): ModoSistema {
  // El guardado.
  return modoActual;
}

// Hook: modo del móvil ahora mismo (se actualiza solo, también al volver a una pestaña oculta).
export function useModoSistema(): ModoSistema {
  // React relee el valor cada vez que el componente se vuelve a suscribir.
  return useSyncExternalStore(suscribirModoSistema, leerModoSistema, leerModoSistema);
}
