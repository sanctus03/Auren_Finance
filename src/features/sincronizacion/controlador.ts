// =============================================================================
// CONTROLADOR DE LA SINCRONIZACIÓN
// -----------------------------------------------------------------------------
// Une las piezas cuando hay sesión y la app está desbloqueada: el motor, el
// planificador, los avisos en tiempo real, los eventos del navegador (volver la
// conexión, volver a la app) y los cambios del almacén de datos. También es el
// "dispositivo" que necesita el motor: de dónde lee y dónde escribe.
// La raíz de la app lo arranca y lo para (al bloquear, al salir o si otra
// pestaña toma el relevo).
// =============================================================================

// Almacén de datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Bóveda: llave en memoria, escrituras pendientes y secretos cifrados.
import { CLAVES, enCola, leerSecreto, llaveActual, recordarSecreto, vaciarPendientes } from '@/features/seguridad/boveda';
// Base de datos local (para distinguir "no hay estado" de "no se puede leer").
import { baseDatos } from '@/features/seguridad/baseDatosLocal';
// Generador de identificadores.
import { crearId } from '@/compartido/utilidades';
// Para que las pantallas puedan pedir una foto que falta.
import { registrarDescargaDeFotos } from '@/features/tickets/almacenTickets';

// Cifrado de los registros.
import { crearCifrador } from './cifradoSync';
// Conexión con Supabase.
import { obtenerCliente } from './cliente';
// Sincronización de las fotos de los tickets.
import { crearSyncFotos, type SyncFotos } from './fotos';
// Comparación de los datos con lo que hay en el servidor.
import { aRegistros, calcularPendientes } from './registros';
// Estado que ven las pantallas.
import { SYNC_PARADO, useSync } from './estadoSync';
// Importar la llave de datos guardada.
import { importarLlaveDatos } from './llaves';
// Motor de sincronización.
import { crearMotor, type MotorSync } from './motor';
// Cuándo sincronizar.
import { crearPlanificador, type Planificador } from './planificador';
// Servidor real, avisos en tiempo real y archivos de fotos.
import { bajarFoto, borrarFotos, crearServidor, escucharAvisos, rutaFoto, subirFoto } from './servidor';
// Nombre del dispositivo.
import { nombreDispositivo } from './textos';
// Tipos.
import { ErrorSync, type DatosSincronizables, type Dispositivo, type EstadoMotor, type EstadoVisible } from './tipos';

// Campos del almacén que se sincronizan (un cambio en cualquiera hay que subirlo).
const CAMPOS_SYNC = [
  'cuentas', 'movimientos', 'recurrentes', 'objetivos', 'categoriasPropias',
  'presupuestos', 'suscripcionesIgnoradas', 'reparto', 'baseReparto', 'moneda', 'conflictos',
] as const;

// ¿Está escribiendo el propio motor? (esos cambios no hay que volver a subirlos).
let escribiendoMotor = false;

// Nombre de este dispositivo según el navegador.
export function nombreDeEste(): string {
  // En las pruebas y en la app nativa puede no haber navegador.
  const navegador = typeof navigator !== 'undefined' ? navigator : undefined;
  // Lo deducimos del "userAgent".
  return nombreDispositivo(navegador?.userAgent ?? '', navegador?.maxTouchPoints ?? 0);
}

// Parte sincronizable de los datos actuales.
export function datosSincronizables(): DatosSincronizables {
  // Estado del almacén.
  const s = useAlmacen.getState();
  // Solo lo que viaja entre dispositivos.
  return {
    cuentas: s.cuentas, // Cuentas.
    movimientos: s.movimientos, // Movimientos.
    recurrentes: s.recurrentes, // Fijos.
    objetivos: s.objetivos, // Objetivos.
    categoriasPropias: s.categoriasPropias, // Categorías.
    presupuestos: s.presupuestos, // Presupuestos.
    suscripcionesIgnoradas: s.suscripcionesIgnoradas, // Descartadas.
    reparto: s.reparto, // Reparto.
    baseReparto: s.baseReparto, // Base del reparto.
    moneda: s.moneda, // Moneda.
    conflictos: s.conflictos, // Conflictos.
  };
}

// Espera a que los datos estén de verdad escritos en el dispositivo.
export async function guardarDatosYa(): Promise<void> {
  // Con la app bloqueada no se pueden escribir.
  if (!llaveActual()) throw new ErrorSync('almacenamiento', 'app bloqueada');
  // Guardamos lo pendiente.
  await vaciarPendientes();
  // Y esperamos a cualquier escritura que ya estuviera en marcha.
  await enCola(async () => undefined);
}

// Lee el estado del motor (null si nunca se guardó; error si existe pero no se puede leer).
export async function leerEstadoMotor(): Promise<EstadoMotor | null> {
  // Texto descifrado.
  const texto = await leerSecreto(CLAVES.estadoSync);
  // Si está, lo devolvemos.
  if (texto !== null) return JSON.parse(texto) as EstadoMotor;
  // Si hay un bloque guardado que no se ha podido descifrar, NO es lo mismo que no tener nada.
  if (await baseDatos.leer(CLAVES.estadoSync)) throw new ErrorSync('almacenamiento', 'estado ilegible');
  // Primera vez.
  return null;
}

