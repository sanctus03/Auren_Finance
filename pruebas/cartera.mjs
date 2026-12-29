// =============================================================================
// PRUEBA DE LAS INVERSIONES ENTRE VERSIONES: NADIE PIERDE SU CARTERA
// -----------------------------------------------------------------------------
// Dos dispositivos de la misma cuenta en la 2.0, que no conoce las inversiones.
// A se actualiza y añade dos; B las sincroniza aún en la 2.0 y se actualiza
// después. Las dos inversiones tienen que verse en los dos, y los cambios y
// borrados de uno llegar al otro. Cómo se ejecuta: ver pruebas/README.md.
// Usa solo datos inventados, un Supabase local y precios falsos.
// =============================================================================

import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';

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
const VIEJA = path.resolve(process.env.DIST_VIEJA ?? '/tmp/auren-vieja/dist'); // Versión 2.0 exportada.
const NUEVA = path.resolve(process.env.DIST_NUEVA ?? '/tmp/dist-nueva'); // Versión nueva exportada.
const CAPTURAS = process.env.CAPTURAS ?? '/tmp/capturas-cartera-versiones'; // Fotos de los fallos.
const BD = process.env.BD_LOCAL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres'; // Invitaciones y recuentos.
const ESPERA = 15000; // Máximo por condición.
const TANDA = Date.now().toString(36); // Correo distinto en cada ejecución.
const CORREO = `cartera-${TANDA}@ejemplo.test`;
const CONTRASENA = `Clave-${TANDA}-cartera!Xy9`;
mkdirSync(CAPTURAS, { recursive: true });
for (const dir of [VIEJA, NUEVA]) if (!existsSync(path.join(dir, 'index.html'))) throw new Error(`Falta la app exportada en ${dir}`);

// ---------------------------------------------------------------- Un servidor web por dispositivo (cada uno se actualiza cuando quiere)
const TIPOS = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.ttf': 'font/ttf', '.ico': 'image/x-icon' };
async function publicar() {
  const sitio = { carpeta: VIEJA };
  sitio.servidor = http.createServer((peticion, respuesta) => {
    const ruta = decodeURIComponent(new URL(peticion.url, 'http://x').pathname);
    if (!ruta.startsWith(CARPETA_WEB)) return respuesta.writeHead(404).end();
    let archivo = path.join(sitio.carpeta, ruta.slice(CARPETA_WEB.length));
    if (!archivo.startsWith(sitio.carpeta) || !existsSync(archivo) || statSync(archivo).isDirectory()) archivo = path.join(sitio.carpeta, 'index.html');
    respuesta.writeHead(200, { 'content-type': TIPOS[path.extname(archivo)] ?? 'application/octet-stream' });
    respuesta.end(readFileSync(archivo));
  });
  await new Promise((ok) => sitio.servidor.listen(0, ok));
  sitio.url = `http://localhost:${sitio.servidor.address().port}${CARPETA_WEB}`;
  return sitio;
}

// ---------------------------------------------------------------- Resultados
let fallos = 0;
let aciertos = 0;
const errores = []; // Errores de consola y de la página.
// La foto del fallo se saca de la página que tenga el dispositivo en ese momento (cambia al actualizar).
async function comprobar(nombre, funcion, d) {
  try {
    const extra = await funcion();
    aciertos += 1;
    console.log(`✓ ${nombre}${extra ? ` · ${extra}` : ''}`);
  } catch (error) {
    fallos += 1;
    console.log(`✗ ${nombre} · ${String(error.message ?? error).split('\n').slice(0, 3).join(' | ').slice(0, 300)}`);
    await d?.p.screenshot({ path: `${CAPTURAS}/fallo-${fallos}.png` }).catch(() => {});
  }
}
function exigir(condicion, mensaje) {
  if (!condicion) throw new Error(mensaje);
}
async function hasta(funcion, mensaje, ms = ESPERA) {
  const limite = Date.now() + ms;
  for (;;) {
    if (await Promise.resolve().then(funcion).catch(() => false)) return;
    if (Date.now() > limite) throw new Error(typeof mensaje === 'function' ? mensaje() : mensaje);
    await new Promise((r) => setTimeout(r, 100));
  }
}

