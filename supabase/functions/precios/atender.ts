// =============================================================================
// PRECIOS · QUÉ SE HACE CON CADA PETICIÓN
// -----------------------------------------------------------------------------
// Recibe la petición, la comprueba de arriba abajo y la reparte:
//   - 'precios' y 'buscar': solo con la sesión de un usuario, y con un tope por minuto.
//   - 'estado': sin sesión; prueba las fuentes con valores fijos.
// No depende de Deno, para poder probarlo.
// =============================================================================

// Lo que comparte con la app: claves, monedas, tipos y máximo (Deno exige la extensión .ts).
import { esClave, MONEDAS_ADMITIDAS, TIPOS_ADMITIDOS, VALORES_POR_PETICION, type TipoPosicion } from './contrato.ts';
// Las fuentes de precios.
import { crearFuentes, FalloFuente, type Fuentes, type OpcionesFuentes, type Valor } from './fuentes.ts';

// Límites.
const CUERPO_MAXIMO = 20 * 1024; // 20 KB de petición.
const VIDA_SESION = 60 * 1000; // Un token bueno se recuerda 1 minuto.
const VIDA_ESTADO = 10 * 60 * 1000; // El estado se recuerda 10 minutos.
const SESIONES_MAXIMAS = 500; // Tokens recordados como mucho.
const PETICIONES_POR_MINUTO = 30; // Peticiones de 'precios' y 'buscar' por usuario.
const UN_MINUTO = 60 * 1000; // La ventana en la que se cuentan.
const USUARIOS_MAXIMOS = 1000; // Usuarios con la cuenta en memoria como mucho.

// Cabeceras para que la web app pueda llamar (la sesión va en Authorization, no en cookies).
const CORS = {
  'Access-Control-Allow-Origin': '*', // Cualquier origen.
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', // Las de supabase-js.
  'Access-Control-Allow-Methods': 'POST, OPTIONS', // Lo que se admite.
};

// Lo que dice una fuente al probarla.
export interface EstadoFuente {
  nombre: string; // Qué se ha probado.
  bien: boolean; // ¿Ha respondido bien?
  ms: number; // Cuánto ha tardado.
  detalle: string; // Precio y fecha, o el motivo del fallo.
}

// Lo que necesita la función.
export interface OpcionesEntorno extends OpcionesFuentes {
  url: string; // SUPABASE_URL.
  claveAnon: string; // SUPABASE_ANON_KEY.
}

// Lo que vive mientras vive la función (cachés incluidas).
export interface Entorno extends OpcionesEntorno {
  fuentes: Fuentes; // Fuentes de precios.
  sesiones: Map<string, { id: string; hasta: number }>; // Huella del token -> de quién es y hasta cuándo vale.
  peticiones: Map<string, number[]>; // Id de usuario -> momentos de sus peticiones del último minuto.
  estado: { hasta: number; valor: Promise<EstadoFuente[]> } | null; // Última comprobación.
  ahora: () => number; // Reloj.
}

// Prepara el entorno.
export function crearEntorno(opciones: OpcionesEntorno): Entorno {
  return { ...opciones, ahora: opciones.ahora ?? Date.now, fuentes: crearFuentes(opciones), sesiones: new Map(), peticiones: new Map(), estado: null }; // Con sus cachés vacías.
}

// Respuesta JSON con las cabeceras de CORS.
function responder(cuerpo: unknown, estado = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...CORS, 'Content-Type': 'application/json' } }); // Texto JSON y cabeceras.
}

// Lee el cuerpo sin pasarse del tamaño (null si es demasiado grande).
async function leerCuerpo(peticion: Request): Promise<string | null> {
  if (Number(peticion.headers.get('content-length') ?? 0) > CUERPO_MAXIMO) return null; // Lo dice él mismo.
  const lector = peticion.body?.getReader(); // Se lee por trozos.
  if (!lector) return ''; // Sin cuerpo.
  const texto = new TextDecoder(); // Bytes a texto.
  let total = 0; // Bytes leídos.
  let resultado = ''; // Texto acumulado.
  for (;;) { // Hasta acabar.
    const { done, value } = await lector.read(); // Siguiente trozo.
    if (done) return resultado + texto.decode(); // Fin.
    total += value.byteLength; // Contamos.
    if (total > CUERPO_MAXIMO) { // Se ha pasado.
      void lector.cancel(); // No se lee más.
      return null; // No se sigue.
    }
    resultado += texto.decode(value, { stream: true }); // Añadimos.
  }
}

