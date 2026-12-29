// =============================================================================
// PRUEBA DE LAS TRANSFERENCIAS ENTRE CUENTAS, DE LA 2.1 A LA 2.2
// -----------------------------------------------------------------------------
// Dos dispositivos de la misma cuenta en la 2.1, que no conoce las
// transferencias. A se actualiza y pasa dinero entre dos cuentas; B sigue un
// rato en la 2.1 y se actualiza después. Los saldos tienen que cuadrar en los
// dos al crear, editar, intercambiar, borrar y trabajar sin conexión. Cómo se
// ejecuta: ver pruebas/README.md.
// Usa solo datos inventados y un Supabase local.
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
const VIEJA = path.resolve(process.env.DIST_VIEJA ?? '/tmp/auren-vieja/dist'); // Versión 2.1 exportada.
const NUEVA = path.resolve(process.env.DIST_NUEVA ?? '/tmp/dist-nueva'); // Versión 2.2 exportada.
const CAPTURAS = process.env.CAPTURAS ?? '/tmp/capturas-transferencias'; // Fotos de los fallos.
const BD = process.env.BD_LOCAL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres'; // Invitaciones y recuentos.
const ESPERA = 15000; // Máximo por condición.
const TANDA = Date.now().toString(36); // Correo distinto en cada ejecución.
const CORREO = `transferencias-${TANDA}@ejemplo.test`;
const CONTRASENA = `Clave-${TANDA}-traspaso!Xy9`;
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

// ---------------------------------------------------------------- Pantalla
const visible = (l) => l.filter({ visible: true }).first();
const boton = (p, name, exact = true) => visible(p.getByRole('button', { name, exact }));
const texto = (p, t) => visible(p.getByText(t));
const campo = (p, t) => visible(p.getByLabel(t, { exact: true }));
const ver = (l, ms = ESPERA) => l.waitFor({ state: 'visible', timeout: ms });
const escapar = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const dinero = (importe) => `${escapar(importe)}\\s€`; // «799,75 €».
// Indicador de la cabecera: al día y sin nada por revisar.
const sincronizado = (p) => ver(visible(p.getByRole('button', { name: /^Sincronización: Sincronizado\./ })), 20000);
const PESTANAS = /\/(resumen|movimientos|plan|configuracion)?$/; // Direcciones de las pestañas.

// Un dispositivo: su navegador, su perfil en disco y su dirección.
const carpetas = [];
async function abrir(d) {
  d.contexto = await chromium.launchPersistentContext(d.dir, { viewport: d.viewport, locale: 'es-ES', reducedMotion: 'reduce', args: ['--no-proxy-server'] });
  d.contexto.setDefaultTimeout(ESPERA);
  d.p = d.contexto.pages()[0] ?? (await d.contexto.newPage());
  d.p.on('dialog', (v) => v.accept().catch(() => {})); // Confirmaciones de borrado.
  d.p.on('console', (m) => {
    // Los fallos de red de la propia prueba (sin conexión) no cuentan.
    if (m.type() === 'error' && !/ERR_|status of 4|WebSocket/i.test(m.text())) errores.push(`${d.nombre}: ${m.text().slice(0, 200)}`);
  });
  d.p.on('pageerror', (e) => errores.push(`${d.nombre}: ${e.message.slice(0, 200)}`));
}
async function dispositivo(nombre, viewport) {
  const d = { nombre, viewport, dir: mkdtempSync(path.join(os.tmpdir(), `transferencias-${nombre}-`)), sitio: await publicar() };
  carpetas.push(d.dir);
  await abrir(d);
  return d;
}

