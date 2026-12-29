// =============================================================================
// SINCRONIZACIÓN · EL MOTOR
// -----------------------------------------------------------------------------
// Hace el ciclo del contrato: bajar, fusionar, guardar y subir. No sabe nada de
// React ni de Supabase: recibe el servidor, el cifrador y el dispositivo.
//
// Para aguantar apagones se apunta, antes de escribir los datos de la app, qué
// se va a escribir (un "diario" dentro de estado.enCurso, con claves que
// empiezan por "fusion:" y "hecho:"). Si la app se cierra entre guardar los
// datos y guardar la base, el diario permite terminar el paso sin repetir la
// fusión (que, por ejemplo, volvería a sumar una aportación).
// =============================================================================

// Fusión de tres vías.
import { fusionar } from './fusion';
// Conversiones y comparaciones.
import { aDatos, aRegistros, calcularPendientes, cambiosSinSubir, canonico, claveDe, iguales, normalizar, type Pendiente, type RegistroLocal } from './registros';
// Tipos.
import {
  ErrorSinConexion,
  ErrorSync,
  type CambioServidor,
  type Cifrador,
  type Clave,
  type Conflicto,
  type Datos,
  type DatosSincronizables,
  type Dispositivo,
  type EstadoMotor,
  type EstadoVisible,
  type Registro,
  type RegistroBase,
  type RegistroEnCurso,
  type Servidor,
} from './tipos';

// Filas por página al bajar.
export const PAGINA_BAJADA = 500;
// Cambios por lote al subir.
export const LOTE_SUBIDA = 200;
// Vueltas máximas de un ciclo cuando el servidor rechaza cambios.
export const MAXIMO_VUELTAS = 6;
// Borrados a partir de los cuales puede saltar el freno.
export const FRENO_MINIMO = 10;
// Proporción de lo vivo a partir de la cual salta el freno.
export const FRENO_PROPORCION = 0.3;
// Prefijo del diario: lo que había en el servidor.
const DIARIO_REMOTO = 'fusion:';
// Prefijo del diario: lo que se iba a escribir aquí.
const DIARIO_HECHO = 'hecho:';
// Prefijo del diario: lo que había aquí antes de escribir.
const DIARIO_ANTES = 'antes:';

// Lo que recibe el motor.
export interface DependenciasMotor {
  servidor: Servidor; // Supabase (o uno en memoria).
  cifrador: Cifrador; // Cifrado de los registros.
  dispositivo: Dispositivo; // Datos y estado de este dispositivo.
  usuarioId: string; // Usuario con la sesión abierta.
  alCambiar?: (estado: EstadoVisible) => void; // Aviso de cambios de estado.
  lote?: number; // Cambios por subida (las pruebas lo reducen).
  pagina?: number; // Filas por página de bajada (las pruebas lo reducen).
}

// Lo que se puede hacer con el motor.
export interface MotorSync {
  sincronizar(): Promise<void>; // Hace un ciclo (nunca falla: el problema queda en el estado).
  revisarPendientes(): void; // Recuenta los cambios sin subir.
  confirmarBorrado(): void; // Acepta el borrado masivo y sincroniza.
  recuperarDeLaNube(): Promise<void>; // Deshace el borrado masivo y sincroniza.
  detener(): void; // No vuelve a escribir nada.
  estado(): EstadoVisible; // Estado para las pantallas.
  resolverConflicto(id: string, eleccion: 'aplicada' | 'descartada'): void; // Resuelve un conflicto.
}

// Señal interna para abandonar un ciclo tras detener().
class Detenido extends Error {}

// Orden de subida: primero lo que otros usan y al final sus borrados.
function fase(p: Pendiente): number {
  // Los conflictos nuevos van lo primero: así el aviso nunca llega después del cambio.
  if (p.tipo === 'conflicto') return p.datos ? 0 : 7;
  // ¿Lo usan otros registros?
  const nivel = p.tipo === 'cuenta' || p.tipo === 'categoria' ? 0 : p.tipo === 'recurrente' ? 1 : 2;
  // Altas y cambios de menor a mayor; borrados al revés y después.
  return p.datos ? 1 + nivel : 6 - nivel;
}

