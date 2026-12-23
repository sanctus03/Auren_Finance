// =============================================================================
// SINCRONIZACIÓN · LAS FOTOS DE LOS TICKETS
// -----------------------------------------------------------------------------
// Los movimientos solo llevan los ids de sus fotos. Este módulo lleva las fotos,
// cifradas con la llave de datos del usuario (la misma en todos sus
// dispositivos, no la de la bóveda de este), al cubo privado de Supabase:
//   - Sube las que usa algún movimiento (o guarda un conflicto pendiente) y aún
//     no consta que estén subidas.
//   - Baja en segundo plano, de una en una, las que usa algún movimiento y
//     faltan aquí. Si todavía no está en la nube, se intenta en el ciclo siguiente.
//   - Borra de la nube SOLO las que este dispositivo ha visto dejar de usarse,
//     y solo cuando ese cambio ya está sincronizado. Nunca por "no me suena":
//     otro dispositivo puede haber subido la foto antes que su movimiento.
// Las fotos no cambian nunca: un id es siempre la misma imagen.
// =============================================================================

// Secretos cifrados de la bóveda.
import { CLAVES, leerSecreto, recordarSecreto, enCola } from '@/features/seguridad/boveda';
// Cifrado de bytes.
import { cifrarBytes, descifrarBytes } from '@/features/seguridad/cifrado';
// Fotos guardadas en este dispositivo.
import { borrarTickets, esFotoValida, esIdTicket, guardarTickets, idsDeConflictos, idsDeMovimientos, idsTicketsGuardados, leerTicket, type ResultadoDescarga } from '@/features/tickets/almacenTickets';

// Tipos y el error de "sin conexión".
import { ErrorSinConexion, type DatosSincronizables } from './tipos';

// Bytes del vector de inicio de AES-GCM (van delante del cifrado).
const LARGO_IV = 12;

// Lo que se necesita del cubo de fotos. La app usa Supabase; las pruebas, uno falso.
export interface NubeFotos {
  subir(idOpaco: string, bytes: Uint8Array): Promise<void>; // Sube (si ya estaba, vale).
  bajar(idOpaco: string): Promise<Uint8Array | null>; // Baja (null = no está).
  borrar(idsOpacos: string[]): Promise<void>; // Borra (las que no estén se ignoran).
}

// Lo que se recuerda de las fotos entre aperturas (cifrado en la bóveda).
export interface EstadoFotos {
  usuarioId: string; // De quién es esta lista.
  vistas: string[]; // Fotos que se han visto en uso.
  subidas: string[]; // Fotos que consta que están en la nube.
  retenidas: string[]; // Fotos que solo guarda un conflicto pendiente.
  porBorrar: string[]; // Fotos que han dejado de usarse y faltan por borrar de la nube.
}

// Lo que recibe la sincronización de fotos.
export interface DependenciasFotos {
  usuarioId: string; // Usuario con la sesión abierta.
  llave: CryptoKey; // Llave de datos del usuario.
  idOpaco(clave: string): Promise<string>; // El mismo HMAC que usan los registros.
  nube: NubeFotos; // Cubo de fotos.
  datos(): DatosSincronizables; // Datos actuales de la app.
  alDia(datos: DatosSincronizables): Promise<boolean>; // ¿Están esos datos ya en el servidor?
  alCambiar?: (sinSubir: number) => void; // Aviso de cuántas fotos faltan por subir.
}

// Lo que se puede hacer.
export interface SyncFotos {
  revisar(): Promise<void>; // Sube y borra lo que toque y deja bajando lo que falte.
  descargar(id: string): Promise<ResultadoDescarga>; // Baja una foto concreta.
  esperarBajadas(): Promise<void>; // Espera a que termine la bajada de fondo (pruebas).
  detener(): void; // No vuelve a escribir nada.
}

// Datos autenticados de una foto: así no se puede mover a otro usuario ni hacer pasar por otra.
const contexto = (usuarioId: string, idOpaco: string): string => `auren-sync-v1|foto|${usuarioId}|${idOpaco}`;

