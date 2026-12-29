// =============================================================================
// PRUEBA CON DOS DISPOSITIVOS A LA VEZ (de verdad, en el navegador)
// -----------------------------------------------------------------------------
// Abre la web app en dos navegadores separados (A = móvil, B = ordenador), la
// maneja como una persona y comprueba lo que se VE en el otro dispositivo.
// Cómo se ejecuta: ver pruebas/README.md.
// Crear una cuenta exige una invitación: con usuarios nuevos se crea una en la
// base de datos local (BD_LOCAL) para cada alta.
// =============================================================================

import http from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
// Huella SHA-256 y bytes al azar (para las invitaciones).
import { createHash, randomBytes } from 'node:crypto';
import path from 'node:path';

// Playwright puede estar instalado de forma global.
const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  const global = execFileSync('npm', ['root', '-g']).toString().trim();
  ({ chromium } = require(path.join(global, 'playwright')));
}

// ---------------------------------------------------------------- Configuración
const CARPETA_WEB = '/Auren_Finance/';
// Base de datos local de la app (con la copia de prueba, EXPO_PUBLIC_ENTORNO=prueba, cambia de nombre).
const BOVEDA = process.env.EXPO_PUBLIC_ENTORNO === 'prueba' ? 'auren-prueba-boveda' : 'auric-boveda';
// El correo tal como lo guarda el servidor: la copia de prueba le añade «+prueba» (src/features/sincronizacion/correo.ts).
const enServidor = (correo) => (process.env.EXPO_PUBLIC_ENTORNO === 'prueba' ? correo.replace('@', '+prueba@') : correo);
const DIST = path.resolve(process.env.CARPETA_DIST ?? 'dist-local'); // App exportada (si no se da URL_APP).
const CAPTURAS = process.env.CAPTURAS ?? '/tmp/capturas-e2e';
const MAILPIT = process.env.MAILPIT ?? 'http://127.0.0.1:54324';
const BASE_DATOS = process.env.BD_LOCAL ?? process.env.BASE_DATOS ?? ''; // postgres://… (opcional): contar filas y revocar sesiones.
const SOLO = process.env.GRUPOS?.split(',').map(Number); // Para repetir solo algunos grupos.
const ESPERA = Number(process.env.ESPERA ?? 15000); // Máximo por condición (ms).
// Cuentas ya creadas: CUENTAS="correo:clave,correo2:clave2" o CORREO y CONTRASENA.
const CUENTAS = process.env.CUENTAS
  ? process.env.CUENTAS.split(',').map((c) => ({ correo: c.slice(0, c.indexOf(':')), clave: c.slice(c.indexOf(':') + 1) }))
  : process.env.CORREO
    ? [{ correo: process.env.CORREO, clave: process.env.CONTRASENA }]
    : [];
const TANDA = Date.now().toString(36); // Para que cada ejecución use datos distintos.
mkdirSync(CAPTURAS, { recursive: true });
// Fotos de las pantallas de las invitaciones.
const CAPTURAS_INV = process.env.CAPTURAS_INV ?? '/tmp/capturas-inv';
mkdirSync(CAPTURAS_INV, { recursive: true });

// Textos que NUNCA deben salir en claro (ni por la red ni en el almacenamiento tras cerrar sesión).
const SECRETOS = new Set();
const secreto = (texto) => (SECRETOS.add(texto), texto);

// ---------------------------------------------------------------- Servidor web
const TIPOS = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.ttf': 'font/ttf', '.ico': 'image/x-icon' };

// Servidor estático mínimo: lo que no existe devuelve index.html. Se puede apagar y encender.
async function crearServidorWeb() {
  const servidor = http.createServer((peticion, respuesta) => {
    const ruta = decodeURIComponent(new URL(peticion.url, 'http://x').pathname);
    if (!ruta.startsWith(CARPETA_WEB)) return respuesta.writeHead(404).end();
    let archivo = path.join(DIST, ruta.slice(CARPETA_WEB.length));
    if (!archivo.startsWith(DIST) || !existsSync(archivo) || statSync(archivo).isDirectory()) archivo = path.join(DIST, 'index.html');
    respuesta.writeHead(200, { 'content-type': TIPOS[path.extname(archivo)] ?? 'application/octet-stream' });
    respuesta.end(readFileSync(archivo));
  });
  const escuchar = (puerto) => new Promise((ok) => servidor.listen(puerto, ok));
  await escuchar(0);
  const { port } = servidor.address();
  return {
    url: `http://localhost:${port}${CARPETA_WEB}`,
    apagar: () => new Promise((ok) => { servidor.close(ok); servidor.closeAllConnections(); }),
    encender: () => escuchar(port),
  };
}
let URL_APP = process.env.URL_APP;
const servidores = [];
async function urlPropia() {
  if (URL_APP) return { url: URL_APP, apagar: async () => {}, encender: async () => {} };
  if (!existsSync(path.join(DIST, 'index.html'))) throw new Error(`No hay URL_APP ni app exportada en ${DIST}`);
  const s = await crearServidorWeb();
  servidores.push(s);
  return s;
}

// ---------------------------------------------------------------- Resultados
const resultados = [];
const avisosConsola = []; // Errores de consola inesperados.
const cuerposEnviados = []; // Todo lo que sale hacia fuera (para el escenario 15).

async function comprobar(escenario, nombre, funcion, pantallas = []) {
  const inicio = Date.now();
  try {
    const extra = await funcion();
    const segundos = (Date.now() - inicio) / 1000;
    resultados.push({ escenario, nombre, bien: true, segundos });
    console.log(`✓ [${escenario}] ${nombre} (${segundos.toFixed(1)} s)${extra ? ` · ${extra}` : ''}`);
    return true;
  } catch (error) {
    const segundos = (Date.now() - inicio) / 1000;
    const motivo = String(error.message ?? error).split('\n').slice(0, 3).join(' | ').slice(0, 300);
    resultados.push({ escenario, nombre, bien: false, segundos, motivo });
    console.log(`✗ [${escenario}] ${nombre} (${segundos.toFixed(1)} s) · ${motivo}`);
    let i = 0;
    for (const p of pantallas) await p.screenshot({ path: `${CAPTURAS}/fallo-${escenario}-${resultados.length}-${i++}.png` }).catch(() => {});
    return false;
  }
}
// Tiempo desde que el cambio está hecho en un dispositivo hasta que se ve en el otro.
async function propagacion(espera) {
  const inicio = Date.now();
  await espera();
  return `llega en ${((Date.now() - inicio) / 1000).toFixed(1)} s`;
}
const omitir = (escenario, nombre, porque) => console.log(`– [${escenario}] ${nombre} · OMITIDO: ${porque}`);
function exigir(condicion, mensaje) {
  if (!condicion) throw new Error(mensaje);
}
// Repite hasta que la función devuelva algo verdadero (espera por condición, no fija).
async function hasta(funcion, mensaje, ms = ESPERA) {
  const limite = Date.now() + ms;
  let ultimo;
  for (;;) {
    try {
      const valor = await funcion();
      if (valor) return valor;
    } catch (error) {
      ultimo = error;
    }
    if (Date.now() > limite) throw new Error(`${mensaje}${ultimo ? ` (${ultimo.message.split('\n')[0]})` : ''}`);
    await new Promise((r) => setTimeout(r, 100));
  }
}

