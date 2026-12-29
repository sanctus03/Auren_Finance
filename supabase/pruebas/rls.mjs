// =============================================================================
// PRUEBAS DE SEGURIDAD DE LA BASE DE DATOS (RLS)
// -----------------------------------------------------------------------------
// Comprueba de verdad, con peticiones HTTP contra un Supabase en marcha, que:
//   - Sin sesión no se puede leer ni escribir nada.
//   - Un usuario no puede ver ni tocar nada de otro (filas, avisos y fotos).
//   - Nadie puede borrar registros ni saltarse versiones.
//   - Dos subidas a la vez no repiten ni se saltan números de cambio.
//   - Cada usuario tiene un tope de espacio (registros y fotos) que nadie puede tocar.
//   - Sin una invitación válida no se puede crear una cuenta, y cada una sirve
//     una sola vez.
//
// Uso (desde la carpeta de la app):
//   SUPABASE_URL=... SUPABASE_CLAVE_PUBLICA=... BD_LOCAL=postgres://... node supabase/pruebas/rls.mjs
// BD_LOCAL (con psql instalado) es la base de datos del Supabase local: en ella
// se crean las invitaciones de los usuarios de prueba.
// Con un proyecto que no sea local hay que dar además CORREO_A, CLAVE_A,
// CORREO_B y CLAVE_B de DOS USUARIOS DE PRUEBA: el script deja datos falsos que
// no se pueden borrar (nadie puede borrar registros). Si alguno de los dos ya
// tiene datos que no son de estas pruebas, se para sin tocar nada.
//
// Nunca escribe contraseñas, claves ni tokens en la pantalla.
// =============================================================================

// Números y textos al azar, y la huella SHA-256.
import { createHash, randomBytes } from 'node:crypto';
// Para ejecutar psql.
import { execFileSync } from 'node:child_process';
// Cliente oficial de Supabase (ya instalado en la app).
import { createClient } from '@supabase/supabase-js';

// Dirección del proyecto.
const URL_PROYECTO = process.env.SUPABASE_URL;
// Clave pública del proyecto.
const CLAVE_PUBLICA = process.env.SUPABASE_CLAVE_PUBLICA;
// Sin esos dos datos no se puede probar nada.
if (!URL_PROYECTO || !CLAVE_PUBLICA) {
  // Explicación.
  console.error('Faltan SUPABASE_URL y SUPABASE_CLAVE_PUBLICA.');
  // Fin con error.
  process.exit(1);
}
// ¿Es un Supabase de este ordenador? (solo entonces se crean usuarios nuevos).
const ES_LOCAL = ['127.0.0.1', 'localhost'].includes(new URL(URL_PROYECTO).hostname);

// Base de datos del Supabase local (para crear invitaciones). Nunca se usa con uno de internet.
const BASE_DATOS = ES_LOCAL ? process.env.BD_LOCAL : undefined;
// Ejecuta una consulta con psql y devuelve su salida.
const sql = (consulta) => execFileSync('psql', [BASE_DATOS, '-v', 'ON_ERROR_STOP=1', '-qtAc', consulta]).toString().trim();
// Texto entre comillas para SQL.
const literal = (texto) => `'${String(texto).replace(/'/g, "''")}'`;
// Alfabeto de los códigos (Crockford).
const ALFABETO = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
// Código de invitación al azar, con la misma forma que en la app.
const codigoNuevo = () => Array.from(randomBytes(20), (b) => ALFABETO[b & 31]).join('').match(/.{5}/g).join('-');
// Huella de un código, como la calcula la base de datos.
const huella = (codigo) => createHash('sha256').update(`auren-invitacion-v1|${codigo}`).digest('hex');
// Crea en la base de datos una invitación (como haría el dueño del proyecto) y devuelve su código.
function invitacionPorSql({ puedeInvitar = false, caduca = "now() + interval '1 day'" } = {}) {
  // Código nuevo.
  const codigo = codigoNuevo();
  // Se guarda solo su huella.
  sql(`insert into public.invitaciones (codigo_hash, puede_invitar, caduca_en) values (${literal(huella(codigo))}, ${puedeInvitar}, ${caduca})`);
  // El código.
  return codigo;
}
// Correo inventado.
const correoNuevo = (letra) => `rls-${letra}-${randomBytes(6).toString('hex')}@example.com`;
// Contraseña al azar.
const claveNueva = () => `P-${randomBytes(24).toString('base64url')}`;
// Intenta crear una cuenta con una invitación (o sin ella).
const alta = (cliente, correo, invitacion, clave = claveNueva()) => cliente.auth.signUp({ email: correo, password: clave, options: { data: invitacion === undefined ? {} : { invitacion } } });
// Línea de una comprobación que no se puede hacer aquí.
const omitir = (nombre, porque) => console.log(`– ${nombre} · OMITIDO: ${porque}`);

// Contadores del resumen.
let bien = 0;
// Comprobaciones fallidas.
let mal = 0;

// Apunta una comprobación y la enseña.
function comprobar(nombre, correcto, detalle = '') {
  // Contamos.
  if (correcto) bien++;
  else mal++;
  // Línea con ✓ o ✗ (el detalle solo si falla).
  console.log(`${correcto ? '✓' : '✗'} ${nombre}${!correcto && detalle ? ` · ${detalle}` : ''}`);
}

// Título de un grupo de comprobaciones.
const titulo = (texto) => console.log(`\n── ${texto}`);
// Identificador opaco al azar (32 cifras hexadecimales).
const idNuevo = () => randomBytes(16).toString('hex');
// Espera unos milisegundos.
const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));
// Texto corto de un error, para el detalle.
const motivo = (r) => (r.error ? `${r.error.code ?? r.error.statusCode ?? ''} ${r.error.message}` : `sin error: ${JSON.stringify(r.data)?.slice(0, 200)}`);
// ¿Ha sido rechazado por falta de permisos? (42501 es "permiso denegado").
const denegado = (r) => r.error?.code === '42501';
// ¿No ha devuelto ni una fila? (con error o con lista vacía).
const nada = (r) => !!r.error || r.data === null || (Array.isArray(r.data) && r.data.length === 0);

// Crea un cliente sin sesión guardada en disco.
const nuevoCliente = () => createClient(URL_PROYECTO, CLAVE_PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });

