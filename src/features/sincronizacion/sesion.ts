// =============================================================================
// SESIÓN: QUIÉN ESTÁ DENTRO Y QUÉ SE VE
// -----------------------------------------------------------------------------
// Sin sesión no se ve ni se cambia nada. Aquí se decide la pantalla (entrar,
// recuperar, código nuevo, primera vez, otra cuenta o la app) y se hacen las
// operaciones de la cuenta:
//   - A Supabase solo le llega "acceso", una clave derivada de la contraseña;
//     la contraseña no sale del dispositivo.
//   - La identidad (usuario, correo y llave de datos) se guarda cifrada en la
//     bóveda: con ella la app abre sin internet.
//   - Si el servidor cierra la sesión, los datos NO se borran: quedan cifrados
//     y ocultos hasta volver a entrar con la misma cuenta.
//   - Cerrar sesión sí borra los datos de este dispositivo, y nunca tira
//     cambios sin subir sin avisar antes.
//   - Crear una cuenta exige una invitación (ver invitaciones.ts).
// =============================================================================

// create crea el almacén del estado.
import { create } from 'zustand';

// Fecha de hoy.
import { hoyTexto } from '@/compartido/fechas';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Datos de la app.
import { DATOS_INICIALES, useAlmacen } from '@/datos/almacen';
// Fotos de los tickets guardadas en este dispositivo.
import { borrarTickets, idsTicketsGuardados } from '@/features/tickets/almacenTickets';
// Desconectar la copia en Dropbox (antes de vaciar los datos, para no subir una app vacía).
import { desconectarDropbox } from '@/features/copia-nube/copiaAutomatica';
// Secretos cifrados de la bóveda.
import { CLAVES, enCola, leerSecreto, olvidarContrasenaCopia, olvidarSecreto, recordarSecreto, vaciarPendientes } from '@/features/seguridad/boveda';

// Cifrado de los registros.
import { crearCifrador } from './cifradoSync';
// Conexión con Supabase.
import { obtenerCliente } from './cliente';
// El correo que va al servidor (en la prueba, con «+prueba»).
import { correoDeCuenta, correoVisible } from './correo';
// Partes del controlador.
import { datosSincronizables, detenerSync, guardarEstadoMotor, iniciarSync, leerEstadoMotor, nombreDeEste } from './controlador';
// Copia antes de juntar datos.
import { guardarCopiaPrevia, olvidarCopiaPrevia } from './copiaPrevia';
// Lo que trae el enlace de un correo (ya quitado de la dirección).
import { tomarEnlaceDeCorreo } from './direccionEntrada';
// Estado de la sincronización.
import { useSync } from './estadoSync';
// Recuento de las fotos sin subir.
import { contarFotosSinSubir } from './fotos';
// Invitaciones: leer el enlace, ordenar el código y saber si se puede invitar.
import { direccionApp, leerInvitacionDeDireccion, normalizarInvitacion, soyInvitador } from './invitaciones';
// Llaves y contraseñas.
import {
  crearCodigoRecuperacion,
  crearLlaveDatos,
  derivarDeContrasena,
  desenvolverConContrasena,
  desenvolverConRecuperacion,
  envolverConContrasena,
  envolverConRecuperacion,
  exportarLlaveDatos,
  importarLlaveDatos,
  limpiarCodigoRecuperacion,
  problemaContrasenaSync,
  type Envoltura,
} from './llaves';
// Primera sincronización.
import { compararConNube, type Comparacion } from './primeraVez';
// Registros.
import { aDatos, aRegistros, calcularPendientes, claveDe } from './registros';
// Servidor de Supabase.
import { cambiarEnvolturaContrasena, crearLlaves, crearServidor, leerLlaves } from './servidor';
// Tipos.
import { ErrorSinConexion, type DatosSincronizables, type RegistroBase } from './tipos';

// Pantallas posibles.
export type FaseSesion = 'cargando' | 'fuera' | 'recuperando' | 'codigo-nuevo' | 'primera-vez' | 'otra-cuenta' | 'dentro';

