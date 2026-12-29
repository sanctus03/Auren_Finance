/**
 * @jest-environment node
 */
// =============================================================================
// PRUEBA · FUNCIÓN DE SERVIDOR «precios»
// -----------------------------------------------------------------------------
// Con respuestas de ejemplo (todo inventado) y una red falsa: lectura de las
// páginas, conversión de moneda, fallos, seguridad de la entrada y cachés.
// =============================================================================

// Lo que se prueba (código de Deno sin nada propio de Deno).
import { atender, crearEntorno } from '../../../../supabase/functions/precios/atender';
import { esIsin } from '../../../../supabase/functions/precios/contrato'; // Reglas compartidas.
import { crearFuentes, decodificar, leerFicha, leerFinect, leerGrafico } from '../../../../supabase/functions/precios/fuentes'; // Fuentes.

// Fondo de ejemplo (ISIN con dígito de control correcto).
const ISIN = 'IE00BYX5NX33';
// Instante del último precio: 23/12/2026 a las 16:00 UTC.
const AHORA_MERCADO = Date.UTC(2026, 11, 23, 16) / 1000;
// Un día en segundos.
const DIA = 86400;

// Ficha de quefondos con etiquetas, entidades y otras fechas arriba. El HTML: script que no cuenta, encabezados, fechas de arriba, ISIN y «Última valoración».
const ficha = (isin = ISIN, moneda = 'EUR') => `<html><head><title>Caracter&iacute;sticas - quefondos.com</title>
<script>var x = "Última valoración Valor liquidativo: 99,0 EUR";</script><style>p{}</style></head><body>
<h2>Caracter&iacute;sticas</h2><h3>FONDO INVENTADO &amp; C&Iacute;A</h3>
<p>Fecha: 01/01/2020</p><p>1 d&iacute;a: 9,99%</p><p><b>ISIN:</b> ${isin}</p>
<h3>&Uacute;ltima valoraci&oacute;n</h3>
<ul><li><span>Valor liquidativo:</span>&nbsp;<b>1.010,471800 ${moneda}</b></li>
<li>Patrimonio (miles de euros):356.934,85</li>
<li>Fecha:
 <em>23/12/2026</em></li><li>1 d&iacute;a: <span>-0,54%</span></li></ul></body></html>`;

// Ficha de Finect (inventada): dirección oficial, datos con todos los decimales y lo que se ve.
const fichaFinect = ({ isin = ISIN, visible = '12,70', completo = '12.702' as string | null, simbolo = '€', fecha = '23/12/2026' } = {}) => `<html><head>
<link data-rh="true" rel="canonical" href="https://www.finect.com/fondos-inversion/${isin}-Fondo_inventado"/>
${completo === null ? '' : `<script data-rh="true" type="application/ld+json">{"name":"${isin} - Fondo Inventado","offers":{"price":"${completo}","priceCurrency":"EUR"}}</script>`}
</head><body><h1 class="titulo">Fondo Inventado S Acc EUR</h1><div><span>${visible}</span> ${simbolo}</div><p>Datos a ${fecha}</p></body></html>`;

// Gráfico de Yahoo con un cierre nulo.
const grafico = (moneda = 'EUR', precio = 110) => ({
  chart: { // Forma de Yahoo.
    result: [ // Un resultado.
      {
        meta: { currency: moneda, regularMarketPrice: precio, regularMarketTime: AHORA_MERCADO, gmtoffset: 3600, chartPreviousClose: 1 }, // Datos generales (chartPreviousClose no sirve).
        timestamp: [AHORA_MERCADO - 3 * DIA, AHORA_MERCADO - 2 * DIA, AHORA_MERCADO - DIA, AHORA_MERCADO], // Cuatro días.
        indicators: { quote: [{ close: [90, 100, null, precio] }] }, // El penúltimo sin cierre.
      },
    ],
  },
});

// Tipos de cambio del BCE (1 euro = 1,25 dólares).
const BCE = `<?xml version="1.0" encoding="UTF-8"?><Cube><Cube time='2026-12-23'><Cube currency='USD' rate='1.25'/><Cube currency='GBP' rate='0.8'/></Cube></Cube>`;