// Vuelve a la portada recargando (lo que sincroniza al abrir) y espera a estar al día.
async function alDia(d) {
  await d.p.goto(d.sitio.url);
  await sincronizado(d.p);
}
// Vuelve a las pestañas sin recargar (cerrando lo que haya encima) y abre una.
async function pestana(p, nombre) {
  for (let i = 0; i < 4 && !PESTANAS.test(new URL(p.url()).pathname); i++) {
    await p.goBack();
    await p.waitForTimeout(150);
  }
  await visible(p.getByRole('tab', { name: nombre })).click();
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
  // Quien actualiza ve las novedades de la 2.2 (tapan la portada): se comprueban y se cierran.
  await ver(texto(d.p, 'Transferencias entre tus cuentas'));
  await boton(d.p, 'Entendido').click();
  await sincronizado(d.p);
}

// ---------------------------------------------------------------- Saldos
const cuentaEnPortada = (p, nombre, importe) => boton(p, new RegExp(`^${nombre}: ${dinero(importe)}`));
// Lo que enseña ahora la portada de cada cuenta (para el mensaje de fallo).
const loVisto = async (p) => (await p.getByRole('button', { name: /^(Nómina|Hucha|Dinero total): / }).filter({ visible: true }).evaluateAll((l) => l.map((e) => e.getAttribute('aria-label').split('€')[0] + '€'))).join(' · ');
// Comprueba los dos saldos y el total en la portada, sin recargar.
async function saldos(d, nomina, hucha, total) {
  await pestana(d.p, 'Inicio');
  try {
    await ver(cuentaEnPortada(d.p, 'Nómina', nomina));
    if (hucha) await ver(cuentaEnPortada(d.p, 'Hucha', hucha));
    if (total) await ver(boton(d.p, new RegExp(`^Dinero total: ${dinero(total)}`)));
  } catch {
    throw new Error(`${d.nombre}: se esperaba Nómina ${nomina} y Hucha ${hucha ?? '—'}; se ve ${await loVisto(d.p)}`);
  }
}
// Los dos dispositivos: primero tal como están (llega solo) y después de recargar.
async function enLosDos(nomina, hucha, total) {
  for (const d of [a, b]) {
    await saldos(d, nomina, hucha, total);
    await sincronizado(d.p);
  }
  for (const d of [a, b]) {
    await alDia(d);
    await saldos(d, nomina, hucha, total);
  }
  return `Nómina ${nomina} € · Hucha ${hucha ?? '—'} €`;
}