// Crea un cliente e inicia sesión (o crea un usuario al azar en local).
async function entrar(letra) {
  // Cliente nuevo.
  const cliente = nuevoCliente();
  // Datos del usuario, si se han dado.
  let correo = process.env[`CORREO_${letra}`];
  // Contraseña.
  let clave = process.env[`CLAVE_${letra}`];
  // Resultado de entrar.
  let resultado;
  // Con usuario dado: iniciar sesión.
  if (correo && clave) resultado = await cliente.auth.signInWithPassword({ email: correo, password: clave });
  else {
    // Fuera de local no se crean usuarios.
    if (!ES_LOCAL) throw new Error(`Faltan CORREO_${letra} y CLAVE_${letra}`);
    // En local hace falta crear antes una invitación.
    if (!BASE_DATOS) throw new Error(`Falta BD_LOCAL (para crear la invitación) o CORREO_${letra} y CLAVE_${letra}`);
    // Alta con su invitación.
    resultado = await alta(cliente, correoNuevo(letra.toLowerCase()), invitacionPorSql());
  }
  // Sin sesión no se puede seguir.
  if (resultado.error || !resultado.data.session) throw new Error(`No se ha podido entrar con el usuario ${letra}: ${resultado.error?.message ?? 'sin sesión'}`);
  // El tiempo real también usa la sesión.
  await cliente.realtime.setAuth(resultado.data.session.access_token);
  // Devolvemos el cliente, su identificador y su token.
  return { cliente, id: resultado.data.user.id, token: resultado.data.session.access_token };
}

// Sube cambios con la función.
const subir = (usuario, cambios) => usuario.cliente.rpc('subir_cambios', { p_cambios: cambios });
// Todos los registros que ve un usuario, ordenados por identificador.
const registrosDe = async (usuario) => (await usuario.cliente.from('registros').select('usuario_id,id,version,seq,cifrado').order('id')).data ?? [];
// El aviso que ve un usuario.
const avisoDe = async (usuario) => (await usuario.cliente.from('avisos').select('ultimo').maybeSingle()).data?.ultimo ?? 0;
// Foto completa de lo que tiene un usuario en las tres tablas (para ver que no cambia).
const retrato = async (usuario) => JSON.stringify([await registrosDe(usuario), await avisoDe(usuario), (await usuario.cliente.from('llaves').select('*')).data]);

// Escucha los avisos en tiempo real con un cliente y apunta lo que llega.
async function escuchar(cliente, filtro) {
  // Avisos recibidos (de quién son).
  const recibidos = [];
  // Avisos tal como llegan.
  const completos = [];
  // ¿Está ya escuchando la base de datos?
  let listo = false;
  // Canal propio.
  const canal = cliente.channel(`rls-${idNuevo()}`);
  // Opciones de la escucha (sin filtro se piden TODOS los avisos).
  const opciones = { event: '*', schema: 'public', table: 'avisos', ...(filtro ? { filter: filtro } : {}) };
  // Nos apuntamos.
  canal
    .on('postgres_changes', opciones, (cambio) => { completos.push(cambio); recibidos.push(cambio.new?.usuario_id); }) // Cada aviso que llegue.
    .on('system', {}, (aviso) => { if (aviso.status === 'ok') listo = true; }) // Confirmación del servidor.
    .subscribe(); // Conectar.
  // Esperamos la confirmación (como mucho 15 segundos).
  for (let i = 0; i < 150 && !listo; i++) await esperar(100);
  // Devolvemos lo recibido, si está listo y cómo cerrar.
  return { recibidos, completos, listo, cerrar: () => cliente.removeChannel(canal) };
}

