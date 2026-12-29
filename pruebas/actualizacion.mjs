// =============================================================================
// PRUEBA DE ACTUALIZACIÓN: DE LA VERSIÓN PUBLICADA A LA NUEVA, SIN PERDER NADA
// -----------------------------------------------------------------------------
// Con el mismo perfil del navegador y la misma dirección (como le pasa a quien
// usa la app publicada): apunta datos en la versión vieja, cambia el servidor a
// la nueva con el service worker viejo activo y comprueba que todo sigue ahí.
// Cómo se ejecuta: ver pruebas/README.md. Usa solo datos inventados y un
// Supabase local; Dropbox es falso (no sale nada a internet).
// =============================================================================

import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
// Huellas, azar y el mismo cifrado de las copias (para abrirlas y compararlas).
import { createHash, randomBytes, webcrypto } from 'node:crypto';

// Playwright puede estar instalado de forma global.
const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = require(path.join(execFileSync('npm', ['root', '-g']).toString().trim(), 'playwright')));
}

// ---------------------------------------------------------------- Configuración
const CARPETA_WEB = '/Auren_Finance/'; // La misma que la publicada.
const VIEJA = path.resolve(process.env.DIST_VIEJA ?? '/tmp/auren-vieja/dist'); // Versión publicada exportada.
const NUEVA = path.resolve(process.env.DIST_NUEVA ?? '/tmp/dist-nueva'); // Versión nueva exportada.
const CAPTURAS = process.env.CAPTURAS ?? '/tmp/capturas-v2'; // Fotos.
const BD = process.env.BD_LOCAL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres'; // Invitaciones y recuentos.
const ESPERA = 20000; // Máximo por condición.
const CLAVE_COPIA = 'Copia-inventada-2026'; // Contraseña de las copias.
const TANDA = Date.now().toString(36); // Correos distintos en cada ejecución.
mkdirSync(CAPTURAS, { recursive: true });
// Qué perfiles se recorren (`PERFILES=pin,libre`): cada proceso usa su puerto libre, así que pueden ir a la vez.
const TODOS = ['pin', 'libre', 'contrasena'];
const PERFILES = (process.env.PERFILES ?? TODOS.join(',')).split(',').map((n) => n.trim()).filter(Boolean);
// Un nombre mal escrito no puede acabar en «todo bien» sin haber probado nada.
if (!PERFILES.length || PERFILES.some((n) => !TODOS.includes(n))) throw new Error(`PERFILES solo admite: ${TODOS.join(', ')}`);
for (const dir of [VIEJA, NUEVA]) if (!existsSync(path.join(dir, 'index.html'))) throw new Error(`Falta la app exportada en ${dir}`);

// ---------------------------------------------------------------- Servidor web (una sola dirección, dos versiones)
const TIPOS = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.ttf': 'font/ttf', '.ico': 'image/x-icon' };
let publicada = VIEJA; // Lo que hay publicado ahora mismo.
const servidor = http.createServer((peticion, respuesta) => {
  const ruta = decodeURIComponent(new URL(peticion.url, 'http://x').pathname);
  if (!ruta.startsWith(CARPETA_WEB)) return respuesta.writeHead(404).end();
  let archivo = path.join(publicada, ruta.slice(CARPETA_WEB.length));
  if (!archivo.startsWith(publicada) || !existsSync(archivo) || statSync(archivo).isDirectory()) archivo = path.join(publicada, 'index.html');
  respuesta.writeHead(200, { 'content-type': TIPOS[path.extname(archivo)] ?? 'application/octet-stream' });
  respuesta.end(readFileSync(archivo));
});
await new Promise((ok) => servidor.listen(0, ok));
const URL_APP = `http://localhost:${servidor.address().port}${CARPETA_WEB}`;

