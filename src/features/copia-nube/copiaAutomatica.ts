// =============================================================================
// COPIA EN LA NUBE · UNIÓN CON LA APP (WEB)
// -----------------------------------------------------------------------------
// Une el motor (motor.ts) con la app real:
//   - Conectar: guarda el verificador PKCE y te lleva a la página de Dropbox.
//   - Volver de Dropbox: lee el código de la dirección (y lo borra de ella),
//     lo canjea por la sesión y la guarda CIFRADA en la bóveda.
//   - Al desbloquear la app: carga la sesión y arranca el motor.
//   - Cada cambio de tus datos avisa al motor; al salir de la app se sube ya.
//   - Desconectar: cancela el permiso en Dropbox y olvida la sesión.
//
// Las pantallas leen cómo va todo con el hook useCopiaNube.
// Solo funciona en la web app (con cifrado): en la app nativa no se muestra.
// En la copia de prueba está apagada (ver src/compartido/entorno.ts).
// =============================================================================

// Configuración de la app (para saber la carpeta de la web).
import Constants from 'expo-constants';
// Plataforma (web, iOS o Android).
import { Platform } from 'react-native';
// Almacén de estado sencillo.
import { create } from 'zustand';

// Nombres de almacenamiento y si se ofrece Dropbox (app real o prueba).
import { DROPBOX_PERMITIDO, NOMBRES } from '@/compartido/entorno';

// Datos de la app y su forma.
import { DATOS_INICIALES, useAlmacen, type DatosGuardados } from '@/datos/almacen';
// Bóveda: llave, secretos cifrados (contraseña de la copia y sesión de Dropbox).
import { alDesbloquear, CLAVES, esperarLlave, leerContrasenaCopia, leerSecreto, llaveActual, olvidarSecreto, recordarSecreto } from '@/features/seguridad/boveda';
// ¿Se puede cifrar en este dispositivo?
import { cifradoDisponible } from '@/features/seguridad/cifrado';
// Traducción de los textos al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Copias diarias (para ordenar las de la nube).
import { copiasOrdenadas } from './copiasDiarias';
// Conexión con Dropbox.
import { canjearCodigo, ClienteDropbox, direccionAutorizacion, ErrorDropbox, type ArchivoNube, type SesionDropbox } from './dropbox';
// Motor de la copia automática.
import { crearMotor, datosVacios, ErrorNube, type EstadoMotor, type MotorCopiaNube } from './motor';
// Fotos de los tickets para meterlas en la copia (1.7).
import { idsDeMovimientos, leerTicketsParaCopia } from '@/features/tickets/almacenTickets';
// Inicio de sesión seguro (PKCE).
import { crearSolicitudPkce } from './pkce';

// "App key" de Auren Finance en Dropbox. Es PÚBLICA por diseño (va en la dirección de inicio de
// sesión que ve cualquiera): con PKCE no hace falta ningún secreto. El "App secret" NUNCA va aquí.
export const CLAVE_APP_DROPBOX = 'kij59yue2poy5ew';
// Nombre en el almacenamiento del navegador del verificador PKCE mientras estás en Dropbox.
const CLAVE_PKCE = NOMBRES.nubePkce; // 'auric-nube-pkce' en la app real.
// Nombre en el almacenamiento del navegador del estado de la copia (solo fechas, nada sensible).
const CLAVE_ESTADO = NOMBRES.nubeEstado; // 'auric-nube-estado' en la app real.
// Minutos que vale un inicio de sesión empezado (después, el verificador se tira).
const CADUCIDAD_PKCE_MS = 15 * 60_000;

// ¿Hay copia en la nube en este dispositivo? (solo en la web app y con cifrado; nunca en la copia de prueba).
export const NUBE_DISPONIBLE = DROPBOX_PERMITIDO && Platform.OS === 'web' && typeof window !== 'undefined' && cifradoDisponible();

// Lo que las pantallas ven de la copia en la nube.
export interface EstadoNube extends EstadoMotor {
  conectada: boolean; // ¿Hay una sesión de Dropbox guardada?
  cargando: boolean; // ¿Se está conectando (volviendo de Dropbox)?
  vieneDeDropbox: boolean; // ¿Se acaba de volver de Dropbox? (para abrir Ajustes y enseñar el resultado).
  copiasParaRecuperar: ArchivoNube[] | null; // Copias encontradas al conectar con la app vacía (para ofrecer recuperarlas).
  errorConexion: string | null; // Error al conectar (texto para el usuario), o null.
}