// ¿Es un objeto con exactamente estos campos?
function conCampos(dato: unknown, campos: string[]): dato is Record<string, unknown> {
  if (typeof dato !== 'object' || dato === null || Array.isArray(dato)) return false; // Ni nulos ni listas.
  const claves = Object.keys(dato); // Sus campos.
  return claves.length === campos.length && campos.every((c) => claves.includes(c)); // Los mismos, ni más ni menos.
}

// Huella SHA-256 en hexadecimal (para no guardar tokens).
async function huella(texto: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)); // Bytes de la huella.
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join(''); // En hexadecimal.
}

// Guarda al final del mapa y, si está lleno, olvida solo la entrada más antigua.
function recordar<V>(mapa: Map<string, V>, llave: string, valor: V, maximo: number): void { // Mapa, clave, valor y tope.
  mapa.delete(llave); // Si ya estaba, pasa al final.
  if (mapa.size >= maximo) mapa.delete(mapa.keys().next().value as string); // La primera es la más antigua.
  mapa.set(llave, valor); // Guardada.
}

// ¿Puede este usuario pedir otra vez? Si puede, se apunta.
function dentroDelTope(id: string, entorno: Entorno): boolean { // Por id de usuario, no por token.
  const ahora = entorno.ahora(); // Momento actual.
  const recientes = (entorno.peticiones.get(id) ?? []).filter((momento) => momento > ahora - UN_MINUTO); // Las del último minuto.
  const cabe = recientes.length < PETICIONES_POR_MINUTO; // ¿Queda hueco?
  if (cabe) recientes.push(ahora); // Las rechazadas no cuentan.
  recordar(entorno.peticiones, id, recientes, USUARIOS_MAXIMOS); // Con tope de memoria.
  return cabe; // Resultado.
}

// ¿La petición trae la sesión de un usuario? Devuelve su id; 'no' = 401; 'sin-comprobar' = el servidor de cuentas no responde.
async function comprobarSesion(peticion: Request, entorno: Entorno): Promise<{ id: string } | 'no' | 'sin-comprobar'> { // Quién llama.
  const token = /^Bearer ([A-Za-z0-9._\-]{1,4096})$/.exec(peticion.headers.get('authorization') ?? '')?.[1]; // Formato de la cabecera.
  if (!token) return 'no'; // Sin token.
  const marca = await huella(token); // La huella, nunca el token.
  const previa = entorno.sesiones.get(marca); // Lo que se sabe de este token.
  if (previa && previa.hasta > entorno.ahora()) return previa; // Comprobado hace poco.
  let respuesta: Response; // Lo que responda Supabase.
  try {
    // Se le pregunta a Supabase de quién es.
    respuesta = await entorno.fetch(`${entorno.url}/auth/v1/user`, {
      headers: { Authorization: `Bearer ${token}`, apikey: entorno.claveAnon }, // La clave pública del proyecto.
      signal: AbortSignal.timeout(8000), // Sin esperar más de 8 segundos.
    });
  } catch {
    return 'sin-comprobar'; // No ha habido respuesta.
  }
  if (respuesta.status >= 500 || respuesta.status === 429) return 'sin-comprobar'; // No es culpa del token.
  if (!respuesta.ok) return 'no'; // Token rechazado.
  const usuario = (await respuesta.json().catch(() => null)) as { id?: unknown } | null; // Quién es.
  if (typeof usuario?.id !== 'string') return 'no'; // Sin usuario no vale.
  const sesion = { id: usuario.id, hasta: entorno.ahora() + VIDA_SESION }; // Quién y hasta cuándo.
  recordar(entorno.sesiones, marca, sesion, SESIONES_MAXIMAS); // Se recuerda, con tope de memoria.
  return sesion; // Vale.
}