// Fotos que usan los movimientos y las que solo guarda un conflicto pendiente.
export function fotosEnUso(datos: Pick<DatosSincronizables, 'movimientos' | 'conflictos'>): { usadas: Set<string>; retenidas: Set<string> } {
  // Las de los movimientos (solo ids válidos).
  const usadas = new Set(idsDeMovimientos(datos.movimientos).filter(esIdTicket));
  // Las de los conflictos que no estén ya entre las anteriores.
  const retenidas = new Set(idsDeConflictos(datos.conflictos).filter((id) => esIdTicket(id) && !usadas.has(id)));
  // Los dos grupos.
  return { usadas, retenidas };
}

// Lista vacía para un usuario.
const estadoNuevo = (usuarioId: string): EstadoFotos => ({ usuarioId, vistas: [], subidas: [], retenidas: [], porBorrar: [] });

// Lee la lista guardada (una nueva si no hay, es de otro usuario o está dañada).
async function leerEstadoFotos(usuarioId: string): Promise<EstadoFotos> {
  // Texto descifrado.
  const texto = await leerSecreto(CLAVES.fotosSync);
  // Sin nada guardado.
  if (!texto) return estadoNuevo(usuarioId);
  // Intentamos leerlo.
  try {
    // Lo guardado.
    const leido = JSON.parse(texto) as EstadoFotos;
    // Solo si es de este usuario.
    return leido.usuarioId === usuarioId ? { ...estadoNuevo(usuarioId), ...leido } : estadoNuevo(usuarioId);
  } catch {
    // Dañado: se empieza de cero (como mucho se vuelve a subir algo que ya estaba).
    return estadoNuevo(usuarioId);
  }
}

// Fotos usadas que están en este dispositivo y no consta que estén en la nube (para «Cerrar sesión»).
export async function contarFotosSinSubir(usuarioId: string | null, datos: Pick<DatosSincronizables, 'movimientos' | 'conflictos'>): Promise<number> {
  // Lo que se usa.
  const { usadas, retenidas } = fotosEnUso(datos);
  // Sin fotos no hay nada que contar.
  if (usadas.size + retenidas.size === 0) return 0;
  // Espera a las escrituras en marcha.
  await enCola(async () => undefined);
  // Lo que consta subido.
  const subidas = new Set(usuarioId ? (await leerEstadoFotos(usuarioId)).subidas : []);
  // Lo que hay aquí.
  const locales = new Set(await idsTicketsGuardados());
  // Las que solo existen aquí.
  return [...usadas, ...retenidas].filter((id) => locales.has(id) && !subidas.has(id)).length;
}