// ---------------------------------------------------------------- Formularios
async function crearCuenta(p, nombre, saldo) {
  await pestana(p, 'Inicio');
  await boton(p, /^(Añadir mi primera cuenta|Añadir cuenta)$/).click();
  await campo(p, 'Nombre').fill(nombre);
  await campo(p, 'Saldo actual').fill(saldo);
  await boton(p, 'Guardar').click();
  await ver(boton(p, new RegExp(`^${nombre}: `)));
}
async function apuntarGasto(p, importe, nota) {
  await pestana(p, 'Movimientos');
  await boton(p, 'Apuntar').click();
  await boton(p, /^Gasto\. /).click();
  await campo(p, 'Importe').fill(importe);
  await visible(p.getByRole('radio', { name: 'Nómina', exact: true })).click();
  await campo(p, 'Nota (opcional)').fill(nota);
  await boton(p, 'Guardar').click();
  await ver(boton(p, new RegExp(`^${nota} `)));
}
// Los dos selectores de cuenta del formulario: el primero es «Desde» y el segundo «Hacia».
const selector = (p, i) => p.getByRole('radiogroup').filter({ has: p.getByRole('radio', { name: /^(Nómina|Hucha)$/ }) }).filter({ visible: true }).nth(i);
const elegida = async (p, i) => (await selector(p, i).getByRole('radio', { checked: true }).innerText()).trim().replace(/^[^A-Za-zÁ-ú]+/, '');
// Rellena el formulario abierto y lo guarda.
async function rellenar(p, importe, desde, hacia, nota) {
  await campo(p, 'Importe').fill(importe);
  await selector(p, 0).getByRole('radio', { name: desde, exact: true }).click();
  await selector(p, 1).getByRole('radio', { name: hacia, exact: true }).click();
  await campo(p, 'Nota (opcional)').fill(nota);
  await boton(p, 'Guardar').click();
}
// Transferencia desde el menú «+».
async function transferir(d, importe, desde, hacia, nota) {
  await pestana(d.p, 'Movimientos');
  await boton(d.p, 'Apuntar').click();
  await boton(d.p, /^Transferencia\. /).click();
  await rellenar(d.p, importe, desde, hacia, nota);
  await ver(traspaso(d.p, nota, desde, hacia, importe));
}
// La fila de una transferencia en Movimientos: nota, «origen → destino» e importe sin signo.
const nombreFila = (nota, desde, hacia, importe) => new RegExp(`^${escapar(nota)} ${desde} → ${hacia} ${dinero(importe)}$`);
const traspaso = (p, nota, desde, hacia, importe) => boton(p, nombreFila(nota, desde, hacia, importe));
// Cuántas transferencias hay en la lista de Movimientos.
const contar = (p) => p.getByRole('button', { name: / → .* [\d.]+,\d\d\s€$/ }).filter({ visible: true }).count();
// Espera a que un dispositivo enseñe justo esas transferencias.
async function lista(d, filas) {
  await pestana(d.p, 'Movimientos');
  for (const f of filas) await ver(traspaso(d.p, ...f));
  await hasta(async () => (await contar(d.p)) === filas.length, `${d.nombre}: no hay ${filas.length} transferencias en la lista`);
}
// Abre una transferencia para editarla.
async function abrirTraspaso(d, fila) {
  await pestana(d.p, 'Movimientos');
  await traspaso(d.p, ...fila).click();
  await ver(boton(d.p, 'Eliminar transferencia'));
}
// El total de la tarjeta «Ingresos» o «Gastos» de Movimientos.
async function totalDe(p, etiqueta) {
  const tarjeta = visible(p.getByText(etiqueta, { exact: true })).locator('xpath=ancestor::*[contains(., "€")][1]');
  return (await tarjeta.innerText()).match(/-?[\d.]+,\d\d\s€/)[0].replace(/\s/g, ' ');
}
const totales = async (p) => `${await totalDe(p, 'Ingresos')} / ${await totalDe(p, 'Gastos')}`;

// ---------------------------------------------------------------- Base de datos local
const sql = (consulta) => execFileSync('psql', [BD, '-tAc', consulta]).toString().trim();
function invitacion() {
  const codigo = Array.from(randomBytes(20), (b) => '0123456789ABCDEFGHJKMNPQRSTVWXYZ'[b & 31]).join('').match(/.{5}/g).join('-');
  sql(`insert into public.invitaciones (codigo_hash, puede_invitar) values ('${createHash('sha256').update(`auren-invitacion-v1|${codigo}`).digest('hex')}', false)`);
  return codigo;
}

