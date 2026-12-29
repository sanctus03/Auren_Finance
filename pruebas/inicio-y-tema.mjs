// =============================================================================
// PRUEBA DE ORDENAR INICIO Y DEL MODO AUTOMÁTICO CLARO U OSCURO
// -----------------------------------------------------------------------------
// Una cuenta inventada con los datos de ejemplo, en un móvil con toque y con las
// animaciones puestas. Comprueba que todas las pestañas siguen al modo del
// móvil y que Inicio se ordena arrastrando las tres rayas (en la página y en la
// hoja «Personalizar Inicio», con el dedo, sin movimiento y con el ratón).
// Cómo se ejecuta: ver pruebas/README.md. Usa un Supabase local.
// =============================================================================

// Servidor web, rutas y ficheros.
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
// Para la base de datos local y el código de invitación.
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';

// Playwright puede estar instalado de forma global.
const require = createRequire(import.meta.url);
let chromium; // El navegador.
try {
  ({ chromium } = require('playwright')); // El del proyecto, si lo hay.
} catch {
  ({ chromium } = require(path.join(execFileSync('npm', ['root', '-g']).toString().trim(), 'playwright'))); // El global.
}

// ---------------------------------------------------------------- Configuración
const CARPETA_WEB = '/Auren_Finance/'; // La misma que la publicada.
const DIST = path.resolve(process.env.CARPETA_DIST ?? 'dist-local'); // App exportada.
const CAPTURAS = process.env.CAPTURAS ?? '/tmp/capturas-inicio'; // Fotos de los fallos.
const BD = process.env.BD_LOCAL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres'; // Invitaciones.
const ESPERA = 15000; // Máximo por condición.
const TANDA = Date.now().toString(36); // Correo distinto en cada ejecución.
const CORREO = `inicio-${TANDA}@ejemplo.test`; // Correo inventado.
const CONTRASENA = `Clave-${TANDA}-ordenar!Xy9`; // Contraseña inventada.
const FABRICA = ['Dinero total', 'Accesos rápidos', 'Tu mes', 'Tus cuentas', 'Objetivos de ahorro', 'Inversión y asistente', 'Nota sobre los saldos']; // Orden de fábrica.
const PESTANAS = ['Resumen', 'Movimientos', 'Plan', 'Ajustes', 'Inicio']; // Acaba en Inicio.
mkdirSync(CAPTURAS, { recursive: true }); // Carpeta de las fotos.
if (!existsSync(path.join(DIST, 'index.html'))) throw new Error(`Falta la app exportada en ${DIST}`);

// ---------------------------------------------------------------- Servidor web de la app exportada
const TIPOS = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.ttf': 'font/ttf', '.ico': 'image/x-icon' };
const servidor = http.createServer((peticion, respuesta) => {
  const ruta = decodeURIComponent(new URL(peticion.url, 'http://x').pathname); // Lo pedido.
  if (!ruta.startsWith(CARPETA_WEB)) return respuesta.writeHead(404).end(); // Fuera de la app.
  let archivo = path.join(DIST, ruta.slice(CARPETA_WEB.length)); // Su fichero.
  if (!archivo.startsWith(DIST) || !existsSync(archivo) || statSync(archivo).isDirectory()) archivo = path.join(DIST, 'index.html'); // La portada.
  respuesta.writeHead(200, { 'content-type': TIPOS[path.extname(archivo)] ?? 'application/octet-stream' }); // Su tipo.
  respuesta.end(readFileSync(archivo)); // Se envía.
});
await new Promise((ok) => servidor.listen(0, ok)); // Puerto libre.
const URL_APP = `http://localhost:${servidor.address().port}${CARPETA_WEB}`; // Dirección.