// Quién está dentro (se guarda cifrado en la bóveda).
export interface Identidad {
  usuarioId: string; // Usuario de Supabase.
  correo: string; // Su correo.
  llave: string; // Llave de datos (Base64).
  codigo?: string; // Código de recuperación recién creado, hasta que se marque «Lo he guardado».
  invitador?: boolean; // ¿Puede invitar? (lo último que dijo el servidor, para saberlo sin conexión).
}

// Respuesta de «Cerrar sesión».
export interface ResultadoSalir {
  hecho: boolean; // ¿Se ha cerrado?
  pendientes: number | null; // Cambios sin subir (null = no se puede saber).
}

// Estado y acciones de la sesión.
interface EstadoSesion {
  estado: FaseSesion; // Qué se ve.
  correo: string | null; // Cuenta.
  vinculado: boolean; // ¿Este dispositivo ya guarda datos de una cuenta?
  aviso: string | null; // Buena noticia o información.
  error: string | null; // Problema del arranque o de la primera vez.
  codigo: string | null; // Código de recuperación a la vista.
  resumen: Comparacion['resumen'] | null; // Comparación de la primera vez.
  nubeVacia: boolean; // ¿La cuenta no tiene nada todavía?
  ocupado: boolean; // Trabajando en la primera vez.
  invitacion: string | null; // Código del enlace de invitación abierto y sin usar.
  invitador: boolean; // ¿Esta cuenta puede invitar?
  comprobarInvitador: () => Promise<void>; // Preguntar si puede invitar.
  iniciar: () => Promise<void>; // Al abrir la app.
  conectar: () => Promise<void>; // Arrancar la sincronización (ya dentro).
  crearCuenta: (correo: string, contrasena: string, invitacion: string) => Promise<string | null>; // Devuelven un error o null.
  entrar: (correo: string, contrasena: string) => Promise<string | null>; // Entrar.
  pedirRecuperacion: (correo: string) => Promise<string | null>; // Correo de recuperación.
  recuperar: (codigo: string, contrasenaNueva: string) => Promise<string | null>; // Contraseña nueva.
  confirmarCodigoGuardado: () => Promise<void>; // «Lo he guardado».
  prepararPrimeraVez: () => Promise<void>; // Copia previa y comparación.
  elegirPrimeraVez: (opcion: 'unir' | 'nube') => Promise<void>; // Unir o usar la nube.
  volverAEntrar: () => Promise<void>; // Salir sin tocar los datos.
  borrarDatosYContinuar: () => Promise<void>; // Otra cuenta: borrar lo de aquí.
  salir: (opciones: { perderPendientes: boolean }) => Promise<ResultadoSalir>; // Cerrar sesión.
  comprobarSesion: () => Promise<void>; // ¿La sigue aceptando el servidor?
}

// Valores iniciales.
const INICIAL = {
  estado: 'cargando' as FaseSesion, correo: null, vinculado: false, aviso: null, error: null,
  codigo: null, resumen: null, nubeVacia: true, ocupado: false, invitacion: null as string | null, invitador: false,
};

// ¿Hay algo apuntado en este dispositivo que se pudiera subir?
export function hayDatosLocales(datos: Pick<DatosSincronizables, 'cuentas' | 'movimientos' | 'recurrentes' | 'objetivos' | 'categoriasPropias' | 'presupuestos' | 'suscripcionesIgnoradas'>): boolean {
  // Cualquiera de las listas con algo.
  return [datos.cuentas, datos.movimientos, datos.recurrentes, datos.objetivos, datos.categoriasPropias, datos.presupuestos, datos.suscripcionesIgnoradas].some(
    (lista) => lista.length > 0,
  );
}