// Respuesta falsa con su dirección final.
function respuesta(url: string, cuerpo: unknown, estado = 200, tipo = 'text/html; charset=utf-8'): Response {
  const r = new Response(typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo), { status: estado, headers: { 'content-type': tipo } }); // Texto o JSON.
  Object.defineProperty(r, 'url', { value: url }); // Como hace fetch.
  return r; // La respuesta.
}

// Red falsa: decide según la dirección; lo no previsto es un 404.
type Ruta = [string, (url: string) => Response | Promise<Response>];
function red(...rutas: Ruta[]) { // Recibe parejas de trozo de dirección y respuesta.
  return jest.fn(async (direccion: string | URL | Request, _opciones?: RequestInit) => { // Como fetch, apuntando las llamadas.
    const url = String(direccion); // Dirección pedida.
    const ruta = rutas.find(([trozo]) => url.includes(trozo)); // Primera ruta que encaja.
    return ruta ? ruta[1](url) : respuesta(url, 'nada', 404); // Si ninguna, 404.
  });
}

// Rutas habituales.
const conUsuario: Ruta = ['/auth/v1/user', (url) => respuesta(url, { id: 'u1' })];
const conBce: Ruta = ['ecb.europa.eu', (url) => respuesta(url, BCE, 200, 'text/xml')]; // BCE de ejemplo.
const conFicha: Ruta = ['quefondos.com', (url) => respuesta(url, ficha())]; // quefondos de ejemplo.
const conGrafico = (moneda = 'EUR', precio = 110): Ruta => ['/chart/', (url) => respuesta(url, grafico(moneda, precio))]; // Yahoo de ejemplo.

// Finect de ejemplo: responde con la ficha del ISIN pedido.
const conFinect = (cambios: Parameters<typeof fichaFinect>[0] = {}): Ruta => ['finect.com', (url) => respuesta(url, fichaFinect({ isin: url.split('/').pop(), ...cambios }))];

// Entorno de prueba.
function entorno(fetchFalso: ReturnType<typeof red>, extra: { ahora?: () => number } = {}) {
  return crearEntorno({ url: 'https://proyecto.example', claveAnon: 'clave', fetch: fetchFalso as unknown as typeof fetch, registrar: registro, ...extra });
}
// Lo que se apunta en el log.
const registro = jest.fn();

// Petición a la función.
function peticion(cuerpo: unknown, { token = 'token-bueno' as string | null, metodo = 'POST' } = {}): Request {
  return new Request('https://proyecto.example/functions/v1/precios', {
    method: metodo, // Método.
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, // Con o sin sesión.
    body: metodo === 'POST' ? (typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo)) : undefined, // Cuerpo, tal cual si ya es texto.
  });
}
// Petición de precios.
const pedirPrecios = (valores: unknown, moneda = 'EUR') => peticion({ accion: 'precios', moneda, valores });
// Direcciones pedidas a las fuentes (sin contar la comprobación de la sesión).
const aFuentes = (f: ReturnType<typeof red>) => f.mock.calls.map((c) => String(c[0])).filter((u) => !u.includes('/auth/'));

beforeEach(() => registro.mockClear()); // Log limpio en cada prueba.

describe('lectura de las fuentes', () => { // Lectura.
  it('lee la ficha anclada en «Última valoración», con etiquetas y entidades', () => { // Ficha completa.
    expect(leerFicha(ficha(), ISIN)).toEqual({ precio: 1010.4718, moneda: 'EUR', fecha: '2026-12-23', cambioDia: -0.54, fuente: 'quefondos', nombre: 'FONDO INVENTADO & CÍA' }); // Ignora las fechas y porcentajes de arriba y el guion.
  });

  it('rechaza una ficha de otro ISIN', () => { // Otro fondo.
    expect(() => leerFicha(ficha('LU0000000000'), ISIN)).toThrow(expect.objectContaining({ motivo: 'no-encontrado' })); // No se acepta.
  });

  it('decodifica ISO-8859-1 según la cabecera o la meta', () => { // Codificación.
    const bytes = new Uint8Array([0xda, 0x6c]); // «Úl» en Latin-1.
    expect(decodificar(bytes, 'text/html; charset=ISO-8859-1')).toBe('Úl'); // Por cabecera.
    const conMeta = new Uint8Array([...new TextEncoder().encode('<meta charset="iso-8859-1">'), 0xda]); // Por meta.
    expect(decodificar(conMeta, 'text/html').endsWith('Ú')).toBe(true); // La Ú sale bien.
  });

  it('compara con el último cierre no nulo de un día anterior', () => { // Cambio del día.
    expect(leerGrafico(grafico())).toMatchObject({ precio: 110, fecha: '2026-12-23', cambioDia: 10 }); // 110 frente a 100 es un 10 %.
  });

  it('pasa los peniques a libras', () => { // Céntimos.
    expect(leerGrafico(grafico('GBp', 250))).toMatchObject({ precio: 2.5, moneda: 'GBP' }); // 250 peniques son 2,5 libras.
  });

  it('comprueba el dígito de control del ISIN', () => { // ISIN.
    expect(esIsin(ISIN)).toBe(true); // Bueno.
    expect(esIsin('IE00BYX5NX34')).toBe(false); // Dígito cambiado.
  });
});