// ---------------------------------------------------------------- Resultados
let fallos = 0; // Comprobaciones mal.
let aciertos = 0; // Comprobaciones bien.
const errores = []; // Errores de consola y de la página.
let p; // La página.
// Ejecuta una comprobación y escribe ✓ o ✗ (con foto).
async function comprobar(nombre, funcion) {
  try {
    const extra = await funcion(); // Puede devolver un detalle.
    aciertos += 1; // Bien.
    console.log(`✓ ${nombre}${extra ? ` · ${extra}` : ''}`);
  } catch (error) {
    fallos += 1; // Mal.
    console.log(`✗ ${nombre} · ${String(error.message ?? error).split('\n').slice(0, 3).join(' | ').slice(0, 300)}`);
    await p?.screenshot({ path: `${CAPTURAS}/fallo-${fallos}.png` }).catch(() => {}); // Foto.
  }
}
// Falla si la condición no se cumple.
function exigir(condicion, mensaje) {
  if (!condicion) throw new Error(mensaje);
}
// Repite hasta que la función dé verdadero.
async function hasta(funcion, mensaje, ms = ESPERA) {
  const limite = Date.now() + ms; // Hasta cuándo.
  for (;;) {
    if (await Promise.resolve().then(funcion).catch(() => false)) return; // Conseguido.
    if (Date.now() > limite) throw new Error(typeof mensaje === 'function' ? mensaje() : mensaje); // Se acabó.
    await new Promise((r) => setTimeout(r, 100)); // Otra vuelta.
  }
}
const pausa = (ms) => p.waitForTimeout(ms); // Esperas cortas del propio gesto.

// ---------------------------------------------------------------- Pantalla
const visible = (l) => l.filter({ visible: true }).first(); // Lo que se ve.
const boton = (name, raiz = p) => visible(raiz.getByRole('button', { name, exact: true }));
const campo = (nombre) => visible(p.getByLabel(nombre, { exact: true }));
const hoja = () => p.getByRole('dialog'); // La hoja abierta.

// Ayudas dentro de la página (se vuelven a poner en cada recarga).
function ayudas() {
  // Las rayas visibles de Inicio (o de la hoja).
  window.__asas = (enHoja) => [...document.querySelectorAll('[aria-label^="Mover «"]')].filter((a) => !!a.closest('[role="dialog"]') === enHoja && a.getClientRects().length);
  // Las de un bloque.
  window.__asa = (nombre, enHoja) => window.__asas(enHoja).find((a) => a.getAttribute('aria-label') === `Mover «${nombre}»`);
  // La fila de unas rayas: el antecesor más alto que solo las contiene a ellas.
  window.__fila = (asa) => {
    let nodo = asa; // Se empieza en las rayas.
    while (nodo.parentElement && nodo.parentElement.querySelectorAll('[aria-label^="Mover «"]').length === 1) nodo = nodo.parentElement; // Se sube.
    return nodo; // La fila.
  };
  // Lo que se desplaza alrededor de Inicio.
  window.__caja = () => {
    for (let n = window.__asas(false)[0]?.parentElement; n; n = n.parentElement) if (n.scrollHeight > n.clientHeight && /auto|scroll/.test(getComputedStyle(n).overflowY)) return n;
    return null; // Ninguna.
  };
  // La fila de fichas de «Tus cuentas» (se desliza de lado).
  window.__fichas = () => [...window.__fila(window.__asa('Tus cuentas', false)).querySelectorAll('*')].find((n) => n.scrollWidth > n.clientWidth + 20 && /auto|scroll/.test(getComputedStyle(n).overflowX));
}

// Centro de las rayas de un bloque, ahora mismo.
const centro = (nombre, enHoja = false) =>
  p.evaluate(([n, h]) => {
    const r = window.__asa(n, h).getBoundingClientRect(); // Su caja.
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; // Su centro.
  }, [nombre, enHoja]);
// Alto de la fila de un bloque (sin el agrandado).
const alto = (nombre, enHoja = false) => p.evaluate(([n, h]) => window.__fila(window.__asa(n, h)).offsetHeight, [nombre, enHoja]);
// Separación entre dos filas seguidas.
const HUECO_INICIO = 16; // En Inicio.
const HUECO_HOJA = 8; // En la hoja.
// Orden que se ve.
const orden = (enHoja = false) => p.evaluate((h) => window.__asas(h).map((a) => a.getAttribute('aria-label').slice(7, -1)), enHoja);
// Exige un orden.
async function exigirOrden(esperado, enHoja = false) {
  let visto; // Para el mensaje.
  await hasta(async () => (visto = (await orden(enHoja)).join(' · ')) === esperado.join(' · '), () => `se ve: ${visto}`, 5000);
}
// Dos fotogramas: lo movido ya está pintado.
const fotogramas = () => p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
// Espera a que las rayas dejen de moverse.
async function quieto(nombre, enHoja = false) {
  let antes = null; // Lectura anterior.
  await hasta(async () => {
    const ahora = (await centro(nombre, enHoja)).y; // Lectura de ahora.
    const parado = antes !== null && Math.abs(ahora - antes) < 0.5; // ¿Igual?
    antes = ahora; // Para la siguiente.
    return parado;
  }, `«${nombre}» no para de moverse`);
}
// En reposo ninguna fila conserva nada puesto.
async function posado(enHoja = false) {
  let sucias = ''; // Para el mensaje.
  await hasta(async () => {
    sucias = await p.evaluate((h) => window.__asas(h).flatMap((a) => {
      const fila = window.__fila(a); // Su fila.
      const puestos = ['translate', 'scale', 'z-index', 'will-change', 'transition'].filter((c) => fila.style.getPropertyValue(c)); // Estilos en línea.
      return puestos.length ? [`${a.getAttribute('aria-label')}: ${puestos.join(', ')}`] : [];
    }).join(' | '), enHoja);
    return !sucias;
  }, () => `quedan estilos en las filas: ${sucias}`, 3000);
}

