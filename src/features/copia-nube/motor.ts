// =============================================================================
// COPIA EN LA NUBE · EL MOTOR DE LA COPIA AUTOMÁTICA
// -----------------------------------------------------------------------------
// Junta las piezas: cuando cambian tus datos, espera unos segundos, los cifra
// con la contraseña de la copia y los sube a Dropbox como la copia del día.
// Una vez al día borra las copias que sobran (se guardan las 7 últimas).
//
// No sabe nada de la pantalla, del navegador ni de dónde se guardan las cosas:
// todo lo recibe desde fuera (las "dependencias"). Así se puede probar entero
// con un Dropbox, un reloj y unos datos falsos. La unión con la app real está
// en copiaAutomatica.ts.
// =============================================================================

// Tipo de todos los datos que guarda la app.
import type { DatosGuardados } from '@/datos/almacen';
// Copia cifrada con contraseña (el mismo formato que la copia manual).
import { crearTextoCopiaCifrada } from '@/features/copia-seguridad/copia';
// Tipo de las fotos de los tickets que van dentro de la copia (1.7).
import type { AdjuntoCopia } from '@/features/tickets/almacenTickets';
// Nombres de las copias diarias.
import { COPIAS_A_GUARDAR, copiasQueSobran, rutaCopiaDelDia } from './copiasDiarias';
// Errores de Dropbox (con su tipo).
import { ErrorDropbox, type ArchivoNube, type TipoErrorDropbox } from './dropbox';
// Cuándo se sube.
import { crearProgramador, type Temporizador } from './programador';

// Milisegundos que se esperan desde el último cambio antes de subir (5 segundos).
export const ESPERA_SUBIDA_MS = 5000;

// Problemas que puede tener la copia automática (para mostrar un aviso claro).
//   - Los de Dropbox ('sesion', 'red', 'espacio', 'otro').
//   - 'contrasena': no hay contraseña de copia guardada (hay que volver a elegirla).
//   - 'bloqueada': la app se bloqueó antes de subir; se sube al desbloquear.
export type ProblemaNube = TipoErrorDropbox | 'contrasena' | 'bloqueada';

// Error del motor con el problema concreto.
export class ErrorNube extends Error {
  // problema: qué ha pasado.
  constructor(public problema: ProblemaNube) {
    // Mensaje técnico.
    super(`copia en la nube: ${problema}`);
    // Nombre del error.
    this.name = 'ErrorNube';
  }
}

// Lo mínimo que el motor necesita de Dropbox.
export interface DestinoNube {
  subir(ruta: string, texto: string): Promise<void>; // Sube (o sustituye) un archivo.
  listar(): Promise<ArchivoNube[]>; // Lista los archivos de la carpeta de la app.
  borrar(ruta: string): Promise<void>; // Borra un archivo.
}

// Cómo va la copia automática (lo que enseña la pantalla).
export interface EstadoMotor {
  subiendo: boolean; // ¿Se está subiendo ahora?
  pendiente: boolean; // ¿Hay cambios sin subir?
  ultimaCopia: string | null; // Momento de la última copia subida (formato ISO), o null.
  problema: ProblemaNube | null; // Último problema (null = todo bien).
}

// Todo lo que el motor recibe desde fuera.
export interface DependenciasMotor {
  destino: DestinoNube; // Dropbox (o uno falso en las pruebas).
  leerContrasena: () => Promise<string | null>; // Contraseña de la copia (null si no hay o la app está bloqueada).
  leerDatos: () => DatosGuardados; // Datos actuales de la app.
  leerAdjuntos?: (datos: DatosGuardados) => Promise<AdjuntoCopia[]>; // Fotos de los tickets de esos datos (ninguna si no se indica).
  ahora?: () => Date; // Reloj (el real si no se indica).
  temporizador?: Temporizador; // Temporizador (el real si no se indica).
  espera?: number; // Milisegundos de espera tras el último cambio.
  estadoInicial?: Partial<EstadoMotor>; // Estado guardado de la sesión anterior (última copia, pendiente).
  alCambiarEstado?: (estado: EstadoMotor) => void; // Aviso cada vez que cambia el estado.
}

// Lo que se puede hacer con el motor.
export interface MotorCopiaNube {
  avisarCambio(): void; // Los datos han cambiado.
  subirYa(): Promise<void>; // Sube ahora mismo lo pendiente (al salir de la app, al desbloquear, botón "Guardar ahora").
  forzarSubida(): Promise<void>; // Sube ahora aunque no haya cambios (botón "Guardar ahora").
  detener(): void; // Deja de subir (al desconectar).
  estado(): EstadoMotor; // Estado actual.
}

// ¿Están los datos vacíos? (sin cuentas, movimientos ni gastos fijos). Una app vacía no se sube:
// así, si borras todo o estrenas móvil, nunca se pisa la copia buena de ese día con una vacía.
export function datosVacios(datos: DatosGuardados): boolean {
  // Ninguna de las tres listas tiene nada.
  return datos.cuentas.length === 0 && datos.movimientos.length === 0 && datos.recurrentes.length === 0;
}