// Traduce un error de la cuenta a una frase.
export function mensajeDeError(error: unknown): string {
  // Lo que puede traer un error de Supabase.
  const fallo = (typeof error === 'object' && error !== null ? error : {}) as { code?: string; status?: number; name?: string; message?: string };
  // Sin internet.
  if (error instanceof ErrorSinConexion || fallo.name === 'AuthRetryableFetchError' || fallo.status === 0 || /failed to fetch|network/i.test(fallo.message ?? '')) {
    return t('No hay conexión con el servidor. Comprueba internet y vuelve a intentarlo.');
  }
  // Errores conocidos.
  if (fallo.code === 'invalid_credentials') return t('El correo o la contraseña no son correctos.');
  if (fallo.code === 'user_already_exists' || fallo.code === 'email_exists') return t('Ya hay una cuenta con ese correo.');
  if (fallo.code === 'email_not_confirmed') return t('Confirma tu correo antes de entrar: te enviamos un enlace.');
  if (fallo.status === 429) return t('Demasiados intentos. Espera un momento y vuelve a probar.');
  if (fallo.code === 'email_address_invalid' || fallo.code === 'validation_failed') return t('Ese correo no es válido.');
  // Lo demás.
  return t('No se ha podido completar. Inténtalo de nuevo.');
}

// Error del alta: el rechazo por la invitación llega como un fallo genérico de la base de datos.
export function mensajeDeAlta(error: unknown): string {
  // Lo que puede traer un error de Supabase.
  const fallo = (typeof error === 'object' && error !== null ? error : {}) as { code?: string; status?: number; message?: string };
  // La librería lo presenta como un 500 (y sin mirarlo parecería que no hay conexión).
  if (fallo.status === 500 && (fallo.code === 'unexpected_failure' || /database error saving new user/i.test(fallo.message ?? ''))) return textoInvitacionNoVale();
  // Lo demás, como siempre.
  return mensajeDeError(error);
}

// Frase de la invitación rechazada.
function textoInvitacionNoVale(): string {
  // En el idioma elegido.
  return t('La invitación no vale: ya se ha usado, ha caducado o está mal escrita. Pide otra.');
}

// Lee la identidad guardada (null si no hay).
async function leerIdentidad(): Promise<Identidad | null> {
  // Texto descifrado.
  const texto = await leerSecreto(CLAVES.llaveSync);
  // Si hay, la devolvemos.
  return texto ? (JSON.parse(texto) as Identidad) : null;
}

// Guarda la identidad, cifrada.
function guardarIdentidad(identidad: Identidad): Promise<void> {
  // En la bóveda.
  return recordarSecreto(CLAVES.llaveSync, JSON.stringify(identidad));
}

// Cierra la sesión de Supabase de este dispositivo (también sin internet).
async function cerrarSesionSupabase(): Promise<void> {
  // Avisamos al servidor, sin esperar más de unos segundos.
  let limite: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    obtenerCliente().auth.signOut({ scope: 'local' }).catch(() => undefined), // Cierre en el servidor.
    new Promise((resolver) => (limite = setTimeout(resolver, 4000))), // Tope de espera.
  ]);
  // Ya no hace falta el tope.
  clearTimeout(limite);
  // Y borramos la sesión guardada pase lo que pase.
  await olvidarSecreto(CLAVES.sesionSync);
}

// Vacía los datos de este dispositivo y todo lo de la sincronización.
async function borrarDatosLocales(): Promise<void> {
  // Primero Dropbox, para que la app vacía no sustituya las copias.
  await desconectarDropbox().catch(() => undefined);
  // Los datos.
  useAlmacen.getState().borrarTodo();
  // La contraseña de las copias, el estado del motor y la copia previa.
  await olvidarContrasenaCopia();
  await olvidarSecreto(CLAVES.estadoSync);
  await olvidarSecreto(CLAVES.fotosSync);
  await olvidarCopiaPrevia();
  // Todas las fotos de este dispositivo (esperando antes a las que se estuvieran guardando).
  await enCola(async () => undefined);
  await borrarTickets(await idsTicketsGuardados());
  // Escribimos ya la app vacía.
  await vaciarPendientes();
}

// Cambios de este dispositivo que aún no están en la nube (null = no se puede saber).
export async function contarPendientes(): Promise<number | null> {
  // Cualquier problema = no se sabe.
  try {
    // Si la nube tiene menos que nosotros, lo que creemos subido puede no estarlo.
    if (useSync.getState().visible.motivo === 'nube-reiniciada') return null;
    // Estado del motor.
    const estado = await leerEstadoMotor();
    // Lo conocido del servidor.
    const base = estado?.base ?? {};
    // Datos de ahora.
    const datos = datosSincronizables();
    // Sin nada apuntado y sin base, no hay nada que perder.
    if (!estado && !hayDatosLocales(datos)) return 0;
    // Diferencias entre lo de aquí y lo del servidor, más las fotos que solo están aquí.
    return calcularPendientes(aRegistros(datos, base, new Date()), base).length + (await contarFotosSinSubir(estado?.usuarioId ?? null, datos));
  } catch {
    // No se sabe.
    return null;
  }
}