// ---------------------------------------------------------------- Dispositivos
let navegador;
const AGENTES = {
  movil: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' },
  ordenador: { viewport: { width: 1280, height: 800 }, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36' },
};

function vigilar(dispositivo, pagina) {
  pagina.on('dialog', (d) => {
    dispositivo.dialogos.push(d.message());
    d.accept().catch(() => {});
  });
  const anotar = (texto) => {
    // La CSP bloqueando algo siempre es un fallo.
    const csp = /Content Security Policy|Trusted|Refused to/i.test(texto);
    // Fallos de red provocados por la propia prueba (sin conexión, 500 forzado, clave mala).
    const esperado = /ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED|ERR_CONNECTION_REFUSED|ERR_FAILED|status of (400|500)|WebSocket/i.test(texto);
    const revocada = dispositivo.permite403 && /status of 403/.test(texto); // La sesión borrada a propósito.
    if (csp || (!esperado && !revocada)) avisosConsola.push(`${dispositivo.nombre}: ${texto.slice(0, 250)}`);
  };
  pagina.on('console', (m) => m.type() === 'error' && anotar(`${m.text()} ${m.location().url ?? ''}`));
  pagina.on('pageerror', (e) => anotar(`pageerror ${e.message}`));
  pagina.on('request', (r) => {
    const cuerpo = r.postData();
    cuerposEnviados.push({ de: dispositivo.nombre, url: r.url(), cuerpo: cuerpo ?? '' });
  });
  pagina.on('websocket', (ws) => ws.on('framesent', (f) => cuerposEnviados.push({ de: dispositivo.nombre, url: ws.url(), cuerpo: String(f.payload) })));
}

// La función de precios no está en el Supabase local (daría 503 y un error de consola): se simula sin
// ningún precio, así las inversiones de los datos de ejemplo conservan su valor.
function simularPrecios(ruta) {
  const cabeceras = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' };
  if (ruta.request().method() === 'OPTIONS') return ruta.fulfill({ status: 204, headers: cabeceras });
  const { accion, valores = [] } = ruta.request().postDataJSON();
  const json = accion === 'buscar' ? { resultados: [] } : { precios: [], fallos: valores.map(({ clave }) => ({ clave, motivo: 'no-encontrado' })) };
  return ruta.fulfill({ headers: cabeceras, json });
}

async function abrirDispositivo(nombre, tipo, servidor) {
  // Sin animaciones: si Playwright pulsa mientras una pestaña aún se desliza, desplaza la pantalla de lado.
  const contexto = await navegador.newContext({ ...AGENTES[tipo], locale: 'es-ES', colorScheme: 'light', reducedMotion: 'reduce' });
  contexto.setDefaultTimeout(ESPERA);
  await contexto.route('**/functions/v1/precios', simularPrecios);
  const dispositivo = { nombre, tipo, contexto, servidor, dialogos: [] };
  dispositivo.p = await contexto.newPage();
  vigilar(dispositivo, dispositivo.p);
  await dispositivo.p.goto(servidor.url);
  return dispositivo;
}

// ---------------------------------------------------------------- Ayudas de pantalla
const visible = (localizador) => localizador.filter({ visible: true }).first();
const boton = (p, name, exact = true) => visible(p.getByRole('button', { name, exact }));
const texto = (p, t) => visible(p.getByText(t));
const ver = (localizador, ms = ESPERA) => localizador.waitFor({ state: 'visible', timeout: ms });
const noVer = (localizador, ms = ESPERA) => hasta(async () => (await localizador.filter({ visible: true }).count()) === 0, 'sigue visible', ms);
const escapar = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const dinero = (importe) => escapar(importe) + '\\s€';
const PESTANAS = /\/(resumen|movimientos|plan|configuracion)?$/;

async function capturar(p, nombre, centrar, carpeta = CAPTURAS) {
  // Deja a la vista (centrado) lo que interesa de la foto.
  if (centrar) await visible(p.getByText(centrar)).evaluate((e) => e.scrollIntoView({ block: 'center' }));
  for (const modo of ['light', 'dark']) {
    await p.emulateMedia({ colorScheme: modo });
    await p.waitForTimeout(350); // Solo para la foto: deja acabar las transiciones.
    await p.screenshot({ path: `${carpeta}/${nombre}-${modo === 'light' ? 'claro' : 'oscuro'}.png` });
  }
  await p.emulateMedia({ colorScheme: 'light' });
}

// Vuelve a las pestañas (cerrando formularios) y abre una.
async function pestana(p, nombre) {
  for (let i = 0; i < 4 && !PESTANAS.test(new URL(p.url()).pathname); i++) {
    await p.goBack();
    await p.waitForTimeout(150);
  }
  await visible(p.getByRole('tab', { name: nombre })).click();
}

// Indicador de la cabecera.
const indicador = (p) => visible(p.getByRole('button', { name: /^Sincronización: / }));
async function esperarEstado(p, patron, ms = ESPERA) {
  let ultimo = '';
  await hasta(async () => {
    ultimo = (await indicador(p).getAttribute('aria-label', { timeout: 500 })) ?? '';
    return patron.test(ultimo);
  }, `el indicador no llega a ${patron}`, ms).catch((e) => {
    throw new Error(`${e.message}; dice «${ultimo}»`);
  });
}
const sincronizado = (p, ms) => esperarEstado(p, /: Sincronizado\./, ms);

async function enAjustes(p) {
  await pestana(p, 'Ajustes');
  await ver(boton(p, 'Cerrar sesión'));
}

// ---------------------------------------------------------------- Cuenta de usuario
let numeroUsuario = 0;
function usuarioNuevo() {
  numeroUsuario += 1;
  const correo = secreto(`e2e-${TANDA}-${numeroUsuario}@ejemplo.test`);
  return { correo, clave: secreto(`Clave-${TANDA}-${numeroUsuario}!Xy9`), nuevo: true };
}

// Crea en la base de datos una invitación de un solo uso y devuelve su código.
function invitacionPorSql({ puedeInvitar = false } = {}) {
  // Sin la base de datos local no se pueden crear cuentas nuevas.
  if (!BASE_DATOS) throw new Error('Para crear cuentas nuevas hace falta BD_LOCAL (crea las invitaciones)');
  // 20 letras de Crockford en grupos de 5, como en la app.
  const codigo = Array.from(randomBytes(20), (b) => '0123456789ABCDEFGHJKMNPQRSTVWXYZ'[b & 31]).join('').match(/.{5}/g).join('-');
  // En la base de datos solo se guarda la huella.
  const huella = createHash('sha256').update(`auren-invitacion-v1|${codigo}`).digest('hex');
  sql(`insert into public.invitaciones (codigo_hash, puede_invitar) values (${literal(huella)}, ${puedeInvitar})`);
  // El código.
  return codigo;
}

async function escribirEntrada(p, { correo, clave }) {
  await visible(p.getByLabel('Correo', { exact: true })).fill(correo);
  await visible(p.getByLabel('Contraseña', { exact: true })).fill(clave);
}

// Entra (creando la cuenta si es nueva) y espera a la pantalla que toque. Devuelve el código si sale.
async function acceder(p, usuario, { alta = usuario.nuevo, foto } = {}) {
  await ver(boton(p, 'Crear una cuenta'));
  if (alta) await boton(p, 'Crear una cuenta').click();
  await escribirEntrada(p, usuario);
  if (alta) await visible(p.getByLabel('Repite la contraseña', { exact: true })).fill(usuario.clave);
  // El alta necesita una invitación.
  if (alta) await visible(p.getByLabel('Código de invitación', { exact: true })).fill(invitacionPorSql());
  await boton(p, alta ? 'Crear cuenta' : 'Entrar').click();
  const destino = await hasta(async () => {
    if (await texto(p, 'Tu código de recuperación').isVisible()) return 'codigo';
    if (await texto(p, 'Tus datos de este dispositivo').isVisible()) return 'primera';
    if ((await indicador(p).count()) > 0) return 'dentro';
    return null;
  }, 'no se ha entrado');
  usuario.nuevo = false;
  if (destino !== 'codigo') return { destino };
  const codigo = secreto((await visible(p.getByText(/^[0-9A-Z]{4}(-[0-9A-Z]{4}){7}$/)).textContent()).trim());
  if (foto) await capturar(p, foto);
  await visible(p.getByRole('checkbox')).click();
  await boton(p, 'Continuar').click();
  const siguiente = await hasta(async () => {
    if (await texto(p, 'Tus datos de este dispositivo').isVisible()) return 'primera';
    if ((await indicador(p).count()) > 0) return 'dentro';
    return null;
  }, 'no se ha pasado del código');
  return { destino: siguiente, codigo };
}

// Con cuentas reales ya usadas: dejarlas vacías antes de empezar.
async function vaciarCuenta(d) {
  await sincronizado(d.p);
  await enAjustes(d.p);
  await boton(d.p, 'Borrar todos los datos').click();
  const freno = boton(d.p.getByRole('dialog'), 'Borrar en todos los dispositivos');
  await ver(freno, 4000).then(() => freno.click()).catch(() => {});
  await sincronizado(d.p);
}

// ---------------------------------------------------------------- Acciones de la app
async function crearCuentaBancaria(p, nombre, saldo) {
  await pestana(p, 'Inicio');
  await boton(p, /^(Añadir mi primera cuenta|Añadir cuenta)$/).click();
  await visible(p.getByLabel('Nombre', { exact: true })).fill(nombre);
  await visible(p.getByLabel('Saldo actual', { exact: true })).fill(saldo);
  await boton(p, 'Guardar').click();
  await ver(boton(p, new RegExp(`^${escapar(nombre)}: `)));
}
const saldo = (p, cuenta, importe) => boton(p, new RegExp(`^${escapar(cuenta)}: ${dinero(importe)}`));
const fila = (p, nota) => boton(p, new RegExp(`^${escapar(nota)} `));
const filaCon = (p, nota, importe) => boton(p, new RegExp(`^${escapar(nota)} .*[−+]${dinero(importe)}`));

async function apuntar(p, tipo, importe, nota, cuenta) {
  await pestana(p, 'Movimientos');
  await boton(p, 'Apuntar').click();
  await boton(p, new RegExp(`^${tipo}\\. `)).click();
  await visible(p.getByLabel('Importe', { exact: true })).fill(importe);
  if (cuenta) await visible(p.getByRole('radio', { name: cuenta, exact: true })).click();
  await visible(p.getByLabel('Nota (opcional)', { exact: true })).fill(nota);
  await boton(p, 'Guardar').click();
  await ver(fila(p, nota));
}
async function editar(p, nota, { importe, notaNueva }) {
  await pestana(p, 'Movimientos');
  await fila(p, nota).click();
  if (importe) await visible(p.getByLabel('Importe', { exact: true })).fill(importe);
  if (notaNueva) await visible(p.getByLabel('Nota (opcional)', { exact: true })).fill(notaNueva);
  await boton(p, 'Guardar').click();
  await ver(fila(p, notaNueva ?? nota));
}
async function borrar(p, nota) {
  await pestana(p, 'Movimientos');
  await fila(p, nota).click();
  await boton(p, 'Eliminar movimiento').click();
  await noVer(p.getByRole('button', { name: new RegExp(`^${escapar(nota)} `) }));
}
const contarFilas = (p) => p.getByRole('button', { name: /[−+][\d.]+,\d\d\s€$/ }).filter({ visible: true }).count();

async function revisarCambios(d) {
  await enAjustes(d.p);
  await boton(d.p, /^Revisar cambios \(\d+\)$/).click();
  await ver(texto(d.p, /Se cambió a la vez|Se borró en/));
}

async function desconectar(...ds) {
  for (const d of ds) await d.contexto.setOffline(true);
}
async function conectar(d) {
  await d.contexto.setOffline(false);
}
// Espera a que la app abra sin internet (service worker listo y al mando).
async function esperarCopiaSinConexion(p) {
  await hasta(() => p.evaluate(async () => Boolean((await navigator.serviceWorker.ready) && navigator.serviceWorker.controller)), 'no hay service worker');
}

// Todo lo que hay guardado en el navegador, convertido a texto.
function volcarAlmacenamiento(p) {
  return p.evaluate(async () => {
    const aTexto = (v) => {
      if (v instanceof ArrayBuffer || ArrayBuffer.isView(v)) return new TextDecoder().decode(v instanceof ArrayBuffer ? v : v.buffer);
      if (Array.isArray(v)) return v.map(aTexto).join(' ');
      if (v && typeof v === 'object') return Object.entries(v).map(([k, x]) => `${k}=${aTexto(x)}`).join(' ');
      return String(v);
    };
    const partes = [`local ${aTexto({ ...localStorage })}`, `sesion ${aTexto({ ...sessionStorage })}`, `cookies ${document.cookie}`];
    for (const { name } of await indexedDB.databases()) {
      const bd = await new Promise((ok, mal) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); r.onerror = mal; });
      for (const almacen of bd.objectStoreNames) {
        const pedir = (op) => new Promise((ok) => { const r = bd.transaction(almacen).objectStore(almacen)[op](); r.onsuccess = () => ok(r.result); });
        partes.push(`${name}/${almacen} claves=${aTexto(await pedir('getAllKeys'))} valores=${aTexto(await pedir('getAll'))}`);
      }
      bd.close();
    }
    return partes.join('\n');
  });
}

function filasEnBase(correo) {
  const sql = `select count(*) from public.registros r join auth.users u on u.id = r.usuario_id where u.email = '${enServidor(correo).replace(/'/g, "''")}'`;
  return Number(execFileSync('psql', [BASE_DATOS, '-tAc', sql]).toString().trim());
}

// =============================================================================
// GRUPOS DE ESCENARIOS (cada uno con su usuario; se ejecutan a la vez)
// =============================================================================

// Abre A y B con la misma cuenta.
async function pareja(prefijo, usuario, servidorA, servidorB) {
  const a = await abrirDispositivo(`${prefijo}-A`, 'movil', servidorA);
  const b = await abrirDispositivo(`${prefijo}-B`, 'ordenador', servidorB ?? servidorA);
  await acceder(a.p, usuario);
  await sincronizado(a.p);
  if (CUENTAS.length) await vaciarCuenta(a);
  await acceder(b.p, usuario, { alta: false });
  await sincronizado(b.p);
  return [a, b];
}