// ---------------------------------------------------------------- Resultados
let fallos = 0;
let aciertos = 0;
const errores = []; // Errores de consola y de CSP.
async function comprobar(nombre, funcion, p) {
  try {
    const extra = await funcion();
    aciertos += 1;
    console.log(`✓ ${nombre}${extra ? ` · ${extra}` : ''}`);
  } catch (error) {
    fallos += 1;
    console.log(`✗ ${nombre} · ${String(error.message ?? error).split('\n').slice(0, 4).join(' | ').slice(0, 400)}`);
    await p?.screenshot({ path: `${CAPTURAS}/fallo-${PERFILES.join('-')}-${fallos}.png` }).catch(() => {});
  }
}
function exigir(condicion, mensaje) {
  if (!condicion) throw new Error(mensaje);
}
async function hasta(funcion, mensaje, ms = ESPERA) {
  const limite = Date.now() + ms;
  for (;;) {
    if (await Promise.resolve().then(funcion).catch(() => false)) return;
    if (Date.now() > limite) throw new Error(mensaje);
    await new Promise((r) => setTimeout(r, 100));
  }
}

// ---------------------------------------------------------------- Dropbox falso
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' };
async function dropboxFalso(contexto, subidas) {
  // El inicio de sesión vuelve al momento a la app con un código inventado.
  await contexto.route(/^https:\/\/www\.dropbox\.com\/oauth2\/authorize/, (r) => {
    const u = new URL(r.request().url());
    r.fulfill({ status: 302, headers: { location: `${u.searchParams.get('redirect_uri')}?code=codigo-falso&state=${u.searchParams.get('state')}` } });
  });
  await contexto.route(/^https:\/\/(api|content)\.dropboxapi\.com\//, async (r) => {
    const u = r.request().url();
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    const json = (o) => r.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(o) });
    if (u.includes('oauth2/token')) return json({ access_token: 'acceso', expires_in: 14400, refresh_token: 'renovacion', account_id: 'dbid:falso' });
    if (u.includes('files/upload')) {
      subidas.push(r.request().postData() ?? '');
      return json({ name: 'copia', '.tag': 'file' });
    }
    if (u.includes('list_folder')) return json({ entries: [], has_more: false });
    return json({});
  });
}

// ---------------------------------------------------------------- Copias: abrirlas como lo hace la app
async function abrirCopia(texto, contrasena = CLAVE_COPIA) {
  const { cifrado } = JSON.parse(texto);
  const de64 = (v) => Buffer.from(v, 'base64');
  const material = await webcrypto.subtle.importKey('raw', Buffer.from(contrasena), 'PBKDF2', false, ['deriveKey']);
  const llave = await webcrypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: de64(cifrado.sal), iterations: cifrado.iteraciones }, material, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const claro = await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv: de64(cifrado.iv), additionalData: Buffer.from('auric-copia-v1') }, llave, de64(cifrado.datos));
  return JSON.parse(Buffer.from(claro).toString());
}
// Lo que no puede cambiar al actualizar ni al sincronizar (sin depender del orden).
function huellaDatos(copia) {
  const ordenar = (lista, clave = 'id') => [...lista].sort((a, b) => String(a[clave]).localeCompare(String(b[clave])));
  const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== null && v[k] !== undefined).map((k) => [k, canon(v[k])])) : v);
  const d = copia.datos;
  return canon({
    cuentas: ordenar(d.cuentas), movimientos: ordenar(d.movimientos), recurrentes: ordenar(d.recurrentes), objetivos: ordenar(d.objetivos),
    categoriasPropias: ordenar(d.categoriasPropias), presupuestos: ordenar(d.presupuestos, 'categoriaId'), reparto: d.reparto, baseReparto: d.baseReparto, moneda: d.moneda,
    fotos: ordenar(copia.adjuntos),
  });
}
function compararDatos(antes, ahora, que) {
  const a = huellaDatos(antes);
  const b = huellaDatos(ahora);
  for (const campo of Object.keys(a)) {
    const x = JSON.stringify(a[campo]);
    const y = JSON.stringify(b[campo]);
    exigir(x === y, `${que}: cambia «${campo}» (${a[campo]?.length ?? ''} → ${b[campo]?.length ?? ''}) ${x.slice(0, 120)} / ${y.slice(0, 120)}`);
  }
}
const resumen = (c) => `${c.datos.cuentas.length} cuentas, ${c.datos.movimientos.length} movimientos, ${c.datos.recurrentes.length} fijos, ${c.adjuntos.length} fotos`;