// ---------------------------------------------------------------- Precios falsos (la función no está en local)
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' };
const ISIN = 'IE00BYX5NX33';
async function preciosFalsos(contexto) {
  await contexto.route('**/functions/v1/precios', async (ruta) => {
    if (ruta.request().method() === 'OPTIONS') return ruta.fulfill({ status: 204, headers: CORS });
    const cuerpo = ruta.request().postDataJSON();
    if (cuerpo.accion === 'buscar') return ruta.fulfill({ headers: CORS, json: { resultados: [] } });
    const precios = cuerpo.valores.filter((v) => v.clave === ISIN).map((v) => ({ clave: v.clave, precio: 14.25, moneda: cuerpo.moneda, precioOriginal: 14.25, monedaOriginal: 'EUR', fecha: '2026-12-23', cambioDia: 0.42, fuente: 'quefondos' }));
    const sin = cuerpo.valores.filter((v) => v.clave !== ISIN).map((v) => ({ clave: v.clave, motivo: 'no-encontrado' }));
    return ruta.fulfill({ headers: CORS, json: { precios, fallos: sin } });
  });
}

// ---------------------------------------------------------------- Pantalla
const visible = (l) => l.filter({ visible: true }).first();
const boton = (p, name, exact = true) => visible(p.getByRole('button', { name, exact }));
const texto = (p, t) => visible(p.getByText(t));
const campo = (p, t) => visible(p.getByLabel(t, { exact: true }));
const ver = (l, ms = ESPERA) => l.waitFor({ state: 'visible', timeout: ms });
// Ciclo acabado: el indicador dice «Sincronizado» o, si hay avisos, «N por revisar».
const sincronizado = (p) => ver(visible(p.getByRole('button', { name: /^Sincronización: (Sincronizado|\d+ por revisar)\./ })), 20000);
const avisos = (p) => p.getByRole('button', { name: /^Sincronización: \d+ por revisar\./ }).filter({ visible: true }).count();

// Un dispositivo: su navegador, su perfil en disco y su dirección.
const carpetas = [];
async function abrir(d) {
  d.contexto = await chromium.launchPersistentContext(d.dir, { viewport: d.viewport, locale: 'es-ES', reducedMotion: 'reduce', args: ['--no-proxy-server'] });
  d.contexto.setDefaultTimeout(ESPERA);
  await preciosFalsos(d.contexto);
  d.p = d.contexto.pages()[0] ?? (await d.contexto.newPage());
  d.p.on('dialog', (v) => v.accept().catch(() => {}));
  d.p.on('console', (m) => {
    if (m.type() === 'error' && !/ERR_|status of 4|WebSocket/i.test(m.text())) errores.push(`${d.nombre}: ${m.text().slice(0, 200)}`);
  });
  d.p.on('pageerror', (e) => errores.push(`${d.nombre}: ${e.message.slice(0, 200)}`));
}
async function dispositivo(nombre, viewport) {
  const d = { nombre, viewport, dir: mkdtempSync(path.join(os.tmpdir(), `cartera-${nombre}-`)), sitio: await publicar() };
  carpetas.push(d.dir);
  await abrir(d);
  return d;
}

// Vuelve a la portada (lo que sincroniza al abrir) y espera a estar al día.
async function alDia(d) {
  await d.p.goto(d.sitio.url);
  await sincronizado(d.p);
}
// De la cuenta a la portada sin recargar (el indicador solo está en las pestañas) y a esperar la subida.
async function subido(d) {
  await d.p.goBack();
  await sincronizado(d.p);
}
// Cierra la hoja de novedades si sale.
async function sinNovedades(p) {
  const entendido = boton(p, 'Entendido');
  if (await entendido.waitFor({ state: 'visible', timeout: 1500 }).then(() => true, () => false)) await entendido.click();
}
// Publica la versión nueva para ese dispositivo y lo vuelve a abrir con el mismo perfil.
async function actualizar(d) {
  await d.p.evaluate(async () => void (await navigator.serviceWorker.ready));
  await d.contexto.close();
  d.sitio.carpeta = NUEVA;
  await abrir(d);
  await d.p.goto(d.sitio.url);
  // Quien actualiza ve siempre las novedades (tapan la portada): se esperan y se cierran.
  await boton(d.p, 'Entendido').click();
  await sincronizado(d.p);
}