// Crea la sincronización de fotos.
export function crearSyncFotos(deps: DependenciasFotos): SyncFotos {
  // Lista en memoria (se lee una vez).
  let cargando: Promise<EstadoFotos> | null = null;
  // ¿Detenido?
  let detenido = false;
  // Revisión en marcha.
  let revisando: Promise<void> | null = null;
  // ¿Se ha pedido otra mientras tanto?
  let otra = false;
  // Bajada de fondo en marcha.
  let bajando: Promise<void> | null = null;
  // Descargas en marcha por id (para no bajar dos veces la misma).
  const descargas = new Map<string, Promise<ResultadoDescarga>>();
  // Fotos que han llegado dañadas: no se vuelven a pedir solas.
  const rechazadas = new Set<string>();

  // La lista guardada.
  const cargar = (): Promise<EstadoFotos> => (cargando ??= leerEstadoFotos(deps.usuarioId));

  // Guarda la lista (nunca tras detener: se podría resucitar lo borrado al cerrar sesión).
  async function guardar(estado: EstadoFotos): Promise<void> {
    // Cifrada en la bóveda.
    if (!detenido) await recordarSecreto(CLAVES.fotosSync, JSON.stringify(estado));
  }

  // Avisa de cuántas fotos faltan por subir.
  async function avisar(): Promise<void> {
    // Sin nadie escuchando, nada.
    if (detenido || !deps.alCambiar) return;
    // Recuento.
    const sinSubir = await contarFotosSinSubir(deps.usuarioId, deps.datos());
    // Lo publicamos.
    if (!detenido) deps.alCambiar(sinSubir);
  }

  // Cifra una foto: vector (12 bytes) seguido del cifrado.
  async function cifrar(bytes: Uint8Array, idOpaco: string): Promise<Uint8Array> {
    // AES-GCM con los datos autenticados.
    const bloque = await cifrarBytes(deps.llave, bytes, contexto(deps.usuarioId, idOpaco));
    // Sitio para las dos partes.
    const junto = new Uint8Array(LARGO_IV + bloque.datos.length);
    // El vector delante.
    junto.set(bloque.iv, 0);
    // El cifrado detrás.
    junto.set(bloque.datos, LARGO_IV);
    // Listo para subir.
    return junto;
  }

  // Baja, descifra, comprueba y guarda una foto.
  async function bajarUna(id: string): Promise<ResultadoDescarga> {
    // Cualquier fallo se convierte en un resultado.
    try {
      // Lista.
      const estado = await cargar();
      // Nombre opaco.
      const opaco = await deps.idOpaco(`foto:${id}`);
      // La pedimos.
      const cifrada = await deps.nube.bajar(opaco);
      // Aún no está.
      if (!cifrada) return 'no-esta';
      // Foto en claro.
      let bytes: Uint8Array;
      // Descifrado (falla si se ha manipulado).
      try {
        // Las dos partes.
        bytes = await descifrarBytes(deps.llave, { iv: cifrada.slice(0, LARGO_IV), datos: cifrada.slice(LARGO_IV) }, contexto(deps.usuarioId, opaco));
      } catch {
        // No es nuestra foto.
        rechazadas.add(id);
        // No se guarda.
        return 'error';
      }
      // Tiene que ser una foto aceptable.
      if (!esFotoValida(bytes)) {
        // Se apunta como dañada.
        rechazadas.add(id);
        // No se guarda.
        return 'error';
      }
      // Lo que se usa ahora.
      const { usadas, retenidas } = fotosEnUso(deps.datos());
      // Detenido o ya no la quiere nadie: no se guarda.
      if (detenido || (!usadas.has(id) && !retenidas.has(id))) return 'error';
      // Guardada, cifrada con la llave de este dispositivo.
      await guardarTickets([{ id, bytes }]);
      // Consta que está en la nube.
      if (!estado.subidas.includes(id)) estado.subidas.push(id);
      // A disco.
      await guardar(estado);
      // Lista.
      return 'lista';
    } catch (error) {
      // Sin red u otro problema.
      return error instanceof ErrorSinConexion ? 'sin-conexion' : 'error';
    }
  }

  // Descarga compartida: dos peticiones de la misma foto usan la misma.
  function descargar(id: string): Promise<ResultadoDescarga> {
    // Detenido o id raro: nada.
    if (detenido || !esIdTicket(id)) return Promise.resolve('error');
    // ¿Ya se está bajando?
    let enCurso = descargas.get(id);
    // Si no, empezamos.
    if (!enCurso) {
      // Al terminar deja de estar en curso.
      enCurso = bajarUna(id).finally(() => descargas.delete(id));
      // La apuntamos.
      descargas.set(id, enCurso);
    }
    // La misma promesa para todos.
    return enCurso;
  }

  // Baja de una en una las fotos de movimientos que faltan aquí.
  async function bajarQueFaltan(): Promise<void> {
    // Lo que hay aquí.
    const locales = new Set(await idsTicketsGuardados());
    // Lo que usan los movimientos y falta.
    const faltan = [...fotosEnUso(deps.datos()).usadas].filter((id) => !locales.has(id) && !rechazadas.has(id));
    // Una detrás de otra.
    for (const id of faltan) {
      // Sin conexión no se insiste.
      if (detenido || (await descargar(id)) === 'sin-conexion') return;
    }
  }

  // Sube lo que falta y borra de la nube lo que se ha dejado de usar.
  async function pasada(): Promise<void> {
    // Lista.
    const estado = await cargar();
    // Datos de este momento.
    const datos = deps.datos();
    // ¿Ya están en el servidor tal cual?
    const alDia = await deps.alDia(datos);
    // Detenido mientras tanto.
    if (detenido) return;
    // Fotos en uso.
    const { usadas, retenidas } = fotosEnUso(datos);
    // Todas las que hay que conservar.
    const enUso = new Set([...usadas, ...retenidas]);
    // Retenidas en la revisión anterior.
    const antes = new Set(estado.retenidas);
    // Al pasar a un conflicto (o salir de él) otro dispositivo puede haberla borrado: se vuelve a subir.
    estado.subidas = estado.subidas.filter((id) => enUso.has(id) && antes.has(id) === retenidas.has(id));
    // Las que se vieron en uso y ya no lo están.
    const dejadas = estado.vistas.filter((id) => !enUso.has(id));
    // Pasan a "por borrar"; las que vuelven a usarse salen de ahí.
    estado.porBorrar = [...new Set([...estado.porBorrar, ...dejadas])].filter((id) => !enUso.has(id));
    // Lo visto ahora.
    estado.vistas = [...enUso];
    // Las retenidas de ahora.
    estado.retenidas = [...retenidas];
    // A disco antes de tocar la nube.
    await guardar(estado);
    // Lo que hay aquí.
    const locales = new Set(await idsTicketsGuardados());
    // Subidas.
    for (const id of enUso) {
      // Ya subida o no está aquí.
      if (detenido || estado.subidas.includes(id) || !locales.has(id)) continue;
      // Cada foto por separado: si una falla, las demás siguen.
      try {
        // Bytes en claro.
        const bytes = await leerTicket(id);
        // Ha desaparecido.
        if (!bytes) continue;
        // Nombre opaco.
        const opaco = await deps.idOpaco(`foto:${id}`);
        // Cifrada.
        const cifrada = await cifrar(bytes, opaco);
        // Detenido: no se sube.
        if (detenido) return;
        // Arriba.
        await deps.nube.subir(opaco, cifrada);
        // Consta subida.
        estado.subidas.push(id);
        // A disco.
        await guardar(estado);
      } catch (error) {
        // Sin red: se deja para el siguiente ciclo.
        if (error instanceof ErrorSinConexion) return;
      }
    }
    // Borrados: solo con el cambio ya sincronizado.
    if (!alDia || detenido || estado.porBorrar.length === 0) return;
    // Lo que se usa justo ahora (por si algo ha vuelto).
    const ahora = fotosEnUso(deps.datos());
    // Las que de verdad sobran.
    const sobran = estado.porBorrar.filter((id) => !ahora.usadas.has(id) && !ahora.retenidas.has(id));
    // Sus nombres opacos.
    const opacos = await Promise.all(sobran.map((id) => deps.idOpaco(`foto:${id}`)));
    // Intentamos borrar.
    try {
      // Fuera de la nube.
      if (opacos.length > 0 && !detenido) await deps.nube.borrar(opacos);
      // Hecho.
      estado.porBorrar = estado.porBorrar.filter((id) => !sobran.includes(id));
      // A disco.
      await guardar(estado);
      // Las que sigan aquí (retenidas hasta ahora) también se quitan del dispositivo.
      await borrarTickets(sobran);
    } catch {
      // Se reintentará en el siguiente ciclo.
    }
  }

  // Pide una revisión (nunca dos a la vez).
  function revisar(): Promise<void> {
    // Detenido: nada.
    if (detenido) return Promise.resolve();
    // Ya hay una: se encadena otra.
    if (revisando) {
      // Marcada.
      otra = true;
      // La misma promesa.
      return revisando;
    }
    // Arrancamos.
    revisando = (async () => {
      // Mientras se pida.
      do {
        // Consumimos la petición.
        otra = false;
        // Un fallo (app bloqueada, disco) no molesta: se reintenta en el siguiente ciclo.
        await pasada().catch(() => undefined);
        // Recuento para las pantallas.
        await avisar().catch(() => undefined);
      } while (otra && !detenido);
      // Libre.
      revisando = null;
      // Las que faltan se bajan sin hacer esperar a nadie.
      bajando ??= bajarQueFaltan()
        .catch(() => undefined)
        .finally(() => (bajando = null));
    })();
    // Devolvemos.
    return revisando;
  }

  // Operaciones.
  return {
    revisar, // Revisar.
    descargar, // Bajar una.
    esperarBajadas: async () => {
      // La bajada de fondo, si la hay.
      await bajando;
    },
    detener: () => {
      // Marca.
      detenido = true;
    },
  };
}