describe('precios', () => { // Precios.
  it('convierte de dólares a euros pasando por el BCE', async () => { // Cambio de moneda.
    const r = await atender(pedirPrecios([{ clave: 'ABC', tipo: 'accion' }]), entorno(red(conUsuario, conBce, conGrafico('USD', 100)))); // Cotiza en dólares.
    expect(await r.json()).toEqual({ // Respuesta completa.
      // 100 dólares a 1,25 por euro son 80 euros; 100 frente al cierre de 100 es un 0 %.
      precios: [{ clave: 'ABC', precio: 80, moneda: 'EUR', precioOriginal: 100, monedaOriginal: 'USD', fecha: '2026-12-23', cambioDia: 0, fuente: 'yahoo' }],
      fallos: [], // Sin fallos.
    });
  });

  it('sin tipo de cambio no da un precio sin convertir', async () => { // Moneda que el BCE no publica.
    const r = await atender(pedirPrecios([{ clave: 'ABC', tipo: 'accion' }], 'COP'), entorno(red(conUsuario, conBce, conGrafico('USD')))); // Se piden pesos colombianos.
    expect(await r.json()).toEqual({ precios: [], fallos: [{ clave: 'ABC', motivo: 'fuente' }] }); // Fallo de fuente.
  });

  it('da un fondo por quefondos', async () => { // Fondo.
    const r = await atender(pedirPrecios([{ clave: ISIN, tipo: 'fondo' }]), entorno(red(conUsuario, conFicha))); // Se pide por ISIN.
    expect((await r.json()).precios[0]).toMatchObject({ precio: 1010.4718, fuente: 'quefondos' }); // Sale de quefondos.
  });

  it('si quefondos falla, usa Yahoo (buscar el ISIN y pedir el gráfico)', async () => { // Respaldo.
    const f = red(conUsuario, ['quefondos.com', (url) => respuesta(url, 'x', 500)], ['/search', (url) => respuesta(url, { quotes: [{ symbol: '0P0000X.F', quoteType: 'MUTUALFUND', longname: 'Inventado' }] })], conGrafico()); // quefondos caído y Yahoo bien.
    const r = await atender(pedirPrecios([{ clave: ISIN, tipo: 'fondo' }]), entorno(f)); // Se pide el fondo.
    expect((await r.json()).precios[0]).toMatchObject({ clave: ISIN, precio: 110, fuente: 'yahoo' }); // Sale de Yahoo con la misma clave.
  });

  it('con un 429 prueba el segundo servidor y, si tampoco, es fallo de fuente', async () => { // Demasiadas peticiones.
    const f = red(conUsuario, ['/chart/', (url) => respuesta(url, 'despacio', 429)]); // Siempre 429.
    const r = await atender(pedirPrecios([{ clave: 'ABC', tipo: 'accion' }]), entorno(f)); // Se pide.
    expect((await r.json()).fallos).toEqual([{ clave: 'ABC', motivo: 'fuente' }]); // Fallo de fuente.
    expect(aFuentes(f).map((u) => new URL(u).host)).toEqual(['query1.finance.yahoo.com', 'query2.finance.yahoo.com']); // Los dos servidores, en orden.
    // En el log, la fuente y el código, nunca el valor.
    expect(registro.mock.calls.flat()).toEqual(['fuente yahoo falló con código 429', 'fuente yahoo falló con código 429']);
  });

  it('un símbolo que no existe es «no-encontrado»', async () => { // No existe.
    const r = await atender(pedirPrecios([{ clave: 'NADA', tipo: 'accion' }]), entorno(red(conUsuario))); // Todo da 404.
    expect((await r.json()).fallos).toEqual([{ clave: 'NADA', motivo: 'no-encontrado' }]); // Con su motivo.
  });

  it('corta a los 8 segundos', async () => { // Tiempo máximo.
    jest.useFakeTimers(); // Reloj falso.
    try {
      const fuentes = crearFuentes({ fetch: (() => new Promise(() => undefined)) as unknown as typeof fetch, registrar: registro }); // Una red que nunca contesta.
      const prueba = expect(fuentes.ficha(ISIN)).rejects.toMatchObject({ motivo: 'fuente', message: 'tiempo agotado' }); // Debe fallar.
      await jest.advanceTimersByTimeAsync(8000); // Pasan 8 segundos.
      await prueba; // Y falla.
    } finally {
      jest.useRealTimers(); // Reloj de verdad.
    }
  });

  it('no pide más de 5 cosas a la vez', async () => { // Turnos.
    let enCurso = 0; // Peticiones abiertas.
    let maximo = 0; // El mayor número visto.
    const lenta: Ruta = ['/chart/', async (url) => { // Gráfico lento.
      maximo = Math.max(maximo, ++enCurso); // Una más.
      await new Promise((r) => setTimeout(r, 5)); // Tarda un poco.
      enCurso--; // Una menos.
      return respuesta(url, grafico()); // Responde.
    }];
    const valores = Array.from({ length: 20 }, (_, i) => ({ clave: `V${i}`, tipo: 'accion' })); // 20 valores.
    const r = await atender(pedirPrecios(valores), entorno(red(conUsuario, lenta))); // Se piden.
    expect((await r.json()).precios).toHaveLength(20); // Llegan todos.
    expect(maximo).toBe(5); // Nunca más de 5.
  });

  it('rechaza una redirección a otro host', async () => { // Redirección.
    const f = red(conUsuario, ['/chart/', () => respuesta('https://malo.example/x', grafico())]);
    const r = await atender(pedirPrecios([{ clave: 'ABC', tipo: 'accion' }]), entorno(f)); // La respuesta viene de otro host.
    expect((await r.json()).fallos).toEqual([{ clave: 'ABC', motivo: 'fuente' }]); // No se acepta.
  });

  it('guarda 15 minutos cada precio', async () => { // Caché.
    let reloj = 0; // Reloj controlado.
    const f = red(conUsuario, conGrafico()); // Red.
    const e = entorno(f, { ahora: () => reloj }); // Un solo entorno.
    const pedir = () => atender(pedirPrecios([{ clave: 'ABC', tipo: 'accion' }]), e); // La misma petición.
    await pedir(); // Primera.
    await pedir(); // Segunda.
    expect(aFuentes(f)).toHaveLength(1); // Solo se ha ido una vez a la fuente.
    reloj = 16 * 60 * 1000; // 16 minutos después...
    await pedir(); // ...se pide...
    expect(aFuentes(f)).toHaveLength(2); // ...y se vuelve a la fuente.
  });
});