// La cuenta de inversión en la portada («Bróker Prueba: 1.000,00 €…»).
const enPortada = (p) => visible(p.getByRole('button', { name: /^Bróker Prueba: / }));
async function abrirCuenta(d) {
  await alDia(d);
  await enPortada(d.p).click();
  await ver(boton(d.p, 'Editar'));
}
// Valor de la cuenta tal como lo enseña la portada.
async function valorCuenta(d) {
  await d.p.goto(d.sitio.url);
  return (await enPortada(d.p).getAttribute('aria-label')).match(/-?[\d.]+,\d\d\s€/)[0].replace(/\s/g, ' ');
}
const inversion = (p, nombre) => visible(p.getByRole('button', { name: new RegExp(`^${nombre}`) }));
// Qué inversiones enseña la cuenta.
async function inversiones(d) {
  await abrirCuenta(d);
  await d.p.waitForTimeout(300);
  const hay = [];
  for (const nombre of ['Fondo Cometa', 'Piso Nube']) if (await inversion(d.p, nombre).count()) hay.push(nombre);
  return hay.join(' + ') || 'ninguna';
}
// Espera a que la cuenta enseñe justo esas (recargando, que es cuando baja).
async function esperarInversiones(d, esperado) {
  let visto = '';
  await hasta(async () => (visto = await inversiones(d)) === esperado, () => `${d.nombre} ve «${visto}» y se esperaba «${esperado}»`);
}
async function anadirInversion(p, datos) {
  await boton(p, /^(Añadir a mano|Añadir inversión)$/).click();
  for (const [etiqueta, valor] of Object.entries(datos)) await campo(p, etiqueta).fill(valor);
  await boton(p, 'Guardar').click();
  await ver(inversion(p, datos.Nombre));
}
async function cambiarValor(d, valor) {
  await abrirCuenta(d);
  await inversion(d.p, 'Piso Nube').click();
  await campo(d.p, 'Valor actual').fill(valor);
  await boton(d.p, 'Guardar').click();
  await ver(inversion(d.p, 'Piso Nube'));
  await subido(d);
}

// ---------------------------------------------------------------- Base de datos local
const sql = (consulta) => execFileSync('psql', [BD, '-tAc', consulta]).toString().trim();
function invitacion() {
  const codigo = Array.from(randomBytes(20), (b) => '0123456789ABCDEFGHJKMNPQRSTVWXYZ'[b & 31]).join('').match(/.{5}/g).join('-');
  sql(`insert into public.invitaciones (codigo_hash, puede_invitar) values ('${createHash('sha256').update(`auren-invitacion-v1|${codigo}`).digest('hex')}', false)`);
  return codigo;
}
// Último cambio de la cuenta en la nube: si no se mueve, no se ha subido nada.
const ultimoCambio = () => Number(sql(`select coalesce(max(r.seq), 0) from public.registros r join auth.users u on u.id = r.usuario_id where u.email = '${CORREO}'`));