// Baja todo lo que hay en la nube y lo descifra.
async function descargarNube(identidad: Identidad) {
  // Servidor y cifrador de esta cuenta.
  const cifrador = await crearCifrador(await importarLlaveDatos(identidad.llave), identidad.usuarioId);
  const servidor = crearServidor(obtenerCliente());
  // Registros por clave y último cambio visto.
  const base: Record<string, RegistroBase> = {};
  let cursor = 0;
  // Página a página hasta el final.
  for (;;) {
    // Siguiente página.
    const filas = await servidor.bajar(cursor, 500);
    // Desciframos cada fila.
    for (const fila of filas) {
      const registro = await cifrador.descifrar(fila);
      base[claveDe(registro)] = { ...registro, version: fila.version };
      cursor = Math.max(cursor, fila.seq);
    }
    // Última página.
    if (filas.length < 500) break;
  }
  // Datos tal como los vería la app (los ajustes que falten, los de fábrica).
  const datos = aDatos(new Map(Object.entries(base)), datosVacios());
  // Devolvemos todo.
  return { base, cursor, datos };
}

// Datos sincronizables de una app recién instalada.
function datosVacios(): DatosSincronizables {
  // Los iniciales del almacén.
  const { cuentas, movimientos, recurrentes, objetivos, categoriasPropias, presupuestos, suscripcionesIgnoradas, reparto, baseReparto, moneda, conflictos } = DATOS_INICIALES;
  // Solo la parte que viaja.
  return { cuentas, movimientos, recurrentes, objetivos, categoriasPropias, presupuestos, suscripcionesIgnoradas, reparto, baseReparto, moneda, conflictos };
}

// ¿Se está cerrando la sesión a propósito? (entonces el aviso de Supabase no cuenta).
let saliendo = false;
// ¿Ya escuchamos los avisos de la sesión?
let escuchando = false;

