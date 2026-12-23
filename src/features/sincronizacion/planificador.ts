// =============================================================================
// SINCRONIZACIÓN · CUÁNDO SE SINCRONIZA
// -----------------------------------------------------------------------------
// Lanza el motor: poco después de un cambio, al recibir un aviso, al volver la
// conexión o la app, cada cierto tiempo mientras se ve y, si algo falla, con
// esperas cada vez más largas. Los temporizadores se pueden sustituir en las
// pruebas.
// =============================================================================

// Tipo del motor.
import type { MotorSync } from './motor';

// Temporizador (el real o uno falso).
export interface Temporizador {
  poner(tarea: () => void, ms: number): unknown; // Programa una tarea.
  quitar(identificador: unknown): void; // La cancela.
}

// Opciones del planificador.
export interface OpcionesPlanificador {
  motor: Pick<MotorSync, 'sincronizar' | 'revisarPendientes' | 'estado'>; // Motor.
  esperaCambioMs?: number; // Espera tras un cambio.
  sondeoMs?: number; // Cada cuánto se mira con la app a la vista.
  reintentoMinimoMs?: number; // Primera espera tras un error.
  reintentoMaximoMs?: number; // Espera máxima tras errores.
  temporizador?: Temporizador; // Temporizador.
}

// Lo que se puede hacer con el planificador.
export interface Planificador {
  avisarCambioLocal(): void; // Los datos han cambiado aquí.
  avisarCambioRemoto(): void; // Ha llegado un aviso del servidor.
  avisarConexion(): void; // Ha vuelto internet.
  avisarVisible(visible: boolean): void; // La app se ve o se oculta.
  detener(): void; // Se acabó.
}

// Temporizador real.
const REAL: Temporizador = {
  poner: (tarea, ms) => setTimeout(tarea, ms), // Programa.
  quitar: (identificador) => clearTimeout(identificador as ReturnType<typeof setTimeout>), // Cancela.
};

// Crea el planificador. Empieza a sondear al llamar a avisarVisible(true).
export function crearPlanificador(opciones: OpcionesPlanificador): Planificador {
  // Valores.
  const { motor, esperaCambioMs = 800, sondeoMs = 20000, reintentoMinimoMs = 2000, reintentoMaximoMs = 60000, temporizador = REAL } = opciones;
  // ¿Se ve la app?
  let visible = false;
  // ¿Detenido?
  let detenido = false;
  // Errores seguidos.
  let fallos = 0;
  // Espera tras un cambio.
  let cambio: unknown = null;
  // Siguiente sondeo o reintento.
  let siguiente: unknown = null;

  // Cancela un temporizador.
  const quitar = (identificador: unknown): null => {
    // Solo si existe.
    if (identificador !== null) temporizador.quitar(identificador);
    // Queda libre.
    return null;
  };

  // Sincroniza y programa lo siguiente.
  async function lanzar(): Promise<void> {
    // Detenido: nada.
    if (detenido) return;
    // Lo programado ya no hace falta.
    siguiente = quitar(siguiente);
    // Ciclo.
    await motor.sincronizar();
    // Detenido mientras tanto.
    if (detenido) return;
    // Quitamos lo que otra llamada haya programado.
    siguiente = quitar(siguiente);
    // Fase en la que ha quedado.
    const fase = motor.estado().fase;
    // ¿Ha fallado?
    const fallo = fase === 'error' || fase === 'sin-conexion';
    // Contamos fallos seguidos.
    fallos = fallo ? fallos + 1 : 0;
    // Con la app oculta no se programa nada.
    if (!visible) return;
    // Espera creciente tras fallos; si no, el sondeo normal.
    const ms = fallo ? Math.min(reintentoMinimoMs * 2 ** (fallos - 1), reintentoMaximoMs) : sondeoMs;
    // Programamos.
    siguiente = temporizador.poner(() => void lanzar(), ms);
  }

  // Operaciones.
  return {
    // Cambio local.
    avisarCambioLocal() {
      // Detenido: nada.
      if (detenido) return;
      // Se ve "pendiente" al momento.
      motor.revisarPendientes();
      // Reiniciamos la espera.
      cambio = quitar(cambio);
      // Programamos.
      cambio = temporizador.poner(() => {
        // Ya no hay espera.
        cambio = null;
        // Sincronizamos.
        void lanzar();
      }, esperaCambioMs);
    },
    // Aviso del servidor.
    avisarCambioRemoto() {
      // Ya.
      void lanzar();
    },
    // Vuelve internet.
    avisarConexion() {
      // Se olvidan los fallos.
      fallos = 0;
      // Ya.
      void lanzar();
    },
    // Visibilidad.
    avisarVisible(seVe) {
      // Detenido: nada.
      if (detenido) return;
      // Guardamos.
      visible = seVe;
      // Al volver, sincronizamos; al ocultarse, se para el sondeo.
      if (seVe) void lanzar();
      // Oculta.
      else siguiente = quitar(siguiente);
    },
    // Detener.
    detener() {
      // Marca.
      detenido = true;
      // Sin esperas.
      cambio = quitar(cambio);
      // Sin sondeo.
      siguiente = quitar(siguiente);
    },
  };
}