// Guarda el estado del motor, cifrado.
export async function guardarEstadoMotor(estado: EstadoMotor): Promise<void> {
  // Con la app bloqueada no se guardaría: avisamos.
  if (!llaveActual()) throw new ErrorSync('almacenamiento', 'app bloqueada');
  // Guardamos.
  await recordarSecreto(CLAVES.estadoSync, JSON.stringify(estado));
}

// El dispositivo real, tal como lo necesita el motor.
export function crearDispositivo(): Dispositivo {
  // Sus funciones.
  return {
    nombre: nombreDeEste(), // "iPhone", "Windows · Chrome"...
    leerDatos: datosSincronizables, // Datos actuales.
    escribirDatos: (datos) => {
      // Marcamos que el cambio es del motor.
      escribiendoMotor = true;
      // Aplicamos (los avisos del almacén saltan durante esta llamada).
      try {
        useAlmacen.getState().aplicarSincronizados(datos);
      } finally {
        escribiendoMotor = false;
      }
    },
    guardarDatosYa, // Escribir ya.
    leerEstado: leerEstadoMotor, // Estado del motor.
    guardarEstado: guardarEstadoMotor, // Guardarlo.
    ahora: () => new Date(), // Hora actual.
    crearId, // Identificadores.
  };
}

// Lo que está en marcha.
interface EnMarcha {
  motor: MotorSync; // Motor.
  planificador: Planificador; // Planificador.
  fotos: SyncFotos; // Fotos de los tickets.
  parar: (() => void)[]; // Cómo dejar de escuchar.
}

// Lo que hay en marcha ahora (null = parado).
let actual: EnMarcha | null = null;
// Cuenta de arranques: si se para mientras arrancaba, ese arranque se descarta.
let turno = 0;

// ¿Están estos datos tal cual en el servidor?
async function datosAlDia(datos: DatosSincronizables): Promise<boolean> {
  // Lo conocido del servidor.
  const base = (await leerEstadoMotor())?.base;
  // Sin estado no se sabe; con estado, no puede quedar ninguna diferencia.
  return !!base && calcularPendientes(aRegistros(datos, base, new Date()), base).length === 0;
}