// Todas las comprobaciones.
async function probar() {
  // Cliente sin sesión.
  const anon = nuevoCliente();
  // Usuario A.
  const a = await entrar('A');
  // Usuario B.
  const b = await entrar('B');
  // Tienen que ser distintos.
  if (a.id === b.id) throw new Error('A y B tienen que ser usuarios distintos');

  // Protección: no usar cuentas con datos de verdad.
  for (const usuario of [a, b]) {
    // Sus llaves.
    const llaves = (await usuario.cliente.from('llaves').select('envoltura_contrasena').maybeSingle()).data;
    // Si tiene llaves o registros que no son de estas pruebas, se para.
    if (llaves ? llaves.envoltura_contrasena?.prueba !== 'rls' : (await registrosDe(usuario)).length > 0) throw new Error('Uno de los usuarios ya tiene datos que no son de estas pruebas. Usa dos usuarios de prueba.');
  }

  // ---------------------------------------------------------------------------
  titulo('Preparación');
  // Envolturas inventadas.
  const envoltura = (quien) => ({ prueba: 'rls', de: quien });
  // Cada uno crea sus llaves.
  for (const [nombre, usuario] of [['A', a], ['B', b]]) {
    // Creamos (si ya existían de otra pasada, vale).
    const r = await usuario.cliente.from('llaves').insert({ envoltura_contrasena: envoltura(nombre), envoltura_recuperacion: envoltura(nombre) });
    // Comprobamos.
    comprobar(`${nombre} puede crear sus llaves`, !r.error || r.error.code === '23505', motivo(r));
  }
  // Registro de A.
  const idA = idNuevo();
  // Registro de B.
  const idB = idNuevo();
  // Los suben.
  const subidaA = await subir(a, [{ id: idA, version: 1, cifrado: 'secreto-A' }]);
  // Comprobamos la respuesta.
  comprobar('A sube un registro con subir_cambios', subidaA.data?.aceptados?.[0]?.id === idA && subidaA.data.rechazados.length === 0 && subidaA.data.ultimo === subidaA.data.aceptados[0].seq, motivo(subidaA));
  // El de B.
  const subidaB = await subir(b, [{ id: idB, version: 1, cifrado: 'secreto-B' }]);
  // Comprobamos.
  comprobar('B sube un registro con subir_cambios', subidaB.data?.aceptados?.length === 1, motivo(subidaB));
  // Aviso de A.
  comprobar('El aviso de A tiene su último número', (await avisoDe(a)) === subidaA.data?.ultimo);

  // ---------------------------------------------------------------------------
  titulo('Sin sesión (anon)');
  // Estado de A y B antes.
  const antesAnon = [await retrato(a), await retrato(b)];
  // Filas de ejemplo para intentar escribir.
  const intentos = {
    llaves: { fila: { envoltura_contrasena: {}, envoltura_recuperacion: {} }, cambio: { envoltura_contrasena: {} } }, // Llaves.
    registros: { fila: { id: idNuevo(), version: 1, cifrado: 'x' }, cambio: { version: 2, cifrado: 'x' } }, // Registros.
    avisos: { fila: { ultimo: 999 }, cambio: { ultimo: 999 } }, // Avisos.
  };
  // Cada tabla.
  for (const [tabla, { fila, cambio }] of Object.entries(intentos)) {
    // Leer.
    let r = await anon.from(tabla).select('*');
    comprobar(`anon no puede leer ${tabla}`, denegado(r), motivo(r));
    // Crear a nombre de A.
    r = await anon.from(tabla).insert({ ...fila, usuario_id: a.id });
    comprobar(`anon no puede insertar en ${tabla} a nombre de A`, denegado(r), motivo(r));
    // Crear sin dueño.
    r = await anon.from(tabla).insert(fila);
    comprobar(`anon no puede insertar en ${tabla} sin dueño`, denegado(r), motivo(r));
    // Cambiar.
    r = await anon.from(tabla).update(cambio).eq('usuario_id', a.id);
    comprobar(`anon no puede actualizar ${tabla}`, denegado(r), motivo(r));
    // Borrar.
    r = await anon.from(tabla).delete().eq('usuario_id', a.id);
    comprobar(`anon no puede borrar en ${tabla}`, denegado(r), motivo(r));
  }
  // La función.
  let r = await anon.rpc('subir_cambios', { p_cambios: [{ id: idNuevo(), version: 1, cifrado: 'x' }] });
  comprobar('anon no puede llamar a subir_cambios', denegado(r), motivo(r));
  // Funciones internas.
  r = await anon.schema('interno').rpc('preparar_registro');
  comprobar('el esquema interno no está publicado', !!r.error, motivo(r));
  // Nada ha cambiado.
  comprobar('tras los intentos de anon no ha cambiado nada', antesAnon[0] === (await retrato(a)) && antesAnon[1] === (await retrato(b)));

  // ---------------------------------------------------------------------------
  // Cada usuario contra el otro, en los dos sentidos.
  for (const [yoNombre, yo, otroNombre, otro, idOtro] of [['A', a, 'B', b, idB], ['B', b, 'A', a, idA]]) {
    titulo(`${yoNombre} contra ${otroNombre}`);
    // Lo que tiene el otro antes.
    const antes = await retrato(otro);
    // Cada tabla: leer.
    for (const tabla of ['llaves', 'registros', 'avisos']) {
      // Sin filtros: solo salen filas propias.
      r = await yo.cliente.from(tabla).select('*');
      comprobar(`${yoNombre} sin filtros solo ve sus filas de ${tabla}`, !r.error && r.data.length > 0 && r.data.every((f) => f.usuario_id === yo.id), motivo(r));
      // Filtrando por el otro: nada.
      r = await yo.cliente.from(tabla).select('*').eq('usuario_id', otro.id);
      comprobar(`${yoNombre} no lee ${tabla} de ${otroNombre} filtrando por su usuario`, !r.error && r.data.length === 0, motivo(r));
      // Borrar las del otro.
      r = await yo.cliente.from(tabla).delete().eq('usuario_id', otro.id);
      comprobar(`${yoNombre} no puede borrar en ${tabla} de ${otroNombre}`, denegado(r), motivo(r));
    }
    // Por identificador del registro.
    r = await yo.cliente.from('registros').select('*').eq('id', idOtro);
    comprobar(`${yoNombre} no lee el registro de ${otroNombre} por su id`, !r.error && r.data.length === 0, motivo(r));
    // Insertar a nombre del otro, en las tres tablas.
    for (const [tabla, fila] of [['llaves', intentos.llaves.fila], ['registros', intentos.registros.fila], ['avisos', intentos.avisos.fila]]) {
      r = await yo.cliente.from(tabla).insert({ ...fila, usuario_id: otro.id });
      comprobar(`${yoNombre} no puede insertar en ${tabla} a nombre de ${otroNombre}`, denegado(r), motivo(r));
    }
    // Actualizar lo del otro.
    r = await yo.cliente.from('llaves').update({ envoltura_contrasena: envoltura('intruso') }).eq('usuario_id', otro.id).select();
    comprobar(`${yoNombre} no puede actualizar las llaves de ${otroNombre}`, nada(r), motivo(r));
    r = await yo.cliente.from('registros').update({ version: 2, cifrado: 'intruso' }).eq('usuario_id', otro.id).select();
    comprobar(`${yoNombre} no puede actualizar registros de ${otroNombre} por su usuario`, nada(r), motivo(r));
    r = await yo.cliente.from('avisos').update({ ultimo: 999999 }).eq('usuario_id', otro.id).select();
    comprobar(`${yoNombre} no puede actualizar el aviso de ${otroNombre}`, nada(r), motivo(r));
    // Cambiar el dueño de una fila propia para colársela al otro.
    r = await yo.cliente.from('registros').update({ usuario_id: otro.id }).eq('usuario_id', yo.id);
    comprobar(`${yoNombre} no puede pasar sus registros a ${otroNombre}`, denegado(r), motivo(r));
    // upsert con el dueño en el cuerpo.
    r = await yo.cliente.from('registros').upsert({ usuario_id: otro.id, id: idOtro, version: 2, cifrado: 'intruso' });
    comprobar(`${yoNombre} no puede hacer upsert sobre ${otroNombre}`, denegado(r), motivo(r));
    // La función con usuario_id en el cuerpo.
    r = await subir(yo, [{ id: idOtro, version: 2, cifrado: 'intruso', usuario_id: otro.id }]);
    comprobar(`subir_cambios no admite usuario_id en el cambio (${yoNombre})`, !!r.error, motivo(r));
    // La función sobre el identificador del otro: para mí ese registro no existe.
    r = await subir(yo, [{ id: idOtro, version: 2, cifrado: 'intruso' }]);
    comprobar(`subir_cambios de ${yoNombre} no toca el registro de ${otroNombre}`, r.data?.rechazados?.[0] === idOtro, motivo(r));
    // Cambio "sin filtros" (solo puede afectar a las filas propias).
    r = await yo.cliente.from('avisos').update({ actualizado_en: new Date().toISOString() }).not('ultimo', 'is', null).select();
    comprobar(`un cambio en bloque de ${yoNombre} solo toca sus filas`, !r.error && r.data.every((f) => f.usuario_id === yo.id), motivo(r));
    // Cambio sin ningún filtro (puede rechazarse; si entra, solo toca lo propio).
    r = await yo.cliente.from('llaves').update({ envoltura_contrasena: envoltura(yoNombre) }).select();
    comprobar(`un cambio sin filtro de ${yoNombre} no llega a ${otroNombre}`, !!r.error || r.data.every((f) => f.usuario_id === yo.id), motivo(r));
    // El otro sigue igual.
    comprobar(`lo de ${otroNombre} no ha cambiado`, antes === (await retrato(otro)));
  }
  // Mismo identificador en dos usuarios: son registros distintos.
  r = await subir(b, [{ id: idA, version: 1, cifrado: 'de-B' }]);
  comprobar('B puede usar el mismo id que A sin tocar el de A', r.data?.aceptados?.length === 1 && (await registrosDe(a)).find((f) => f.id === idA)?.cifrado === 'secreto-A', motivo(r));

  // ---------------------------------------------------------------------------
  titulo('Nadie borra, ni lo suyo');
  // Cada tabla.
  for (const tabla of ['llaves', 'registros', 'avisos']) {
    r = await a.cliente.from(tabla).delete().eq('usuario_id', a.id);
    comprobar(`A no puede borrar sus filas de ${tabla}`, denegado(r), motivo(r));
    r = await a.cliente.from(tabla).delete();
    comprobar(`A no puede borrar ${tabla} sin filtro`, !!r.error, motivo(r));
  }
  // Siguen ahí.
  comprobar('las filas de A siguen ahí', (await registrosDe(a)).some((f) => f.id === idA));

  // ---------------------------------------------------------------------------
  titulo('Versiones y columnas protegidas');
  // Estado antes.
  let antes = await retrato(a);
  // Nuevo que no empieza en 1.
  r = await a.cliente.from('registros').insert({ id: idNuevo(), version: 2, cifrado: 'x' });
  comprobar('un registro nuevo no puede empezar en la versión 2', r.error?.code === '23514', motivo(r));
  // Saltos de versión.
  for (const version of [1, 3, 100]) {
    r = await a.cliente.from('registros').update({ version, cifrado: 'x' }).eq('id', idA);
    comprobar(`no se puede pasar de la versión 1 a la ${version}`, r.error?.code === '23514', motivo(r));
  }
  // Cambiar contenido sin subir de versión.
  r = await a.cliente.from('registros').update({ cifrado: 'x' }).eq('id', idA);
  comprobar('no se puede cambiar el contenido sin subir de versión', r.error?.code === '23514', motivo(r));
  // Columnas que no se pueden tocar.
  for (const [columna, valor] of [['seq', 1], ['usuario_id', b.id], ['id', idNuevo()], ['actualizado_en', '2000-01-01']]) {
    r = await a.cliente.from('registros').update({ [columna]: valor, version: 2 }).eq('id', idA);
    comprobar(`A no puede cambiar ${columna}`, denegado(r), motivo(r));
  }
  // Elegir el número al crear.
  r = await a.cliente.from('registros').insert({ id: idNuevo(), version: 1, cifrado: 'x', seq: 999999 });
  comprobar('A no puede elegir seq al insertar', denegado(r), motivo(r));
  // Datos fuera de las reglas.
  for (const [nombre, fila] of [['id no válido', { id: 'hola', version: 1, cifrado: 'x' }], ['contenido vacío', { id: idNuevo(), version: 1, cifrado: '' }], ['contenido enorme', { id: idNuevo(), version: 1, cifrado: 'x'.repeat(200001) }]]) {
    r = await a.cliente.from('registros').insert(fila);
    comprobar(`se rechaza un registro con ${nombre}`, !!r.error, motivo(r));
  }
  // Llaves demasiado grandes o que no son un objeto.
  for (const [nombre, valor] of [['enorme', { prueba: 'rls', x: 'x'.repeat(4000) }], ['que no es un objeto', 'texto']]) {
    r = await a.cliente.from('llaves').update({ envoltura_contrasena: valor }).eq('usuario_id', a.id);
    comprobar(`se rechaza una envoltura ${nombre}`, r.error?.code === '23514', motivo(r));
  }
  // La envoltura de recuperación no se puede cambiar, ni la propia.
  r = await a.cliente.from('llaves').update({ envoltura_recuperacion: envoltura('otra') }).eq('usuario_id', a.id);
  comprobar('A no puede cambiar su envoltura de recuperación', denegado(r), motivo(r));
  // Nada ha cambiado.
  comprobar('tras esos intentos no ha cambiado nada de A', antes === (await retrato(a)));

  // ---------------------------------------------------------------------------
  titulo('subir_cambios');
  // Sube la versión 2.
  r = await subir(a, [{ id: idA, version: 2, cifrado: 'secreto-A-2' }]);
  comprobar('acepta la versión siguiente', r.data?.aceptados?.[0]?.version === 2, motivo(r));
  // Estado tras ello.
  antes = await retrato(a);
  // Versiones que no parten de la última.
  for (const version of [1, 2, 4]) {
    r = await subir(a, [{ id: idA, version, cifrado: 'antiguo' }]);
    comprobar(`rechaza la versión ${version} cuando el servidor va por la 2`, r.data?.rechazados?.[0] === idA && r.data.aceptados.length === 0, motivo(r));
  }
  // Cambio de algo que no existe.
  const fantasma = idNuevo();
  r = await subir(a, [{ id: fantasma, version: 2, cifrado: 'x' }]);
  comprobar('rechaza cambiar un registro que no existe', r.data?.rechazados?.[0] === fantasma, motivo(r));
  comprobar('lo rechazado no toca nada (ni registros ni aviso)', antes === (await retrato(a)));
  // Lotes mal formados: no se aplica nada.
  const bueno = { id: idNuevo(), version: 1, cifrado: 'x' };
  // Cada caso.
  const malos = [
    ['un campo desconocido', [bueno, { ...bueno, id: idNuevo(), extra: 1 }]], // Campo de más.
    ['un campo que falta', [bueno, { id: idNuevo(), version: 1 }]], // Sin contenido.
    ['una versión de texto', [bueno, { id: idNuevo(), version: '1', cifrado: 'x' }]], // Tipo incorrecto.
    ['una versión decimal', [bueno, { id: idNuevo(), version: 1.5, cifrado: 'x' }]], // No entera.
    ['un id no válido', [bueno, { id: 'x', version: 1, cifrado: 'x' }]], // Identificador.
    ['algo que no es un objeto', [bueno, 7]], // Número suelto.
    ['una lista vacía', []], // Sin cambios.
    ['501 cambios', Array.from({ length: 501 }, () => ({ id: idNuevo(), version: 1, cifrado: 'x' }))], // Demasiados.
    ['algo que no es una lista', { id: idNuevo() }], // Objeto.
  ];
  // Los probamos.
  for (const [nombre, lote] of malos) {
    r = await subir(a, lote);
    comprobar(`rechaza el lote entero con ${nombre}`, !!r.error, motivo(r));
  }
  comprobar('los lotes mal formados no aplican nada', antes === (await retrato(a)));

  // ---------------------------------------------------------------------------
  titulo('Tiempo real');
  // A escucha lo suyo; B pide TODOS los avisos y también expresamente los de A; anon, todos.
  const oidoA = await escuchar(a.cliente, `usuario_id=eq.${a.id}`);
  const oidoB = await escuchar(b.cliente);
  const oidoBdeA = await escuchar(b.cliente, `usuario_id=eq.${a.id}`);
  const oidoAnon = await escuchar(anon);
  // Los canales con sesión tienen que estar escuchando (si no, la prueba no vale).
  comprobar('los canales de A y B están escuchando', oidoA.listo && oidoB.listo && oidoBdeA.listo);
  // Margen para que el servidor termine de prepararlos.
  await esperar(1500);
  // A sube algo hasta que le llegue su aviso (el primero puede perderse mientras arranca).
  for (let i = 0; i < 5 && !oidoA.recibidos.includes(a.id); i++) {
    await subir(a, [{ id: idNuevo(), version: 1, cifrado: 'aviso' }]);
    await esperar(2000);
  }
  comprobar('A recibe por Realtime sus avisos', oidoA.recibidos.includes(a.id));
  // B también sube, para demostrar que su canal funciona.
  for (let i = 0; i < 5 && !oidoB.recibidos.includes(b.id); i++) {
    await subir(b, [{ id: idNuevo(), version: 1, cifrado: 'aviso' }]);
    await esperar(2000);
  }
  comprobar('B recibe los suyos (su canal funciona)', oidoB.recibidos.includes(b.id));
  // Margen para avisos rezagados.
  await esperar(3000);
  comprobar('B no recibe los avisos de A (pidiendo todos)', !oidoB.recibidos.includes(a.id));
  comprobar('B no recibe los avisos de A (pidiendo los de A)', oidoBdeA.recibidos.length === 0);
  comprobar('A no recibe los avisos de B', !oidoA.recibidos.includes(b.id));
  // Supabase Realtime manda a quien no tiene permiso de lectura un "401 Unauthorized" VACÍO por cada cambio
  // (se sabe que ha habido actividad, pero no de quién ni qué). Se comprueba que no lleva ningún dato.
  const vacio = (c) => Object.keys(c.new ?? {}).length === 0 && Object.keys(c.old ?? {}).length === 0 && c.errors?.length > 0;
  comprobar('anon no recibe ningún dato por Realtime (solo "401 Unauthorized" vacíos)', oidoAnon.completos.every(vacio), JSON.stringify(oidoAnon.completos[0]));
  // Cerramos los canales.
  await Promise.all([oidoA.cerrar(), oidoB.cerrar(), oidoBdeA.cerrar(), oidoAnon.cerrar()]);

  // ---------------------------------------------------------------------------
  titulo('Fotos de tickets');
  // Almacén de cada uno.
  const cuboA = a.cliente.storage.from('tickets');
  const cuboB = b.cliente.storage.from('tickets');
  const cuboAnon = anon.storage.from('tickets');
  // Foto de A.
  const nombre = idNuevo();
  const ruta = `${a.id}/${nombre}`;
  const bytes = randomBytes(64);
  const tipo = { contentType: 'application/octet-stream' };
  // Contenido actual de la foto, visto por A.
  const intacta = async () => {
    const bajada = await cuboA.download(ruta);
    return !!bajada.data && Buffer.from(await bajada.data.arrayBuffer()).equals(bytes);
  };
  r = await cuboA.upload(ruta, bytes, tipo);
  comprobar('A sube una foto a su carpeta', !r.error, motivo(r));
  comprobar('A la puede bajar', await intacta());
  // B y anon contra la foto de A.
  for (const [quien, cubo] of [['B', cuboB], ['anon', cuboAnon]]) {
    r = await cubo.download(ruta);
    comprobar(`${quien} no puede bajar la foto de A`, !!r.error, motivo(r));
    r = await cubo.list(a.id);
    comprobar(`${quien} no puede listar la carpeta de A`, nada(r), motivo(r));
    r = await cubo.list('');
    comprobar(`${quien} no ve la carpeta de A desde la raíz`, !!r.error || !r.data.some((f) => f.name === a.id), motivo(r));
    r = await cubo.upload(`${a.id}/${idNuevo()}`, bytes, tipo);
    comprobar(`${quien} no puede subir a la carpeta de A`, !!r.error, motivo(r));
    r = await cubo.upload(ruta, randomBytes(64), { ...tipo, upsert: true });
    comprobar(`${quien} no puede sobrescribir la foto de A`, !!r.error, motivo(r));
    r = await cubo.update(ruta, randomBytes(64), tipo);
    comprobar(`${quien} no puede actualizar la foto de A`, !!r.error, motivo(r));
    r = await cubo.copy(ruta, `${quien === 'B' ? b.id : 'x'}/${idNuevo()}`);
    comprobar(`${quien} no puede copiar la foto de A`, !!r.error, motivo(r));
    r = await cubo.move(ruta, `${quien === 'B' ? b.id : 'x'}/${idNuevo()}`);
    comprobar(`${quien} no puede mover la foto de A`, !!r.error, motivo(r));
    r = await cubo.createSignedUrl(ruta, 60);
    comprobar(`${quien} no puede crear un enlace a la foto de A`, !!r.error, motivo(r));
    r = await cubo.remove([ruta]);
    comprobar(`${quien} no puede borrar la foto de A`, nada(r), motivo(r));
  }
  // Dirección pública (el cubo es privado).
  const publica = await fetch(cuboA.getPublicUrl(ruta).data.publicUrl);
  comprobar('la foto no tiene dirección pública', !publica.ok, `estado ${publica.status}`);
  comprobar('la foto de A sigue intacta', await intacta());
  // Límites del cubo.
  r = await cuboA.upload(`${a.id}/${idNuevo()}`, Buffer.from('hola'), { contentType: 'text/plain' });
  comprobar('no se admiten otros tipos de archivo', !!r.error, motivo(r));
  r = await cuboA.upload(`${a.id}/${idNuevo()}`, Buffer.alloc(2 * 1024 * 1024 + 1), tipo);
  comprobar('no se admiten fotos de más de 2 MB', !!r.error, motivo(r));
  r = await cuboA.upload(ruta, randomBytes(64), { ...tipo, upsert: true });
  comprobar('ni siquiera A puede sobrescribir su foto', !!r.error && (await intacta()), motivo(r));
  r = await cuboA.remove([ruta]);
  comprobar('A sí puede borrar su foto', !r.error && r.data.length === 1, motivo(r));

  // ---------------------------------------------------------------------------
  titulo('Subidas simultáneas');
  // Último número antes.
  const inicio = await avisoDe(a);
  // Diez subidas a la vez, de tres registros cada una.
  const respuestas = await Promise.all(Array.from({ length: 10 }, () => subir(a, Array.from({ length: 3 }, () => ({ id: idNuevo(), version: 1, cifrado: 'a-la-vez' })))));
  comprobar('las 10 subidas a la vez entran enteras', respuestas.every((x) => !x.error && x.data.aceptados.length === 3), respuestas.map((x) => x.error?.message).filter(Boolean)[0]);
  // Números repartidos.
  const numeros = respuestas.flatMap((x) => x.data?.aceptados.map((c) => c.seq) ?? []).sort((x, y) => x - y);
  comprobar('seq sin huecos ni repetidos', numeros.length === 30 && numeros.every((n, i) => n === inicio + i + 1), `desde ${inicio}: ${numeros.join(',')}`);
  comprobar('el aviso queda en el último número', (await avisoDe(a)) === inicio + 30);
  // Diez cambios a la vez del mismo registro: solo puede entrar uno.
  const disputado = idNuevo();
  await subir(a, [{ id: disputado, version: 1, cifrado: 'v1' }]);
  const carreras = await Promise.all(Array.from({ length: 10 }, (_, i) => subir(a, [{ id: disputado, version: 2, cifrado: `v2-${i}` }])));
  comprobar('de 10 cambios a la vez del mismo registro solo entra uno', carreras.filter((x) => x.data?.aceptados.length === 1).length === 1 && carreras.filter((x) => x.data?.rechazados.length === 1).length === 9);
  // Inserciones directas a la vez (sin la función): el disparador también las ordena.
  const directas = await Promise.all(Array.from({ length: 10 }, () => a.cliente.from('registros').insert({ id: idNuevo(), version: 1, cifrado: 'directa' }).select('seq')));
  const sueltos = directas.map((x) => x.data?.[0]?.seq).sort((x, y) => x - y);
  comprobar('10 inserciones directas a la vez tampoco repiten ni saltan', sueltos.every((n, i) => n === sueltos[0] + i), sueltos.join(','));
  // Cambio en bloque de registros sin decir de quién: solo puede tocar los propios.
  titulo('Cambio en bloque de registros');
  for (const [yoNombre, yo, otroNombre, otro] of [['A', a, 'B', b], ['B', b, 'A', a]]) {
    // El otro necesita algún registro en la versión 1 para que la prueba signifique algo.
    await subir(otro, [{ id: idNuevo(), version: 1, cifrado: 'en-version-1' }]);
    const previo = await retrato(otro);
    r = await yo.cliente.from('registros').update({ version: 2, cifrado: 'en-bloque' }).eq('version', 1).select('usuario_id');
    comprobar(`un cambio en bloque de registros de ${yoNombre} no toca los de ${otroNombre}`, !r.error && r.data.every((f) => f.usuario_id === yo.id) && previo === (await retrato(otro)), motivo(r));
  }
  // Los topes de espacio.
  await probarTopes(a, b); // A llega al suyo y B no.
  // Las invitaciones.
  await probarInvitaciones(anon, a);

  // Cerramos las conexiones de tiempo real.
  for (const cliente of [anon, a.cliente, b.cliente]) await cliente.realtime.disconnect();
}