// Estado inicial.
const INICIAL: EstadoNube = {
  conectada: false, // Sin sesión.
  cargando: false, // Sin conectar.
  vieneDeDropbox: false, // No venimos de Dropbox.
  copiasParaRecuperar: null, // Nada que ofrecer.
  errorConexion: null, // Sin error.
  subiendo: false, // Sin subir.
  pendiente: false, // Sin cambios pendientes.
  ultimaCopia: null, // Sin copias.
  problema: null, // Sin problemas.
};

// Hook con el estado de la copia en la nube (las pantallas se redibujan cuando cambia).
export const useCopiaNube = create<EstadoNube>(() => ({ ...INICIAL }));

// Cliente de Dropbox de la sesión actual (null si no hay conexión).
let cliente: ClienteDropbox | null = null;
// Motor de la copia automática (null si no hay conexión).
let motor: MotorCopiaNube | null = null;
// Función que deja de escuchar los cambios de los datos.
let dejarDeEscuchar: (() => void) | null = null;
// Arranque en curso, o vuelta de Dropbox en curso (para no arrancar dos veces a la vez).
let arrancando: Promise<void> | null = null;
// ¿Ya se ha iniciado todo esto? (solo se hace una vez).
let iniciado = false;

// -----------------------------------------------------------------------------
// Almacenamiento del navegador (solo cosas no sensibles)
// -----------------------------------------------------------------------------
// Lee un valor JSON del almacenamiento del navegador (null si no hay o no se puede).
function leerLocal<T>(clave: string): T | null {
  // El almacenamiento puede no existir o estar bloqueado (modo privado).
  try {
    // Texto guardado.
    const texto = localStorage.getItem(clave);
    // Lo convertimos (o null si no había).
    return texto ? (JSON.parse(texto) as T) : null;
  } catch {
    // No se puede leer.
    return null;
  }
}

// Guarda (o borra, con null) un valor JSON en el almacenamiento del navegador.
function guardarLocal(clave: string, valor: unknown): void {
  // Puede fallar (modo privado o almacenamiento lleno): no es grave.
  try {
    // null = borrar.
    if (valor === null) localStorage.removeItem(clave);
    // Si no, lo guardamos como texto.
    else localStorage.setItem(clave, JSON.stringify(valor));
  } catch {
    // Sin almacenamiento: seguimos sin guardarlo.
  }
}

// -----------------------------------------------------------------------------
// Dirección de vuelta
// -----------------------------------------------------------------------------
// Dirección a la que Dropbox te devuelve: la portada de la app (por ejemplo,
// https://sanctus03.github.io/Auren_Finance/). Debe coincidir EXACTAMENTE con la
// que está apuntada en la consola de Dropbox ("Redirect URIs").
export function direccionVuelta(): string {
  // Carpeta de la web sin barra final ("/Auren_Finance"), o vacía si la app está en la raíz.
  const carpeta = String(Constants.expoConfig?.experiments?.baseUrl ?? '').replace(/\/$/, '');
  // Origen + carpeta + barra final.
  return `${window.location.origin}${carpeta}/`;
}

// Lo que trae la dirección al volver de Dropbox.
interface Vuelta {
  codigo: string | null; // Código de un solo uso (si diste permiso).
  estado: string | null; // Estado al azar (debe coincidir con el guardado).
  error: string | null; // Error (por ejemplo, "access_denied" si cancelaste).
}

// Lee de la dirección el código de vuelta de Dropbox y lo BORRA de ella (para que no quede en el historial).
function tomarVuelta(): Vuelta | null {
  // Parámetros de la dirección actual.
  const parametros = new URLSearchParams(window.location.search);
  // Solo nos interesa si viene de Dropbox (trae "state" y un código o un error).
  if (!parametros.has('state') || (!parametros.has('code') && !parametros.has('error'))) return null;
  // Quitamos los parámetros de la dirección sin recargar la página.
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.hash);
  // Devolvemos lo que traía.
  return { codigo: parametros.get('code'), estado: parametros.get('state'), error: parametros.get('error') };
}