// Arranca la sincronización.
export async function iniciarSync(opciones: {
  usuarioId: string; // De quién son los datos.
  llave: string; // Llave de datos exportada.
  alProblemaDeSesion: () => void; // El servidor dice que la sesión no vale.
  alPrimeraSync?: () => void; // Se ha completado la primera sincronización.
}): Promise<void> {
  // Paramos lo que hubiera.
  detenerSync();
  // Este arranque.
  const mio = ++turno;
  // Cifrador con la llave de datos.
  const llaveDatos = await importarLlaveDatos(opciones.llave);
  const cifrador = await crearCifrador(llaveDatos, opciones.usuarioId);
  // Si mientras tanto se ha parado, no seguimos.
  if (mio !== turno) return;
  // Cliente de Supabase.
  const cliente = obtenerCliente();
  // La sesión se renueva sola mientras sincronizamos.
  void cliente.auth.startAutoRefresh();
  // ¿Ya se avisó de la primera sincronización?
  let primera = false;
  // Lo último que ha dicho el motor y las fotos que faltan por subir.
  let delMotor: EstadoVisible = SYNC_PARADO;
  let fotosSinSubir = 0;
  // Publica el estado del motor sumando las fotos (con fotos sin subir no está «Sincronizado»).
  const publicar = (): void => {
    // Fase que se enseña.
    const fase = delMotor.fase === 'sincronizado' && fotosSinSubir > 0 ? 'pendiente' : delMotor.fase;
    // Para las pantallas.
    useSync.setState({ visible: { ...delMotor, fase, pendientes: delMotor.pendientes + fotosSinSubir } });
  };
  // Ruta de una foto en la carpeta del usuario.
  const ruta = (opaco: string): string => rutaFoto(opciones.usuarioId, opaco);
  // Fotos de los tickets.
  const fotos = crearSyncFotos({
    usuarioId: opciones.usuarioId, // Usuario.
    llave: llaveDatos, // Llave de datos.
    idOpaco: cifrador.idOpaco, // El mismo nombre opaco que en los registros.
    nube: {
      subir: (opaco, bytes) => subirFoto(cliente, ruta(opaco), bytes), // Subir.
      bajar: (opaco) => bajarFoto(cliente, ruta(opaco)), // Bajar.
      borrar: (opacos) => borrarFotos(cliente, opacos.map(ruta)), // Borrar.
    },
    datos: datosSincronizables, // Datos actuales.
    alDia: datosAlDia, // ¿Está ya subido?
    alCambiar: (sinSubir) => {
      // Sin cambios no se publica.
      if (sinSubir === fotosSinSubir) return;
      // Recuento nuevo.
      fotosSinSubir = sinSubir;
      publicar();
    },
  });
  // Las pantallas pueden pedir una foto que falte.
  registrarDescargaDeFotos(fotos.descargar);
  // Motor.
  const motor = crearMotor({
    servidor: crearServidor(cliente), // Supabase.
    cifrador, // Cifrado.
    dispositivo: crearDispositivo(), // Este dispositivo.
    usuarioId: opciones.usuarioId, // Usuario.
    alCambiar: (visible) => {
      // Lo publicamos para las pantallas.
      delMotor = visible;
      publicar();
      // Con los datos al día, les toca a las fotos.
      if (visible.fase === 'sincronizado') void fotos.revisar();
      // Sesión caducada: que lo compruebe la sesión.
      if (visible.motivo === 'sesion') opciones.alProblemaDeSesion();
      // Primera vez que queda todo al día.
      if (!primera && visible.fase === 'sincronizado') {
        primera = true;
        opciones.alPrimeraSync?.();
      }
    },
  });
  // Planificador.
  const planificador = crearPlanificador({ motor });
  // Cómo dejar de escuchar.
  const parar: (() => void)[] = [];
  // Cambios del almacén hechos por el usuario.
  parar.push(
    useAlmacen.subscribe((estado, anterior) => {
      // Los del motor no cuentan.
      if (escribiendoMotor) return;
      // ¿Ha cambiado algo que se sincroniza?
      if (CAMPOS_SYNC.some((campo) => estado[campo] !== anterior[campo])) planificador.avisarCambioLocal();
    }),
  );
  // Avisos en tiempo real.
  parar.push(escucharAvisos(cliente, opciones.usuarioId, () => planificador.avisarCambioRemoto()));
  // Eventos del navegador.
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function' && typeof document !== 'undefined') {
    // Vuelve internet.
    const conectado = () => planificador.avisarConexion();
    // Se va internet (un ciclo lo detecta y lo enseña).
    const desconectado = () => planificador.avisarCambioRemoto();
    // Se ve o se oculta la app.
    const visibilidad = () => planificador.avisarVisible(document.visibilityState !== 'hidden');
    // Nos apuntamos.
    window.addEventListener('online', conectado);
    window.addEventListener('offline', desconectado);
    document.addEventListener('visibilitychange', visibilidad);
    // Y cómo quitarnos.
    parar.push(() => {
      window.removeEventListener('online', conectado);
      window.removeEventListener('offline', desconectado);
      document.removeEventListener('visibilitychange', visibilidad);
    });
  }
  // En marcha.
  actual = { motor, planificador, fotos, parar };
  // Primer ciclo (si la app está a la vista).
  planificador.avisarVisible(typeof document === 'undefined' || document.visibilityState !== 'hidden');
}

// Para la sincronización (el motor no vuelve a escribir nada).
export function detenerSync(): void {
  // Cualquier arranque a medias queda descartado.
  turno += 1;
  // Lo que hay en marcha.
  const parado = actual;
  // Ya no hay nada.
  actual = null;
  // Si no había, listo.
  if (!parado) return;
  // Paramos el motor y el planificador.
  parado.planificador.detener();
  parado.motor.detener();
  // Las fotos tampoco vuelven a escribir nada.
  parado.fotos.detener();
  registrarDescargaDeFotos(null);
  // Dejamos de escuchar.
  parado.parar.forEach((quitar) => quitar());
  // La sesión deja de renovarse.
  void obtenerCliente().auth.stopAutoRefresh();
  // Estado: parado.
  useSync.setState({ visible: SYNC_PARADO });
}

// «Sincronizar ahora» / «Reintentar».
export async function sincronizarAhora(): Promise<void> {
  // Lo que hay en marcha.
  const marcha = actual;
  // Un ciclo, si hay motor.
  await marcha?.motor.sincronizar();
  // Y las fotos que falten por subir (si el ciclo ha ido bien).
  if (marcha?.motor.estado().fase === 'sincronizado') await marcha.fotos.revisar();
}

// Aceptar el borrado masivo: se borra en todos los dispositivos.
export function confirmarBorrado(): void {
  // Se lo decimos al motor.
  actual?.motor.confirmarBorrado();
}

// Deshacer el borrado masivo: se recupera lo de la nube.
export async function recuperarDeLaNube(): Promise<void> {
  // Se lo decimos al motor.
  await actual?.motor.recuperarDeLaNube();
}

// Resolver un conflicto y subir el resultado.
export function resolverConflicto(id: string, eleccion: 'aplicada' | 'descartada'): void {
  // Sin motor no se hace nada.
  if (!actual) return;
  // El motor cambia los datos...
  actual.motor.resolverConflicto(id, eleccion);
  // ...y hay que subirlos.
  actual.planificador.avisarCambioLocal();
}