// ¿La base de datos niega esta consulta a un usuario con sesión?
function negado(consulta) { // Con psql.
  try { // Intentamos.
    // Con el mismo papel que usa la API.
    execFileSync('psql', [BASE_DATOS, '-v', 'ON_ERROR_STOP=1', '-qtAc', `set role authenticated; ${consulta}`], { stdio: 'pipe' }); // El error no se imprime.
  } catch (error) { // Ha fallado.
    // Solo vale el "permiso denegado".
    return /permission denied|permiso denegado/.test(String(error.stderr)); // Solo vale por permisos.
  }
  // Ha dejado hacerlo.
  return false; // Ha dejado hacerlo.
}

// Topes de espacio: A llega al suyo y B no se entera.
async function probarTopes(a, b) { // Usuarios A y B.
  // Hay que tocar el contador y el almacén desde la base de datos.
  if (!BASE_DATOS) return omitir('Topes de espacio de registros y fotos', 'sin BD_LOCAL'); // Hace falta la base de datos.

  // ---------------------------------------------------------------------------
  titulo('Tope de espacio: registros'); // Grupo.
  // Contador y suma real de A.
  const contador = () => Number(sql(`select bytes from interno.uso where usuario_id = ${literal(a.id)}`)); // Lo apuntado.
  const real = () => Number(sql(`select coalesce(sum(length(cifrado)), 0) from public.registros where usuario_id = ${literal(a.id)}`)); // Lo que ocupa de verdad.
  const ponerContador = (bytes) => sql(`update interno.uso set bytes = ${Number(bytes)} where usuario_id = ${literal(a.id)}`); // Fija lo apuntado.
  comprobar('el contador de A coincide con lo que ocupan sus registros', contador() === real(), `${contador()} y ${real()}`); // Cuadran.
  // Un registro propio para cambiarlo después.
  const id = idNuevo(); // Identificador.
  await subir(a, [{ id, version: 1, cifrado: 'x'.repeat(100) }]); // Se crea.
  // A 50 del tope.
  ponerContador(60000000 - 50); // Casi lleno.
  let r = await subir(a, [{ id: idNuevo(), version: 1, cifrado: 'x'.repeat(100) }]); // Alta que no cabe.
  comprobar('al pasar del tope, subir_cambios responde 413 (PT413)', r.error?.code === 'PT413' && r.status === 413, `${r.status} ${motivo(r)}`); // Rechazada.
  r = await a.cliente.from('registros').insert({ id: idNuevo(), version: 1, cifrado: 'x'.repeat(100) }); // Sin la función.
  comprobar('insertando directo en la tabla, igual', r.error?.code === 'PT413', motivo(r)); // Rechazada.
  r = await subir(a, [{ id, version: 2, cifrado: 'x'.repeat(200) }]); // Cambio que crece.
  comprobar('tampoco deja agrandar un registro', r.error?.code === 'PT413', motivo(r)); // Rechazado.
  comprobar('lo rechazado no cambia el contador', contador() === 60000000 - 50, String(contador())); // Se anula entero.
  // Ya por encima del tope.
  ponerContador(60000500); // Lleno.
  r = await subir(a, [{ id, version: 2, cifrado: 'y'.repeat(100) }]); // Igual de grande.
  comprobar('un cambio del mismo tamaño entra', r.data?.aceptados?.length === 1, motivo(r)); // Entra.
  r = await subir(a, [{ id, version: 3, cifrado: 'y'.repeat(40) }]); // Más pequeño.
  comprobar('un cambio que encoge entra y se descuenta', r.data?.aceptados?.length === 1 && contador() === 60000440, `${contador()} ${motivo(r)}`); // Entra.
  r = await subir(b, [{ id: idNuevo(), version: 1, cifrado: 'x'.repeat(100) }]); // B sube.
  comprobar('B no se ve afectado por el tope de A', r.data?.aceptados?.length === 1, motivo(r)); // Entra.
  // Contador como estaba.
  ponerContador(real()); // Como estaba.

  // ---------------------------------------------------------------------------
  titulo('Tope de espacio: fotos'); // Grupo.
  const tipo = { contentType: 'application/octet-stream' }; // Bytes sin tipo.
  const subirA = (usuario) => usuario.cliente.storage.from('tickets').upload(`${usuario.id}/${idNuevo()}`, randomBytes(64), tipo); // Sube una foto a su carpeta.
  // Fila de relleno en la carpeta de A (sin archivo: solo cuenta lo apuntado).
  const relleno = `${a.id}/relleno-`; // Nombre de las filas de relleno.
  const borrarRelleno = () => sql(`begin; set local storage.allow_delete_query = 'true'; delete from storage.objects where bucket_id = 'tickets' and name like ${literal(`${relleno}%`)}; commit`); // El borrado directo necesita permiso expreso.
  sql(`insert into storage.objects (bucket_id, name, metadata) values ('tickets', ${literal(`${relleno}grande`)}, '{"size": 250000000}')`); // Una de 250 MB.
  r = await subirA(a); // A lo intenta.
  comprobar('con 250 MB de fotos no se puede subir otra', !!r.error, motivo(r)); // Rechazada.
  r = await subirA(b); // B lo intenta.
  comprobar('B puede seguir subiendo', !r.error, motivo(r)); // Entra.
  borrarRelleno(); // Fuera el relleno.
  sql(`insert into storage.objects (bucket_id, name, metadata) select 'tickets', ${literal(relleno)} || n, '{"size": 1}' from generate_series(1, 3000) as n`); // Tres mil pequeñas.
  r = await subirA(a); // A lo intenta.
  comprobar('con 3000 fotos no se puede subir otra', !!r.error, motivo(r)); // Rechazada.
  borrarRelleno(); // Fuera el relleno.
  r = await subirA(a); // A lo intenta.
  comprobar('al haber sitio vuelve a entrar', !r.error, motivo(r)); // Entra.

  // ---------------------------------------------------------------------------
  titulo('El contador de espacio no se toca'); // Grupo.
  for (const [nombre, consulta] of [['leer', 'select * from interno.uso'], ['crear', `insert into interno.uso values (${literal(a.id)}, 0)`], ['cambiar', 'update interno.uso set bytes = 0'], ['borrar', 'delete from interno.uso']]) { // Cada operación.
    comprobar(`un usuario con sesión no puede ${nombre} interno.uso`, negado(consulta)); // Denegada.
  }
  const llamables = sql(`select coalesce(string_agg(proname, ','), '') from pg_proc where pronamespace = 'interno'::regnamespace and has_function_privilege('authenticated', oid, 'execute')`); // Funciones internas con permiso.
  comprobar('de las funciones internas solo puede llamar a cabe_foto', llamables === 'cabe_foto', llamables); // Solo una.
  comprobar('anon no puede usar el esquema interno', sql(`select has_schema_privilege('anon', 'interno', 'usage')`) === 'f'); // Sin sesión, nada.
  r = await a.cliente.schema('interno').from('uso').select('*'); // Por la API.
  comprobar('la API no publica interno.uso', !!r.error, motivo(r)); // Error.
}