// Copia independiente de un estado (lo que se guarda no cambia después).
function copiar<T>(valor: T): T {
  // Ida y vuelta por JSON.
  return JSON.parse(JSON.stringify(valor)) as T;
}

// Crea el motor de sincronización.
export function crearMotor({ servidor, cifrador, dispositivo, usuarioId, alCambiar, lote: porLote = LOTE_SUBIDA, pagina = PAGINA_BAJADA }: DependenciasMotor): MotorSync {
  // Estado guardado del motor (null = aún no leído).
  let estado: EstadoMotor | null = null;
  // Estado visible.
  let visible: EstadoVisible = { fase: 'parado', pendientes: 0, borrados: 0, motivo: null, ultimaSync: null };
  // ¿Detenido?
  let detenido = false;
  // Ciclo en marcha.
  let enMarcha: Promise<void> | null = null;
  // ¿Se ha pedido otro mientras tanto?
  let otra = false;
  // Claves cuyo borrado masivo ha confirmado el usuario.
  let confirmados = new Set<Clave>();

  // Cambia el estado visible y avisa.
  function publicar(cambios: Partial<EstadoVisible>): void {
    // Detenido: silencio.
    if (detenido) return;
    // Estado nuevo.
    const nuevo = { ...visible, ...cambios };
    // Sin cambios no avisamos.
    if (canonico(nuevo) === canonico(visible)) return;
    // Lo guardamos.
    visible = nuevo;
    // Avisamos.
    alCambiar?.(visible);
  }

  // Corta el ciclo si se ha detenido el motor.
  function comprobar(): void {
    // Señal de abandono.
    if (detenido) throw new Detenido();
  }

  // Hace una operación de almacenamiento; si falla, lo dice claro.
  async function almacenar<T>(operacion: () => Promise<T>): Promise<T> {
    // Antes de empezar.
    comprobar();
    // Intentamos.
    try {
      // Resultado.
      const resultado = await operacion();
      // Tras la espera.
      comprobar();
      // Devolvemos.
      return resultado;
    } catch (error) {
      // La señal de abandono pasa tal cual.
      if (error instanceof Detenido) throw error;
      // Cualquier otro fallo es de almacenamiento.
      throw new ErrorSync('almacenamiento', String(error));
    }
  }

  // Guarda el estado actual del motor.
  async function guardar(): Promise<void> {
    // Copia para que no cambie mientras se escribe.
    const copia = copiar(estado as EstadoMotor);
    // Escritura.
    await almacenar(() => dispositivo.guardarEstado(copia));
  }

  // Lee el estado guardado (una sola vez).
  async function cargar(): Promise<EstadoMotor> {
    // Ya leído.
    if (estado) return estado;
    // Lo leemos.
    const leido = await almacenar(() => dispositivo.leerEstado());
    // De otro usuario: no se toca nada.
    if (leido && leido.usuarioId !== usuarioId) throw new ErrorSync('sesion', 'los datos son de otro usuario');
    // Guardado o nuevo.
    estado = leido ? copiar(leido) : { usuarioId, cursor: 0, base: {}, enCurso: {}, ultimaSync: null };
    // Publicamos la última sincronización.
    publicar({ ultimaSync: estado.ultimaSync });
    // Devolvemos.
    return estado;
  }

  // Cambios sin subir de unos datos.
  function pendientesDe(datos: DatosSincronizables, base: Record<Clave, RegistroBase>): Pendiente[] {
    // La cuenta común, con el reloj del dispositivo.
    return cambiosSinSubir(datos, base, dispositivo.ahora());
  }

  // Termina un paso que se quedó a medias (ver cabecera).
  async function recuperarDiario(est: EstadoMotor): Promise<void> {
    // Claves apuntadas en el diario (registros del servidor y avisos de conflicto nuevos).
    const claves = Object.keys(est.enCurso).filter((k) => k.startsWith(DIARIO_HECHO)).map((k) => k.slice(DIARIO_HECHO.length));
    // Sin diario, nada.
    if (claves.length === 0) return;
    // Registros actuales.
    const actuales = aRegistros(dispositivo.leerDatos(), est.base, dispositivo.ahora());
    // ¿Iba a cambiar el contenido de esta clave?
    const cambiaba = (clave: Clave): boolean => !iguales(est.enCurso[DIARIO_HECHO + clave].datos, est.enCurso[DIARIO_ANTES + clave].datos);
    // ¿Coincide lo actual con esa parte del diario?
    const coincide = (clave: Clave, prefijo: string): boolean => iguales(actuales.get(clave)?.datos ?? null, est.enCurso[prefijo + clave].datos);
    // Los datos se escriben de una vez: si algo sigue como antes, no se llegaron a escribir.
    const sinEscribir = claves.some((c) => cambiaba(c) && coincide(c, DIARIO_ANTES));
    // Lo que ya es como iba a quedar se da por hecho (contiene lo del servidor); lo que sigue como
    // antes, no; y lo editado después (o lo que no cambiaba) se decide con la pista anterior.
    const escritas = claves.filter((c) => est.enCurso[DIARIO_REMOTO + c] && (cambiaba(c) ? coincide(c, DIARIO_HECHO) || (!coincide(c, DIARIO_ANTES) && !sinEscribir) : !sinEscribir));
    // Lo escrito tiene que estar en disco antes de guardar la base.
    await almacenar(() => dispositivo.guardarDatosYa());
    // Para esas claves, la base es lo que había en el servidor.
    for (const clave of escritas) {
      // Lo del servidor.
      const remoto = est.enCurso[DIARIO_REMOTO + clave];
      // Pasa a la base.
      est.base[clave] = remoto;
      // Su envío pendiente ya no importa.
      delete est.enCurso[clave];
    }
    // El diario se borra.
    for (const k of Object.keys(est.enCurso)) if ([DIARIO_HECHO, DIARIO_REMOTO, DIARIO_ANTES].some((p) => k.startsWith(p))) delete est.enCurso[k];
    // Guardamos.
    await guardar();
  }

  // Calcula cómo quedan los datos al juntar lo bajado (sin esperas).
  function juntar(est: EstadoMotor, datos: DatosSincronizables, bajados: Map<Clave, RegistroBase>) {
    // Momento actual.
    const ahora = dispositivo.ahora();
    // Registros de la app.
    const locales = aRegistros(datos, est.base, ahora);
    // Copia sobre la que escribimos.
    const juntos = new Map<Clave, RegistroLocal>(locales);
    // Conflictos detectados.
    const nuevos: Conflicto[] = [];
    // Claves con novedades del servidor.
    const aplicados: Clave[] = [];
    // Recorremos lo bajado.
    for (const [clave, remoto] of bajados) {
      // Lo conocido.
      let base: RegistroBase | undefined = est.base[clave];
      // Versión ya conocida (nuestro propio cambio que vuelve).
      if (base && remoto.version <= base.version) {
        // Si no coincide, el servidor no es el que conocíamos.
        if (remoto.version < base.version || !iguales(remoto.datos, base.datos)) throw new ErrorSync('nube-reiniciada', clave);
        // Nada nuevo.
        continue;
      }
      // Envío sin confirmar de esta clave.
      const enviado = est.enCurso[clave];
      // Envío dudoso para la fusión.
      let dudoso: Datos | null | undefined;
      // Si lo había:
      if (enviado && remoto.version >= enviado.version) {
        // ¿Es exactamente lo que mandamos? Entonces entró: es nuestra base.
        if (remoto.dispositivo === enviado.dispositivo && remoto.orden === enviado.orden && iguales(remoto.datos, enviado.datos)) base = enviado;
        // Hay versiones posteriores: no sabemos si el nuestro entró.
        else if (remoto.version > enviado.version) dudoso = enviado.datos;
      }
      // Lo de aquí.
      const local = locales.get(clave)?.datos ?? null;
      // Fusión.
      const { datos: fusionado, choque } = fusionar({ tipo: remoto.tipo, base: base?.datos, local, remoto: remoto.datos, enviado: dudoso });
      // Queda puesto (con el orden del servidor).
      juntos.set(clave, { tipo: remoto.tipo, id: remoto.id, orden: remoto.orden, datos: fusionado });
      // Apuntamos la clave.
      aplicados.push(clave);
      // Conflicto (nunca sobre un conflicto).
      if (choque && remoto.tipo !== 'conflicto') {
        // ¿Ganó el borrado de aquí?
        const borradoAqui = choque.clase === 'borrado' && local === null;
        // Versión que se queda fuera.
        const fuera = (borradoAqui ? remoto.datos : local) as Datos;
        // Quién la escribió.
        const quienFuera = borradoAqui ? remoto.dispositivo : dispositivo.nombre;
        // Quién gana.
        const quienGana = borradoAqui ? dispositivo.nombre : remoto.dispositivo;
        // Apuntamos el conflicto.
        nuevos.push({ id: dispositivo.crearId(), clase: choque.clase, tipo: remoto.tipo, registroId: remoto.id, campos: choque.campos, aplicada: { dispositivo: quienGana, datos: fusionado }, descartada: { dispositivo: quienFuera, datos: fuera }, fecha: ahora.toISOString() });
      }
    }
    // Sin novedades no se toca nada.
    if (aplicados.length === 0) return { datos, cambia: false, aplicados, nuevos };
    // Datos resultantes, con las referencias arregladas.
    const resultado = normalizar(aDatos(juntos, datos));
    // Huella de un conflicto, para no repetirlo.
    const huella = (c: Conflicto): string => canonico([c.tipo, c.registroId, c.clase, c.descartada.datos]);
    // Huellas existentes.
    const existentes = new Set(resultado.conflictos.map(huella));
    // Añadimos los nuevos.
    resultado.conflictos = [...resultado.conflictos, ...nuevos.filter((c) => !existentes.has(huella(c)))];
    // ¿Cambia algo en la app?
    return { datos: resultado, cambia: canonico(resultado) !== canonico(datos), aplicados, nuevos };
  }

  // Pasos 1 a 3: bajar, aplicar y guardar.
  async function bajar(est: EstadoMotor): Promise<void> {
    // Último número del servidor.
    const ultimo = await servidor.ultimo();
    // Tras la espera.
    comprobar();
    // El servidor va por detrás: no se sube nada.
    if (ultimo < est.cursor) throw new ErrorSync('nube-reiniciada');
    // Lo bajado, ya descifrado.
    const bajados = new Map<Clave, RegistroBase>();
    // Cursor de la bajada.
    let cursor = est.cursor;
    // Página a página.
    for (;;) {
      // Pedimos una página.
      const filas = await servidor.bajar(cursor, pagina);
      // Tras la espera.
      comprobar();
      // Por dónde iba antes de esta página.
      const anterior = cursor; // Para comparar al final.
      // Descifrado de cada fila.
      for (const fila of filas) {
        // Registro en claro.
        const registro: Registro = await cifrador.descifrar(fila);
        // Tras la espera.
        comprobar();
        // Guardamos (la última versión gana).
        bajados.set(claveDe(registro), { ...registro, version: fila.version });
        // Avanzamos.
        cursor = Math.max(cursor, fila.seq);
      }
      // Página incompleta: no hay más.
      if (filas.length < pagina) break;
      // Página llena que no avanza: pediríamos lo mismo para siempre.
      if (cursor === anterior) throw new ErrorSync('servidor', 'la bajada no avanza'); // Se corta con error.
    }
    // Aplicar. Si hay que apuntar el diario y los datos cambian mientras, se recalcula.
    let paso = juntar(est, dispositivo.leerDatos(), bajados);
    // Solo si va a cambiar la app.
    while (paso.cambia) {
      // Datos sobre los que se calculó.
      const previos = dispositivo.leerDatos();
      // Su texto, para saber si cambian.
      const antes = canonico(previos);
      // Cómo está ahora cada registro.
      const estaban = aRegistros(previos, est.base, dispositivo.ahora());
      // Cómo quedará cada registro.
      const quedan = aRegistros(paso.datos, est.base, dispositivo.ahora());
      // Fuera los apuntes de un cálculo anterior.
      for (const k of Object.keys(est.enCurso)) if ([DIARIO_HECHO, DIARIO_REMOTO, DIARIO_ANTES].some((p) => k.startsWith(p))) delete est.enCurso[k];
      // Escribimos el diario.
      for (const clave of paso.aplicados) {
        // Lo del servidor.
        const remoto = bajados.get(clave) as RegistroBase;
        // Contenido actual.
        est.enCurso[DIARIO_ANTES + clave] = { ...remoto, datos: estaban.get(clave)?.datos ?? null };
        // Base futura.
        est.enCurso[DIARIO_REMOTO + clave] = remoto;
        // Contenido futuro.
        est.enCurso[DIARIO_HECHO + clave] = { ...remoto, datos: quedan.get(clave)?.datos ?? null };
      }
      // Los avisos de conflicto nuevos también se apuntan: así se sabe si llegaron a escribirse.
      for (const conflicto of paso.nuevos) {
        // Su clave.
        const clave = claveDe({ tipo: 'conflicto', id: conflicto.id });
        // Antes no existía.
        const apunte: RegistroEnCurso = { tipo: 'conflicto', id: conflicto.id, orden: 0, dispositivo: dispositivo.nombre, datos: null, version: 0 };
        // Antes.
        est.enCurso[DIARIO_ANTES + clave] = apunte;
        // Después.
        est.enCurso[DIARIO_HECHO + clave] = { ...apunte, datos: quedan.get(clave)?.datos ?? null };
      }
      // A disco.
      await guardar();
      // ¿Siguen igual los datos? Si no, recalculamos.
      const ahora = dispositivo.leerDatos();
      // Sin cambios: escribimos ya (sin esperas entre leer y escribir).
      if (canonico(ahora) === antes) {
        // Escritura.
        dispositivo.escribirDatos(paso.datos);
        // Fin.
        break;
      }
      // Recalculamos con los datos nuevos.
      paso = juntar(est, ahora, bajados);
    }
    // Primero los datos...
    await almacenar(() => dispositivo.guardarDatosYa());
    // ...y después la base y el cursor.
    for (const [clave, registro] of bajados) if (!est.base[clave] || registro.version > est.base[clave].version) est.base[clave] = registro;
    // Cursor nuevo.
    est.cursor = cursor;
    // Lo no confirmado ya está resuelto, y el diario sobra.
    est.enCurso = {};
    // A disco.
    await guardar();
  }

  // Tras volver a bajar lo recién entendido: la versión anterior, al ver editar en otro sitio un
  // registro que no aplicaba, creía haberlo borrado y avisaba. Esos avisos de este dispositivo sobran.
  async function quitarAvisosFalsos(est: EstadoMotor): Promise<void> {
    // Solo justo después de actualizar.
    const nuevos = est.recienEntendidos;
    // Nada que revisar.
    if (!nuevos) return;
    // Datos actuales.
    const datos = dispositivo.leerDatos();
    // Fuera los «borrado» hechos «aquí» de algo que sigue vivo en el servidor.
    const conflictos = datos.conflictos.filter((c) => !(c.clase === 'borrado' && nuevos.includes(c.tipo) && c.aplicada.datos === null && c.aplicada.dispositivo === dispositivo.nombre && est.base[claveDe({ tipo: c.tipo, id: c.registroId })]?.datos));
    // Se escribe solo si hay alguno.
    if (conflictos.length < datos.conflictos.length) dispositivo.escribirDatos({ ...datos, conflictos });
    // A disco antes de darlo por hecho.
    await almacenar(() => dispositivo.guardarDatosYa());
    // Ya revisado.
    delete est.recienEntendidos;
    // A disco.
    await guardar();
  }

  // Deja las listas en el orden que fija el servidor.
  function ordenar(est: EstadoMotor): void {
    // Datos actuales.
    const datos = dispositivo.leerDatos();
    // Reconstruidos.
    const ordenados = aDatos(aRegistros(datos, est.base, dispositivo.ahora()), datos);
    // Solo se escribe si cambia algo.
    if (canonico(ordenados) !== canonico(datos)) dispositivo.escribirDatos(ordenados);
  }

  // Un ciclo completo.
  async function ciclo(): Promise<void> {
    // Estado guardado.
    const est = await cargar();
    // Termina lo que quedó a medias.
    await recuperarDiario(est);
    // Estamos trabajando.
    publicar({ fase: 'sincronizando', motivo: null });
    // Vueltas.
    for (let vuelta = 0; vuelta < MAXIMO_VUELTAS; vuelta++) {
      // Bajar y aplicar.
      await bajar(est);
      // Recién actualizada: se limpian los avisos que sobren.
      await quitarAvisosFalsos(est);
      // Foto de los datos...
      const foto = dispositivo.leerDatos();
      // ...que se asegura en disco antes de subir nada.
      await almacenar(() => dispositivo.guardarDatosYa());
      // Cambios sin subir.
      const pendientes = pendientesDe(foto, est.base).sort((a, b) => fase(a) - fase(b));
      // Si no hay, hemos terminado.
      if (pendientes.length === 0) {
        // ¿Se ha cambiado algo mientras tanto?
        const restan = pendientesDe(dispositivo.leerDatos(), est.base).length;
        // Sí: otra vuelta.
        if (restan > 0) continue;
        // Todas las listas en el orden común (algo recuperado vuelve a su sitio).
        ordenar(est);
        // A disco.
        await almacenar(() => dispositivo.guardarDatosYa());
        // Fecha de la sincronización.
        est.ultimaSync = dispositivo.ahora().toISOString();
        // A disco.
        await guardar();
        // La confirmación de borrado ya se ha usado.
        confirmados = new Set();
        // Todo al día.
        publicar({ fase: 'sincronizado', pendientes: 0, borrados: 0, ultimaSync: est.ultimaSync });
        // Fin.
        return;
      }
      // Freno de borrado masivo (los conflictos no cuentan).
      const borrados = pendientes.filter((p) => p.datos === null && p.tipo !== 'conflicto');
      // Vivos conocidos.
      const vivos = Object.values(est.base).filter((r) => r.datos !== null && r.tipo !== 'conflicto').length;
      // ¿Salta?
      if (borrados.length >= FRENO_MINIMO && borrados.length >= vivos * FRENO_PROPORCION && !borrados.every((p) => confirmados.has(p.clave))) {
        // Se pregunta y no se sube nada.
        // Cuántos de cada tipo, para decirlo con palabras normales.
        const borradosPorTipo: EstadoVisible['borradosPorTipo'] = {};
        // Uno más en su tipo por cada borrado.
        for (const { tipo } of borrados) borradosPorTipo[tipo] = (borradosPorTipo[tipo] ?? 0) + 1;
        // Lo publicamos.
        publicar({ fase: 'confirmar-borrado', pendientes: pendientes.length, borrados: borrados.length, borradosPorTipo });
        // Fin.
        return;
      }
      // Publicamos cuántos hay.
      publicar({ pendientes: pendientes.length, borrados: 0 });
      // Subida por lotes.
      for (let i = 0; i < pendientes.length; i += porLote) {
        // Lote.
        const lote = pendientes.slice(i, i + porLote);
        // Envíos por id opaco.
        const envios = new Map<string, { clave: Clave; registro: RegistroEnCurso }>();
        // Lo que viaja.
        const cambios: CambioServidor[] = [];
        // Ciframos cada cambio.
        for (const { clave, version, tipo, id, orden, datos } of lote) {
          // Registro completo.
          const registro: Registro = { tipo, id, orden, datos, dispositivo: dispositivo.nombre };
          // Id opaco.
          const opaco = await cifrador.idOpaco(clave);
          // Cifrado.
          const cifrado = await cifrador.cifrar(registro, opaco, version);
          // Tras la espera.
          comprobar();
          // Apuntamos.
          envios.set(opaco, { clave, registro: { ...registro, version } });
          // Cambio.
          cambios.push({ id: opaco, version, cifrado });
          // En curso antes de enviar.
          est.enCurso[clave] = { ...registro, version };
        }
        // A disco antes de enviar.
        await guardar();
        // Envío.
        const respuesta = await servidor.subir(cambios);
        // Tras la espera.
        comprobar();
        // Aceptados: pasan a la base.
        for (const aceptado of respuesta.aceptados) {
          // Nuestro envío.
          const envio = envios.get(aceptado.id);
          // No era nuestro (no debería pasar).
          if (!envio) continue;
          // A la base.
          est.base[envio.clave] = { ...envio.registro, version: aceptado.version };
          // Ya no está en curso.
          delete est.enCurso[envio.clave];
        }
        // Rechazados: ya sabemos que no entraron.
        for (const id of respuesta.rechazados) delete est.enCurso[envios.get(id)?.clave ?? ''];
        // A disco.
        await guardar();
        // Con rechazos hay que bajar antes de seguir.
        if (respuesta.rechazados.length > 0) break;
      }
    }
    // Demasiadas vueltas: queda pendiente para el siguiente ciclo.
    publicar({ fase: 'pendiente', pendientes: pendientesDe(dispositivo.leerDatos(), est.base).length });
  }

  // Un ciclo que convierte los fallos en estado.
  async function cicloSeguro(): Promise<void> {
    // Intentamos.
    try {
      // Ciclo.
      await ciclo();
    } catch (error) {
      // Detenido: nada.
      if (error instanceof Detenido || detenido) return;
      // Recuento (si se puede).
      contar();
      // Sin conexión.
      if (error instanceof ErrorSinConexion) publicar({ fase: 'sin-conexion', motivo: null });
      // Error con motivo (o del servidor).
      else publicar({ fase: 'error', motivo: error instanceof ErrorSync ? error.motivo : 'servidor' });
    }
  }

  // Recuenta los pendientes sin cambiar la fase.
  function contar(): void {
    // Sin estado leído o detenido: nada.
    if (!estado || detenido) return;
    // Protegido: leer los datos podría fallar.
    try {
      // Recuento.
      publicar({ pendientes: pendientesDe(dispositivo.leerDatos(), estado.base).length });
    } catch {
      // Se contará más tarde.
    }
  }

  // Pide un ciclo (nunca dos a la vez; si ya hay uno, se encadena otro).
  function sincronizar(): Promise<void> {
    // Detenido: nada.
    if (detenido) return Promise.resolve();
    // Ya hay uno: apuntamos que hace falta otro.
    if (enMarcha) {
      // Otro más al terminar.
      otra = true;
      // La misma promesa cubre los dos.
      return enMarcha;
    }
    // Arrancamos.
    enMarcha = (async () => {
      // Repetimos mientras se pida.
      do {
        // Consumimos la petición.
        otra = false;
        // Ciclo.
        await cicloSeguro();
      } while (otra && !detenido);
      // Libre.
      enMarcha = null;
    })();
    // Devolvemos.
    return enMarcha;
  }

  // Escribe unos registros en los datos de la app.
  function escribirRegistros(cambiar: (registros: Map<Clave, RegistroLocal>, datos: DatosSincronizables) => void): void {
    // Datos actuales.
    const datos = dispositivo.leerDatos();
    // Como registros.
    const registros = aRegistros(datos, estado?.base ?? {}, dispositivo.ahora());
    // Cambios.
    cambiar(registros, datos);
    // Escribimos.
    dispositivo.escribirDatos(normalizar(aDatos(registros, datos)));
  }

  // Recuento público: actualiza también la fase.
  function revisarPendientes(): void {
    // Recuento.
    contar();
    // De al día a pendiente.
    if (visible.fase === 'sincronizado' && visible.pendientes > 0) publicar({ fase: 'pendiente' });
    // Y al revés.
    else if (visible.fase === 'pendiente' && visible.pendientes === 0) publicar({ fase: 'sincronizado' });
  }

  // Operaciones.
  return {
    // Ciclo.
    sincronizar,
    // Recuento.
    revisarPendientes,
    // Aceptar el borrado masivo.
    confirmarBorrado() {
      // Sin estado o detenido: nada.
      if (!estado || detenido) return;
      // Confirmamos exactamente lo que está borrado ahora.
      confirmados = new Set(pendientesDe(dispositivo.leerDatos(), estado.base).filter((p) => p.datos === null).map((p) => p.clave));
      // Sincronizamos.
      void sincronizar();
    },
    // Deshacer el borrado masivo.
    async recuperarDeLaNube() {
      // Sin estado o detenido: nada.
      if (!estado || detenido) return;
      // Base conocida.
      const base = estado.base;
      // Lo borrado aquí.
      const borrados = new Set(pendientesDe(dispositivo.leerDatos(), base).filter((p) => p.datos === null).map((p) => p.clave));
      // Ids recuperados.
      const recuperados = new Set([...borrados].map((c) => base[c].id));
      // Reescribimos.
      escribirRegistros((registros) => {
        // Vuelven los borrados.
        for (const clave of borrados) registros.set(clave, base[clave]);
        // Deshacemos los efectos en cadena.
        for (const [clave, registro] of registros) {
          // Lo conocido.
          const conocido = base[clave]?.datos;
          // Nuevo o sin datos: nada.
          if (!conocido || !registro.datos) continue;
          // Copia a arreglar.
          const datos = { ...registro.datos };
          // Referencias a algo recuperado.
          for (const campo of ['cuentaId', 'recurrenteId', 'categoriaId']) if (recuperados.has(conocido[campo] as string)) datos[campo] = conocido[campo];
          // Un ajuste que volvió a fábrica recupera su valor.
          const fabrica = registro.tipo === 'ajuste' && calcularPendientes(new Map([[clave, registro]]), {}).length === 0;
          // Guardamos.
          registros.set(clave, { ...registro, datos: fabrica ? conocido : datos });
        }
      });
      // Sincronizamos.
      await sincronizar();
    },
    // Detener.
    detener() {
      // Marca.
      detenido = true;
    },
    // Estado visible.
    estado: () => visible,
    // Resolver un conflicto.
    resolverConflicto(id, eleccion) {
      // Detenido: nada.
      if (detenido) return;
      // Reescribimos.
      escribirRegistros((registros) => {
        // Clave del conflicto.
        const claveConflicto = claveDe({ tipo: 'conflicto', id });
        // El conflicto.
        const conflicto = registros.get(claveConflicto)?.datos as unknown as Conflicto | undefined;
        // Ya resuelto en otro sitio.
        if (!conflicto) return;
        // Se borra.
        registros.delete(claveConflicto);
        // Con lo que ya está puesto no hay nada más que hacer.
        if (eleccion === 'aplicada') return;
        // Registro afectado.
        const clave = claveDe({ tipo: conflicto.tipo, id: conflicto.registroId });
        // Cómo está ahora.
        const actual = registros.get(clave);
        // Lo que se recupera.
        const fuera = conflicto.descartada.datos;
        // Datos finales: entero si está borrado; si no, solo los campos en disputa.
        const datos: Datos = actual?.datos && conflicto.clase === 'edicion' ? { ...actual.datos } : { ...fuera };
        // Campos en disputa.
        if (actual?.datos) for (const campo of conflicto.campos) {
          // Sin valor: se quita.
          if (fuera[campo] === undefined) delete datos[campo];
          // Con valor: se pone.
          else datos[campo] = fuera[campo];
        }
        // Una transferencia no puede quedar de una cuenta a ella misma: entonces, las dos de la otra versión.
        if (conflicto.tipo === 'transferencia' && datos.desdeId && datos.desdeId === datos.hastaId) Object.assign(datos, { desdeId: fuera.desdeId, hastaId: fuera.hastaId });
        // Posición: la de la lápida si la hay; si no, al final.
        const orden = actual?.orden ?? estado?.base[clave]?.orden ?? dispositivo.ahora().getTime() * 1000;
        // Queda puesto.
        registros.set(clave, { tipo: conflicto.tipo, id: conflicto.registroId, orden, datos });
      });
      // Recuento.
      revisarPendientes();
    },
  };
}