// -----------------------------------------------------------------------------
// Arranque del motor
// -----------------------------------------------------------------------------
// ¿Han cambiado los datos que se guardan? (no cuenta cambiar de mes o de periodo en pantalla).
function cambiaronDatos(estado: DatosGuardados, anterior: DatosGuardados): boolean {
  // Los campos de los datos guardados son los mismos que los de los datos iniciales.
  return (Object.keys(DATOS_INICIALES) as (keyof DatosGuardados)[]).some((campo) => estado[campo] !== anterior[campo]);
}

// Espera a que los datos de la app estén cargados (no se sube nada antes: serían datos vacíos).
function esperarDatos(): Promise<void> {
  // Si ya están, seguimos.
  if (useAlmacen.persist.hasHydrated()) return Promise.resolve();
  // Si no, esperamos al aviso de "datos cargados".
  return new Promise((resolver) => {
    // Nos apuntamos al aviso y, al llegar, dejamos de escuchar.
    const quitar = useAlmacen.persist.onFinishHydration(() => {
      // Dejamos de escuchar.
      quitar();
      // Seguimos.
      resolver();
    });
  });
}

// Arranca el motor con una sesión de Dropbox.
async function arrancar(sesion: SesionDropbox): Promise<void> {
  // Esperamos a que los datos estén cargados.
  await esperarDatos();
  // Si había un motor de antes (por ejemplo, de otra cuenta), lo paramos: nunca hay dos.
  detenerMotor();
  // Cliente de Dropbox con la sesión.
  cliente = new ClienteDropbox(CLAVE_APP_DROPBOX, sesion.tokenRenovacion);
  // Estado guardado de la sesión anterior (última copia y si quedó algo pendiente).
  const guardado: Partial<Pick<EstadoMotor, 'ultimaCopia' | 'pendiente'>> = leerLocal(CLAVE_ESTADO) ?? {};
  // Motor.
  motor = crearMotor({
    destino: cliente, // Dropbox.
    // Contraseña de la copia (cifrada en la bóveda). Con la app bloqueada no se puede leer: se sube al desbloquear.
    leerContrasena: async () => {
      // Llave actual.
      const llave = llaveActual();
      // Sin llave, la app está bloqueada.
      if (!llave) throw new ErrorNube('bloqueada');
      // Contraseña.
      return leerContrasenaCopia(llave);
    },
    leerDatos: () => useAlmacen.getState(), // Datos actuales.
    leerAdjuntos: (datos) => leerTicketsParaCopia(idsDeMovimientos(datos.movimientos)), // Fotos de sus tickets (1.7).
    estadoInicial: { ultimaCopia: guardado.ultimaCopia ?? null, pendiente: guardado.pendiente === true }, // Estado guardado.
    // Cada cambio de estado se enseña en pantalla y se guarda (solo la fecha y si hay algo pendiente).
    alCambiarEstado: (estado) => {
      // A la pantalla.
      useCopiaNube.setState(estado);
      // Al almacenamiento del navegador.
      guardarLocal(CLAVE_ESTADO, { ultimaCopia: estado.ultimaCopia, pendiente: estado.pendiente });
    },
  });
  // Enseñamos que está conectada y su estado.
  useCopiaNube.setState({ conectada: true, ...motor.estado() });
  // Cada cambio de los datos avisa al motor.
  dejarDeEscuchar = useAlmacen.subscribe((estado, anterior) => {
    // Solo si cambian los datos guardados.
    if (cambiaronDatos(estado, anterior)) motor?.avisarCambio();
  });
  // Si quedó algo pendiente de la vez anterior, lo subimos ya.
  await motor.subirYa();
}

// Al desbloquear: si ya hay motor, sube lo pendiente; si no, busca la sesión guardada y lo arranca.
function alAbrir(): Promise<void> {
  // Si ya se está arrancando, esperamos a ese arranque.
  if (arrancando) return arrancando;
  // Si ya hay motor, subimos lo pendiente.
  if (motor) return motor.subirYa();
  // Si no, lo arrancamos.
  arrancando = (async () => {
    // Sesión guardada (cifrada en la bóveda).
    const texto = await leerSecreto(CLAVES.sesionNube);
    // Sin sesión: no está conectada.
    if (!texto) return useCopiaNube.setState({ conectada: false });
    // Arrancamos con la sesión.
    await arrancar(JSON.parse(texto) as SesionDropbox);
  })()
    // Si algo falla al arrancar, lo intentamos en el siguiente desbloqueo.
    .catch(() => undefined)
    // Ya no se está arrancando.
    .finally(() => {
      // Libre.
      arrancando = null;
    });
  // Devolvemos el arranque.
  return arrancando;
}