describe('respaldo de Finect', () => { // Tercera fuente de los fondos.
  // Precio de un fondo pidiendo a la función.
  const pedirFondo = async (f: ReturnType<typeof red>, ahora?: () => number) =>
    (await atender(pedirPrecios([{ clave: ISIN, tipo: 'fondo' }]), entorno(f, { ahora }))).json();
  // Yahoo caído.
  const sinYahoo: Ruta = ['finance.yahoo.com', (url) => respuesta(url, 'x', 500)];
  // quefondos sin el fondo (su ficha no lleva el ISIN).
  const sinFicha: Ruta = ['quefondos.com', (url) => respuesta(url, '<p>No se encuentra disponible</p>')];

  it('lee la ficha y usa todos los decimales si coinciden con lo que se ve', () => { // Ficha completa.
    expect(leerFinect(fichaFinect(), ISIN)).toEqual({ precio: 12.702, moneda: 'EUR', fecha: '2026-12-23', cambioDia: null, fuente: 'finect', nombre: 'Fondo Inventado S Acc EUR' });
  });

  it.each([ // Casos en los que manda lo que se ve.
    ['no hay datos incrustados', { completo: null }, 12.7, 'EUR'], // Sin JSON.
    ['no coinciden al redondear', { completo: '13.5' }, 12.7, 'EUR'], // Otro número.
    ['la moneda es otra', { simbolo: '$' }, 12.7, 'USD'], // Dólares frente a euros.
    ['la moneda va con su código', { simbolo: 'CHF' }, 12.7, 'CHF'], // Tres letras.
    ['hay miles', { visible: '1.012,70', completo: '1012.7021' }, 1012.7021, 'EUR'], // Con punto de millar.
  ])('cuando %s', (_caso, cambios, precio, moneda) => { // Uno a uno.
    expect(leerFinect(fichaFinect(cambios), ISIN)).toMatchObject({ precio, moneda }); // Precio y moneda.
  });

  it('rechaza una ficha de otro ISIN o sin dirección oficial', () => { // Comprobación del ISIN.
    expect(() => leerFinect(fichaFinect({ isin: 'LU0000000000' }), ISIN)).toThrow(expect.objectContaining({ motivo: 'no-encontrado' })); // Es de otro.
    expect(() => leerFinect('<p>12,70 € Datos a 23/12/2026</p>', ISIN)).toThrow(expect.objectContaining({ motivo: 'fuente' })); // La página ha cambiado.
  });

  it('con quefondos y Yahoo fallando, el precio sale de Finect', async () => { // Cadena completa.
    const f = red(conUsuario, sinFicha, sinYahoo, conFinect()); // Solo responde Finect.
    expect((await pedirFondo(f, () => Date.UTC(2026, 11, 28))).precios[0]).toMatchObject({ precio: 12.702, fuente: 'finect', fecha: '2026-12-23' });
    // En orden: quefondos, los dos servidores de Yahoo y Finect.
    expect(aFuentes(f).map((u) => new URL(u).host)).toEqual(['www.quefondos.com', 'query1.finance.yahoo.com', 'query2.finance.yahoo.com', 'www.finect.com']);
  });

  it('un precio de más de 10 días se contrasta y gana el más reciente', async () => { // Precio viejo.
    const f = red(conUsuario, conFicha, sinYahoo, conFinect({ fecha: '08/01/2027' })); // quefondos se ha quedado atrás.
    expect((await pedirFondo(f, () => Date.UTC(2027, 0, 10))).precios[0]).toMatchObject({ fuente: 'finect', fecha: '2027-01-08' });
  });

  it('si no hay nada más reciente, se queda con el viejo', async () => { // Las otras no mejoran.
    const f = red(conUsuario, conFicha, sinYahoo, conFinect({ fecha: '01/12/2026' })); // Finect es aún más viejo.
    expect((await pedirFondo(f, () => Date.UTC(2027, 0, 10))).precios[0]).toMatchObject({ fuente: 'quefondos', fecha: '2026-12-23' });
  });

  it('con un precio de 10 días o menos no se pregunta a nadie más', async () => { // En el límite.
    const f = red(conUsuario, conFicha); // Solo quefondos.
    await pedirFondo(f, () => Date.UTC(2027, 0, 2, 23)); // Diez días después.
    expect(aFuentes(f)).toHaveLength(1); // Una sola petición.
  });

  it('si ninguna lo tiene, es «no-encontrado»', async () => { // No existe.
    const f = red(conUsuario, sinFicha, ['/search', (url) => respuesta(url, { quotes: [] })]); // Finect da 404.
    expect((await pedirFondo(f)).fallos).toEqual([{ clave: ISIN, motivo: 'no-encontrado' }]);
  });

  it('al buscar un ISIN que solo tiene Finect, lo encuentra', async () => { // Alta a mano.
    const f = red(conUsuario, sinFicha, ['/search', (url) => respuesta(url, { quotes: [] })], conFinect()); // Ni quefondos ni Yahoo.
    const r = await atender(peticion({ accion: 'buscar', texto: ISIN }), entorno(f)); // Se busca.
    expect((await r.json()).resultados).toEqual([{ nombre: 'Fondo Inventado S Acc EUR', tipo: 'fondo', isin: ISIN, moneda: 'EUR' }]);
  });
});