// Invitaciones: sin una válida no hay cuenta, y nadie toca las de otro.
async function probarInvitaciones(anon, a) {
  // Cuántas cuentas hay con un correo (solo en local).
  const cuentas = (correo) => Number(sql(`select count(*) from auth.users where email = ${literal(correo)}`));
  // Intenta un alta que tiene que fallar y comprueba que no queda ni rastro.
  async function rechazada(nombre, invitacion) {
    const correo = correoNuevo('x');
    const r = await alta(nuevoCliente(), correo, invitacion);
    comprobar(nombre, !!r.error && !r.data.session && (!BASE_DATOS || cuentas(correo) === 0), motivo(r));
  }

  // ---------------------------------------------------------------------------
  titulo('Invitaciones: sin una válida no hay cuenta');
  await rechazada('alta sin invitación: rechazada', undefined);
  await rechazada('alta con la invitación vacía: rechazada', '');
  await rechazada('alta con una invitación inventada: rechazada', codigoNuevo());
  // Enlace por correo (otra forma de crear cuentas).
  const correoOtp = correoNuevo('otp');
  let r = await nuevoCliente().auth.signInWithOtp({ email: correoOtp });
  comprobar('signInWithOtp sin invitación no crea la cuenta', !!r.error && (!BASE_DATOS || cuentas(correoOtp) === 0), motivo(r));
  // Sin sesión.
  for (const tabla of ['invitaciones', 'invitadores']) {
    r = await anon.from(tabla).select('*');
    comprobar(`anon no puede leer ${tabla}`, denegado(r), motivo(r));
    r = await anon.from(tabla).insert(tabla === 'invitaciones' ? { codigo_hash: huella(codigoNuevo()) } : { usuario_id: a.id });
    comprobar(`anon no puede insertar en ${tabla}`, denegado(r), motivo(r));
    r = await anon.from(tabla).delete().not(tabla === 'invitaciones' ? 'codigo_hash' : 'usuario_id', 'is', null);
    comprobar(`anon no puede borrar en ${tabla}`, denegado(r), motivo(r));
  }

  // ---------------------------------------------------------------------------
  titulo('Quien no puede invitar');
  // Un usuario de internet podría ser invitador: entonces esto no se puede comprobar con él.
  if (((await a.cliente.from('invitadores').select('usuario_id')).data ?? []).length > 0) omitir('A no puede invitar', 'A es invitador en este proyecto');
  else {
    r = await a.cliente.from('invitaciones').insert({ codigo_hash: huella(codigoNuevo()) });
    comprobar('un no invitador no puede crear invitaciones', denegado(r), motivo(r));
    r = await a.cliente.from('invitadores').insert({ usuario_id: a.id });
    comprobar('nadie puede hacerse invitador', denegado(r), motivo(r));
    r = await a.cliente.from('invitadores').upsert({ usuario_id: a.id });
    comprobar('tampoco con upsert', denegado(r), motivo(r));
    r = await a.cliente.from('invitadores').select('usuario_id');
    comprobar('sigue sin ser invitador', !r.error && r.data.length === 0, motivo(r));
  }

  // Lo demás necesita crear invitaciones desde la base de datos.
  if (!BASE_DATOS) return omitir('Caducadas, usadas, a la vez, cancelar y aislamiento entre invitadores', 'sin BD_LOCAL');

  // ---------------------------------------------------------------------------
  titulo('Un solo uso y caducidad');
  await rechazada('alta con una invitación caducada: rechazada', invitacionPorSql({ caduca: "now() - interval '1 minute'" }));
  // Una invitación que concede invitar: la usa C.
  const deC = invitacionPorSql({ puedeInvitar: true });
  const clienteC = nuevoCliente();
  const claveC = claveNueva();
  const correoC = correoNuevo('c');
  r = await alta(clienteC, correoC, deC, claveC);
  comprobar('con una invitación válida se crea la cuenta', !r.error && !!r.data.session, motivo(r));
  const idC = r.data.user.id;
  comprobar('la invitación queda marcada como usada por esa cuenta', sql(`select usada_por::text || ' ' || (usada_en is not null)::text from public.invitaciones where codigo_hash = ${literal(huella(deC))}`) === `${idC} true`);
  await rechazada('alta con una invitación ya usada: rechazada', deC);
  // Dos altas a la vez con el mismo código, varias veces.
  let unaSola = true;
  for (let i = 0; i < 5; i++) {
    const codigo = invitacionPorSql();
    const correos = [correoNuevo('v1'), correoNuevo('v2')];
    const respuestas = await Promise.all(correos.map((correo) => alta(nuevoCliente(), correo, codigo)));
    unaSola &&= respuestas.filter((x) => !x.error && x.data.session).length === 1 && cuentas(correos[0]) + cuentas(correos[1]) === 1;
  }
  comprobar('de dos altas a la vez con el mismo código entra solo una (5 rondas)', unaSola);
  // Un alta que falla por otra cosa no gasta la invitación.
  const sinGastar = invitacionPorSql();
  r = await alta(nuevoCliente(), correoC, sinGastar);
  const rOtp = await alta(nuevoCliente(), correoNuevo('corta'), sinGastar, '1');
  comprobar('con un correo que ya existe o una contraseña no válida no se gasta', !!r.error && !!rOtp.error && sql(`select usada_en is null from public.invitaciones where codigo_hash = ${literal(huella(sinGastar))}`) === 't', motivo(rOtp));
  // Con código, el enlace por correo sí vale (una vez).
  const codigoOtp = invitacionPorSql();
  r = await nuevoCliente().auth.signInWithOtp({ email: correoNuevo('otp'), options: { data: { invitacion: codigoOtp } } });
  comprobar('signInWithOtp con invitación sí funciona y la gasta', !r.error && sql(`select usada_en is not null from public.invitaciones where codigo_hash = ${literal(huella(codigoOtp))}`) === 't', motivo(r));

  // ---------------------------------------------------------------------------
  titulo('Invitadores: cada uno, lo suyo');
  r = await clienteC.from('invitadores').select('usuario_id');
  comprobar('C es invitador y solo ve su fila', !r.error && r.data.length === 1 && r.data[0].usuario_id === idC, motivo(r));
  const codigo = codigoNuevo();
  r = await clienteC.from('invitaciones').insert({ codigo_hash: huella(codigo) });
  comprobar('un invitador crea una invitación', !r.error, motivo(r));
  r = await clienteC.from('invitaciones').select('*').eq('codigo_hash', huella(codigo));
  const fila = r.data?.[0];
  comprobar('queda a su nombre, sin poder invitar, sin usar y para 7 días', fila?.creada_por === idC && fila.puede_invitar === false && fila.usada_en === null && Math.abs(new Date(fila.caduca_en) - new Date(fila.creada_en) - 7 * 86400000) < 1000, motivo(r));
  comprobar('en la tabla no está el código, solo su huella', !JSON.stringify(fila).includes(codigo) && !JSON.stringify(fila).includes(codigo.replace(/-/g, '')));
  // Columnas que no puede elegir al crear.
  for (const [columna, valor] of [['puede_invitar', true], ['caduca_en', '2099-01-01'], ['creada_por', a.id], ['usada_por', a.id], ['usada_en', '2099-01-01'], ['creada_en', '2000-01-01']]) {
    r = await clienteC.from('invitaciones').insert({ codigo_hash: huella(codigoNuevo()), [columna]: valor });
    comprobar(`un invitador no puede elegir ${columna}`, denegado(r), motivo(r));
    r = await clienteC.from('invitaciones').update({ [columna]: valor }).eq('codigo_hash', huella(codigo));
    comprobar(`ni cambiarlo (${columna})`, denegado(r), motivo(r));
  }
  r = await clienteC.from('invitaciones').insert({ codigo_hash: 'ABC' });
  comprobar('una huella que no lo es se rechaza', !!r.error, motivo(r));
  r = await clienteC.from('invitadores').delete().eq('usuario_id', idC);
  comprobar('nadie se borra de invitadores por la API', denegado(r), motivo(r));
  // A contra las de C.
  r = await a.cliente.from('invitaciones').select('*');
  comprobar('otro usuario no ve las invitaciones de C', !r.error && r.data.length === 0, motivo(r));
  r = await a.cliente.from('invitaciones').delete().eq('codigo_hash', huella(codigo)).select();
  comprobar('ni las borra', nada(r) && sql(`select count(*) from public.invitaciones where codigo_hash = ${literal(huella(codigo))}`) === '1', motivo(r));
  r = await a.cliente.from('invitaciones').update({ puede_invitar: true }).eq('codigo_hash', huella(codigo));
  comprobar('ni las cambia', denegado(r), motivo(r));
  r = await a.cliente.from('invitadores').select('*').eq('usuario_id', idC);
  comprobar('ni ve quién más puede invitar', !r.error && r.data.length === 0, motivo(r));
  // Una usada no se borra.
  const usada = codigoNuevo();
  await clienteC.from('invitaciones').insert({ codigo_hash: huella(usada) });
  const clienteD = nuevoCliente();
  r = await alta(clienteD, correoNuevo('d'), usada);
  comprobar('con la invitación de un invitador se crea la cuenta', !r.error && !!r.data.session, motivo(r));
  r = await clienteD.from('invitadores').select('usuario_id');
  comprobar('y esa cuenta no puede invitar', !r.error && r.data.length === 0, motivo(r));
  r = await clienteC.from('invitaciones').delete().eq('codigo_hash', huella(usada)).select();
  comprobar('una invitación usada no se puede borrar', nada(r) && sql(`select count(*) from public.invitaciones where codigo_hash = ${literal(huella(usada))}`) === '1', motivo(r));
  // Cancelar.
  r = await clienteC.from('invitaciones').delete().eq('codigo_hash', huella(codigo)).select();
  comprobar('su dueño sí cancela una sin usar', !r.error && r.data.length === 1, motivo(r));
  await rechazada('una invitación cancelada ya no vale', codigo);
}

// Ejecutamos.
try {
  await probar();
} catch (error) {
  // Un fallo inesperado también cuenta.
  comprobar(`la prueba se ha interrumpido: ${error.message}`, false);
}
// Resumen.
console.log(`\nResumen: ${bien} ✓ · ${mal} ✗`);
// Código de salida: 1 si algo ha fallado.
process.exit(mal > 0 ? 1 : 0);