// ---------------------------------------------------------------- Recorrido
let a;
let b;
try {
  a = await dispositivo('A', { width: 390, height: 844 });
  b = await dispositivo('B', { width: 1280, height: 800 });

  await comprobar('A y B en la 2.0, misma cuenta, con una cuenta de inversión', async () => {
    await a.p.goto(a.sitio.url);
    await boton(a.p, 'Crear una cuenta').click();
    await campo(a.p, 'Correo').fill(CORREO);
    await campo(a.p, 'Contraseña').fill(CONTRASENA);
    await campo(a.p, 'Repite la contraseña').fill(CONTRASENA);
    await campo(a.p, 'Código de invitación').fill(invitacion());
    await boton(a.p, 'Crear cuenta').click();
    await ver(texto(a.p, 'Tu código de recuperación'));
    await visible(a.p.getByRole('checkbox')).click();
    await boton(a.p, 'Continuar').click();
    await sinNovedades(a.p);
    await boton(a.p, /^(Añadir mi primera cuenta|Añadir cuenta)$/).click();
    await campo(a.p, 'Nombre').fill('Bróker Prueba');
    await visible(a.p.getByRole('radio', { name: 'Inversión' })).click();
    await campo(a.p, 'Saldo actual').fill('1000');
    await boton(a.p, 'Guardar').click();
    await ver(enPortada(a.p));
    await sincronizado(a.p);
    await b.p.goto(b.sitio.url);
    await campo(b.p, 'Correo').fill(CORREO);
    await campo(b.p, 'Contraseña').fill(CONTRASENA);
    await boton(b.p, 'Entrar').click();
    await ver(enPortada(b.p));
    await sincronizado(b.p);
  }, a);

  await comprobar('A se actualiza y conserva sus datos', async () => {
    await actualizar(a);
    exigir((await valorCuenta(a)) === '1.000,00 €', `A enseña ${await valorCuenta(a)}`);
  }, a);

  await comprobar('A añade dos inversiones (una con precio de mercado y otra a valor fijo)', async () => {
    await abrirCuenta(a);
    await anadirInversion(a.p, { Nombre: 'Fondo Cometa', 'ISIN (opcional)': ISIN, Participaciones: '10' });
    await anadirInversion(a.p, { Nombre: 'Piso Nube', 'Valor actual': '500' });
    await subido(a);
    exigir((await valorCuenta(a)) === '1.000,00 €', `A enseña ${await valorCuenta(a)}`);
  }, a);

  await comprobar('B, aún en la 2.0, sincroniza sin romperse ni subir nada', async () => {
    const antes = ultimoCambio();
    await alDia(b);
    await ver(enPortada(b.p));
    await b.p.waitForTimeout(1500);
    exigir(ultimoCambio() === antes, 'B ha subido algo');
  }, b);

  await comprobar('A edita una y B, en la 2.0, la vuelve a bajar: la 2.0 cree haberla borrado y avisa', async () => {
    await cambiarValor(a, '550');
    await alDia(b);
    await hasta(async () => (await avisos(b.p)) === 1, 'B no tiene el aviso de la 2.0');
  }, b);

  await comprobar('B se actualiza y VE las dos inversiones', async () => {
    await actualizar(b);
    await esperarInversiones(b, 'Fondo Cometa + Piso Nube');
  }, b);

  await comprobar('A conserva las dos y no hay avisos «por revisar»', async () => {
    await esperarInversiones(a, 'Fondo Cometa + Piso Nube');
    for (const d of [b, a]) {
      await alDia(d);
      await d.p.waitForTimeout(500);
      exigir((await avisos(d.p)) === 0, `${d.nombre} sigue con el aviso falso por revisar`);
    }
  }, a);

  await comprobar('B edita una y A lo recibe', async () => {
    await cambiarValor(b, '650');
    await hasta(async () => {
      await alDia(a);
      return (await valorCuenta(a)) === '1.150,00 €';
    }, 'A no recibe el valor nuevo');
  }, a);

  await comprobar('A borra una y B lo recibe', async () => {
    await abrirCuenta(a);
    await inversion(a.p, 'Fondo Cometa').click();
    await boton(a.p, 'Eliminar inversión').click();
    const confirmar = a.p.getByRole('dialog').filter({ visible: true }).last();
    if (await confirmar.waitFor({ state: 'visible', timeout: 1000 }).then(() => true, () => false)) await boton(confirmar, /^(Eliminar|Aceptar)/).click();
    await ver(inversion(a.p, 'Piso Nube'));
    await subido(a);
    await esperarInversiones(b, 'Piso Nube');
  }, b);

  await comprobar('la cuenta vale lo mismo en los dos', async () => {
    await alDia(a);
    await alDia(b);
    const valores = [await valorCuenta(a), await valorCuenta(b)];
    exigir(valores[0] === valores[1], `A: ${valores[0]} · B: ${valores[1]}`);
    // 357,50 de efectivo (1000 − 142,50 − 500) más el piso a 650.
    exigir(valores[0] === '1.007,50 €', `se esperaba 1.007,50 € y sale ${valores[0]}`);
    return valores[0];
  }, b);

  await comprobar('sin errores de consola ni de CSP', async () => exigir(errores.length === 0, errores.slice(0, 3).join(' || ')));
} finally {
  for (const d of [a, b]) {
    await d?.contexto.close().catch(() => {});
    d?.sitio.servidor.close();
    d?.sitio.servidor.closeAllConnections();
  }
  for (const c of carpetas) rmSync(c, { recursive: true, force: true });
}
console.log(`\nResumen: ${aciertos} ✓ y ${fallos} ✗. Capturas de los fallos en ${CAPTURAS}`);
process.exit(fallos ? 1 : 0);