describe('entrada y sesión', () => { // Seguridad.
  it.each(['../x', 'A/B', 'ABC?x=1', 'a@b', 'ABC@MALO', 'https://malo.example', 'abc', '.ABC', 'A B', 'A'.repeat(21)])('rechaza la clave %s sin pedir nada', async (clave) => {
    const f = red(conUsuario); // Solo la sesión.
    const r = await atender(pedirPrecios([{ clave, tipo: 'accion' }]), entorno(f)); // Clave maliciosa.
    expect(r.status).toBe(400); // Rechazada.
    expect(aFuentes(f)).toEqual([]); // Sin tocar las fuentes.
  });

  it.each([ // Cuerpos que no valen.
    'no es json', // No es JSON.
    'null', // Nulo.
    { accion: 'otra' }, // Acción desconocida.
    { accion: 'precios', moneda: 'XXX', valores: [{ clave: 'ABC', tipo: 'accion' }] }, // Moneda desconocida.
    { accion: 'precios', moneda: 'EUR', valores: [] }, // Lista vacía.
    { accion: 'precios', moneda: 'EUR', valores: [{ clave: 'ABC', tipo: 'bono' }] }, // Tipo desconocido.
    { accion: 'precios', moneda: 'EUR', valores: [{ clave: 'ABC', tipo: 'accion', peso: 1 }] }, // Campo de más.
    { accion: 'precios', moneda: 'EUR', valores: Array.from({ length: 61 }, (_, i) => ({ clave: `V${i}`, tipo: 'accion' })) }, // 61 valores.
    { accion: 'buscar', texto: 'a' }, // Texto corto.
    { accion: 'buscar', texto: 'x'.repeat(81) }, // Texto largo.
    { accion: 'estado', valores: [] }, // Estado no admite parámetros.
  ])('responde 400 a %j', async (cuerpo) => { // Uno por caso.
    const r = await atender(peticion(cuerpo), entorno(red(conUsuario))); // Se envía.
    expect(r.status).toBe(400); // Rechazado.
  });

  it('admite 60 valores', async () => { // El máximo.
    const valores = Array.from({ length: 60 }, (_, i) => ({ clave: `V${i}`, tipo: 'accion' })); // 60 valores.
    const r = await atender(pedirPrecios(valores), entorno(red(conUsuario, conGrafico()))); // Se piden.
    expect((await r.json()).precios).toHaveLength(60); // Llegan.
  });

  it('corta los cuerpos de más de 20 KB', async () => { // Tamaño.
    const r = await atender(peticion('x'.repeat(21 * 1024)), entorno(red())); // 21 KB.
    expect(r.status).toBe(413); // Demasiado grande.
  });

  it('OPTIONS responde 204 con CORS y GET no se admite', async () => { // CORS y método.
    const previo = await atender(peticion(null, { metodo: 'OPTIONS' }), entorno(red())); // Permiso previo.
    expect(previo.status).toBe(204); // Sin contenido.
    expect(previo.headers.get('access-control-allow-origin')).toBe('*'); // Cualquier origen.
    expect(previo.headers.get('access-control-allow-headers')).toBe('authorization, apikey, content-type, x-client-info'); // Las cabeceras de supabase-js.
    expect((await atender(peticion(null, { metodo: 'GET' }), entorno(red()))).status).toBe(405); // GET no.
  });

  it('401 sin sesión o con un token que no vale', async () => { // Sesión.
    const f = red(['/auth/v1/user', (url) => respuesta(url, {}, 403)]); // Supabase rechaza el token.
    for (const token of [null, 'token-malo']) { // Sin token y con uno malo.
      const r = await atender(peticion({ accion: 'buscar', texto: 'abc' }, { token }), entorno(f)); // Se pide.
      expect(r.status).toBe(401); // 401.
    }
    expect(aFuentes(f)).toEqual([]); // Sin tocar las fuentes.
  });

  it('502 (no 401) si el servidor de cuentas no responde', async () => { // Cuentas caídas.
    const f = red(['/auth/v1/user', (url) => respuesta(url, {}, 503)]); // Responde 503.
    expect((await atender(peticion({ accion: 'buscar', texto: 'abc' }), entorno(f))).status).toBe(502); // No se cierra la sesión por eso.
  });

  it('recuerda 1 minuto un token bueno, sin guardarlo tal cual', async () => { // Caché de sesiones.
    let reloj = 0; // Reloj controlado.
    const f = red(conUsuario, conGrafico()); // Red.
    const e = entorno(f, { ahora: () => reloj }); // Un solo entorno.
    const pedir = () => atender(pedirPrecios([{ clave: 'ABC', tipo: 'accion' }]), e); // La misma petición.
    const comprobaciones = () => f.mock.calls.filter((c) => String(c[0]).includes('/auth/')).length; // Cuántas veces se ha preguntado por el token.
    await pedir(); // Primera.
    await pedir(); // Segunda.
    expect(comprobaciones()).toBe(1); // Una sola comprobación.
    expect([...e.sesiones.keys()]).toEqual([expect.stringMatching(/^[0-9a-f]{64}$/)]); // Solo la huella.
    reloj = 61 * 1000; // Pasado un minuto...
    await pedir(); // ...se pide...
    expect(comprobaciones()).toBe(2); // ...y se vuelve a comprobar.
    expect(f.mock.calls[0][1]?.headers).toEqual({ Authorization: 'Bearer token-bueno', apikey: 'clave' }); // Con el token y la clave pública.
  });
});