// Fecha local AAAA-MM-DD de un momento (para saber si ya se limpió hoy).
function dia(fecha: Date): string {
  // Año, mes y día con dos cifras.
  return [fecha.getFullYear(), fecha.getMonth() + 1, fecha.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

// Crea el motor de la copia automática.
export function crearMotor(dependencias: DependenciasMotor): MotorCopiaNube {
  // Reloj.
  const ahora = dependencias.ahora ?? (() => new Date());
  // Estado actual (partiendo del guardado, si lo hay).
  let estado: EstadoMotor = { subiendo: false, pendiente: false, ultimaCopia: null, problema: null, ...dependencias.estadoInicial };
  // Día en que se borraron por última vez las copias que sobran (null = aún no en esta sesión).
  let limpiadoEl: string | null = null;
  // ¿Se ha detenido el motor?
  let detenido = false;

  // Cambia el estado y avisa.
  function cambiar(cambios: Partial<EstadoMotor>): void {
    // Estado nuevo.
    estado = { ...estado, ...cambios };
    // Aviso (si alguien escucha).
    dependencias.alCambiarEstado?.(estado);
  }

  // Borra las copias que sobran (como mucho una vez al día; si falla, ya se hará otro día).
  async function limpiar(momento: Date): Promise<void> {
    // Si ya se hizo hoy, nada.
    if (limpiadoEl === dia(momento)) return;
    // Lo apuntamos ya (aunque falle, no lo repetimos en cada subida).
    limpiadoEl = dia(momento);
    // Intentamos limpiar.
    try {
      // Archivos de la carpeta.
      const archivos = await dependencias.destino.listar();
      // Nombres de las copias que sobran.
      const sobran = copiasQueSobran(archivos.map((archivo) => archivo.nombre), COPIAS_A_GUARDAR);
      // Las borramos una a una.
      for (const nombre of sobran) await dependencias.destino.borrar(`/${nombre}`);
    } catch {
      // No es grave: la copia de hoy ya está subida.
    }
  }

  // La subida en sí: cifrar los datos actuales y subirlos como la copia de hoy.
  async function subir(): Promise<void> {
    // Si se detuvo, nada.
    if (detenido) return;
    // Contraseña de la copia.
    const contrasena = await dependencias.leerContrasena();
    // Sin contraseña no se puede cifrar (o la app está bloqueada): se queda pendiente.
    if (!contrasena) throw new ErrorNube('contrasena');
    // Datos actuales.
    const datos = dependencias.leerDatos();
    // Una app vacía no se sube (no se pisa la copia buena del día).
    if (datosVacios(datos)) return cambiar({ pendiente: false });
    // Momento de la copia.
    const momento = ahora();
    // Avisamos de que se está subiendo.
    cambiar({ subiendo: true });
    // Intentamos cifrar y subir.
    try {
      // Fotos de los tickets (descifradas solo en memoria; van dentro de la copia cifrada).
      const adjuntos = dependencias.leerAdjuntos ? await dependencias.leerAdjuntos(datos) : [];
      // Copia cifrada con la contraseña (mismo formato que la copia manual, con las fotos).
      const texto = await crearTextoCopiaCifrada(datos, momento, contrasena, adjuntos);
      // La subimos como la copia de hoy (sustituye la de antes de hoy, si la hay).
      await dependencias.destino.subir(rutaCopiaDelDia(momento), texto);
    } finally {
      // Ya no se está subiendo (haya ido bien o mal).
      cambiar({ subiendo: false });
    }
    // Todo bien: copia hecha y sin problemas.
    cambiar({ ultimaCopia: momento.toISOString(), problema: null, pendiente: false });
    // Borramos las copias que sobran (una vez al día).
    await limpiar(momento);
  }

  // Programador: espera tras el último cambio y nunca dos subidas a la vez.
  const programador = crearProgramador({
    espera: dependencias.espera ?? ESPERA_SUBIDA_MS, // Espera.
    subir, // Subida.
    temporizador: dependencias.temporizador, // Reloj.
    // Si falla, apuntamos el problema (los cambios siguen pendientes).
    alFallar: (error) => {
      // Problema concreto según el error.
      const problema: ProblemaNube = error instanceof ErrorNube ? error.problema : error instanceof ErrorDropbox ? error.tipo : 'otro';
      // Lo guardamos.
      cambiar({ problema, pendiente: true });
    },
  });

  // Devolvemos las operaciones.
  return {
    // Los datos han cambiado.
    avisarCambio() {
      // Si se detuvo, nada.
      if (detenido) return;
      // Hay cambios sin subir.
      if (!estado.pendiente) cambiar({ pendiente: true });
      // Programamos la subida.
      programador.avisarCambio();
    },
    // Subir ya lo pendiente.
    async subirYa() {
      // Si se detuvo, nada.
      if (detenido) return;
      // Si había algo pendiente de antes (por ejemplo, de la sesión anterior), lo marcamos.
      if (estado.pendiente) programador.avisarCambio();
      // Subimos.
      await programador.yaMismo();
    },
    // Subir ya aunque no haya cambios.
    async forzarSubida() {
      // Si se detuvo, nada.
      if (detenido) return;
      // Marcamos como pendiente.
      programador.avisarCambio();
      // Y subimos.
      await programador.yaMismo();
    },
    // Detener.
    detener() {
      // Ya no sube nada más.
      detenido = true;
      // Olvidamos lo programado.
      programador.cancelar();
    },
    // Estado actual.
    estado: () => estado,
  };
}