// ---------------------------------------------------------------- Dedo de verdad (CDP)
let cdp; // Canal con el navegador.
const toque = (type, punto) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: punto ? [punto] : [] });
// Lleva el dedo de un punto a otro en varios pasos.
async function llevar(desde, hastaPunto, pasos = 10, alPaso) {
  for (let i = 1; i <= pasos; i++) {
    const punto = { x: desde.x, y: desde.y + ((hastaPunto.y - desde.y) * i) / pasos }; // Paso i.
    await toque('touchMove', punto); // Se mueve.
    await fotogramas(); // Se pinta.
    await alPaso?.(punto); // Se mira.
  }
}
// Coge las rayas de un bloque y devuelve dónde está el dedo y la diferencia con el centro.
async function coger(nombre, enHoja = false) {
  const dedo = await centro(nombre, enHoja); // Justo en las rayas.
  await toque('touchStart', dedo); // Se apoya.
  await pausa(220); // Termina de levantarse (crece un poco).
  return { dedo, desfase: (await centro(nombre, enHoja)).y - dedo.y }; // Desfase por el agrandado.
}
// Arrastra un bloque «dy» píxeles y suelta. Con «seguir», exige que las rayas vayan con el dedo.
async function arrastrar(nombre, dy, { enHoja = false, seguir = false } = {}) {
  const { dedo, desfase } = await coger(nombre, enHoja); // Cogido.
  let peor = 0; // Mayor separación.
  await llevar(dedo, { x: dedo.x, y: dedo.y + dy }, 10, seguir ? async (punto) => {
    peor = Math.max(peor, Math.abs((await centro(nombre, enHoja)).y - punto.y - desfase)); // Cuánto se separa.
    const capas = await p.evaluate((h) => window.__asas(h).filter((a) => window.__fila(a).style.willChange).length, enHoja); // Filas con capa propia.
    exigir(capas === 1, `hay ${capas} filas con will-change`);
  } : undefined);
  await toque('touchEnd'); // Se suelta.
  exigir(peor <= 3, `las rayas se separan ${peor.toFixed(1)} px del dedo`);
  return peor;
}

// ---------------------------------------------------------------- Hoja «Personalizar Inicio» y recarga
async function abrirHoja() {
  await boton('Personalizar Inicio').tap(); // Enlace del final.
  await hasta(async () => (await orden(true)).length === FABRICA.length, 'la hoja no se abre');
  await quieto('Dinero total', true); // Ya ha subido.
}
async function cerrarHoja() {
  await boton('Hecho', hoja()).tap();
  await hasta(async () => (await hoja().count()) === 0, 'la hoja no se cierra');
}
// Inicio listo, arriba del todo y quieto.
async function arriba() {
  await hasta(async () => (await orden()).length > 1, 'no hay bloques en Inicio');
  await p.evaluate(() => { const caja = window.__caja(); if (caja) caja.scrollTop = 0; }); // Arriba.
  await quieto((await orden())[0]);
}
async function restablecer() {
  await abrirHoja();
  await boton('Restablecer', hoja()).tap();
  await cerrarHoja();
  await exigirOrden(FABRICA);
  await arriba();
}
async function recargar() {
  await pausa(1200); // La app guarda con retardo.
  await p.reload();
  await arriba();
}