// Valida la lista de valores (null si algo no está como debe).
function leerValores(dato: unknown): Valor[] | null {
  if (!Array.isArray(dato) || dato.length < 1 || dato.length > VALORES_POR_PETICION) return null; // De 1 a 60.
  const valores = new Map<string, Valor>(); // Sin claves repetidas.
  for (const v of dato) { // Uno a uno.
    if (!conCampos(v, ['clave', 'tipo']) || typeof v.clave !== 'string' || !esClave(v.clave)) return null; // Solo clave y tipo, y bien escritos.
    if (!TIPOS_ADMITIDOS.includes(v.tipo as TipoPosicion)) return null; // Tipo conocido.
    valores.set(v.clave, { clave: v.clave, tipo: v.tipo as TipoPosicion }); // La repetida se queda una vez.
  }
  return [...valores.values()]; // La lista limpia.
}

// Precios de una lista de valores en la moneda pedida.
async function precios(valores: Valor[], moneda: string, { fuentes }: Entorno): Promise<Response> {
  const encontrados: unknown[] = []; // Precios.
  const fallos: { clave: string; motivo: string }[] = []; // Los que no.
  // A la vez; las fuentes ya limitan a 5 peticiones simultáneas.
  await Promise.all(
    valores.map(async (valor) => { // Cada valor por su lado.
      try {
        const c = await fuentes.cotizar(valor); // Precio como cotiza.
        encontrados.push({ // Se apunta.
          clave: valor.clave, // La pedida.
          precio: await fuentes.convertir(c.precio, c.moneda, moneda), // En la moneda de la app.
          moneda, // Moneda pedida.
          precioOriginal: c.precio, // Como cotiza.
          monedaOriginal: c.moneda, // En qué.
          fecha: c.fecha, // De cuándo.
          cambioDia: c.cambioDia, // % del día.
          fuente: c.fuente, // De dónde.
        });
      } catch (error) { // Ese valor falla, los demás no.
        fallos.push({ clave: valor.clave, motivo: error instanceof FalloFuente ? error.motivo : 'fuente' }); // Con su motivo.
      }
    }),
  );
  return responder({ precios: encontrados, fallos }); // Las dos listas.
}

// Prueba las fuentes con valores fijos (sin usar la caché de precios).
function probarFuentes({ fuentes, ahora }: Entorno): Promise<EstadoFuente[]> {
  // Mide una prueba y la resume.
  const probar = async (nombre: string, prueba: () => Promise<string>): Promise<EstadoFuente> => {
    const inicio = ahora(); // Antes de empezar.
    try {
      const detalle = await prueba(); // Se hace la prueba.
      return { nombre, bien: true, ms: ahora() - inicio, detalle }; // Ha ido bien.
    } catch (error) { // Ha fallado.
      return { nombre, bien: false, ms: ahora() - inicio, detalle: error instanceof FalloFuente ? error.message : 'error' }; // Solo el motivo, sin contenido de la página.
    }
  };
  // Precio y fecha en una línea.
  const resumen = (c: { precio: number; moneda: string; fecha: string }) => `${c.precio} ${c.moneda} · ${c.fecha}`;
  // Lo mismo, diciendo de qué fuente ha salido.
  const conFuente = (c: { precio: number; moneda: string; fecha: string; fuente: string }) => `${resumen(c)} · ${c.fuente}`;
  // Dos clases de fondo que no están en quefondos (vigilan los respaldos).
  const SIN_FICHA_1 = 'IE000N4ZYX28'; // iShares US Index.
  const SIN_FICHA_2 = 'IE000QAZP7L2'; // iShares Emerging Markets Index.
  return Promise.all([ // Todas a la vez.
    probar('quefondos IE00BYX5NX33', async () => resumen(await fuentes.ficha('IE00BYX5NX33'))), // El fondo.
    probar('yahoo SAN.MC', async () => resumen(await fuentes.grafico('SAN.MC'))), // Una acción.
    probar('yahoo IWDA.AS', async () => resumen(await fuentes.grafico('IWDA.AS'))), // Un ETF.
    probar('yahoo búsqueda IE00BYX5NX33', async () => { // La búsqueda.
      const resultados = await fuentes.busqueda('IE00BYX5NX33'); // Se busca un ISIN fijo.
      if (resultados.length === 0) throw new FalloFuente('no-encontrado', 'sin resultados'); // Sin nada también es un fallo.
      return `${resultados.length} resultado(s)`; // Solo cuántos.
    }),
    probar(`fondo ${SIN_FICHA_1}`, async () => conFuente(await fuentes.fondo(SIN_FICHA_1))), // La cadena entera, y quién responde.
    probar(`fondo ${SIN_FICHA_2}`, async () => conFuente(await fuentes.fondo(SIN_FICHA_2))), // Lo mismo con la otra.
    probar(`finect ${SIN_FICHA_1}`, async () => resumen(await fuentes.finect(SIN_FICHA_1))), // El último respaldo, que casi nunca se usa.
    probar('bce', async () => `1 EUR = ${(await fuentes.cambiosFrescos()).USD} USD`), // Los tipos de cambio.
  ]);
}