// ---------------------------------------------------------------- Pantalla
const visible = (l) => l.filter({ visible: true }).first();
const boton = (p, name, exact = true) => visible(p.getByRole('button', { name, exact }));
const texto = (p, t) => visible(p.getByText(t));
const campo = (p, t) => visible(p.getByLabel(t, { exact: true }));
const ver = (l, ms = ESPERA) => l.waitFor({ state: 'visible', timeout: ms });
const escapar = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fila = (p, nota) => boton(p, new RegExp(`^${escapar(nota)} `));
const PESTANAS = /\/(resumen|movimientos|plan|configuracion)?$/;
async function pestana(p, nombre) {
  for (let i = 0; i < 4 && !PESTANAS.test(new URL(p.url()).pathname); i++) {
    await p.goBack();
    await p.waitForTimeout(200);
  }
  await visible(p.getByRole('tab', { name: nombre })).click();
}
async function capturar(p, nombre) {
  for (const modo of ['light', 'dark']) {
    await p.emulateMedia({ colorScheme: modo });
    await p.waitForTimeout(400);
    await p.screenshot({ path: `${CAPTURAS}/${nombre}-${modo === 'light' ? 'claro' : 'oscuro'}.png` });
  }
  await p.emulateMedia({ colorScheme: 'light' });
}
async function descargar(p, accion) {
  const espera = p.waitForEvent('download');
  await accion();
  return readFileSync(await (await espera).path(), 'utf8');
}
// Rellena la ventana de la contraseña de la copia y guarda el archivo.
async function cifrarYGuardar(p) {
  const dialogo = p.getByRole('dialog').filter({ visible: true }).last();
  const campos = dialogo.locator('input[type="password"]');
  await ver(campos.first());
  await campos.nth(0).fill(CLAVE_COPIA);
  await campos.nth(1).fill(CLAVE_COPIA);
  await boton(dialogo, 'Cifrar copia').click();
  return descargar(p, () => boton(p, 'Guardar archivo').click());
}
// Copia desde Ajustes (igual en la versión vieja y en la nueva).
async function copiaDeAjustes(p) {
  await pestana(p, 'Ajustes');
  await boton(p, 'Guardar copia cifrada').click();
  return cifrarYGuardar(p);
}

