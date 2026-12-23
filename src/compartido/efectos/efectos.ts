// =============================================================================
// EFECTOS VISUALES: MOVIMIENTO Y TRANSPARENCIA
// -----------------------------------------------------------------------------
// Dos preferencias de accesibilidad que se eligen en Ajustes → Apariencia:
//   - Movimiento: "automático" sigue al móvil (en el iPhone, Ajustes →
//     Accesibilidad → Movimiento → Reducir movimiento); "completo" enseña
//     todas las animaciones; "reducido" las quita (las pantallas aparecen sin
//     deslizarse ni girar).
//   - Transparencia: "cristal" dibuja las superficies translúcidas con
//     desenfoque; "sólida" las hace opacas (se leen mejor y gastan menos
//     batería en móviles antiguos).
// No son datos personales: se guardan aparte, sin cifrar, en este dispositivo
// (así la pantalla de bloqueo ya sale con ellas antes de descifrar nada).
// =============================================================================

// Nombres de almacenamiento (app real o prueba).
import { NOMBRES } from '@/compartido/entorno';
// useSyncExternalStore deja a un componente "escuchar" un valor que vive fuera de React (el ajuste del móvil).
import { useSyncExternalStore } from 'react';
// AccessibilityInfo dice si el móvil tiene activado "Reducir movimiento"; Platform distingue web y móvil.
import { AccessibilityInfo, Platform } from 'react-native';
// AsyncStorage guarda texto en el móvil (en la web usa el almacenamiento del navegador).
import AsyncStorage from '@react-native-async-storage/async-storage';
// create crea el almacén de estas preferencias.
import { create } from 'zustand';
// persist las guarda solas; createJSONStorage las convierte en texto; StateStorage es la forma de un almacenamiento.
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

// Opciones de movimiento: seguir al móvil, todas las animaciones o ninguna.
export type PreferenciaMovimiento = 'sistema' | 'completo' | 'reducido';
// Opciones de transparencia: cristal translúcido o superficies sólidas.
export type PreferenciaTransparencia = 'cristal' | 'solida';

// Lo que se guarda y las acciones para cambiarlo.
interface EstadoEfectos {
  movimiento: PreferenciaMovimiento; // Preferencia de movimiento.
  transparencia: PreferenciaTransparencia; // Preferencia de transparencia.
  cambiarMovimiento: (valor: PreferenciaMovimiento) => void; // Cambia el movimiento.
  cambiarTransparencia: (valor: PreferenciaTransparencia) => void; // Cambia la transparencia.
}

// Clave con la que se guardan (nueva en la 1.6.5; no toca los datos cifrados de la app).
const CLAVE = NOMBRES.efectos; // 'auren-efectos' en la app real.

// Almacenamiento: en la web, el del navegador al momento (así se leen antes de dibujar la
// primera pantalla y no hay parpadeo); en el móvil, AsyncStorage.
const almacenamiento = createJSONStorage(() =>
  // El del navegador sirve tal cual (lee y escribe al momento); "as" solo ajusta el tipo.
  Platform.OS === 'web' && typeof localStorage !== 'undefined' ? (localStorage as unknown as StateStorage) : AsyncStorage,
);

// Comprueba que un valor leído del almacenamiento es uno de los permitidos (si no, se ignora).
function valorValido<T extends string>(valor: unknown, permitidos: readonly T[], porDefecto: T): T {
  // Solo aceptamos textos de la lista; cualquier otra cosa (manipulada o antigua) vuelve al valor por defecto.
  return typeof valor === 'string' && (permitidos as readonly string[]).includes(valor) ? (valor as T) : porDefecto;
}