// ---------------------------------------------------------------- Modo claro u oscuro
// Parte de los textos a la vista que son claros (sin contar la barra de pestañas).
const textosClaros = () =>
  p.evaluate(() => {
    const textos = [...document.querySelectorAll('body *')].filter((n) => n.getClientRects().length && !n.closest('[role="tablist"]') && [...n.childNodes].some((h) => h.nodeType === 3 && h.textContent.trim()));
    const claros = textos.filter((n) => {
      const [r, g, b] = getComputedStyle(n).color.match(/[\d.]+/g).map(Number); // Su color.
      return 0.2126 * r + 0.7152 * g + 0.0722 * b > 150; // ¿Claro?
    });
    return claros.length / Math.max(1, textos.length);
  });
const tocarPestana = (nombre) => visible(p.getByRole('tab', { name: nombre, exact: true })).tap();
// Cambia el modo del móvil y toca cada pestaña.
async function modo(colorScheme) {
  await p.emulateMedia({ colorScheme });
  for (const nombre of PESTANAS) {
    await tocarPestana(nombre);
    let parte = 0; // Para el mensaje.
    await hasta(async () => {
      parte = await textosClaros();
      return colorScheme === 'dark' ? parte > 0.5 : parte < 0.5;
    }, () => `${nombre} en ${colorScheme}: ${Math.round(parte * 100)} % de textos claros`, 3000);
  }
}

// ---------------------------------------------------------------- Base de datos local
const sql = (consulta) => execFileSync('psql', [BD, '-tAc', consulta]).toString().trim();
function invitacion() {
  const codigo = Array.from(randomBytes(20), (b) => '0123456789ABCDEFGHJKMNPQRSTVWXYZ'[b & 31]).join('').match(/.{5}/g).join('-');
  sql(`insert into public.invitaciones (codigo_hash, puede_invitar) values ('${createHash('sha256').update(`auren-invitacion-v1|${codigo}`).digest('hex')}', false)`);
  return codigo;
}

// ---------------------------------------------------------------- Precios simulados
// La función de precios no está en el Supabase local (daría 503 y un error de consola): se simula sin
// ningún precio, así las inversiones de los datos de ejemplo conservan su valor.
function simularPrecios(ruta) {
  const cabeceras = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' };
  if (ruta.request().method() === 'OPTIONS') return ruta.fulfill({ status: 204, headers: cabeceras }); // Permiso previo (CORS).
  const { accion, valores = [] } = ruta.request().postDataJSON(); // Lo que pide la app.
  const json = accion === 'buscar' ? { resultados: [] } : { precios: [], fallos: valores.map(({ clave }) => ({ clave, motivo: 'no-encontrado' })) }; // Sin datos.
  return ruta.fulfill({ headers: cabeceras, json }); // Respuesta.
}