// ---------------------------------------------------------------- Perfiles
const AGENTES = {
  movil: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' },
  ordenador: { viewport: { width: 1280, height: 800 }, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36' },
};
const carpetas = [];
async function abrirPerfil(nombre, tipo, carpeta) {
  const dir = carpeta ?? mkdtempSync(path.join(os.tmpdir(), `perfil-${nombre}-`));
  if (!carpeta) carpetas.push(dir);
  const contexto = await chromium.launchPersistentContext(dir, { ...AGENTES[tipo], locale: 'es-ES', colorScheme: 'light', reducedMotion: 'reduce', acceptDownloads: true, args: ['--no-proxy-server'] });
  contexto.setDefaultTimeout(ESPERA);
  const subidas = [];
  await dropboxFalso(contexto, subidas);
  const p = contexto.pages()[0] ?? (await contexto.newPage());
  p.on('dialog', (d) => d.accept().catch(() => {}));
  p.on('console', (m) => {
    if (m.type() === 'error' && !/ERR_|status of 4|WebSocket/i.test(m.text())) errores.push(`${nombre}: ${m.text().slice(0, 250)}`);
  });
  p.on('pageerror', (e) => errores.push(`${nombre}: ${e.message.slice(0, 250)}`));
  return { nombre, tipo, dir, contexto, p, subidas };
}
const swListo = (p) => hasta(() => p.evaluate(async () => Boolean((await navigator.serviceWorker.ready) && navigator.serviceWorker.controller)), 'no hay service worker al mando');

// ---------------------------------------------------------------- Versión vieja: crear datos
async function fotoInventada(p) {
  const base64 = await p.evaluate(() => {
    const lienzo = document.createElement('canvas');
    lienzo.width = 320;
    lienzo.height = 480;
    const c = lienzo.getContext('2d');
    c.fillStyle = '#fff';
    c.fillRect(0, 0, 320, 480);
    c.fillStyle = '#123';
    c.font = '24px sans-serif';
    c.fillText('TICKET INVENTADO', 30, 60);
    c.fillText('Cena 12,34 EUR', 30, 120);
    return lienzo.toDataURL('image/jpeg', 0.8).split(',')[1];
  });
  return Buffer.from(base64, 'base64');
}

async function crearDatos(d) {
  const { p } = d;
  await p.goto(URL_APP);
  await pestana(p, 'Ajustes');
  await boton(p, 'Cargar datos de ejemplo').click();
  // Se espera a ver el ejemplo antes de cambiar de pestaña: la versión publicada (1.7.6) no lleva la
  // protección de src/compartido/historialWeb.ts y, yendo tan deprisa, «Inicio» puede sacar de la app.
  await ver(texto(p, /^4 cuentas · /));
  // Y un respiro: con el ordenador cargado, verlo no basta para que el router haya terminado.
  await p.waitForTimeout(1500);
  // Una cuenta propia.
  await pestana(p, 'Inicio');
  await boton(p, /^(Añadir mi primera cuenta|Añadir cuenta)$/).click();
  await campo(p, 'Nombre').fill('Hucha Azul');
  await campo(p, 'Saldo actual').fill('345');
  await boton(p, 'Guardar').click();
  await ver(boton(p, /^Hucha Azul: /));
  // Un gasto en esa cuenta, con foto.
  await pestana(p, 'Movimientos');
  await boton(p, 'Apuntar').click();
  await boton(p, /^Gasto\. /).click();
  await campo(p, 'Importe').fill('12,34');
  await visible(p.getByRole('radio', { name: 'Hucha Azul', exact: true })).click();
  await campo(p, 'Nota (opcional)').fill('Cena Jazmin');
  await boton(p, 'Guardar').click();
  await ver(fila(p, 'Cena Jazmin'));
  await fila(p, 'Cena Jazmin').click();
  const selector = p.waitForEvent('filechooser');
  await boton(p, 'Añadir foto').click();
  await (await selector).setFiles({ name: 'ticket.jpg', mimeType: 'image/jpeg', buffer: await fotoInventada(p) });
  await ver(campo(p, 'Ver la foto 1'));
  await boton(p, 'Guardar').click();
  await ver(fila(p, 'Cena Jazmin'));
  return abrirCopia(await copiaDeAjustes(p));
}

async function conectarDropbox(d) {
  const { p } = d;
  await pestana(p, 'Ajustes');
  await boton(p, 'Conectar Dropbox').click();
  const dialogo = p.getByRole('dialog').filter({ visible: true }).last();
  const campos = dialogo.locator('input[type="password"]');
  await campos.nth(0).fill(CLAVE_COPIA);
  await campos.nth(1).fill(CLAVE_COPIA);
  await boton(dialogo, 'Continuar a Dropbox').click();
  await hasta(() => d.subidas.length > 0, 'la versión vieja no sube la copia a Dropbox');
}

const PIN = '246810';
const CONTRASENA_BLOQUEO = 'Cerradura-inventada-7';
async function ponerCodigo(p, tipo) {
  if (!tipo) return;
  await pestana(p, 'Ajustes');
  await boton(p, 'Poner código').click();
  if (tipo === 'pin') {
    for (let vez = 0; vez < 2; vez++) {
      await ver(texto(p, vez === 0 ? 'Elige un código de 6 cifras' : 'Repite el código'));
      for (const cifra of PIN) await boton(p, cifra).click();
    }
  } else {
    await boton(p, 'Prefiero una contraseña (más segura)').click();
    await campo(p, 'Contraseña').fill(CONTRASENA_BLOQUEO);
    await campo(p, 'Repite la contraseña').fill(CONTRASENA_BLOQUEO);
    await boton(p, 'Guardar').click();
  }
  await ver(texto(p, 'Código activado. Tus datos quedan cifrados con él.'));
}
async function desbloquear(p, tipo) {
  if (!tipo) return;
  if (tipo === 'pin') {
    await ver(texto(p, 'Introduce tu código'));
    for (const cifra of PIN) await boton(p, cifra).click();
  } else {
    await ver(texto(p, 'Introduce tu contraseña'));
    await campo(p, 'Contraseña').fill(CONTRASENA_BLOQUEO);
    await boton(p, 'Desbloquear').click();
  }
}

// ---------------------------------------------------------------- Versión nueva
const sql = (consulta) => execFileSync('psql', [BD, '-tAc', consulta]).toString().trim();
function invitacion() {
  const codigo = Array.from(randomBytes(20), (b) => '0123456789ABCDEFGHJKMNPQRSTVWXYZ'[b & 31]).join('').match(/.{5}/g).join('-');
  sql(`insert into public.invitaciones (codigo_hash, puede_invitar) values ('${createHash('sha256').update(`auren-invitacion-v1|${codigo}`).digest('hex')}', false)`);
  return codigo;
}
const filasEnBase = (correo) => Number(sql(`select count(*) from public.registros r join auth.users u on u.id = r.usuario_id where u.email = '${correo}'`));
const fotosEnBase = (correo) => Number(sql(`select count(*) from storage.objects o join auth.users u on o.name like u.id::text || '/%' where o.bucket_id = 'tickets' and u.email = '${correo}'`));
const sincronizado = (p) => ver(visible(p.getByRole('button', { name: /^Sincronización: Sincronizado\./ })), 30000);
// Versión nueva, como la escribe la app («2.1.0» se ve como «2.1»).
const VERSION_NUEVA = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo.version.replace(/\.0$/, '');
const hojaNovedades = (p) => p.getByText(`Novedades de la ${VERSION_NUEVA}`).filter({ visible: true });
const EXPLICACION = 'Tus datos siguen guardados en este dispositivo. Entra o crea tu cuenta para verlos y tenerlos en todos tus dispositivos.';

async function verFoto(p) {
  await pestana(p, 'Movimientos');
  await fila(p, 'Cena Jazmin').click();
  await campo(p, 'Ver la foto 1').click();
  const foto = campo(p, 'Foto del ticket');
  await hasta(() => foto.evaluate((e) => (e.matches('img') ? e : e.querySelector('img'))?.naturalWidth > 0), 'la foto no se dibuja');
}

// El recorrido completo de una persona con un perfil.
async function recorrido({ nombre, tipo, codigo, dropbox, segundo }) {
  console.log(`\n=== Perfil «${nombre}» (${tipo}, ${codigo ?? 'sin código'}${dropbox ? ', con Dropbox' : ''}) ===`);
  publicada = VIEJA;
  let d = await abrirPerfil(nombre, tipo);
  let antes;
  await comprobar(`[${nombre}] versión publicada: datos de ejemplo, cuenta y gasto con foto`, async () => {
    antes = await crearDatos(d);
    exigir(antes.adjuntos.length === 1, 'falta la foto');
    if (dropbox) await conectarDropbox(d);
    await ponerCodigo(d.p, codigo);
    await swListo(d.p);
    await d.p.waitForTimeout(1500);
    return resumen(antes);
  }, d.p);
  // Se cierra el navegador (el perfil queda en disco) y se publica la nueva.
  await d.contexto.close();
  publicada = NUEVA;
  d = await abrirPerfil(nombre, tipo, d.dir);
  const { p } = d;

  await comprobar(`[${nombre}] se actualiza sin pantalla en blanco: ${codigo ? 'pide el código y luego ' : ''}la entrada con la explicación`, async () => {
    await p.goto(URL_APP);
    if (codigo) {
      await ver(texto(p, codigo === 'pin' ? 'Introduce tu código' : 'Introduce tu contraseña'));
      exigir((await p.getByText(EXPLICACION).count()) === 0, 'la entrada sale antes del código');
      await desbloquear(p, codigo);
    }
    await ver(texto(p, EXPLICACION));
    await ver(boton(p, 'Guardar una copia de mis datos'));
    exigir((await p.getByRole('tab').count()) === 0, 'sin sesión se ven pestañas');
    exigir((await p.getByText(/€|Cena Jazmin|Hucha Azul/).count()) === 0, 'sin sesión se ven datos');
    exigir((await p.getByText(/inventados|Versión de prueba/).count()) === 0, 'salen textos de la copia de prueba');
    exigir((await hojaNovedades(p).count()) === 0, 'las novedades salen antes de entrar');
    await capturar(p, `${nombre}-entrada`);
  }, p);

  await comprobar(`[${nombre}] «Guardar una copia de mis datos» da un archivo con todo`, async () => {
    await boton(p, 'Guardar una copia de mis datos').click();
    d.copia = await cifrarYGuardar(p);
    compararDatos(antes, await abrirCopia(d.copia), 'copia de la entrada');
  }, p);

  const correo = `act-${TANDA}-${nombre}@ejemplo.test`;
  const clave = `Clave-${TANDA}-${nombre}!Xy9`;
  await comprobar(`[${nombre}] crea la cuenta: copia previa, resumen y subida de todo`, async () => {
    await boton(p, 'Crear una cuenta').click();
    await campo(p, 'Correo').fill(correo);
    await campo(p, 'Contraseña').fill(clave);
    await campo(p, 'Repite la contraseña').fill(clave);
    await campo(p, 'Código de invitación').fill(invitacion());
    await boton(p, 'Crear cuenta').click();
    await ver(texto(p, 'Tu código de recuperación'));
    await visible(p.getByRole('checkbox')).click();
    await boton(p, 'Continuar').click();
    await ver(texto(p, 'Antes de hacer nada se ha guardado una copia previa en este dispositivo.'));
    await ver(boton(p, 'Subir a mi cuenta'));
    await capturar(p, `${nombre}-primera-vez`);
    await boton(p, 'Subir a mi cuenta').click();
    await ver(hojaNovedades(p).first());
    await capturar(p, `${nombre}-novedades`);
    await boton(p, 'Entendido').click();
    await sincronizado(p);
    await hasta(() => fotosEnBase(correo) === 1, 'la foto no se ha subido');
    await pestana(p, 'Ajustes');
    await ver(boton(p, 'Recuperar la copia previa'));
    d.filas = filasEnBase(correo);
    return `${d.filas} registros y ${fotosEnBase(correo)} foto en la nube`;
  }, p);

  await comprobar(`[${nombre}] los datos siguen iguales y recuperar la copia de la entrada no duplica nada`, async () => {
    compararDatos(antes, await abrirCopia(await copiaDeAjustes(p)), 'tras subir');
    const selector = p.waitForEvent('filechooser');
    await boton(p, 'Recuperar una copia').click();
    await (await selector).setFiles({ name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from(d.copia) });
    const ventana = p.getByRole('dialog').filter({ visible: true }).last();
    await ventana.locator('input[type="password"]').first().fill(CLAVE_COPIA);
    await boton(ventana, 'Abrir').click();
    await ver(texto(p, /^Copia del .* recuperada\.$/));
    await p.waitForTimeout(2500);
    await sincronizado(p);
    compararDatos(antes, await abrirCopia(await copiaDeAjustes(p)), 'tras recuperar');
    exigir(filasEnBase(correo) === d.filas, `filas: ${d.filas} → ${filasEnBase(correo)}`);
  }, p);

  if (dropbox) {
    await comprobar(`[${nombre}] Dropbox sigue conectado y sube la copia tras actualizar`, async () => {
      const antesSubidas = d.subidas.length;
      await pestana(p, 'Movimientos');
      await boton(p, 'Apuntar').click();
      await boton(p, /^Gasto\. /).click();
      await campo(p, 'Importe').fill('3,21');
      await campo(p, 'Nota (opcional)').fill('Pan Dropbox');
      await boton(p, 'Guardar').click();
      // Puede llegar antes una subida que ya estaba programada: se espera a la que lleve el gasto nuevo.
      await hasta(async () => d.subidas.length > antesSubidas && (await abrirCopia(d.subidas.at(-1))).datos.movimientos.some((m) => m.nota === 'Pan Dropbox'), 'ninguna subida a Dropbox lleva el gasto nuevo', 30000);
      antes = await abrirCopia(await copiaDeAjustes(p));
      await sincronizado(p);
      // Sin cambios no hay más subidas (no hay bucles entre Dropbox y la sincronización).
      await p.waitForTimeout(8000);
      const quietas = d.subidas.length;
      await p.waitForTimeout(25000);
      exigir(d.subidas.length === quietas, `sigue subiendo sin cambios: ${quietas} → ${d.subidas.length}`);
      return `${d.subidas.length} subidas`;
    }, p);
  }

  if (segundo) {
    const b = await abrirPerfil(`${nombre}-B`, segundo);
    await comprobar(`[${nombre}] en un segundo dispositivo aparece todo, foto incluida, sin aviso de novedades`, async () => {
      await b.p.goto(URL_APP);
      await campo(b.p, 'Correo').fill(correo);
      await campo(b.p, 'Contraseña').fill(clave);
      exigir((await b.p.getByText(EXPLICACION).count()) === 0, 'un dispositivo nuevo no tiene datos que explicar');
      await boton(b.p, 'Entrar').click();
      await sincronizado(b.p);
      await verFoto(b.p);
      await capturar(b.p, `${nombre}-segundo-foto`);
      await b.p.goto(URL_APP);
      await sincronizado(b.p);
      await capturar(b.p, `${nombre}-segundo-inicio`);
      compararDatos(antes, await abrirCopia(await copiaDeAjustes(b.p)), 'segundo dispositivo');
      exigir((await hojaNovedades(b.p).count()) === 0, 'una instalación nueva no debe ver las novedades');
      // Lo que se apunta en el segundo llega al primero.
      await pestana(b.p, 'Movimientos');
      await boton(b.p, 'Apuntar').click();
      await boton(b.p, /^Gasto\. /).click();
      await campo(b.p, 'Importe').fill('1,11');
      await campo(b.p, 'Nota (opcional)').fill('Desde el segundo');
      await boton(b.p, 'Guardar').click();
      await sincronizado(b.p);
      await pestana(p, 'Movimientos');
      await ver(fila(p, 'Desde el segundo'));
    }, b.p);
    await b.contexto.close();
  }

  await comprobar(`[${nombre}] al volver a abrir: ${codigo ? 'el código sigue funcionando, ' : ''}dentro directamente y sin repetir las novedades`, async () => {
    await p.goto(URL_APP);
    await desbloquear(p, codigo);
    await ver(visible(p.getByRole('tab', { name: 'Ajustes' })));
    await sincronizado(p);
    await p.waitForTimeout(800);
    exigir((await hojaNovedades(p).count()) === 0, 'las novedades vuelven a salir');
    await pestana(p, 'Ajustes');
    await boton(p, 'Ver novedades').click();
    await ver(hojaNovedades(p).first());
    await boton(p, 'Entendido').click();
  }, p);

  await comprobar(`[${nombre}] sin internet abre la versión nueva y deja trabajar`, async () => {
    await swListo(p);
    await d.contexto.setOffline(true);
    await p.goto(URL_APP);
    await desbloquear(p, codigo);
    await ver(visible(p.getByRole('tab', { name: 'Ajustes' })));
    await pestana(p, 'Movimientos');
    await ver(fila(p, 'Cena Jazmin'));
    await d.contexto.setOffline(false);
  }, p);
  await d.contexto.close();
}

try {
  for (const perfil of [
    { nombre: 'pin', tipo: 'movil', codigo: 'pin', dropbox: true, segundo: 'ordenador' },
    { nombre: 'libre', tipo: 'ordenador', segundo: 'movil' },
    { nombre: 'contrasena', tipo: 'movil', codigo: 'contrasena' },
  ]) {
    // Solo los pedidos.
    if (PERFILES.includes(perfil.nombre)) await recorrido(perfil);
  }
  await comprobar('sin errores de consola ni de CSP', async () => exigir(errores.length === 0, errores.slice(0, 5).join(' || ')));
} finally {
  servidor.close();
  servidor.closeAllConnections();
  for (const c of carpetas) rmSync(c, { recursive: true, force: true });
}
console.log(`\nResumen: ${aciertos} ✓ y ${fallos} ✗. Capturas en ${CAPTURAS}`);
process.exit(fallos ? 1 : 0);