// Almacén del estado de la sesión.
export const useSesion = create<EstadoSesion>()((set, get) => {
  // El servidor ha cerrado la sesión: fuera, sin borrar los datos.
  async function sesionPerdida(): Promise<void> {
    // Solo si estábamos con sesión.
    if (saliendo || !(await leerIdentidad())) return;
    // Evitamos repetirlo.
    saliendo = true;
    try {
      // Paramos la sincronización.
      detenerSync();
      // Olvidamos la identidad y la sesión (los datos se quedan, cifrados).
      await olvidarSecreto(CLAVES.llaveSync);
      await olvidarSecreto(CLAVES.sesionSync);
      // A la pantalla de entrada.
      set({ ...INICIAL, estado: 'fuera', vinculado: get().vinculado, aviso: t('Se ha cerrado la sesión. Vuelve a entrar con la misma cuenta: tus datos siguen aquí, cifrados.') });
    } finally {
      saliendo = false;
    }
  }

  // Con la identidad ya conocida, decide qué toca ver.
  async function continuar(identidad: Identidad): Promise<void> {
    // Estado guardado del motor (dice de quién son los datos de aquí).
    const guardado = await leerEstadoMotor();
    // Datos comunes a todas las salidas.
    set({ correo: identidad.correo, vinculado: guardado !== null, error: null, aviso: null, codigo: null, resumen: null, invitacion: null, invitador: identidad.invitador ?? false });
    // Los datos son de otra cuenta.
    if (guardado && guardado.usuarioId !== identidad.usuarioId) return set({ estado: 'otra-cuenta' });
    // Falta guardar el código de recuperación.
    if (identidad.codigo) return set({ estado: 'codigo-nuevo', codigo: identidad.codigo });
    // Primera vez en este dispositivo.
    if (!guardado) {
      // Con datos apuntados hay que preguntar qué hacer.
      if (hayDatosLocales(datosSincronizables())) {
        set({ estado: 'primera-vez' });
        return get().prepararPrimeraVez();
      }
      // Sin datos, dejamos apuntado de quién es el dispositivo.
      await guardarEstadoMotor({ usuarioId: identidad.usuarioId, cursor: 0, base: {}, enCurso: {}, ultimaSync: null });
    }
    // Dentro.
    set({ estado: 'dentro', vinculado: true });
  }

  // Tras autenticarse: conseguir (o crear) la llave de datos.
  async function trasAutenticar(usuario: { id: string; email?: string }, envoltura: CryptoKey, correo: string): Promise<void> {
    // Cliente.
    const cliente = obtenerCliente();
    // Llaves guardadas en el servidor.
    let llaves = await leerLlaves<Envoltura, Envoltura>(cliente);
    // Identidad que se va a guardar.
    const identidad: Identidad = { usuarioId: usuario.id, correo: usuario.email ?? correo, llave: '' };
    // Cuenta recién estrenada: creamos la llave de datos y el código.
    if (!llaves) {
      const llave = await crearLlaveDatos();
      const codigo = crearCodigoRecuperacion();
      const creadas = await crearLlaves<Envoltura, Envoltura>(cliente, {
        envolturaContrasena: await envolverConContrasena(envoltura, llave, usuario.id), // Con la contraseña.
        envolturaRecuperacion: await envolverConRecuperacion(codigo, llave, usuario.id), // Con el código.
      });
      // Si las hemos creado nosotros, ya está.
      if (creadas.creadas) {
        identidad.llave = await exportarLlaveDatos(llave);
        identidad.codigo = codigo;
      } else llaves = creadas.llaves; // Otro dispositivo se adelantó: usamos las suyas.
    }
    // Abrimos la llave existente con la contraseña.
    if (llaves) {
      try {
        identidad.llave = await exportarLlaveDatos(await desenvolverConContrasena(envoltura, llaves.envolturaContrasena, usuario.id));
      } catch {
        // La contraseña se cambió sin volver a cerrar la llave: hace falta el código.
        set({ estado: 'recuperando', correo: identidad.correo, error: null });
        return;
      }
    }
    // Guardamos quién está dentro.
    await guardarIdentidad(identidad);
    // Y seguimos.
    await continuar(identidad);
  }

  // Enlace de recuperación: abrimos esa sesión y pedimos el código.
  async function abrirRecuperacion(enlace: URLSearchParams): Promise<void> {
    // Sesión con los tokens del correo.
    const { data, error } = await obtenerCliente().auth.setSession({ access_token: enlace.get('access_token') ?? '', refresh_token: enlace.get('refresh_token') ?? '' });
    // Ya no valen.
    if (error || !data.user) return set({ estado: 'fuera', error: t('El enlace ha caducado. Pide otro.') });
    // A escribir el código.
    set({ estado: 'recuperando', correo: data.user.email ?? null, error: null });
  }

  // Lo que se enseña en la entrada tras el enlace de un correo.
  function avisosDeEnlace(enlace: URLSearchParams | null): Pick<EstadoSesion, 'aviso' | 'error'> {
    // Confirmación o problema.
    return { aviso: enlace?.get('type') === 'signup' ? t('Correo confirmado, ya puedes entrar.') : null, error: enlace?.get('error_description') ?? null };
  }

  // Enlace de un correo abierto con la app ya abierta.
  async function atenderEnlaceAbierto(): Promise<void> {
    // Al arrancar lo recoge «iniciar».
    if (get().estado === 'cargando') return;
    // Se toma siempre (así los tokens no se quedan en memoria)...
    const enlace = tomarEnlaceDeCorreo();
    // ...pero con sesión se ignora.
    if (!enlace || get().estado !== 'fuera') return;
    // Confirmación o error: basta con avisar.
    if (enlace.get('type') !== 'recovery') return set(avisosDeEnlace(enlace));
    // Recuperación (si falla, se explica).
    await abrirRecuperacion(enlace).catch((error: unknown) => set({ error: mensajeDeError(error) }));
  }

  // Devolvemos el estado y las acciones.
  return {
    ...INICIAL,
    // El enlace se lee ya, al cargar la app: antes de que la navegación toque la dirección.
    invitacion: leerInvitacionDeDireccion(),

    // Al abrir la app (con los datos ya cargados).
    iniciar: async () => {
      // Cualquier problema deja la pantalla de entrada con el motivo.
      try {
        // Cliente.
        const cliente = obtenerCliente();
        // Escuchamos si Supabase cierra la sesión por su cuenta.
        if (!escuchando) {
          escuchando = true;
          cliente.auth.onAuthStateChange((evento) => {
            // Fuera del aviso, para no bloquear a la librería.
            if (evento === 'SIGNED_OUT') setTimeout(() => void sesionPerdida(), 0);
          });
          // Un enlace (de invitación o de un correo) abierto con la app ya abierta solo cambia el fragmento.
          if (typeof window !== 'undefined') {
            window.addEventListener?.('hashchange', () => {
              // Se lee y se limpia siempre...
              const codigo = leerInvitacionDeDireccion();
              // ...pero con sesión se ignora.
              if (codigo && ['fuera', 'cargando'].includes(get().estado)) set({ invitacion: codigo });
              // Y el de un correo.
              void atenderEnlaceAbierto();
            });
          }
        }
        // ¿Venimos de un enlace de invitación?
        const invitacion = leerInvitacionDeDireccion() ?? get().invitacion;
        set({ invitacion });
        // ¿Venimos del enlace de un correo?
        const enlace = tomarEnlaceDeCorreo();
        // Enlace de recuperación.
        if (enlace?.get('type') === 'recovery') return await abrirRecuperacion(enlace);
        // Quién estaba dentro.
        const identidad = await leerIdentidad();
        // Nadie.
        if (!identidad) {
          return set({
            estado: 'fuera',
            vinculado: (await leerEstadoMotor()) !== null,
            ...avisosDeEnlace(enlace),
          });
        }
        // Seguimos donde estábamos (también sin internet).
        await continuar(identidad);
        // Y comprobamos la sesión en segundo plano.
        void get().comprobarSesion();
      } catch {
        set({ estado: 'fuera', error: t('No se ha podido abrir la sesión guardada. Vuelve a entrar.') });
      }
    },

    // Arranca la sincronización (la raíz la para al bloquear o salir).
    conectar: async () => {
      // Identidad guardada.
      const identidad = await leerIdentidad();
      // Sin ella o fuera, nada.
      if (!identidad || get().estado !== 'dentro') return;
      // Arrancamos.
      await iniciarSync({
        usuarioId: identidad.usuarioId,
        llave: identidad.llave,
        alProblemaDeSesion: () => void get().comprobarSesion(),
        alPrimeraSync: () => useAlmacen.getState().aplicarIntereses(hoyTexto()), // Con los datos ya al día.
      });
    },

    // Pregunta al servidor si la sesión sigue valiendo (sin internet no se hace nada).
    comprobarSesion: async () => {
      try {
        const cliente = obtenerCliente();
        // Sesión guardada (puede intentar renovarla).
        const { data, error } = await cliente.auth.getSession();
        // No se ha podido renovar por falta de red: seguimos.
        if (error) return;
        // Ya no hay sesión.
        if (!data.session) return sesionPerdida();
        // El servidor la da por cerrada.
        const usuario = await cliente.auth.getUser();
        const estado = usuario.error?.status;
        if (estado === 401 || estado === 403 || usuario.error?.name === 'AuthSessionMissingError') await sesionPerdida();
      } catch {
        // Sin conexión u otro problema: se volverá a comprobar.
      }
    },

    // Crea la cuenta.
    crearCuenta: async (correo, contrasena, invitacion) => {
      const limpio = correoDeCuenta(correo);
      // Contraseña suficientemente buena.
      const problema = problemaContrasenaSync(contrasena, correoVisible(limpio));
      if (problema) return problema;
      try {
        // Derivamos las claves (la contraseña no sale de aquí).
        const { acceso, envoltura } = await derivarDeContrasena(limpio, contrasena);
        // Alta.
        const { data, error } = await obtenerCliente().auth.signUp({
          email: limpio, // Correo.
          password: acceso, // La clave derivada.
          options: { emailRedirectTo: direccionApp(), data: { invitacion: normalizarInvitacion(invitacion) ?? invitacion.trim() } }, // La invitación la comprueba la base de datos.
        });
        if (error) {
          const mensaje = mensajeDeAlta(error);
          // Una invitación que no vale se olvida: así sale el campo para escribir otra.
          if (mensaje === textoInvitacionNoVale()) set({ invitacion: null });
          return mensaje;
        }
        // La invitación ya está gastada.
        set({ invitacion: null });
        // Hace falta confirmar el correo.
        if (!data.session || !data.user) {
          set({ aviso: t('Te hemos enviado un correo para confirmar la cuenta. Después, entra aquí.'), error: null });
          return null;
        }
        // Dentro.
        await trasAutenticar(data.user, envoltura, limpio);
        return null;
      } catch (error) {
        return mensajeDeError(error);
      }
    },

    // Pregunta si esta cuenta puede invitar (sin conexión se queda lo último sabido).
    comprobarInvitador: async () => {
      try {
        const invitador = await soyInvitador();
        // Si mientras tanto se ha salido, no se guarda nada.
        const identidad = await leerIdentidad();
        if (!identidad || get().estado !== 'dentro') return;
        set({ invitador });
        // Lo apuntamos, para saberlo al abrir sin internet.
        if (identidad.invitador !== invitador) await guardarIdentidad({ ...identidad, invitador });
      } catch {
        // Sin conexión u otro problema: se volverá a preguntar.
      }
    },

    // Entra con correo y contraseña.
    entrar: async (correo, contrasena) => {
      const limpio = correoDeCuenta(correo);
      try {
        const { acceso, envoltura } = await derivarDeContrasena(limpio, contrasena);
        const { data, error } = await obtenerCliente().auth.signInWithPassword({ email: limpio, password: acceso });
        if (error || !data.user) return mensajeDeError(error);
        await trasAutenticar(data.user, envoltura, limpio);
        return null;
      } catch (error) {
        return mensajeDeError(error);
      }
    },

    // Pide el correo de recuperación.
    pedirRecuperacion: async (correo) => {
      try {
        const { error } = await obtenerCliente().auth.resetPasswordForEmail(correoDeCuenta(correo), { redirectTo: direccionApp() });
        return error ? mensajeDeError(error) : null;
      } catch (error) {
        return mensajeDeError(error);
      }
    },

    // Con el código de recuperación, pone una contraseña nueva.
    recuperar: async (codigo, contrasenaNueva) => {
      try {
        const cliente = obtenerCliente();
        // Sesión abierta por el enlace (o por haber entrado).
        const { data } = await cliente.auth.getSession();
        const usuario = data.session?.user;
        if (!usuario?.email) return t('El enlace ha caducado. Pide otro.');
        // Código bien escrito.
        const limpio = limpiarCodigoRecuperacion(codigo);
        if (!limpio) return t('El código de recuperación no es válido.');
        // Contraseña suficientemente buena.
        const problema = problemaContrasenaSync(contrasenaNueva, correoVisible(usuario.email));
        if (problema) return problema;
        // Llave de datos, abierta con el código (antes de cambiar nada).
        const llaves = await leerLlaves<Envoltura, Envoltura>(cliente);
        let llave: CryptoKey | null = null;
        if (llaves) {
          try {
            llave = await desenvolverConRecuperacion(limpio, llaves.envolturaRecuperacion, usuario.id);
          } catch {
            return t('El código de recuperación no es correcto.');
          }
        }
        // Contraseña nueva en el servidor.
        const { acceso, envoltura } = await derivarDeContrasena(usuario.email, contrasenaNueva);
        const cambio = await cliente.auth.updateUser({ password: acceso });
        if (cambio.error && cambio.error.code !== 'same_password') return mensajeDeError(cambio.error);
        // Sin llaves todavía: se crean como la primera vez.
        if (!llave) {
          await trasAutenticar(usuario, envoltura, usuario.email);
          return null;
        }
        // Volvemos a cerrar la llave con la contraseña nueva.
        await cambiarEnvolturaContrasena(cliente, usuario.id, await envolverConContrasena(envoltura, llave, usuario.id));
        const identidad: Identidad = { usuarioId: usuario.id, correo: usuario.email, llave: await exportarLlaveDatos(llave) };
        await guardarIdentidad(identidad);
        await continuar(identidad);
        return null;
      } catch (error) {
        return mensajeDeError(error);
      }
    },

    // «Lo he guardado».
    confirmarCodigoGuardado: async () => {
      const identidad = await leerIdentidad();
      if (!identidad) return;
      // La guardamos ya sin el código.
      const sinCodigo: Identidad = { ...identidad };
      delete sinCodigo.codigo;
      await guardarIdentidad(sinCodigo);
      await continuar(sinCodigo);
    },

    // Guarda la copia previa y compara con la nube.
    prepararPrimeraVez: async () => {
      set({ ocupado: true, error: null, resumen: null });
      try {
        const identidad = await leerIdentidad();
        if (!identidad) return;
        // Copia antes de tocar nada.
        await guardarCopiaPrevia();
        // Lo de la nube.
        const nube = await descargarNube(identidad);
        const { resumen } = compararConNube(datosSincronizables(), nube.datos, { dispositivo: nombreDeEste() });
        set({ resumen, nubeVacia: Object.keys(nube.base).length === 0 });
      } catch (error) {
        set({ error: mensajeDeError(error) });
      } finally {
        set({ ocupado: false });
      }
    },

    // Aplica lo elegido.
    elegirPrimeraVez: async (opcion) => {
      // Sin dos a la vez.
      if (get().ocupado) return;
      set({ ocupado: true, error: null });
      try {
        const identidad = await leerIdentidad();
        if (!identidad) return;
        // Volvemos a bajar (puede haber cambiado mientras se decidía).
        const nube = await descargarNube(identidad);
        const datos = opcion === 'unir' ? compararConNube(datosSincronizables(), nube.datos, { dispositivo: nombreDeEste() }).unidos : nube.datos;
        // Primero los datos, escritos...
        useAlmacen.getState().aplicarSincronizados(datos);
        await vaciarPendientes();
        // ...y después lo que sabemos de la nube (así lo que falte se sube como cambio de aquí).
        await guardarEstadoMotor({ usuarioId: identidad.usuarioId, cursor: nube.cursor, base: nube.base, enCurso: {}, ultimaSync: null });
        set({ estado: 'dentro', vinculado: true, resumen: null });
      } catch (error) {
        set({ error: mensajeDeError(error) });
      } finally {
        set({ ocupado: false });
      }
    },

    // Vuelve a la entrada sin tocar los datos de este dispositivo.
    volverAEntrar: async () => {
      saliendo = true;
      try {
        detenerSync();
        await cerrarSesionSupabase();
        await olvidarSecreto(CLAVES.llaveSync);
        set({ ...INICIAL, estado: 'fuera', vinculado: (await leerEstadoMotor()) !== null });
      } finally {
        saliendo = false;
      }
    },

    // Otra cuenta: borra lo de este dispositivo y sigue con la nueva.
    borrarDatosYContinuar: async () => {
      const identidad = await leerIdentidad();
      if (!identidad) return;
      detenerSync();
      await borrarDatosLocales();
      await continuar(identidad);
    },

    // Cierra la sesión y borra los datos de este dispositivo.
    salir: async ({ perderPendientes }) => {
      // Sin permiso para perderlos, primero miramos si queda algo por subir.
      if (!perderPendientes) {
        const pendientes = await contarPendientes();
        if (pendientes !== 0) return { hecho: false, pendientes };
      }
      saliendo = true;
      try {
        // Primero se para el motor: así el vaciado no se sube como un borrado.
        detenerSync();
        await borrarDatosLocales();
        await cerrarSesionSupabase();
        await olvidarSecreto(CLAVES.llaveSync);
        set({ ...INICIAL, estado: 'fuera' });
      } finally {
        saliendo = false;
      }
      return { hecho: true, pendientes: 0 };
    },
  };
});