// ---------------------------------------------------------------- Recorrido
const navegador = await chromium.launch({ args: ['--no-proxy-server'] });
try {
  // Móvil con toque y CON animaciones.
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'es-ES', colorScheme: 'light' });
  contexto.setDefaultTimeout(ESPERA);
  await contexto.route('**/functions/v1/precios', simularPrecios); // Precios simulados.
  await contexto.addInitScript(ayudas);
  p = await contexto.newPage();
  cdp = await contexto.newCDPSession(p);
  p.on('dialog', (v) => v.accept().catch(() => {})); // Confirmaciones.
  p.on('console', (m) => {
    if (m.type() === 'error' && !/ERR_|status of 4|WebSocket/i.test(m.text())) errores.push(m.text().slice(0, 200)); // Fallos de red aparte.
  });
  p.on('pageerror', (e) => errores.push(e.message.slice(0, 200)));

  await comprobar('a. Cuenta nueva con los datos de ejemplo', async () => {
    await p.goto(URL_APP);
    await boton('Crear una cuenta').click();
    await campo('Correo').fill(CORREO);
    await campo('Contraseña').fill(CONTRASENA);
    await campo('Repite la contraseña').fill(CONTRASENA);
    await campo('Código de invitación').fill(invitacion());
    await boton('Crear cuenta').click();
    await visible(p.getByText('Tu código de recuperación')).waitFor();
    await visible(p.getByRole('checkbox')).click();
    await boton('Continuar').click();
    const entendido = boton('Entendido'); // Novedades, si salen.
    if (await entendido.waitFor({ state: 'visible', timeout: 1500 }).then(() => true, () => false)) await entendido.click();
    await boton('Usar datos de ejemplo').click();
    await exigirOrden(FABRICA);
    await arriba();
  });

  await comprobar('b. Modo automático: todas las pestañas pasan a oscuro y vuelven a claro', async () => {
    for (const nombre of PESTANAS) await tocarPestana(nombre); // Todas montadas en claro.
    await modo('dark');
    await modo('light');
  });

  await comprobar('c. En Inicio: bajar el primer bloque y subirlo, con las rayas bajo el dedo', async () => {
    await arriba();
    const paso = (await alto('Accesos rápidos')) + HUECO_INICIO; // Lo que hay que bajar.
    const baja = await arrastrar('Dinero total', paso, { seguir: true });
    await exigirOrden(['Accesos rápidos', 'Dinero total', ...FABRICA.slice(2)]);
    await posado();
    const sube = await arrastrar('Dinero total', -paso, { seguir: true });
    await exigirOrden(FABRICA);
    await posado();
    return `separación máxima ${Math.max(baja, sube).toFixed(1)} px`;
  });

  await comprobar('d. El orden sigue tras recargar', async () => {
    await arrastrar('Dinero total', (await alto('Accesos rápidos')) + HUECO_INICIO);
    await posado();
    await recargar();
    await exigirOrden(['Accesos rápidos', 'Dinero total', ...FABRICA.slice(2)]);
    await restablecer();
  });

  await comprobar('e. Volver a coger un bloque a los 60 ms de soltarlo: no salta y acaba en su sitio', async () => {
    const h = await alto('Accesos rápidos'); // Alto del de debajo.
    await arrastrar('Dinero total', h / 2 + HUECO_INICIO + 12); // Pasa al puesto 2 y cae hasta su sitio.
    await pausa(60);
    // Se apunta dónde se ve justo al tocar y en el primer fotograma después.
    await p.evaluate(() => {
      window.__salto = null; // Sin medida.
      window.addEventListener('pointerdown', () => {
        const antes = window.__asa('Dinero total', false).getBoundingClientRect().y; // Antes de coger.
        requestAnimationFrame(() => (window.__salto = window.__asa('Dinero total', false).getBoundingClientRect().y - antes));
      }, { capture: true, once: true });
    });
    await toque('touchStart', await centro('Dinero total'));
    await hasta(() => p.evaluate(() => window.__salto !== null), 'el segundo toque no llega');
    const salto = await p.evaluate(() => window.__salto);
    await toque('touchEnd');
    exigir(Math.abs(salto) <= 6, `salta ${salto.toFixed(1)} px`);
    await exigirOrden(['Accesos rápidos', 'Dinero total', ...FABRICA.slice(2)]);
    await posado();
    await restablecer();
    return `salto ${salto.toFixed(1)} px`;
  });

  await comprobar('f. Al borde de abajo: la página se desplaza sola, se para en el límite y el bloque sigue bajo el dedo', async () => {
    const { dedo, desfase } = await coger('Dinero total');
    const abajo = { x: dedo.x, y: 804 }; // Casi el borde.
    await llevar(dedo, abajo);
    let antes = -1; // Desplazamiento anterior.
    let ahora = 0; // El de ahora.
    await hasta(async () => {
      antes = ahora;
      await pausa(200);
      ahora = await p.evaluate(() => window.__caja().scrollTop);
      return ahora > 100 && ahora === antes;
    }, () => `la página no se desplaza o no se para (${ahora})`);
    const separado = Math.abs((await centro('Dinero total')).y - abajo.y - desfase);
    await toque('touchEnd');
    exigir(separado <= 3, `el bloque queda a ${separado.toFixed(1)} px del dedo`);
    exigir((await orden()).at(-1) === 'Dinero total', `se ve: ${(await orden()).join(' · ')}`);
    await posado();
    await restablecer();
    return `desplazado ${Math.round(ahora)} px`;
  });

  await comprobar('g. Tocar las rayas sin mover no abre nada ni cambia el orden', async () => {
    const direccion = p.url();
    for (const nombre of FABRICA) {
      await p.evaluate((n) => window.__asa(n, false).scrollIntoView({ block: 'center' }), nombre);
      await quieto(nombre);
      await toque('touchStart', await centro(nombre));
      await pausa(60);
      await toque('touchEnd');
      await pausa(150); // Por si algo se abre.
      exigir(p.url() === direccion, `«${nombre}» abre ${new URL(p.url()).pathname}`);
      exigir((await hoja().count()) === 0, `«${nombre}» abre una hoja`);
    }
    exigir((await visible(p.getByRole('button', { name: /^Dinero total: / })).getAttribute('aria-expanded')) !== 'true', 'se ha abierto la evolución');
    await exigirOrden(FABRICA);
    await posado();
  });

  await comprobar('h. La fila de fichas de «Tus cuentas» sigue donde estaba tras reordenar', async () => {
    await arriba();
    // Se desliza la fila y se deja el asa de «Objetivos» abajo, con sitio para subirla.
    const puesto = await p.evaluate(() => {
      window.__caja().scrollTop += window.__asa('Objetivos de ahorro', false).getBoundingClientRect().y - 660;
      const fichas = window.__fichas();
      fichas.scrollLeft = 120;
      return fichas.scrollLeft;
    });
    exigir(puesto > 0, 'la fila de fichas no se desliza');
    await quieto('Objetivos de ahorro');
    await arrastrar('Objetivos de ahorro', -((await alto('Tus cuentas')) / 2 + 40));
    await exigirOrden(['Dinero total', 'Accesos rápidos', 'Tu mes', 'Objetivos de ahorro', 'Tus cuentas', ...FABRICA.slice(5)]);
    await posado();
    const despues = await p.evaluate(() => window.__fichas().scrollLeft);
    exigir(Math.abs(despues - puesto) <= 1, `estaba en ${puesto} y queda en ${despues}`);
    await restablecer();
  });

  await comprobar('i. En la hoja: ordenar y cerrar con «Hecho» nada más soltar; sigue tras recargar', async () => {
    const nuevo = ['Accesos rápidos', 'Dinero total', ...FABRICA.slice(2)];
    await abrirHoja();
    await arrastrar('Dinero total', (await alto('Accesos rápidos', true)) + HUECO_HOJA, { enHoja: true, seguir: true });
    await cerrarHoja();
    await exigirOrden(nuevo);
    await recargar();
    await exigirOrden(nuevo);
    await restablecer();
  });

  await comprobar('j. Un bloque oculto sigue oculto tras ordenar en Inicio', async () => {
    await abrirHoja();
    await boton('Ocultar «Objetivos de ahorro»', hoja()).tap();
    await cerrarHoja();
    await arriba();
    await arrastrar('Dinero total', (await alto('Accesos rápidos')) + HUECO_INICIO);
    await exigirOrden(['Accesos rápidos', 'Dinero total', ...FABRICA.slice(2).filter((n) => n !== 'Objetivos de ahorro')]);
    await abrirHoja();
    await boton('Mostrar «Objetivos de ahorro»', hoja()).waitFor();
    await cerrarHoja();
    await restablecer();
  });

  await comprobar('k. «Restablecer» justo después de arrastrar: orden de fábrica, también tras recargar', async () => {
    await abrirHoja();
    await arrastrar('Dinero total', (await alto('Accesos rápidos', true)) + HUECO_HOJA, { enHoja: true });
    await boton('Restablecer', hoja()).tap();
    await exigirOrden(FABRICA, true);
    await posado(true);
    await cerrarHoja();
    await recargar();
    await exigirOrden(FABRICA);
  });

  await comprobar('l. Con «reducir movimiento» se ordena y no quedan animaciones', async () => {
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await recargar();
    await arrastrar('Dinero total', (await alto('Accesos rápidos')) + HUECO_INICIO);
    const animadas = await p.evaluate(() => window.__asas(false).reduce((n, a) => n + window.__fila(a).getAnimations().length, 0));
    exigir(animadas === 0, `${animadas} animaciones en las filas`);
    await exigirOrden(['Accesos rápidos', 'Dinero total', ...FABRICA.slice(2)]);
    await posado();
    await restablecer();
  });

  await comprobar('m. Con el ratón en 1280×800 también se ordena', async () => {
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await p.setViewportSize({ width: 1280, height: 800 });
    await recargar();
    const paso = (await alto('Accesos rápidos')) + HUECO_INICIO;
    const { x, y } = await centro('Dinero total');
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x, y + paso, { steps: 10 });
    await fotogramas();
    await p.mouse.up();
    await exigirOrden(['Accesos rápidos', 'Dinero total', ...FABRICA.slice(2)]);
    await posado();
  });

  await comprobar('n. Sin errores de consola ni de página', async () => exigir(errores.length === 0, errores.slice(0, 3).join(' || ')));
} finally {
  await navegador.close().catch(() => {}); // Navegador fuera.
  servidor.close(); // Servidor fuera.
  servidor.closeAllConnections();
}
console.log(`\nResumen: ${aciertos} ✓ y ${fallos} ✗. Capturas de los fallos en ${CAPTURAS}`);
process.exit(fallos ? 1 : 0);