// -----------------------------------------------------------------------------
// Vuelta de Dropbox
// -----------------------------------------------------------------------------
// Mensaje para el usuario según el error al conectar.
function mensajeConexion(error: unknown): string {
  // Sin conexión a internet.
  if (error instanceof ErrorDropbox && error.tipo === 'red') return t('No se ha podido conectar con Dropbox. Comprueba tu conexión e inténtalo de nuevo.');
  // Cualquier otro.
  return t('No se ha podido conectar con Dropbox. Inténtalo de nuevo.');
}

// Termina de conectar: canjea el código, guarda la sesión cifrada y arranca el motor.
async function procesarVuelta(vuelta: Vuelta): Promise<void> {
  // Indicamos que se está conectando.
  useCopiaNube.setState({ cargando: true, vieneDeDropbox: true, errorConexion: null });
  // Verificador y estado guardados antes de ir a Dropbox (se borran ya: solo sirven una vez).
  const pendiente = leerLocal<{ verificador: string; estado: string; creada: number }>(CLAVE_PKCE);
  // Lo borramos.
  guardarLocal(CLAVE_PKCE, null);
  // Intentamos terminar.
  try {
    // Si cancelaste en Dropbox.
    if (vuelta.error) throw new Error('cancelado');
    // El estado debe coincidir y el inicio de sesión no puede ser antiguo (si no, alguien intenta colarnos un código).
    if (!pendiente || !vuelta.codigo || pendiente.estado !== vuelta.estado || Date.now() - pendiente.creada > CADUCIDAD_PKCE_MS) {
      // Rechazamos el código.
      throw new Error('estado');
    }
    // Canjeamos el código por la sesión (sin secreto: con el verificador).
    const { sesion } = await canjearCodigo({ claveApp: CLAVE_APP_DROPBOX, codigo: vuelta.codigo, verificador: pendiente.verificador, redireccion: direccionVuelta() });
    // Esperamos a que la app esté desbloqueada (hace falta la llave para guardar la sesión cifrada).
    await esperarLlave();
    // Guardamos la sesión cifrada en la bóveda.
    await recordarSecreto(CLAVES.sesionNube, JSON.stringify(sesion));
    // Arrancamos el motor con la sesión nueva.
    await arrancar(sesion);
    // Si la app está vacía (móvil nuevo), miramos si hay copias en Dropbox para ofrecer recuperarlas.
    if (datosVacios(useAlmacen.getState())) {
      // Copias de la nube, de la más reciente a la más antigua.
      const copias = await listarCopiasNube().catch(() => []);
      // Si hay alguna, la ofrecemos.
      useCopiaNube.setState({ copiasParaRecuperar: copias.length > 0 ? copias : null });
    } else {
      // Con datos: hacemos ya la primera copia.
      await motor?.forzarSubida();
    }
  } catch (error) {
    // Mensaje según el problema (cancelar no es un error que haya que explicar).
    const texto = error instanceof Error && error.message === 'cancelado' ? t('Has cancelado la conexión con Dropbox.') : mensajeConexion(error);
    // Lo enseñamos.
    useCopiaNube.setState({ errorConexion: texto });
  } finally {
    // Ya no se está conectando.
    useCopiaNube.setState({ cargando: false });
  }
}