// Atiende una petición.
export async function atender(peticion: Request, entorno: Entorno): Promise<Response> {
  if (peticion.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS }); // Permiso previo.
  if (peticion.method !== 'POST') return responder({ error: 'metodo' }, 405); // Solo POST.
  try {
    const texto = await leerCuerpo(peticion); // El cuerpo, con tope.
    if (texto === null) return responder({ error: 'demasiado-grande' }, 413); // Demasiado grande.
    let cuerpo: unknown; // Lo que venga, sin fiarse.
    try {
      cuerpo = JSON.parse(texto); // Tiene que ser JSON.
    } catch {
      return responder({ error: 'peticion-no-valida' }, 400); // No lo es.
    }
    const accion = (cuerpo as { accion?: unknown } | null)?.accion; // Qué se pide.

    // Estado: sin sesión y sin parámetros.
    if (accion === 'estado') {
      if (!conCampos(cuerpo, ['accion'])) return responder({ error: 'peticion-no-valida' }, 400); // Nada más que la acción.
      if (!entorno.estado || entorno.estado.hasta <= entorno.ahora()) entorno.estado = { hasta: entorno.ahora() + VIDA_ESTADO, valor: probarFuentes(entorno) }; // Se renueva cada 10 minutos.
      return responder({ fuentes: await entorno.estado.valor }); // El resultado guardado.
    }
    if (accion !== 'precios' && accion !== 'buscar') return responder({ error: 'peticion-no-valida' }, 400); // Acción desconocida.

    // El resto exige usuario.
    const sesion = await comprobarSesion(peticion, entorno);
    if (sesion === 'no') return responder({ error: 'sesion' }, 401); // No hay sesión.
    if (sesion === 'sin-comprobar') return responder({ error: 'servidor' }, 502); // No se ha podido saber.
    if (!dentroDelTope(sesion.id, entorno)) return responder({ error: 'demasiadas' }, 429); // Demasiadas en un minuto.

    if (accion === 'precios') { // Precios.
      if (!conCampos(cuerpo, ['accion', 'moneda', 'valores']) || !(MONEDAS_ADMITIDAS as readonly string[]).includes(cuerpo.moneda as string)) return responder({ error: 'peticion-no-valida' }, 400); // Campos exactos y moneda conocida.
      const valores = leerValores(cuerpo.valores); // La lista revisada.
      return valores ? await precios(valores, cuerpo.moneda as string, entorno) : responder({ error: 'peticion-no-valida' }, 400); // Se responde.
    }

    // Buscar.
    if (!conCampos(cuerpo, ['accion', 'texto']) || typeof cuerpo.texto !== 'string') return responder({ error: 'peticion-no-valida' }, 400);
    const buscado = cuerpo.texto.trim(); // Sin espacios sobrantes.
    if (buscado.length < 2 || buscado.length > 80 || /[\u0000-\u001f\u007f\ud800-\udfff]/u.test(buscado)) return responder({ error: 'peticion-no-valida' }, 400); // Longitud y sin caracteres raros.
    try {
      return responder({ resultados: await entorno.fuentes.buscar(buscado) }); // Los resultados.
    } catch (error) { // Algo ha fallado.
      if (error instanceof FalloFuente && error.motivo === 'no-encontrado') return responder({ resultados: [] }); // No hay nada que encontrar.
      return responder({ error: 'fuente' }, 502); // La fuente está caída.
    }
  } catch {
    // Sin detalles: podrían llevar lo que se pidió.
    console.error('precios: fallo interno');
    return responder({ error: 'servidor' }, 502); // Error genérico.
  }
}