describe('tope de peticiones y de memoria', () => { // Límites.
  it('más de 30 peticiones por minuto de un usuario dan 429, aunque cambie de token', async () => { // Tope.
    let reloj = 0; // Reloj controlado.
    const f = red(['/auth/v1/user', (url) => respuesta(url, { id: 'u1' })], conGrafico()); // Siempre el mismo usuario.
    const e = entorno(f, { ahora: () => reloj }); // Un solo entorno.
    const pedir = (token = 'token-bueno') => atender(peticion({ accion: 'precios', moneda: 'EUR', valores: [{ clave: 'ABC', tipo: 'accion' }] }, { token }), e); // Con el token que se diga.
    for (let i = 0; i < 29; i++) expect((await pedir()).status).toBe(200); // 29 de precios...
    expect((await atender(peticion({ accion: 'buscar', texto: 'abc' }), e)).status).not.toBe(429); // ...y una búsqueda: 30.
    const demasiada = await pedir('otro-token'); // La 31, con otra sesión del mismo usuario.
    expect(demasiada.status).toBe(429); // Rechazada.
    expect(await demasiada.json()).toEqual({ error: 'demasiadas' }); // Con su motivo.
    reloj = 61 * 1000; // Pasado un minuto...
    expect((await pedir()).status).toBe(200); // ...vuelve a poder.
  });

  it('el tope de un usuario no afecta a otro', async () => { // Aislados.
    let id = 'u1'; // Quién responde Supabase.
    const e = entorno(red(['/auth/v1/user', (url) => respuesta(url, { id })], conGrafico())); // Red.
    const pedir = (token: string) => atender(peticion({ accion: 'precios', moneda: 'EUR', valores: [{ clave: 'ABC', tipo: 'accion' }] }, { token }), e); // Petición.
    for (let i = 0; i < 31; i++) await pedir('uno'); // El primero se pasa.
    id = 'u2'; // Otro usuario.
    expect((await pedir('dos')).status).toBe(200); // Entra.
  });

  it('con la memoria de sesiones llena solo olvida la más antigua', async () => { // Sesiones.
    const e = entorno(red(conUsuario, conGrafico())); // Red.
    for (let i = 0; i < 500; i++) e.sesiones.set(`s${i}`, { id: 'x', hasta: 0 }); // Llena.
    await atender(pedirPrecios([{ clave: 'ABC', tipo: 'accion' }]), e); // Entra una nueva.
    expect(e.sesiones.size).toBe(500); // Sigue en el tope.
    expect([e.sesiones.has('s0'), e.sesiones.has('s1')]).toEqual([false, true]); // Solo se ha ido la primera.
  });

  it('con la caché de precios llena solo olvida el más antiguo', async () => { // Precios.
    const f = red(conGrafico()); // Red.
    const fuentes = crearFuentes({ fetch: f as unknown as typeof fetch, registrar: registro }); // Fuentes solas.
    for (let i = 0; i <= 2000; i++) await fuentes.cotizar({ clave: `V${i}`, tipo: 'accion' }); // Uno más de los que caben.
    const antes = f.mock.calls.length; // Peticiones hechas.
    await fuentes.cotizar({ clave: 'V1', tipo: 'accion' }); // El segundo sigue guardado...
    expect(f.mock.calls.length).toBe(antes); // ...sin pedirlo.
    await fuentes.cotizar({ clave: 'V0', tipo: 'accion' }); // El primero se había ido.
    expect(f.mock.calls.length).toBe(antes + 1); // Se vuelve a pedir.
  });
});