// ---------------------------------------------------------------- Recorrido
let a;
let b;
try {
  a = await dispositivo('A', { width: 390, height: 844 });
  b = await dispositivo('B', { width: 1280, height: 800 });

  await comprobar('a. A y B en la 2.1: dos cuentas y un gasto de 50, que se ven en B', async () => {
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
    await crearCuenta(a.p, 'Nómina', '1000');
    await crearCuenta(a.p, 'Hucha', '200');
    await apuntarGasto(a.p, '50', 'Compra Luna');
    await saldos(a, '950,00', '200,00', '1.150,00');
    await sincronizado(a.p);
    await b.p.goto(b.sitio.url);
    await campo(b.p, 'Correo').fill(CORREO);
    await campo(b.p, 'Contraseña').fill(CONTRASENA);
    await boton(b.p, 'Entrar').click();
    await ver(cuentaEnPortada(b.p, 'Nómina', '950,00'), 30000);
    await sinNovedades(b.p);
    await saldos(b, '950,00', '200,00', '1.150,00');
    await sincronizado(b.p);
  }, a);

  await comprobar('b. A se actualiza y transfiere 150,25 con «+» → Transferencia; los totales no cambian', async () => {
    await actualizar(a);
    await saldos(a, '950,00', '200,00', '1.150,00');
    await pestana(a.p, 'Movimientos');
    const antes = await totales(a.p);
    await transferir(a, '150,25', 'Nómina', 'Hucha', 'Ahorro Sol');
    const despues = await totales(a.p);
    exigir(antes === despues && antes === '0,00 € / 50,00 €', `ingresos / gastos: antes ${antes}, después ${despues}`);
    await lista(a, [['Ahorro Sol', 'Nómina', 'Hucha', '150,25']]);
    await saldos(a, '799,75', '350,25', '1.150,00');
    await sincronizado(a.p);
    return `ingresos / gastos ${despues}`;
  }, a);

  await comprobar('c. B, aún en la 2.1, sigue funcionando (950 y 200) y apunta un gasto de 10', async () => {
    await alDia(b);
    await b.p.waitForTimeout(1500); // Por si llega algo más después de decir «Sincronizado».
    await saldos(b, '950,00', '200,00', '1.150,00');
    await apuntarGasto(b.p, '10', 'Cafe Nube');
    await saldos(b, '940,00', '200,00', '1.140,00');
    await sincronizado(b.p);
  }, b);

  await comprobar('c. A recibe el gasto de B: 789,75 y 350,25', async () => {
    await hasta(async () => {
      await alDia(a);
      await saldos(a, '789,75', '350,25', '1.140,00');
      return true;
    }, `A no llega a 789,75 / 350,25`, 40000);
  }, a);

  await comprobar('d. B se actualiza: mismos saldos, ve la transferencia, sin conflictos ni pendientes', async () => {
    await actualizar(b);
    await saldos(b, '789,75', '350,25', '1.140,00');
    await lista(b, [['Ahorro Sol', 'Nómina', 'Hucha', '150,25']]);
    exigir((await totales(b.p)) === '0,00 € / 60,00 €', `B: ingresos / gastos ${await totales(b.p)}`);
    await enLosDos('789,75', '350,25', '1.140,00');
    await b.p.waitForTimeout(1500);
    await sincronizado(a.p);
    await sincronizado(b.p);
  }, b);

  await comprobar('e. B cambia el importe a 100', async () => {
    await abrirTraspaso(b, ['Ahorro Sol', 'Nómina', 'Hucha', '150,25']);
    await campo(b.p, 'Importe').fill('100');
    await boton(b.p, 'Guardar').click();
    await lista(b, [['Ahorro Sol', 'Nómina', 'Hucha', '100,00']]);
    return enLosDos('840,00', '300,00', '1.140,00');
  }, b);

  await comprobar('f. A intercambia origen y destino', async () => {
    await abrirTraspaso(a, ['Ahorro Sol', 'Nómina', 'Hucha', '100,00']);
    await boton(a.p, 'Intercambiar').click();
    await boton(a.p, 'Guardar').click();
    await lista(a, [['Ahorro Sol', 'Hucha', 'Nómina', '100,00']]);
    return enLosDos('1.040,00', '100,00', '1.140,00');
  }, a);

  await comprobar('f. A los vuelve a intercambiar', async () => {
    await abrirTraspaso(a, ['Ahorro Sol', 'Hucha', 'Nómina', '100,00']);
    await boton(a.p, 'Intercambiar').click();
    await boton(a.p, 'Guardar').click();
    await lista(a, [['Ahorro Sol', 'Nómina', 'Hucha', '100,00']]);
    return enLosDos('840,00', '300,00', '1.140,00');
  }, a);

  await comprobar('g. Desde la cuenta Hucha en B, «Transferir a otra cuenta» propone Hucha de origen', async () => {
    await saldos(b, '840,00', '300,00');
    await cuentaEnPortada(b.p, 'Hucha', '300,00').click();
    await boton(b.p, 'Transferir a otra cuenta').click();
    await ver(boton(b.p, 'Guardar'));
    exigir((await elegida(b.p, 0)) === 'Hucha', `origen propuesto: ${await elegida(b.p, 0)}`);
    await rellenar(b.p, '20', 'Hucha', 'Nómina', 'Vuelta Mar');
    // En la cuenta sale con su signo y la otra cuenta.
    await ver(boton(b.p, new RegExp(`^Vuelta Mar .* A Nómina −${dinero('20,00')}$`)));
    return enLosDos('860,00', '280,00', '1.140,00');
  }, b);

  await comprobar('h. Sin conexión en los dos, A transfiere 5 y B 7; al volver se juntan', async () => {
    for (const d of [a, b]) await d.contexto.setOffline(true);
    await transferir(a, '5,00', 'Nómina', 'Hucha', 'Sin red Pino');
    await transferir(b, '7,00', 'Nómina', 'Hucha', 'Sin red Roble');
    await saldos(a, '855,00', '285,00');
    await saldos(b, '853,00', '287,00');
    await a.p.waitForTimeout(800); // La app guarda con retardo.
    await a.contexto.setOffline(false);
    await b.contexto.setOffline(false);
    const todas = [['Ahorro Sol', 'Nómina', 'Hucha', '100,00'], ['Vuelta Mar', 'Hucha', 'Nómina', '20,00'], ['Sin red Pino', 'Nómina', 'Hucha', '5,00'], ['Sin red Roble', 'Nómina', 'Hucha', '7,00']];
    const resumen = await enLosDos('848,00', '292,00', '1.140,00');
    for (const d of [a, b]) await lista(d, todas);
    return `${resumen} · 4 transferencias`;
  }, a);

  await comprobar('i. B borra la transferencia de 5', async () => {
    await abrirTraspaso(b, ['Sin red Pino', 'Nómina', 'Hucha', '5,00']);
    await boton(b.p, 'Eliminar transferencia').click();
    const quedan = [['Ahorro Sol', 'Nómina', 'Hucha', '100,00'], ['Vuelta Mar', 'Hucha', 'Nómina', '20,00'], ['Sin red Roble', 'Nómina', 'Hucha', '7,00']];
    await lista(b, quedan);
    const resumen = await enLosDos('853,00', '287,00', '1.140,00');
    for (const d of [a, b]) await lista(d, quedan);
    return resumen;
  }, b);

  const huerfanas = [['Ahorro Sol', 'Nómina', 'Cuenta borrada', '100,00'], ['Vuelta Mar', 'Cuenta borrada', 'Nómina', '20,00'], ['Sin red Roble', 'Nómina', 'Cuenta borrada', '7,00']];
  await comprobar('j. A borra la cuenta Hucha: Nómina no cambia y las transferencias dicen «Cuenta borrada»', async () => {
    await saldos(a, '853,00', '287,00');
    await cuentaEnPortada(a.p, 'Hucha', '287,00').click();
    await boton(a.p, 'Editar').click();
    await boton(a.p, 'Eliminar cuenta').click();
    await ver(cuentaEnPortada(a.p, 'Nómina', '853,00'));
    await lista(a, huerfanas);
    await sincronizado(a.p);
  }, a);

  await comprobar('j. En los dos, y tras recargar, se conserva todo y la app no falla', async () => {
    for (const d of [b, a]) {
      await hasta(async () => {
        await alDia(d);
        await saldos(d, '853,00', null, '853,00');
        return (await d.p.getByRole('button', { name: /^Hucha: / }).filter({ visible: true }).count()) === 0;
      }, `${d.nombre} no llega a tener solo Nómina con 853,00`, 40000);
      await lista(d, huerfanas);
      await d.p.reload();
      await sincronizado(d.p);
      await saldos(d, '853,00', null, '853,00');
      await lista(d, huerfanas);
      // Una huérfana se puede abrir sin que nada falle.
      await abrirTraspaso(d, huerfanas[0]);
      await ver(visible(d.p.getByRole('radio', { name: 'Cuenta borrada' })));
    }
  }, a);

  await comprobar('k. sin errores de consola ni de página', async () => exigir(errores.length === 0, errores.slice(0, 3).join(' || ')));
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