// -----------------------------------------------------------------------------
// Lo que usan las pantallas
// -----------------------------------------------------------------------------
// Prepara la copia en la nube al abrir la app (una sola vez, desde el arranque de la app).
export function iniciarCopiaNube(): void {
  // Solo en la web app con cifrado, y una sola vez.
  if (!NUBE_DISPONIBLE || iniciado) return;
  // Ya iniciado.
  iniciado = true;
  // ¿Venimos de Dropbox? (se lee y se borra de la dirección enseguida).
  const vuelta = tomarVuelta();
  // Si es así, terminamos de conectar. Mientras tanto, el desbloqueo espera a esto en vez de arrancar otro motor.
  if (vuelta) {
    // Vuelta en curso.
    arrancando = procesarVuelta(vuelta).finally(() => {
      // Terminada.
      arrancando = null;
    });
  }
  // Cada vez que se desbloquea la app, arrancamos o subimos lo pendiente.
  alDesbloquear(() => void alAbrir());
  // Si ya está desbloqueada (sin código), arrancamos ya.
  if (llaveActual()) void alAbrir();
  // Al salir de la app (pasar a segundo plano), subimos ya lo pendiente: en el iPhone la web app
  // no puede seguir trabajando en segundo plano.
  document.addEventListener('visibilitychange', () => {
    // Solo al ocultarse.
    if (document.visibilityState === 'hidden') void motor?.subirYa();
  });
}

// Lleva a la página de Dropbox para conectar (la contraseña de la copia ya debe estar guardada).
export async function conectarDropbox(): Promise<void> {
  // Verificador, reto y estado al azar.
  const solicitud = await crearSolicitudPkce();
  // Guardamos el verificador y el estado para cuando volvamos.
  guardarLocal(CLAVE_PKCE, { verificador: solicitud.verificador, estado: solicitud.estado, creada: Date.now() });
  // Vamos a Dropbox (la app se cierra y vuelve a abrirse al terminar).
  window.location.assign(direccionAutorizacion({ claveApp: CLAVE_APP_DROPBOX, redireccion: direccionVuelta(), reto: solicitud.reto, estado: solicitud.estado }));
}

// Para el motor y deja de escuchar los cambios.
function detenerMotor(): void {
  // Paramos el motor.
  motor?.detener();
  // Dejamos de escuchar.
  dejarDeEscuchar?.();
  // Sin motor ni escucha.
  motor = null;
  // Sin escucha.
  dejarDeEscuchar = null;
}

// Desconecta Dropbox: cancela el permiso, olvida la sesión y deja de subir copias.
// Las copias que ya están en tu Dropbox NO se borran.
export async function desconectarDropbox(): Promise<void> {
  // Paramos el motor.
  detenerMotor();
  // Cancelamos el permiso en Dropbox (si no hay conexión, no pasa nada).
  await cliente?.desconectar();
  // Sin cliente.
  cliente = null;
  // Olvidamos la sesión cifrada.
  await olvidarSecreto(CLAVES.sesionNube).catch(() => undefined);
  // Y el estado guardado.
  guardarLocal(CLAVE_ESTADO, null);
  // Pantalla en su estado inicial.
  useCopiaNube.setState({ ...INICIAL });
}

// Sube ya una copia (botón "Guardar ahora en Dropbox").
export async function guardarAhoraEnNube(): Promise<void> {
  // Solo si hay motor.
  await motor?.forzarSubida();
}

// Copias de la nube, de la más reciente a la más antigua.
export async function listarCopiasNube(): Promise<ArchivoNube[]> {
  // Sin conexión con Dropbox, ninguna.
  if (!cliente) return [];
  // Archivos de la carpeta de la app.
  const archivos = await cliente.listar();
  // Orden de las copias por su fecha (los demás archivos se ignoran).
  const orden = copiasOrdenadas(archivos.map((archivo) => archivo.nombre));
  // Devolvemos los archivos en ese orden.
  return orden.map((nombre) => archivos.find((archivo) => archivo.nombre === nombre) as ArchivoNube);
}

// Baja una copia de la nube (su texto, todavía cifrado).
export async function bajarCopiaNube(archivo: ArchivoNube): Promise<string> {
  // Sin conexión con Dropbox no se puede.
  if (!cliente) throw new Error(t('Dropbox no está conectado.'));
  // Texto de la copia.
  const texto = await cliente.bajar(archivo.ruta);
  // Si ya no existe, avisamos.
  if (texto === null) throw new Error(t('Esa copia ya no está en tu Dropbox.'));
  // Devolvemos el texto.
  return texto;
}

// Olvida el aviso de "venimos de Dropbox" y la oferta de recuperar (una vez enseñados).
export function olvidarAvisosNube(): void {
  // Sin avisos.
  useCopiaNube.setState({ vieneDeDropbox: false, copiasParaRecuperar: null });
}