// Almacén de las preferencias de efectos.
export const useEfectos = create<EstadoEfectos>()(
  // persist las guarda y las recupera solas.
  persist(
    // Estado inicial y acciones.
    (set) => ({
      movimiento: 'sistema', // Por defecto, como diga el móvil.
      transparencia: 'cristal', // Por defecto, cristal.
      cambiarMovimiento: (movimiento) => set({ movimiento }), // Guarda el movimiento elegido.
      cambiarTransparencia: (transparencia) => set({ transparencia }), // Guarda la transparencia elegida.
    }),
    {
      name: CLAVE, // Clave de guardado.
      storage: almacenamiento, // Dónde se guarda.
      version: 1, // Versión del formato (por si cambia en el futuro).
      // Solo se guardan los dos valores (nunca las funciones).
      partialize: (estado) => ({ movimiento: estado.movimiento, transparencia: estado.transparencia }),
      // Al leerlas, se validan: si alguien escribe un valor raro, se usa el de por defecto.
      merge: (guardado, actual) => {
        // Lo guardado como objeto (o vacío si no hay nada).
        const g = (guardado ?? {}) as Partial<Record<string, unknown>>;
        // Devolvemos el estado actual con los valores guardados ya comprobados.
        return {
          ...actual, // Acciones y valores por defecto.
          movimiento: valorValido(g.movimiento, ['sistema', 'completo', 'reducido'] as const, 'sistema'), // Movimiento.
          transparencia: valorValido(g.transparencia, ['cristal', 'solida'] as const, 'cristal'), // Transparencia.
        };
      },
    },
  ),
);

// Lo que dice el móvil sobre "Reducir movimiento" (compartido por toda la app).
let movimientoReducidoSistema = false;
// Funciones a las que avisar cuando cambia.
const oyentes = new Set<() => void>();
// ¿Ya se ha preguntado al móvil?
let preguntado = false;

// Guarda el valor del móvil y avisa a quien escuche.
function fijarSistema(valor: boolean) {
  // Valor nuevo.
  movimientoReducidoSistema = valor;
  // Avisamos.
  oyentes.forEach((avisar) => avisar());
}

// Pregunta al móvil una sola vez y escucha sus cambios.
function prepararSistema() {
  // Solo la primera vez.
  if (preguntado) return;
  // Marcamos que ya se ha preguntado.
  preguntado = true;
  // Pregunta inicial (devuelve una promesa); si falla, seguimos con animaciones.
  AccessibilityInfo.isReduceMotionEnabled().then(fijarSistema).catch(() => undefined);
  // Si el usuario cambia el ajuste con la app abierta, nos enteramos.
  AccessibilityInfo.addEventListener('reduceMotionChanged', fijarSistema);
}

// Apunta a un componente a los cambios del móvil (y devuelve cómo borrarlo).
function suscribir(avisar: () => void) {
  // Preguntamos al móvil (solo la primera vez en toda la app).
  prepararSistema();
  // Lo apuntamos.
  oyentes.add(avisar);
  // Función para borrarlo al desmontar.
  return () => {
    // Lo borramos.
    oyentes.delete(avisar);
  };
}

// Valor actual del ajuste del móvil.
function leerSistema() {
  // Lo último que dijo el móvil.
  return movimientoReducidoSistema;
}

// Hook: ¿hay que reducir el movimiento ahora mismo? (preferencia de la app + ajuste del móvil).
export function useMovimientoReducido(): boolean {
  // Preferencia elegida en la app.
  const preferencia = useEfectos((estado) => estado.movimiento);
  // Lo que dice el móvil (se actualiza solo si cambia).
  const sistema = useSyncExternalStore(suscribir, leerSistema, leerSistema);
  // "Completo" fuerza animaciones; "reducido" las quita; "sistema" hace lo que diga el móvil.
  return preferencia === 'reducido' || (preferencia === 'sistema' && sistema);
}

// Lectura instantánea (fuera de componentes): ¿hay que reducir el movimiento?
export function movimientoReducidoAhora(): boolean {
  // Preferencia actual.
  const preferencia = useEfectos.getState().movimiento;
  // Misma regla que el hook.
  return preferencia === 'reducido' || (preferencia === 'sistema' && movimientoReducidoSistema);
}