describe('buscar y estado', () => { // Búsqueda y estado.
  const conBusqueda: Ruta = ['/search', (url) => respuesta(url, { quotes: [ // Respuesta de Yahoo.
    { symbol: 'ABC.MC', quoteType: 'EQUITY', longname: 'Empresa Inventada', exchDisp: 'Madrid' }, // Una acción.
    { symbol: '0P0000X.F', quoteType: 'MUTUALFUND', shortname: 'Fondo en Yahoo' }, // Un fondo.
    { symbol: 'XYZ', quoteType: 'FUTURE', shortname: 'Se ignora' }, // Clase que no interesa.
    { symbol: 'a/b', quoteType: 'ETF', shortname: 'Símbolo raro' }, // Símbolo no válido.
  ] })]; // Fin del ejemplo.

  it('busca por texto', async () => { // Texto libre.
    const r = await atender(peticion({ accion: 'buscar', texto: 'inventada' }), entorno(red(conUsuario, conBusqueda))); // Se busca.
    expect((await r.json()).resultados).toEqual([ // Solo los dos válidos.
      { nombre: 'Empresa Inventada', tipo: 'accion', simbolo: 'ABC.MC', mercado: 'Madrid' }, // La acción.
      { nombre: 'Fondo en Yahoo', tipo: 'fondo', simbolo: '0P0000X.F' }, // El fondo.
    ]);
  });

  it('con un ISIN pone primero el fondo de quefondos', async () => { // Por ISIN.
    const r = await atender(peticion({ accion: 'buscar', texto: ISIN.toLowerCase() }), entorno(red(conUsuario, conFicha, conBusqueda))); // En minúsculas también.
    expect((await r.json()).resultados).toEqual([ // Sin repetir el fondo.
      { nombre: 'FONDO INVENTADO & CÍA', tipo: 'fondo', isin: ISIN, moneda: 'EUR' }, // El de quefondos.
      { nombre: 'Empresa Inventada', tipo: 'accion', simbolo: 'ABC.MC', mercado: 'Madrid', isin: ISIN }, // La acción, con su ISIN.
    ]);
  });

  it('estado no pide sesión, dice el código del fallo y se guarda 10 minutos', async () => { // Estado.
    let reloj = 0; // Reloj controlado.
    const f = red(conFicha, conBce, ['/chart/SAN.MC', (url) => respuesta(url, grafico())], ['/chart/', (url) => respuesta(url, 'secreto', 429)], conBusqueda, conFinect()); // Una fuente responde 429.
    const e = entorno(f, { ahora: () => reloj }); // Un solo entorno.
    const pedir = async () => (await atender(peticion({ accion: 'estado' }, { token: null }), e)).json(); // Sin token.
    const { fuentes } = await pedir(); // Primera comprobación.
    expect(fuentes.map((x: { bien: boolean }) => x.bien)).toEqual([true, true, false, true, true, true, true, true]); // Solo falla la tercera.
    expect(fuentes[1].detalle).toBe('110 EUR · 2026-12-23'); // Precio y fecha.
    expect(fuentes[2].detalle).toBe('HTTP 429'); // El código, sin contenido.
    expect(fuentes[4].detalle).toBe('12.702 EUR · 2026-12-23 · finect'); // La cadena dice quién ha respondido.
    const llamadas = f.mock.calls.length; // Llamadas hasta ahora.
    await pedir(); // Segunda.
    expect(f.mock.calls.length).toBe(llamadas); // No ha salido nada.
    reloj = 11 * 60 * 1000; // 11 minutos después...
    await pedir(); // ...se pide...
    expect(f.mock.calls.length).toBeGreaterThan(llamadas); // ...y se comprueba de nuevo.
  });
});