// ---------- Grupo 1: escenarios 1, 2, 3 y 4 ----------
async function grupo1(usuario) {
  const servidor = await urlPropia();
  const a = await abrirDispositivo('g1-A', 'movil', servidor);
  const b = await abrirDispositivo('g1-B', 'ordenador', servidor);
  const ambas = [a.p, b.p];

  await comprobar(1, 'Sin sesión solo se ve la entrada (A y B, también con direcciones directas)', async () => {
    for (const d of [a, b]) {
      for (const ruta of ['', 'movimientos', 'cuenta/x', 'configuracion']) {
        await d.p.goto(servidor.url + ruta);
        await ver(boton(d.p, 'Entrar'));
        exigir((await d.p.getByRole('tab').count()) === 0, `${d.nombre} /${ruta} enseña pestañas`);
        const cuerpo = await d.p.locator('body').innerText();
        exigir(!/Movimientos|Ajustes|Dinero total|€/.test(cuerpo), `${d.nombre} /${ruta} enseña contenido`);
      }
      await d.p.goto(servidor.url);
    }
    await ver(boton(a.p, 'Entrar'));
    await capturar(a.p, 'movil-entrada');
    await capturar(b.p, 'ordenador-entrada');
  }, ambas);

  await comprobar(2, 'Contraseña incorrecta da un error claro', async () => {
    await ver(boton(b.p, 'Entrar'));
    await escribirEntrada(b.p, { correo: usuario.correo, clave: 'esta-no-es-la-buena-123' });
    await boton(b.p, 'Entrar').click();
    await ver(texto(b.p, 'El correo o la contraseña no son correctos.'));
    await capturar(a.p, 'movil-entrada-b');
    await capturar(b.p, 'ordenador-clave-mala');
    await b.p.reload();
  }, ambas);

  await comprobar(2, 'Alta en A con código de recuperación y entrada en B', async () => {
    await ver(boton(a.p, 'Crear una cuenta'));
    await boton(a.p, 'Crear una cuenta').click();
    await capturar(a.p, 'movil-crear-cuenta');
    await a.p.reload();
    const era = usuario.nuevo;
    const r = await acceder(a.p, usuario, { foto: 'movil-codigo' });
    exigir(!era || r.codigo, 'no se ha enseñado el código de recuperación');
    await sincronizado(a.p);
    if (CUENTAS.length) await vaciarCuenta(a);
    await acceder(b.p, usuario, { alta: false });
    await sincronizado(b.p);
    await pestana(a.p, 'Inicio');
    await capturar(a.p, 'movil-inicio-sincronizado');
  }, ambas);

  const cuenta = secreto('Nomina Zafiro');
  const gasto = secreto('Cena Jazmin');
  const ingreso = secreto('Paga Girasol');
  ['4321,57', '4321.57', '76,43', '76.43', '81,19', '81.19'].forEach(secreto);

  await comprobar(3, 'Cuenta creada en A aparece en B', async () => {
    await pestana(b.p, 'Inicio');
    await crearCuentaBancaria(a.p, cuenta, '4321,57');
    return propagacion(() => ver(saldo(b.p, cuenta, '4.321,57')));
  }, ambas);
  await comprobar(3, 'Gasto apuntado en A aparece en B', async () => {
    await pestana(b.p, 'Movimientos');
    await apuntar(a.p, 'Gasto', '76,43', gasto);
    return propagacion(() => ver(filaCon(b.p, gasto, '76,43')));
  }, ambas);
  await comprobar(3, 'Ingreso apuntado en B aparece en A', async () => {
    await pestana(a.p, 'Movimientos');
    await apuntar(b.p, 'Ingreso', '250,00', ingreso);
    return propagacion(() => ver(filaCon(a.p, ingreso, '250,00')));
  }, ambas);
  await comprobar(3, 'Los saldos coinciden en A y B', async () => {
    for (const d of [a, b]) {
      await pestana(d.p, 'Inicio');
      await ver(saldo(d.p, cuenta, '4.495,14'));
    }
    await capturar(b.p, 'ordenador-inicio');
  }, ambas);

  const editado = secreto('Cena Magnolia');
  await comprobar(4, 'Editar en A (importe y nota) llega a B', async () => {
    await pestana(b.p, 'Movimientos');
    await editar(a.p, gasto, { importe: '81,19', notaNueva: editado });
    return propagacion(() => ver(filaCon(b.p, editado, '81,19')));
  }, ambas);
  await comprobar(4, 'Borrar en B lo quita de A', async () => {
    await pestana(a.p, 'Movimientos');
    await borrar(b.p, editado);
    return propagacion(() => noVer(a.p.getByRole('button', { name: new RegExp(`^${editado} `) })));
  }, ambas);
  await comprobar(4, 'Lo borrado no reaparece tras recargar y sincronizar varias veces', async () => {
    for (const d of [a, b]) {
      await d.p.reload();
      for (let i = 0; i < 3; i++) {
        await enAjustes(d.p);
        await boton(d.p, 'Sincronizar ahora').click();
        await sincronizado(d.p);
      }
      await pestana(d.p, 'Movimientos');
      await ver(fila(d.p, ingreso));
      exigir((await d.p.getByRole('button', { name: new RegExp(`^(${editado}|${gasto}) `) }).count()) === 0, `${d.nombre}: ha reaparecido`);
    }
    await enAjustes(a.p);
    await capturar(a.p, 'movil-ajustes-sync', /^Última sincronización/);
    await enAjustes(b.p);
    await capturar(b.p, 'ordenador-ajustes-sync', /^Última sincronización/);
    // Indicador en error (se fuerza un fallo del servidor en A).
    await a.contexto.route(/\/rest\/v1\//, (r) => r.fulfill({ status: 500, body: '{"message":"fallo de prueba"}' }));
    await boton(a.p, 'Sincronizar ahora').click();
    await esperarEstado(a.p, /: Error\./);
    await capturar(a.p, 'movil-ajustes-error', /^Última sincronización/);
    await a.contexto.unroute(/\/rest\/v1\//);
    await boton(a.p, 'Reintentar').click();
    await sincronizado(a.p);
  }, ambas);
}

// ---------- Grupo 2: escenarios 5, 6 y 7 (sin conexión y conflictos) ----------
async function grupo2(usuario) {
  const servidorA = await urlPropia(); // Propio, para poder apagarlo.
  const servidorB = await urlPropia();
  const [a, b] = await pareja('g2', usuario, servidorA, servidorB);
  const ambas = [a.p, b.p];
  const cuenta = secreto('Ahorro Turquesa');
  const [uno, dos, tres] = ['Luz Azahar', 'Bus Camelia', 'Cine Dalia'].map(secreto);

  await comprobar(5, 'Preparación: datos comunes en A y B', async () => {
    await crearCuentaBancaria(a.p, cuenta, '1000');
    await apuntar(a.p, 'Gasto', '10,00', uno);
    await apuntar(a.p, 'Gasto', '20,00', dos);
    await pestana(b.p, 'Movimientos');
    await ver(fila(b.p, uno));
    await ver(fila(b.p, dos));
    await sincronizado(a.p);
    await esperarCopiaSinConexion(a.p);
  }, ambas);

  await comprobar(5, 'Sin conexión en A: crear, editar y borrar; el indicador lo dice', async () => {
    await servidorA.apagar();
    await desconectar(a);
    await apuntar(a.p, 'Gasto', '30,00', tres);
    await editar(a.p, uno, { importe: '11,00' });
    await borrar(a.p, dos);
    await esperarEstado(a.p, /Sin conexión|pendiente/i);
    const corto = await indicador(a.p).getAttribute('aria-label');
    await capturar(a.p, 'movil-sin-conexion');
    await enAjustes(a.p);
    await ver(texto(a.p, /3 cambios pendientes · sin conexión/));
    await capturar(a.p, 'movil-ajustes-sin-conexion', /^Última sincronización/);
    return `cabecera: «${corto.replace(/^Sincronización: |\. Ver el detalle$/g, '')}» (Ajustes sí dice el número)`;
  }, ambas);

  await comprobar(5, 'Cerrar y reabrir A sin conexión conserva los cambios', async () => {
    await a.p.waitForTimeout(800); // Lo que tarda una persona en cerrar (la app guarda con retardo).
    await a.p.close();
    a.p = await a.contexto.newPage();
    vigilar(a, a.p);
    await a.p.goto(servidorA.url);
    await pestana(a.p, 'Movimientos');
    await ver(filaCon(a.p, tres, '30,00'));
    await ver(filaCon(a.p, uno, '11,00'));
    exigir((await a.p.getByRole('button', { name: new RegExp(`^${dos} `) }).count()) === 0, 'el borrado se ha perdido');
  }, [a.p]);

  const enB = secreto('Gym Hortensia');
  await comprobar(5, 'B cambia otras cosas y, al volver A, se junta todo en los dos', async () => {
    await apuntar(b.p, 'Gasto', '40,00', enB);
    await sincronizado(b.p);
    await servidorA.encender();
    await pestana(a.p, 'Movimientos');
    await conectar(a);
    for (const d of [a, b]) {
      await pestana(d.p, 'Movimientos');
      await ver(filaCon(d.p, tres, '30,00'));
      await ver(filaCon(d.p, uno, '11,00'));
      await ver(filaCon(d.p, enB, '40,00'));
      await noVer(d.p.getByRole('button', { name: new RegExp(`^${dos} `) }));
      await sincronizado(d.p);
      await pestana(d.p, 'Inicio');
      await ver(saldo(d.p, cuenta, '919,00'));
    }
  }, ambas);

  // Los dos sin conexión; luego vuelve A, después B.
  async function aLaVez(enA, enBDispositivo) {
    await desconectar(a, b);
    await enA();
    await enBDispositivo();
    await conectar(a);
    await sincronizado(a.p);
    await conectar(b);
    await hasta(async () => /Sincronizado|por revisar/.test((await indicador(b.p).getAttribute('aria-label')) ?? '') , 'B no termina de sincronizar');
  }

  await comprobar(6, 'Mismo gasto, importes distintos: mismo valor y «por revisar» en los dos', async () => {
    await pestana(a.p, 'Movimientos');
    await pestana(b.p, 'Movimientos');
    await aLaVez(() => editar(a.p, uno, { importe: '12,00' }), () => editar(b.p, uno, { importe: '13,00' }));
    await esperarEstado(b.p, /1 por revisar/);
    await esperarEstado(a.p, /1 por revisar/);
    for (const d of [a, b]) {
      await pestana(d.p, 'Movimientos');
      await ver(filaCon(d.p, uno, '12,00'));
    }
    await capturar(a.p, 'movil-indicador-por-revisar');
  }, ambas);
  await comprobar(6, 'La pantalla de cambios enseña las dos versiones; elegir la descartada la aplica en ambos', async () => {
    await revisarCambios(a);
    await revisarCambios(b);
    for (const d of [a, b]) {
      await ver(texto(d.p, /Importe: 12,00\s€/));
      await ver(texto(d.p, /Importe: 13,00\s€/));
    }
    await capturar(a.p, 'movil-conflicto');
    await capturar(b.p, 'ordenador-conflicto');
    await boton(a.p, 'Usar la otra versión').click();
    await ver(texto(a.p, 'No hay nada por revisar.'));
    await ver(texto(b.p, 'No hay nada por revisar.'));
    for (const d of [a, b]) {
      await pestana(d.p, 'Movimientos');
      await ver(filaCon(d.p, uno, '13,00'));
      await sincronizado(d.p);
    }
  }, ambas);
  const notaNueva = secreto('Cine Peonia');
  await comprobar(6, 'Campos distintos del mismo gasto (nota en A, importe en B) se juntan sin preguntar', async () => {
    await aLaVez(() => editar(a.p, tres, { notaNueva }), () => editar(b.p, tres, { importe: '33,00' }));
    for (const d of [a, b]) {
      await pestana(d.p, 'Movimientos');
      await ver(filaCon(d.p, notaNueva, '33,00'));
      await sincronizado(d.p);
    }
  }, ambas);

  await comprobar(7, 'Borrar en A y editar en B: queda borrado y avisado en los dos', async () => {
    await aLaVez(() => borrar(a.p, enB), () => editar(b.p, enB, { importe: '44,00' }));
    for (const d of [a, b]) {
      await esperarEstado(d.p, /1 por revisar/);
      await pestana(d.p, 'Movimientos');
      await noVer(d.p.getByRole('button', { name: new RegExp(`^${enB} `) }));
    }
  }, ambas);
  await comprobar(7, '«Recuperarlo» lo devuelve a los dos', async () => {
    await revisarCambios(b);
    await revisarCambios(a);
    await capturar(a.p, 'movil-conflicto-borrado');
    await capturar(b.p, 'ordenador-conflicto-borrado');
    await boton(b.p, 'Recuperarlo').click();
    await ver(texto(b.p, 'No hay nada por revisar.'));
    await ver(texto(a.p, 'No hay nada por revisar.'));
    for (const d of [a, b]) {
      await pestana(d.p, 'Movimientos');
      await ver(filaCon(d.p, enB, '44,00'));
      await sincronizado(d.p);
    }
  }, ambas);
}

// ---------- Grupo 3: escenarios 8, 9 y 14 ----------
async function grupo3(usuario) {
  const servidor = await urlPropia();
  const [a, b] = await pareja('g3', usuario, servidor);
  const ambas = [a.p, b.p];
  const cuenta = secreto('Corriente Ambar');
  const [gA, gB, sueldo, alquiler] = ['Pan Lavanda', 'Taxi Orquidea', 'Sueldo Petunia', 'Alquiler Romero'].map(secreto);

  await comprobar(8, 'Dos gastos sin conexión en la misma cuenta: el saldo cuenta los dos', async () => {
    await crearCuentaBancaria(a.p, cuenta, '500');
    await pestana(b.p, 'Inicio');
    await ver(saldo(b.p, cuenta, '500,00'));
    await desconectar(a, b);
    await apuntar(a.p, 'Gasto', '15,00', gA);
    await apuntar(b.p, 'Gasto', '25,00', gB);
    await conectar(a);
    await conectar(b);
    for (const d of [a, b]) {
      await pestana(d.p, 'Inicio');
      await ver(saldo(d.p, cuenta, '460,00'));
      await sincronizado(d.p);
    }
  }, ambas);

  async function crearFijo(p, anadir, nombre, etiquetaImporte, importe) {
    await pestana(p, 'Plan');
    await boton(p, anadir).click();
    await visible(p.getByLabel('Nombre', { exact: true })).fill(nombre);
    await visible(p.getByLabel(etiquetaImporte, { exact: true })).fill(importe);
    await boton(p, 'Guardar').click();
    await ver(boton(p, new RegExp(`^${escapar(nombre)} `)));
  }
  await comprobar(9, 'Marcar el mismo cobro y pago en los dos sin conexión: un solo movimiento de cada', async () => {
    await crearFijo(a.p, 'Añadir ingreso mensual', sueldo, 'Importe neto que recibes cada mes', '900');
    await crearFijo(a.p, 'Añadir gasto fijo', alquiler, 'Importe que pagas cada mes', '300');
    await pestana(b.p, 'Plan');
    await ver(boton(b.p, new RegExp(`^${sueldo} `)));
    await ver(boton(b.p, new RegExp(`^${alquiler} `)));
    await sincronizado(a.p);
    await desconectar(a, b);
    for (const d of [a, b]) {
      await pestana(d.p, 'Plan');
      await visible(d.p.getByRole('checkbox', { name: `Marcar ${sueldo} como cobrado` })).click();
      await visible(d.p.getByRole('checkbox', { name: `Marcar ${alquiler} como pagado` })).click();
    }
    await conectar(a);
    await sincronizado(a.p);
    await conectar(b);
    for (const d of [a, b]) {
      await sincronizado(d.p);
      await pestana(d.p, 'Movimientos');
      await ver(fila(d.p, sueldo));
      const n = await d.p.getByRole('button', { name: new RegExp(`^(${sueldo}|${alquiler}) `) }).filter({ visible: true }).count();
      exigir(n === 2, `${d.nombre}: hay ${n} movimientos de los fijos (deberían ser 2)`);
      await pestana(d.p, 'Inicio');
      await ver(saldo(d.p, cuenta, '1.060,00'));
    }
    await pestana(a.p, 'Plan');
    await capturar(a.p, 'movil-plan');
  }, ambas);

  await comprobar(14, 'Segunda pestaña avisa y «Usar aquí» funciona sin perder datos', async () => {
    const primera = a.p;
    await pestana(primera, 'Movimientos');
    const segunda = await a.contexto.newPage();
    vigilar(a, segunda);
    await segunda.goto(servidor.url);
    await ver(texto(segunda, 'La app está abierta en otra pestaña'));
    await capturar(segunda, 'movil-otra-pestana');
    // Algo recién escrito en la primera, justo antes de cambiar de pestaña.
    const rapido = secreto('Flor Ultima');
    await apuntar(primera, 'Gasto', '1,00', rapido);
    await boton(segunda, 'Usar aquí').click();
    await ver(texto(primera, 'La app está abierta en otra pestaña'));
    await pestana(segunda, 'Movimientos');
    await ver(fila(segunda, rapido));
    await ver(fila(segunda, gA));
    await pestana(b.p, 'Movimientos');
    await ver(fila(b.p, rapido));
    a.p = segunda;
    await primera.close();
  }, ambas);
}

// ---------- Grupo 4: escenarios 10 y 12 ----------
async function grupo4(usuario, otro) {
  const servidor = await urlPropia();
  const meterInventados = (d) => meterDatosInventados(d);
  const c = await abrirDispositivo('g4-C', 'movil', servidor);
  const d = await abrirDispositivo('g4-D', 'ordenador', servidor);
  let movimientosC = 0;
  let filasC = 0;
  ['Menú del día', 'Zapatillas', 'Cuenta nómina', 'Viaje a Japón'].forEach(secreto);

  await comprobar(10, 'Primera subida desde C: resumen, unir y sube todo', async () => {
    if (CUENTAS.length) {
      const limpia = await abrirDispositivo('g4-limpieza', 'ordenador', servidor);
      await acceder(limpia.p, usuario);
      await vaciarCuenta(limpia);
      await limpia.contexto.close();
    }
    await meterInventados(c);
    const r = await acceder(c.p, usuario, { foto: undefined });
    exigir(r.destino === 'primera', `después de entrar sale «${r.destino}» en vez del resumen`);
    await ver(texto(c.p, /^\d+ para subir$/));
    exigir((await c.p.getByText(/en los dos|solo en la nube/).count()) === 0, "con la nube vacía no debe hablar de «en los dos»");
    await capturar(c.p, 'movil-primera-vez');
    await boton(c.p, /^(Subir a mi cuenta|Unir y subir)$/).click();
    await sincronizado(c.p);
    await pestana(c.p, 'Movimientos');
    await ver(fila(c.p, 'Menú del día'));
    movimientosC = await contarFilas(c.p);
    if (BASE_DATOS) filasC = filasEnBase(usuario.correo);
    return `${movimientosC} movimientos este mes${BASE_DATOS ? `, ${filasC} filas en la base` : ''}`;
  }, [c.p]);

  await comprobar(10, 'D con los mismos datos: el resumen dice que ya estaban y no hay duplicados', async () => {
    await meterInventados(d);
    const r = await acceder(d.p, usuario, { alta: false });
    exigir(r.destino === 'primera', `sale «${r.destino}» en vez del resumen`);
    await ver(texto(d.p, /en los dos/));
    const resumen = (await d.p.getByText(/solo aquí ·/).allInnerTexts()).join(' / ');
    exigir(!/(^|\/ )[1-9]\d* solo aquí/.test(resumen), `hay cosas «solo aquí»: ${resumen}`);
    await capturar(d.p, 'ordenador-primera-vez');
    await boton(d.p, 'Unir y subir').click();
    await sincronizado(d.p);
    await pestana(d.p, 'Movimientos');
    await ver(fila(d.p, 'Menú del día'));
    const n = await contarFilas(d.p);
    exigir(n === movimientosC, `D ve ${n} movimientos y C ${movimientosC}`);
    await pestana(c.p, 'Movimientos');
    exigir((await contarFilas(c.p)) === movimientosC, 'C tiene duplicados');
    if (BASE_DATOS) exigir(filasEnBase(usuario.correo) === filasC, `la base pasa de ${filasC} a ${filasEnBase(usuario.correo)} filas`);
    return resumen;
  }, [c.p, d.p]);

  await comprobar(10, 'La copia previa existe y se puede recuperar (en los dos)', async () => {
    const extra = secreto('Extra Violeta');
    await apuntar(d.p, 'Gasto', '5,55', extra);
    await pestana(c.p, 'Movimientos');
    await ver(fila(c.p, extra));
    await enAjustes(d.p);
    await ver(texto(d.p, /Copia previa del/));
    await boton(d.p, 'Recuperar la copia previa').click();
    await ver(texto(d.p, 'Copia previa recuperada.'));
    await noVer(c.p.getByRole('button', { name: new RegExp(`^${extra} `) }));
    await sincronizado(d.p);
  }, [c.p, d.p]);

  const pendiente = secreto('Gasto Pendiente Iris');
  await comprobar(12, 'Cerrar sesión con cambios pendientes avisa', async () => {
    await desconectar(c);
    await apuntar(c.p, 'Gasto', '7,77', pendiente);
    await enAjustes(c.p);
    await boton(c.p, 'Cerrar sesión').click();
    await ver(texto(c.p, /Tienes 1 cambio pendiente/));
    await capturar(c.p, 'movil-cerrar-con-pendientes');
    await boton(c.p, 'Cerrar').click();
    await conectar(c);
    await sincronizado(c.p);
  }, [c.p]);

  await comprobar(12, 'Tras cerrar sesión no queda nada legible (localStorage e IndexedDB)', async () => {
    await enAjustes(c.p);
    await boton(c.p, 'Cerrar sesión').click();
    await ver(boton(c.p, 'Entrar'));
    const volcado = await volcarAlmacenamiento(c.p);
    const encontrados = [...SECRETOS, usuario.correo].filter((s) => volcado.includes(s));
    exigir(encontrados.length === 0, `aparece en claro: ${encontrados.slice(0, 5).join(', ')}`);
    return `${volcado.length} caracteres revisados`;
  }, [c.p]);

  if (!otro) omitir(12, 'Otra cuenta en el mismo dispositivo no ve nada', 'hace falta una segunda cuenta');
  else {
    await comprobar(12, 'Otra cuenta en el mismo dispositivo no ve nada de la anterior', async () => {
      const r = await acceder(c.p, otro);
      if (r.destino === 'primera') throw new Error('ofrece subir datos de la cuenta anterior');
      await sincronizado(c.p);
      for (const [p, ancla] of [['Inicio', /./], ['Movimientos', /./], ['Plan', /./]]) {
        await pestana(c.p, p);
        await ver(texto(c.p, ancla));
        const cuerpo = await c.p.locator('body').innerText();
        const visto = [...SECRETOS].filter((s) => s !== otro.correo && cuerpo.includes(s));
        exigir(visto.length === 0, `en ${p} se ve: ${visto.join(', ')}`);
      }
    }, [c.p]);
  }
}

// ---------- Grupo 5: escenarios 11 y 13 ----------
async function grupo5(usuario) {
  const servidor = await urlPropia();
  let a;
  let b;
  let codigo;
  const ejemplo = 'Menú del día';

  await comprobar(11, 'Preparación: datos de ejemplo en A llegan a B', async () => {
    a = await abrirDispositivo('g5-A', 'movil', servidor);
    b = await abrirDispositivo('g5-B', 'ordenador', servidor);
    ({ codigo } = await acceder(a.p, usuario));
    await sincronizado(a.p);
    if (CUENTAS.length) await vaciarCuenta(a);
    await acceder(b.p, usuario, { alta: false });
    await enAjustes(a.p);
    await boton(a.p, 'Cargar datos de ejemplo').click();
    await pestana(b.p, 'Movimientos');
    await ver(fila(b.p, ejemplo));
    await sincronizado(a.p);
  }, []);
  if (!a) return;

  await comprobar(11, '«Borrar todos los datos» pregunta antes de borrar en los demás; recuperar lo devuelve', async () => {
    const antes = await contarFilas(b.p);
    await enAjustes(a.p);
    await boton(a.p, 'Borrar todos los datos').click();
    await ver(texto(a.p, '¿Borrar en todas partes?'));
    await capturar(a.p, 'movil-borrado-masivo');
    exigir((await contarFilas(b.p)) === antes, 'B ya ha perdido datos antes de responder');
    // El mismo botón está también en la tarjeta de detrás: se pulsa el de la ventana.
    await boton(a.p.getByRole('dialog'), 'Recuperar desde la nube').click();
    await sincronizado(a.p);
    await pestana(a.p, 'Movimientos');
    await ver(fila(a.p, ejemplo));
    exigir((await contarFilas(a.p)) === antes, `A recupera ${await contarFilas(a.p)} de ${antes}`);
    exigir((await contarFilas(b.p)) === antes, 'B ha cambiado');
  }, [a.p, b.p]);

  if (CUENTAS.length) return omitir(13, 'He olvidado la contraseña', 'con cuentas reales no se puede leer el correo');
  await comprobar(13, 'Olvidé la contraseña: correo, enlace, código, clave nueva y datos en un dispositivo nuevo', async () => {
    exigir(codigo, 'no se guardó el código de recuperación');
    const e = await abrirDispositivo('g5-E', 'movil', servidor);
    await boton(e.p, 'He olvidado la contraseña').click();
    await visible(e.p.getByLabel('Correo', { exact: true })).fill(usuario.correo);
    await capturar(e.p, 'movil-olvidada');
    await boton(e.p, 'Enviar enlace').click();
    await ver(texto(e.p, /te hemos enviado un enlace/));
    const enlace = await hasta(async () => {
      const lista = await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${enServidor(usuario.correo)}`)}`)).json();
      if (!lista.messages?.length) return null;
      const correo = await (await fetch(`${MAILPIT}/api/v1/message/${lista.messages[0].ID}`)).json();
      return (correo.HTML || correo.Text).match(/https?:\/\/[^"'\s<>)]*\/auth\/v1\/verify[^"'\s<>)]*/)?.[0].replace(/&amp;/g, '&');
    }, 'no llega el correo');
    // El Supabase local solo admite volver a su dirección por defecto: se conserva lo de detrás de «#».
    const destino = (await fetch(enlace, { redirect: 'manual' })).headers.get('location');
    const direccion = destino.startsWith(servidor.url) ? destino : `${servidor.url}${destino.slice(destino.indexOf('#'))}`;
    await e.p.goto('about:blank');
    await e.p.goto(direccion);
    await ver(boton(e.p, 'Guardar contraseña'));
    // Los tokens del correo no se quedan en la dirección, ni al abrir ni después.
    exigir(direccion.includes('access_token'), 'el enlace no traía tokens: la comprobación no vale');
    await sinTokens(e.p, 'al abrir');
    await e.p.waitForTimeout(2000); // Espera fija: se comprueba que no reaparecen.
    await sinTokens(e.p, '2 s después');
    await capturar(e.p, 'movil-recuperar');
    const nueva = secreto(`Nueva-${TANDA}!Qz7`);
    await visible(e.p.getByLabel('Código de recuperación', { exact: true })).fill(codigo);
    await visible(e.p.getByLabel('Contraseña nueva', { exact: true })).fill(nueva);
    await visible(e.p.getByLabel('Repite la contraseña', { exact: true })).fill(nueva);
    await boton(e.p, 'Guardar contraseña').click();
    await sincronizado(e.p);
    await pestana(e.p, 'Movimientos');
    await ver(fila(e.p, ejemplo));
    const f = await abrirDispositivo('g5-F', 'ordenador', servidor);
    await acceder(f.p, { correo: usuario.correo, clave: nueva }, { alta: false });
    await pestana(f.p, 'Movimientos');
    await ver(fila(f.p, ejemplo));
    return destino.startsWith(servidor.url) ? '' : `el enlace volvía a ${new URL(destino).origin} (ajuste del Supabase local)`;
  }, []);
}

// Ni la dirección, ni el historial, ni las entradas de «performance» llevan los tokens. Excepción: la entrada
// «navigation» guarda la dirección con la que se cargó la página y JavaScript no puede cambiarla ni borrarla.
async function sinTokens(p, cuando) {
  // Las direcciones del historial del navegador (atrás y adelante).
  const depurador = await p.context().newCDPSession(p);
  const paginas = (await depurador.send('Page.getNavigationHistory')).entries.map((e) => e.url);
  await depurador.detach();
  // Dónde aparecen.
  const donde = await p.evaluate(() =>
    Object.entries({
      direccion: location.href, // La barra.
      historial: JSON.stringify(history.state), // Estado de la entrada actual.
      performance: performance.getEntries().filter((e) => e.entryType !== 'navigation').map((e) => e.name).join('\n'), // Recursos y demás.
    })
      .filter(([, valor]) => valor.includes('access_token'))
      .map(([clave]) => clave),
  );
  if (paginas.some((url) => url.includes('access_token'))) donde.push('historial del navegador');
  // En ninguna parte.
  exigir(donde.length === 0, `${cuando}: access_token en ${donde.join(', ')}`);
}

// ---------------------------------------------------------------- Ayudas de los grupos 6 a 11
// Consulta a la base del Supabase local (solo con BD_LOCAL).
const sql = (consulta) => execFileSync('psql', [BASE_DATOS, '-tAc', consulta]).toString().trim();
const literal = (valor) => `'${valor.replace(/'/g, "''")}'`; // Texto entre comillas para SQL.
const idUsuario = (correo) => `(select id from auth.users where email = ${literal(enServidor(correo))})`; // Su id.
// Fotos cifradas que hay en el almacén del usuario.
const fotosEnAlmacen = (correo) => Number(sql(`select count(*) from storage.objects where bucket_id = 'tickets' and name like ${idUsuario(correo)}::text || '/%'`));
const esperarAlmacen = async (correo, n) => {
  await hasta(() => fotosEnAlmacen(correo) === n, `el almacén no llega a ${n} fotos`);
};

// Una foto JPEG inventada, dibujada en el propio navegador.
async function fotoInventada(p) {
  const base64 = await p.evaluate(() => {
    const lienzo = document.createElement('canvas');
    lienzo.width = 600;
    lienzo.height = 900;
    const c = lienzo.getContext('2d');
    c.fillStyle = '#fdfaf0';
    c.fillRect(0, 0, 600, 900);
    c.fillStyle = '#222';
    c.font = '40px sans-serif';
    ['TICKET INVENTADO', 'Pan ........ 1,20', 'Leche ...... 0,95', 'TOTAL ...... 2,15'].forEach((t, i) => c.fillText(t, 40, 100 + i * 80));
    return lienzo.toDataURL('image/jpeg', 0.8).split(',')[1];
  });
  return Buffer.from(base64, 'base64');
}

const miniatura = (p, n = 1) => visible(p.getByLabel(`Ver la foto ${n}`, { exact: true }));

// Adjunta una foto a un movimiento usando el selector de archivos, como una persona.
async function adjuntarFoto(p, nota) {
  await pestana(p, 'Movimientos');
  await fila(p, nota).click();
  const selector = p.waitForEvent('filechooser');
  await boton(p, 'Añadir foto').click();
  await (await selector).setFiles({ name: 'ticket.jpg', mimeType: 'image/jpeg', buffer: await fotoInventada(p) });
  await ver(miniatura(p));
  await boton(p, 'Guardar').click();
  await ver(fila(p, nota));
}

// Abre un movimiento hasta que tenga las fotos esperadas (lo de otro dispositivo tarda un poco).
async function abrirConFotos(p, nota, cuantas) {
  await hasta(async () => {
    await pestana(p, 'Movimientos');
    await fila(p, nota).click();
    await ver(boton(p, 'Eliminar movimiento'), 3000);
    await p.waitForTimeout(150);
    if ((await p.getByLabel(/^Ver la foto \d$/).filter({ visible: true }).count()) === cuantas) return true;
    await p.goBack();
    return false;
  }, `«${nota}» no llega a tener ${cuantas} fotos`);
}

// La foto del visor se ha descifrado y es una imagen de verdad.
async function verEnVisor(p) {
  await miniatura(p).click();
  const foto = visible(p.getByLabel('Foto del ticket', { exact: true }));
  await ver(foto);
  await hasta(() => foto.evaluate((e) => (e.matches('img') ? e : e.querySelector('img'))?.naturalWidth > 0), 'la foto no se dibuja');
}

// Deja en un dispositivo sin sesión los datos que haya apuntado con otra cuenta, como si nunca se hubiera
// sincronizado: borra de su almacén local la identidad, la sesión y el estado del motor.
async function olvidarSesionLocal(d, url) {
  await d.p.waitForTimeout(1200); // Que acabe de guardar.
  // Primero se sale de la app (para que no vuelva a escribir lo que se borra) a un archivo de la misma web.
  await d.p.goto(`${url}manifest.webmanifest`);
  await d.p.evaluate(async (nombre) => {
    const bd = await new Promise((ok, mal) => { const r = indexedDB.open(nombre); r.onsuccess = () => ok(r.result); r.onerror = mal; });
    await new Promise((ok, mal) => {
      const t = bd.transaction('boveda', 'readwrite');
      for (const clave of ['llaveSync', 'sesionSync', 'estadoSync', 'copiaPrevia']) t.objectStore('boveda').delete(clave);
      t.oncomplete = ok;
      t.onerror = mal;
    });
    bd.close();
  }, BOVEDA);
  await d.p.goto(url);
}

// Deja datos de ejemplo en un dispositivo sin sesión, como quien viene de la app sin cuenta. La copia de prueba
// tiene un botón para eso; en la app real se apuntan con una cuenta de usar y tirar y se olvida la sesión.
async function meterDatosInventados(d) {
  await ver(boton(d.p, 'Entrar'));
  if (BOVEDA === 'auren-prueba-boveda') {
    await boton(d.p, 'Meter datos inventados en este dispositivo').click();
    await ver(texto(d.p, /Datos inventados listos/));
    return;
  }
  await acceder(d.p, usuarioNuevo());
  await sincronizado(d.p);
  await enAjustes(d.p);
  await boton(d.p, 'Cargar datos de ejemplo').click();
  await sincronizado(d.p);
  await olvidarSesionLocal(d, d.servidor.url);
  await ver(boton(d.p, 'Entrar'));
}

// Cuántas filas hay con esa nota (primero espera a que la pantalla de Movimientos esté dibujada).
async function filasDe(p, nota) {
  await ver(boton(p, 'Apuntar'));
  return p.getByRole('button', { name: new RegExp(`^${escapar(nota)} `) }).filter({ visible: true }).count();
}

async function cerrarSesion(p) {
  await enAjustes(p);
  await boton(p, 'Cerrar sesión').click();
}

// ---------- Grupo 6: fotos de tickets ----------
async function grupo6(usuario) {
  const servidor = await urlPropia();
  const [a, b] = await pareja('g6', usuario, servidor);
  const ambas = [a.p, b.p];
  const [uno, dos] = ['Recibo Lirio', 'Recibo Clavel'].map(secreto);

  await comprobar(17, 'Foto adjuntada a un gasto en A se ve en B en el visor', async () => {
    await crearCuentaBancaria(a.p, secreto('Fotos Coral'), '300');
    await apuntar(a.p, 'Gasto', '2,15', uno);
    await apuntar(a.p, 'Gasto', '3,25', dos);
    await adjuntarFoto(a.p, uno);
    return propagacion(async () => {
      await abrirConFotos(b.p, uno, 1);
      await verEnVisor(b.p);
      await capturar(b.p, 'ordenador-visor-foto');
      await boton(b.p, 'Cerrar').click();
    });
  }, ambas);
  if (BASE_DATOS) await comprobar(17, 'La foto está en el almacén (cifrada, una sola)', () => esperarAlmacen(usuario.correo, 1));
  else omitir(17, 'La foto está en el almacén', 'sin BD_LOCAL');

  await comprobar(17, 'Quitar la foto en B la quita de A', async () => {
    // B sigue en el formulario del gasto.
    await boton(b.p, 'Quitar la foto 1').click();
    await boton(b.p, 'Guardar').click();
    await ver(fila(b.p, uno));
    return propagacion(() => abrirConFotos(a.p, uno, 0));
  }, ambas);
  if (BASE_DATOS) await comprobar(17, 'La foto quitada desaparece del almacén', () => esperarAlmacen(usuario.correo, 0));
  else omitir(17, 'La foto quitada desaparece del almacén', 'sin BD_LOCAL');

  await comprobar(17, 'Foto hecha sin conexión: queda pendiente y se sube al volver', async () => {
    await pestana(a.p, 'Movimientos'); // A estaba en el formulario del otro gasto.
    await sincronizado(a.p);
    await desconectar(a);
    await adjuntarFoto(a.p, dos);
    await esperarEstado(a.p, /Sin conexión · \d/);
    if (BASE_DATOS) exigir(fotosEnAlmacen(usuario.correo) === 0, 'se ha subido sin conexión');
    await conectar(a);
    await sincronizado(a.p);
    if (BASE_DATOS) await esperarAlmacen(usuario.correo, 1);
    await abrirConFotos(b.p, dos, 1);
    await verEnVisor(b.p);
    await boton(b.p, 'Cerrar').click();
  }, ambas);
}

// ---------- Grupo 7: borrar en todos los dispositivos ----------
async function grupo7(usuario) {
  const servidor = await urlPropia();
  const [a, b] = await pareja('g7', usuario, servidor);
  const ambas = [a.p, b.p];
  const ejemplo = 'Menú del día';

  await comprobar(18, '«Borrar en todos los dispositivos» llega a B', async () => {
    await enAjustes(a.p);
    await boton(a.p, 'Cargar datos de ejemplo').click();
    await pestana(b.p, 'Movimientos');
    await ver(fila(b.p, ejemplo));
    await sincronizado(a.p);
    await enAjustes(a.p);
    await boton(a.p, 'Borrar todos los datos').click();
    const dialogo = a.p.getByRole('dialog');
    await ver(dialogo.getByText(/Se van a borrar: \d+ cuentas?, \d+ movimientos?, \d+ fijos?/));
    // La cabecera queda detrás de la ventana: se busca por su etiqueta.
    exigir((await a.p.locator('[aria-label^="Sincronización: Borrado en pausa"]').count()) > 0, 'la cabecera no dice «Borrado en pausa»');
    await capturar(a.p, 'movil-borrado-por-tipo');
    await boton(dialogo, 'Borrar en todos los dispositivos').click();
    await sincronizado(a.p);
    return propagacion(async () => {
      await pestana(b.p, 'Inicio');
      await ver(boton(b.p, 'Añadir mi primera cuenta'));
    });
  }, ambas);

  await comprobar(18, 'Lo borrado en masa no reaparece tras recargar y sincronizar', async () => {
    for (const d of [a, b]) {
      await d.p.reload();
      for (let i = 0; i < 2; i++) {
        await enAjustes(d.p);
        await boton(d.p, 'Sincronizar ahora').click();
        await sincronizado(d.p);
      }
      await pestana(d.p, 'Movimientos');
      await noVer(d.p.getByRole('button', { name: new RegExp(`^${ejemplo} `) }));
      await ver(boton(d.p, 'Apuntar')); // La pantalla ya está dibujada.
      exigir((await contarFilas(d.p)) === 0, `${d.nombre}: han reaparecido movimientos`);
      await pestana(d.p, 'Inicio');
      await ver(boton(d.p, 'Añadir mi primera cuenta'));
    }
    await capturar(a.p, 'movil-inicio-vacio');
    await capturar(b.p, 'ordenador-inicio-vacio');
  }, ambas);
}

// ---------- Grupo 8: primera subida con lo mismo apuntado a mano (ids distintos) ----------
async function grupo8(usuario, temporal) {
  const servidor = await urlPropia();
  const a = await abrirDispositivo('g8-A', 'movil', servidor);
  const b = await abrirDispositivo('g8-B', 'ordenador', servidor);
  const cuenta = secreto('Gemela Onix');
  const gasto = secreto('Cafe Repetido');
  // La misma cuenta y los mismos dos gastos idénticos, tecleados en cada uno.
  const apuntarTodo = async (d) => {
    await crearCuentaBancaria(d.p, cuenta, '200');
    for (let i = 0; i < 2; i++) await apuntar(d.p, 'Gasto', '1,40', gasto);
    exigir((await filasDe(d.p, gasto)) === 2, `${d.nombre}: no hay dos gastos`);
  };

  await comprobar(19, 'Mismo contenido con ids distintos: la primera subida no duplica', async () => {
    await acceder(a.p, usuario);
    await sincronizado(a.p);
    if (CUENTAS.length) await vaciarCuenta(a);
    await apuntarTodo(a);
    await sincronizado(a.p);
    // B lo apunta con otra cuenta y luego se le quita la sesión sin tocar sus datos.
    await acceder(b.p, temporal);
    await sincronizado(b.p);
    if (CUENTAS.length) await vaciarCuenta(b);
    await apuntarTodo(b);
    await sincronizado(b.p);
    await olvidarSesionLocal(b, servidor.url);
    const r = await acceder(b.p, usuario, { alta: false });
    exigir(r.destino === 'primera', `sale «${r.destino}» en vez del resumen`);
    await ver(texto(b.p, /0 solo aquí · 2 en los dos · 0 solo en la nube/));
    await ver(texto(b.p, /0 solo aquí · 1 en los dos · 0 solo en la nube/));
    await capturar(b.p, 'ordenador-primera-vez-gemelos');
    await boton(b.p, 'Unir y subir').click();
    await sincronizado(b.p);
    for (const d of [a, b]) {
      await enAjustes(d.p);
      await boton(d.p, 'Sincronizar ahora').click();
      await sincronizado(d.p);
      await pestana(d.p, 'Movimientos');
      await ver(fila(d.p, gasto));
      exigir((await filasDe(d.p, gasto)) === 2, `${d.nombre}: hay ${await filasDe(d.p, gasto)} gastos (deberían ser 2)`);
      await pestana(d.p, 'Inicio');
      await ver(saldo(d.p, cuenta, '197,20'));
      exigir((await d.p.getByRole('button', { name: new RegExp(`^${cuenta}: `) }).filter({ visible: true }).count()) === 1, `${d.nombre}: cuenta duplicada`);
    }
  }, [a.p, b.p]);
}

// ---------- Grupo 9: el resto de botones ----------
async function grupo9(usuario) {
  const servidor = await urlPropia();
  const a = await abrirDispositivo('g9-A', 'movil', servidor);
  const c = await abrirDispositivo('g9-C', 'ordenador', servidor);
  const ambas = [a.p, c.p];
  const [nube, sube, pierde] = ['Nube Malva', 'Sale Subiendo', 'Se Pierde Lila'].map(secreto);

  await comprobar(20, '«Usar solo lo de la nube» sustituye lo del dispositivo y no sube nada suyo', async () => {
    await acceder(a.p, usuario);
    await sincronizado(a.p);
    if (CUENTAS.length) await vaciarCuenta(a);
    await crearCuentaBancaria(a.p, secreto('Botones Jade'), '100');
    await apuntar(a.p, 'Gasto', '6,00', nube);
    await sincronizado(a.p);
    await meterDatosInventados(c);
    const r = await acceder(c.p, usuario, { alta: false });
    exigir(r.destino === 'primera', `sale «${r.destino}» en vez del resumen`);
    await boton(c.p, 'Usar solo lo de la nube').click();
    await sincronizado(c.p);
    await pestana(c.p, 'Movimientos');
    await ver(fila(c.p, nube));
    exigir((await contarFilas(c.p)) === 1, 'C conserva datos suyos');
    await enAjustes(a.p);
    await boton(a.p, 'Sincronizar ahora').click();
    await sincronizado(a.p);
    await pestana(a.p, 'Movimientos');
    await ver(fila(a.p, nube));
    const enA = await a.p.getByRole('button', { name: /[−+][\d.]+,\d\d\s€$/ }).filter({ visible: true }).evaluateAll((es) => es.map((e) => e.getAttribute('aria-label') ?? e.innerText));
    exigir(enA.length === 1, `a la nube ha llegado algo de C: ${enA.join(' / ')}`);
  }, ambas);

  await comprobar(21, '«Dejar como está» cierra el conflicto en los dos con el valor puesto', async () => {
    await pestana(c.p, 'Movimientos');
    await desconectar(a, c);
    await editar(a.p, nube, { importe: '7,00' });
    await editar(c.p, nube, { importe: '8,00' });
    await conectar(a);
    await sincronizado(a.p);
    await conectar(c);
    await esperarEstado(c.p, /1 por revisar/);
    await revisarCambios(c);
    await boton(c.p, 'Dejar como está').click();
    await ver(texto(c.p, 'No hay nada por revisar.'));
    for (const d of [a, c]) {
      await pestana(d.p, 'Movimientos'); // Primero a una pestaña: ahí está el indicador.
      await sincronizado(d.p);
      await ver(filaCon(d.p, nube, '7,00'));
    }
  }, ambas);

  await comprobar(21, '«Dejarlo borrado» cierra el conflicto y sigue borrado en los dos', async () => {
    await desconectar(a, c);
    await borrar(a.p, nube);
    await editar(c.p, nube, { importe: '9,00' });
    await conectar(a);
    await sincronizado(a.p);
    await conectar(c);
    await esperarEstado(c.p, /1 por revisar/);
    await revisarCambios(c);
    await boton(c.p, 'Dejarlo borrado').click();
    await ver(texto(c.p, 'No hay nada por revisar.'));
    for (const d of [a, c]) {
      await pestana(d.p, 'Movimientos'); // Primero a una pestaña: ahí está el indicador.
      await sincronizado(d.p);
      exigir((await filasDe(d.p, nube)) === 0, `${d.nombre}: ha reaparecido`);
    }
  }, ambas);

  await comprobar(22, '«Subir y salir» sube lo pendiente y cierra la sesión', async () => {
    await pestana(a.p, 'Movimientos');
    await desconectar(c);
    await apuntar(c.p, 'Gasto', '4,40', sube);
    await cerrarSesion(c.p);
    await ver(texto(c.p, /Tienes 1 cambio pendiente/));
    await conectar(c);
    await boton(c.p, 'Subir y salir').click();
    await ver(boton(c.p, 'Entrar'));
    await ver(filaCon(a.p, sube, '4,40'));
  }, ambas);

  await comprobar(22, '«Salir y perderlos» cierra sin subir y lo perdido no aparece en ningún sitio', async () => {
    await acceder(c.p, usuario, { alta: false });
    await sincronizado(c.p);
    await desconectar(c);
    await apuntar(c.p, 'Gasto', '5,50', pierde);
    await cerrarSesion(c.p);
    await ver(texto(c.p, /Tienes 1 cambio pendiente/));
    await boton(c.p, 'Salir y perderlos').click();
    await ver(boton(c.p, 'Entrar'));
    await conectar(c);
    await acceder(c.p, usuario, { alta: false });
    await sincronizado(c.p);
    for (const d of [c, a]) {
      await pestana(d.p, 'Movimientos');
      await ver(fila(d.p, sube));
      exigir((await filasDe(d.p, pierde)) === 0, `${d.nombre}: aparece lo que se iba a perder`);
    }
  }, ambas);
}

// ---------- Grupo 10: código de bloqueo ----------
async function grupo10(usuario) {
  const servidor = await urlPropia();
  const [a, b] = await pareja('g10', usuario, servidor);
  const ambas = [a.p, b.p];
  const PIN = '739164'; // Inventado.
  const [antes, durante, despues] = ['Antes Candado', 'Durante Candado', 'Despues Candado'].map(secreto);
  const teclear = async (p) => {
    for (const cifra of PIN) await boton(p, cifra).click();
  };
  // Con la app bloqueada no se ve ni se lee nada de dentro.
  const nadaALaVista = async (p) => {
    await ver(texto(p, 'Introduce tu código'));
    const cuerpo = await p.locator('body').innerText();
    exigir(![antes, durante, 'Dinero total', 'Movimientos', '€'].some((t) => cuerpo.includes(t)), 'con la app bloqueada se ve algo');
    exigir((await p.getByRole('tab').count()) === 0, 'con la app bloqueada se pueden leer las pestañas');
  };

  await comprobar(23, 'Con código puesto: bloqueada no se ve nada, y al desbloquear sigue sincronizando', async () => {
    await apuntar(a.p, 'Gasto', '1,10', antes);
    await enAjustes(a.p);
    await boton(a.p, 'Poner código').click();
    await ver(texto(a.p, 'Elige un código de 6 cifras'));
    await teclear(a.p);
    await ver(texto(a.p, 'Repite el código'));
    await teclear(a.p);
    await boton(a.p, 'Bloquear ahora').click();
    await nadaALaVista(a.p);
    await capturar(a.p, 'movil-bloqueada');
    await pestana(b.p, 'Movimientos');
    await apuntar(b.p, 'Gasto', '2,20', durante);
    await sincronizado(b.p);
    await nadaALaVista(a.p);
    await teclear(a.p);
    await pestana(a.p, 'Movimientos');
    await ver(fila(a.p, durante));
    await apuntar(a.p, 'Gasto', '3,30', despues);
    await ver(fila(b.p, despues));
    await sincronizado(a.p);
  }, ambas);

  await comprobar(23, 'Al reabrir pide el código y después sincroniza', async () => {
    await a.p.reload();
    await nadaALaVista(a.p);
    await teclear(a.p);
    await sincronizado(a.p);
    await pestana(b.p, 'Movimientos');
    await editar(a.p, despues, { importe: '3,40' });
    await ver(filaCon(b.p, despues, '3,40'));
  }, ambas);
}

// ---------- Grupo 11: sesión revocada y corte justo durante una subida ----------
async function grupo11(usuario) {
  const servidor = await urlPropia();
  const [a, b] = await pareja('g11', usuario, servidor);
  const ambas = [a.p, b.p];
  const [cortado, pendiente] = ['Corte Violeta', 'Revocada Azucena'].map(secreto);
  const SUBIDA = /\/rest\/v1\/rpc\/subir_cambios/;

  // La subida llega al servidor, pero la respuesta se pierde.
  async function conRespuestaPerdida(hacer) {
    let cortes = 0;
    await a.contexto.route(SUBIDA, async (ruta) => {
      await ruta.fetch(); // El servidor la recibe y la acepta.
      cortes++;
      await ruta.abort('internetdisconnected'); // Y el dispositivo no se entera.
    });
    await hacer();
    await hasta(() => cortes > 0, 'no se ha intentado subir');
    await a.contexto.unroute(SUBIDA);
    // «Sin conexión» dura unos 2 s hasta el reintento, así que solo se espera al final.
    await sincronizado(a.p);
  }
  const sinDuplicados = async () => {
    for (const d of [a, b]) {
      await sincronizado(d.p); // «Sincronizado» (no «por revisar»).
      await pestana(d.p, 'Movimientos');
      await ver(fila(d.p, cortado));
      exigir((await filasDe(d.p, cortado)) === 1, `${d.nombre}: hay ${await filasDe(d.p, cortado)} «${cortado}»`);
    }
  };

  await comprobar(24, 'Corte justo después de que el servidor acepte un alta: sin duplicados ni conflicto', async () => {
    await pestana(b.p, 'Movimientos');
    await conRespuestaPerdida(() => apuntar(a.p, 'Gasto', '12,34', cortado));
    await sinDuplicados();
  }, ambas);
  await comprobar(24, 'Lo mismo al editar: un solo valor y sin conflicto', async () => {
    await conRespuestaPerdida(() => editar(a.p, cortado, { importe: '43,21' }));
    await sinDuplicados();
    for (const d of [a, b]) await ver(filaCon(d.p, cortado, '43,21'));
  }, ambas);

  if (!BASE_DATOS) return omitir(25, 'Sesión revocada en el servidor', 'sin BD_LOCAL');
  await comprobar(25, 'Sesión revocada: pide entrar de nuevo y conserva lo que estaba sin subir', async () => {
    a.permite403 = true; // El servidor responderá 403 a la sesión borrada.
    // Los datos no pueden subir (el resto de internet sí va).
    await a.contexto.route(/\/rest\/v1\//, (ruta) => ruta.abort('internetdisconnected'));
    await apuntar(a.p, 'Gasto', '8,88', pendiente);
    await esperarEstado(a.p, /Sin conexión · 1/);
    await a.p.waitForTimeout(1000); // Que quede guardado.
    // Solo la sesión de A (la del móvil); la de B sigue.
    sql(`delete from auth.sessions where user_id = ${idUsuario(usuario.correo)} and user_agent like '%iPhone%'`);
    await a.p.reload();
    await ver(boton(a.p, 'Entrar'));
    await ver(texto(a.p, /Se ha cerrado la sesión/));
    exigir((await a.p.getByRole('tab').count()) === 0, 'sin sesión se ven pestañas');
    await capturar(a.p, 'movil-sesion-revocada');
    await a.contexto.unroute(/\/rest\/v1\//);
    await pestana(b.p, 'Movimientos');
    exigir((await filasDe(b.p, pendiente)) === 0, 'el cambio se había subido antes de tiempo');
    const r = await acceder(a.p, usuario, { alta: false });
    exigir(r.destino === 'dentro', `sale «${r.destino}»`);
    await sincronizado(a.p);
    await pestana(a.p, 'Movimientos');
    await ver(filaCon(a.p, pendiente, '8,88'));
    await ver(filaCon(b.p, pendiente, '8,88'));
    exigir((await filasDe(b.p, pendiente)) === 1, 'duplicado en B');
  }, ambas);
}

// ---------- Grupo 12: invitaciones ----------
async function grupo12() {
  if (!BASE_DATOS) return omitir(26, 'Invitaciones', 'sin BD_LOCAL');
  const servidor = await urlPropia();
  const dueno = usuarioNuevo();
  const invitada = usuarioNuevo();
  const tercero = usuarioNuevo();
  const secretoDueno = secreto('Hucha Amapola');
  const NO_VALE = 'La invitación no vale: ya se ha usado, ha caducado o está mal escrita. Pide otra.';
  const AVISO = 'Tienes una invitación. Crea tu cuenta para empezar.';
  const foto = (p, nombre, centrar) => capturar(p, nombre, centrar, CAPTURAS_INV);
  const tarjeta = (p) => p.getByText('Invitar a alguien', { exact: true });
  const pendientes = (p) => p.getByText(/^Invitación sin usar · caduca el /).filter({ visible: true }).count();
  const campoCodigo = (p) => p.getByLabel('Código de invitación', { exact: true });

  // El dueño: su invitación es la primera, creada desde la base de datos y con permiso para invitar.
  const a = await abrirDispositivo('g12-dueno', 'movil', servidor);
  await a.contexto.grantPermissions(['clipboard-read', 'clipboard-write']);
  await ver(boton(a.p, 'Crear una cuenta'));
  await a.p.goto(`${servidor.url}#invitacion=${invitacionPorSql({ puedeInvitar: true })}`);
  let enlace = '';

  // Rellena el formulario de alta (ya a la vista).
  async function rellenar(p, usuario) {
    await escribirEntrada(p, usuario);
    await visible(p.getByLabel('Repite la contraseña', { exact: true })).fill(usuario.clave);
  }
  // Alta completa: formulario, código de recuperación y dentro.
  async function darDeAlta(p, usuario) {
    await rellenar(p, usuario);
    await boton(p, 'Crear cuenta').click();
    await ver(texto(p, 'Tu código de recuperación'));
    const codigo = secreto((await visible(p.getByText(/^[0-9A-Z]{4}(-[0-9A-Z]{4}){7}$/)).textContent()).trim());
    await visible(p.getByRole('checkbox')).click();
    await boton(p, 'Continuar').click();
    await sincronizado(p);
    usuario.nuevo = false;
    return codigo;
  }
  // Crea un enlace desde Ajustes y lo lee de la hoja.
  async function crearEnlace(p) {
    await boton(p, 'Crear enlace de invitación').click();
    await ver(texto(p, 'Sirve una vez y caduca en 7 días.'));
    return (await visible(p.getByText(/#invitacion=/)).textContent()).trim();
  }
  // Abre un enlace en un navegador nuevo e intenta crear la cuenta: tiene que rechazarlo.
  async function rechazado(direccion, nombreFoto) {
    const d = await abrirDispositivo('g12-rechazo', 'movil', servidor);
    await d.p.goto(direccion);
    await ver(texto(d.p, AVISO));
    await rellenar(d.p, tercero);
    await boton(d.p, 'Crear cuenta').click();
    await ver(texto(d.p, NO_VALE));
    // Ahora se puede escribir otro código.
    await ver(visible(campoCodigo(d.p)));
    if (nombreFoto) await foto(d.p, nombreFoto, NO_VALE);
    exigir(sql(`select count(*) from auth.users where email = ${literal(enServidor(tercero.correo))}`) === '0', 'se ha creado la cuenta');
    await d.contexto.close();
  }

  await comprobar(26, 'El dueño entra con su invitación y ve «Invitar a alguien»', async () => {
    await ver(texto(a.p, AVISO));
    exigir(!a.p.url().includes('invitacion'), 'el código sigue en la dirección');
    await darDeAlta(a.p, dueno);
    await crearCuentaBancaria(a.p, secretoDueno, '777');
    await sincronizado(a.p);
    await enAjustes(a.p);
    await ver(boton(a.p, 'Crear enlace de invitación'));
    await foto(a.p, 'ajustes-invitar', 'Invitar a alguien');
  }, [a.p]);

  await comprobar(26, 'Crea el enlace: se puede compartir y copiar, y queda pendiente', async () => {
    // El navegador de pruebas no tiene menú de compartir: se finge.
    await a.p.evaluate(() => { navigator.share = async (datos) => { window.compartido = datos; }; });
    enlace = await crearEnlace(a.p);
    exigir(enlace.startsWith(servidor.url) && /#invitacion=([0-9A-Z]{5}-){3}[0-9A-Z]{5}$/.test(enlace), 'enlace raro');
    await foto(a.p, 'hoja-enlace');
    await boton(a.p, 'Compartir').click();
    exigir((await a.p.evaluate(() => window.compartido?.url)) === enlace, 'no se comparte el enlace');
    await boton(a.p, 'Copiar').click();
    await ver(texto(a.p, 'Enlace copiado.'));
    exigir((await a.p.evaluate(() => navigator.clipboard.readText())) === enlace, 'no se ha copiado el enlace');
    await boton(a.p, 'Cerrar').click();
    await hasta(async () => (await pendientes(a.p)) === 1, 'no sale en la lista de pendientes');
    await foto(a.p, 'ajustes-pendiente', 'Invitar a alguien');
    exigir(Number(sql(`select count(*) from public.invitaciones where codigo_hash like '%' || ${literal(enlace.split('=')[1])} || '%'`)) === 0, 'el código está en claro en la base');
  }, [a.p]);

  const b = await abrirDispositivo('g12-invitada', 'movil', servidor);
  await comprobar(26, 'La otra persona abre el enlace, crea su cuenta y tiene su código de recuperación', async () => {
    await b.p.goto(enlace);
    await ver(texto(b.p, AVISO));
    exigir((await campoCodigo(b.p).count()) === 0, 'pide el código');
    exigir(!b.p.url().includes('invitacion'), 'el código sigue en la dirección');
    await foto(b.p, 'alta-con-enlace');
    await darDeAlta(b.p, invitada);
  }, [b.p]);

  await comprobar(26, 'No ve los datos del dueño ni la tarjeta de invitar', async () => {
    await pestana(b.p, 'Inicio');
    await ver(boton(b.p, /^(Añadir mi primera cuenta|Añadir cuenta)$/));
    exigir(!(await b.p.locator('body').innerText()).includes(secretoDueno), 've la cuenta del dueño');
    await enAjustes(b.p);
    await b.p.waitForTimeout(1500); // Tiempo de sobra para que respondiera el servidor.
    exigir((await tarjeta(b.p).count()) === 0, 've «Invitar a alguien»');
    exigir(filasEnBase(invitada.correo) === 0 || !(await b.p.locator('body').innerText()).includes(secretoDueno), 'datos mezclados');
    await pestana(a.p, 'Inicio');
    await enAjustes(a.p);
    await hasta(async () => (await pendientes(a.p)) === 0, 'la usada sigue como pendiente');
  }, [a.p, b.p]);

  await comprobar(26, 'El mismo enlace por segunda vez: aviso claro y no se crea nada', async () => {
    await rechazado(enlace, 'enlace-usado');
  });

  await comprobar(26, 'Sin código no se puede; uno inventado tampoco; pegar el enlace entero se entiende', async () => {
    const d = await abrirDispositivo('g12-sin-codigo', 'movil', servidor);
    await boton(d.p, 'Crear una cuenta').click();
    await rellenar(d.p, tercero);
    exigir((await boton(d.p, 'Crear cuenta').getAttribute('aria-disabled')) === 'true', 'el botón está activo sin código');
    await foto(d.p, 'alta-sin-enlace', 'Código de invitación');
    await visible(campoCodigo(d.p)).fill('99999-99999-99999-99999');
    await boton(d.p, 'Crear cuenta').click();
    await ver(texto(d.p, NO_VALE));
    // Un enlace pegado en la barra con la app ya abierta.
    await d.p.evaluate(() => { location.hash = 'invitacion=88888-88888-88888-88888'; });
    await ver(texto(d.p, AVISO));
    await d.p.reload();
    await boton(d.p, 'Crear una cuenta').click();
    await rellenar(d.p, tercero);
    await visible(campoCodigo(d.p)).fill(`${servidor.url}#invitacion=${invitacionPorSql().toLowerCase()}`);
    await boton(d.p, 'Crear cuenta').click();
    await ver(texto(d.p, 'Tu código de recuperación'));
    await d.contexto.close();
  });

  await comprobar(26, 'Cancelar una invitación la inutiliza', async () => {
    const otroEnlace = await crearEnlace(a.p);
    await boton(a.p, 'Cerrar').click();
    await hasta(async () => (await pendientes(a.p)) === 1, 'no sale pendiente');
    await boton(a.p, 'Cancelar').click();
    await hasta(async () => (await pendientes(a.p)) === 0, 'sigue en la lista');
    tercero.correo = secreto(`otra-${tercero.correo}`);
    await rechazado(otroEnlace);
  }, [a.p]);

  await comprobar(26, 'Sin conexión el botón está desactivado y lo explica', async () => {
    await desconectar(a);
    await ver(texto(a.p, 'Sin conexión: para invitar hace falta internet.'));
    exigir((await boton(a.p, 'Crear enlace de invitación').getAttribute('aria-disabled')) === 'true', 'el botón está activo');
    await foto(a.p, 'ajustes-sin-conexion', 'Invitar a alguien');
    await conectar(a);
    await noVer(a.p.getByText('Sin conexión: para invitar hace falta internet.'));
  }, [a.p]);

  await comprobar(26, 'Con la sesión iniciada el enlace se ignora y se limpia', async () => {
    await a.p.goto(`${servidor.url}#invitacion=77777-77777-77777-77777`);
    await sincronizado(a.p);
    await hasta(() => !a.p.url().includes('invitacion'), 'el código sigue en la dirección');
    exigir((await a.p.getByText(AVISO).count()) === 0, 'sale el aviso de invitación');
  }, [a.p]);
}

// =============================================================================
// EJECUCIÓN
// =============================================================================
const inicio = Date.now();
// Con PROXY se sale a internet por él (la app local, sin él); si no, conexión directa.
navegador = await chromium.launch(process.env.PROXY ? { proxy: { server: process.env.PROXY, bypass: 'localhost,127.0.0.1' } } : { args: ['--no-proxy-server'] });

const cuenta = (i) => (CUENTAS.length ? { ...CUENTAS[i % CUENTAS.length], nuevo: false } : usuarioNuevo());
CUENTAS.forEach((c) => (secreto(c.clave), secreto(c.correo)));
const grupos = [
  () => grupo1(cuenta(0)),
  () => grupo2(cuenta(1)),
  () => grupo3(cuenta(2)),
  () => grupo4(cuenta(3), CUENTAS.length === 1 ? null : cuenta(4)),
  () => grupo5(cuenta(5)),
  () => grupo6(cuenta(6)),
  () => grupo7(cuenta(7)),
  () => grupo8(cuenta(8), cuenta(9)),
  () => grupo9(cuenta(10)),
  () => grupo10(cuenta(11)),
  () => grupo11(cuenta(12)),
  () => grupo12(), // Invitaciones (crea sus propios usuarios).
].map((grupo, i) => async () => {
  if (SOLO && !SOLO.includes(i + 1)) return;
  await comprobar(`g${i + 1}`, `Grupo ${i + 1} completo sin interrupciones`, grupo);
});
// Con pocas cuentas reales, los grupos van en fila para no pisarse.
if (CUENTAS.length && CUENTAS.length < 13) for (const g of grupos) await g();
else await Promise.all(grupos.map((g) => g()));

await comprobar(15, 'Nada sale en claro por la red (notas, cuentas, importes, contraseñas)', async () => {
  const conCuerpo = cuerposEnviados.filter((c) => c.cuerpo);
  const fugas = [];
  for (const c of cuerposEnviados) {
    for (const s of SECRETOS) {
      // El correo sí tiene que viajar al iniciar sesión.
      if (/@/.test(s)) continue;
      if (c.cuerpo.includes(s) || decodeURIComponent(c.url.replace(/%(?![0-9a-f]{2})/gi, '%25')).includes(s)) fugas.push(`${s} en ${c.url.split('?')[0]}`);
    }
  }
  exigir(conCuerpo.length > 0, 'no se ha capturado ninguna petición');
  exigir(fugas.length === 0, [...new Set(fugas)].slice(0, 5).join(', '));
  return `${conCuerpo.length} cuerpos revisados, ${SECRETOS.size} textos buscados`;
});
await comprobar(16, 'Sin errores de consola ni de CSP inesperados', async () => {
  exigir(avisosConsola.length === 0, `${avisosConsola.length} errores`);
});
for (const aviso of [...new Set(avisosConsola)].slice(0, 15)) console.log(`    · ${aviso}`);

await navegador.close();
for (const s of servidores) await s.apagar();
const mal = resultados.filter((r) => !r.bien);
console.log(`\nResumen: ${resultados.length - mal.length} ✓ y ${mal.length} ✗ en ${((Date.now() - inicio) / 1000).toFixed(0)} s. Capturas en ${CAPTURAS}`);
for (const r of mal) console.log(`  ✗ [${r.escenario}] ${r.nombre}: ${r.motivo}`);
process.exit(mal.length ? 1 : 0);
