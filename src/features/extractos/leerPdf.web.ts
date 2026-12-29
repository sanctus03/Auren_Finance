// =============================================================================
// EXTRACTOS · LEER UN PDF (VERSIÓN WEB)
// -----------------------------------------------------------------------------
// Abre el selector de archivos, deja elegir el PDF del extracto del banco y
// saca su texto línea a línea. Todo ocurre en el propio móvil: el PDF no se
// envía a ningún sitio.
//
// Para leer el PDF usamos la librería pdf.js (la misma que usa Firefox para
// mostrar PDFs). Se carga solo cuando hace falta, para que la app no tarde
// más en abrir. Cada trozo de texto del PDF viene con su posición; juntamos
// los trozos que están a la misma altura para reconstruir cada línea.
// =============================================================================

// Tipos del resultado de la lectura.
import type { PdfLeido } from './tipos';

// En la web sí se pueden leer PDFs.
export const PUEDE_LEER_PDF = true;

// Error con un código para mostrar un mensaje claro al usuario.
export class ErrorPdf extends Error {
  // Código del problema.
  codigo: 'protegido' | 'sin-texto' | 'no-valido' | 'demasiado-largo'; // Qué ha pasado.
  // Creamos el error con su código.
  constructor(codigo: 'protegido' | 'sin-texto' | 'no-valido' | 'demasiado-largo') { // Se crea con su código.
    // Mensaje interno (el que ve el usuario se elige en la pantalla).
    super(codigo);
    // Guardamos el código.
    this.codigo = codigo;
  }
}

// Topes para que un PDF enorme no deje la app colgada o sin memoria.
const PAGINAS_MAXIMAS = 300; // Páginas del documento.
const LINEAS_MAXIMAS = 50_000; // Líneas en total.
const TROZOS_MAXIMOS = 50_000; // Trozos de texto en una página.

// ¿Se pasa de alguno de los topes? (cada dato se comprueba en cuanto se sabe).
export function demasiadoLargo({ paginas = 0, lineas = 0, trozos = 0 }: { paginas?: number; lineas?: number; trozos?: number }): boolean { // Medidas sueltas.
  return paginas > PAGINAS_MAXIMAS || lineas > LINEAS_MAXIMAS || trozos > TROZOS_MAXIMOS; // Cualquiera de los tres.
}

// Muestra el selector de archivos y devuelve el PDF elegido (o null si se cancela).
function elegirArchivoPdf(): Promise<File | null> {
  // Promesa que se resuelve al elegir (o cancelar).
  return new Promise((resolver) => {
    // Campo de archivo invisible.
    const entrada = document.createElement('input');
    // Tipo archivo.
    entrada.type = 'file';
    // Solo PDFs.
    entrada.accept = 'application/pdf,.pdf';
    // Al elegir, devolvemos el primer archivo.
    entrada.addEventListener('change', () => resolver(entrada.files?.[0] ?? null));
    // Al cancelar, null.
    entrada.addEventListener('cancel', () => resolver(null));
    // Abrimos el selector.
    entrada.click();
  });
}

// Trozo de texto con su posición en la página.
interface Trozo {
  texto: string; // Texto del trozo.
  x: number; // Posición horizontal (izquierda).
  y: number; // Posición vertical (en PDF, más alto = más arriba).
  ancho: number; // Ancho del trozo.
}

// Junta los trozos de una página en líneas de texto, de arriba abajo.
export function trozosALineas(trozos: Trozo[]): string[] {
  // Ordenamos de arriba abajo y, en la misma altura, de izquierda a derecha.
  const ordenados = [...trozos].filter((t) => t.texto.trim() !== '').sort((a, b) => b.y - a.y || a.x - b.x);
  // Grupos de trozos que forman cada línea.
  const lineas: Trozo[][] = [];
  // Recorremos los trozos.
  for (const trozo of ordenados) {
    // Última línea creada.
    const ultima = lineas[lineas.length - 1];
    // Si está casi a la misma altura (3 puntos de margen), es la misma línea.
    if (ultima && Math.abs(ultima[0].y - trozo.y) <= 3) ultima.push(trozo);
    // Si no, empieza una línea nueva.
    else lineas.push([trozo]);
  }
  // Convertimos cada línea en texto.
  return lineas.map((linea) => {
    // Trozos de izquierda a derecha.
    const fila = linea.sort((a, b) => a.x - b.x);
    // Texto acumulado y dónde acabó el trozo anterior.
    let texto = '';
    let finAnterior = -Infinity;
    // Recorremos los trozos de la fila.
    for (const trozo of fila) {
      // Hueco con el trozo anterior.
      const hueco = trozo.x - finAnterior;
      // Si hay un hueco grande es otra columna: separamos con dos espacios; si no, con uno (o nada).
      if (texto !== '') texto += hueco > 8 ? '  ' : hueco > 1 ? ' ' : '';
      // Añadimos el texto del trozo.
      texto += trozo.texto;
      // Guardamos dónde termina.
      finAnterior = trozo.x + trozo.ancho;
    }
    // Devolvemos la línea sin espacios en los extremos.
    return texto.trim();
  });
}

// Deja elegir un PDF y devuelve su nombre y sus líneas de texto (o null si se cancela).
// alElegir se ejecuta cuando el usuario ya ha elegido el archivo (para mostrar "Leyendo...").
export async function elegirYLeerPdf(alElegir?: () => void): Promise<PdfLeido | null> {
  // Pedimos el archivo.
  const archivo = await elegirArchivoPdf();
  // Si se cancela, no hay nada que leer.
  if (!archivo) return null;
  // Avisamos de que empieza la lectura.
  alElegir?.();
  // Cargamos pdf.js y su "trabajador" solo ahora (son grandes).
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  // El trabajador se ejecuta en la misma página: pdf.js lo busca en globalThis.pdfjsWorker.
  (globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = await import('pdfjs-dist/legacy/build/pdf.worker.mjs');
  // Contenido del archivo en bytes.
  const datos = new Uint8Array(await archivo.arrayBuffer());
  // Tarea de carga del PDF (sin fuentes externas: solo queremos el texto).
  // Esta versión de pdf.js ya no genera código al vuelo (eval), así que funciona con la CSP de la web app.
  const carga = pdfjs.getDocument({ data: datos, useSystemFonts: true });
  // Documento PDF abierto.
  let documento;
  // Intentamos abrirlo.
  try {
    // Esperamos a que se abra.
    documento = await carga.promise;
  } catch (error) {
    // Si pide contraseña, avisamos de que está protegido.
    if ((error as { name?: string }).name === 'PasswordException') throw new ErrorPdf('protegido');
    // Cualquier otro fallo: no es un PDF válido.
    throw new ErrorPdf('no-valido');
  }
  // Cierra el documento y avisa si se pasa de algún tope.
  const comprobarTamano = async (medidas: Parameters<typeof demasiadoLargo>[0]) => { // Recibe lo que se acaba de saber.
    if (!demasiadoLargo(medidas)) return; // Dentro de los topes: se sigue.
    await carga.destroy(); // Liberamos la memoria.
    throw new ErrorPdf('demasiado-largo'); // La pantalla explica por qué.
  };
  // Antes de leer ninguna página.
  await comprobarTamano({ paginas: documento.numPages }); // Número de páginas.
  // Todas las líneas del documento.
  const lineas: string[] = [];
  // Recorremos las páginas (empiezan en 1).
  for (let numero = 1; numero <= documento.numPages; numero++) {
    // Página actual.
    const pagina = await documento.getPage(numero);
    // Texto de la página con sus posiciones.
    const contenido = await pagina.getTextContent();
    // Una página con demasiados trozos no se procesa.
    await comprobarTamano({ trozos: contenido.items.length }); // Trozos de esta página.
    // Convertimos cada elemento en un trozo con su posición.
    const trozos: Trozo[] = contenido.items
      .filter((item): item is typeof item & { str: string; transform: number[]; width: number } => 'str' in item)
      .map((item) => ({ texto: item.str, x: item.transform[4], y: item.transform[5], ancho: item.width }));
    // Añadimos las líneas de la página.
    lineas.push(...trozosALineas(trozos));
    // Demasiadas líneas acumuladas.
    await comprobarTamano({ lineas: lineas.length }); // Total hasta ahora.
  }
  // Cerramos el documento para liberar memoria.
  await carga.destroy();
  // Si no hay texto, probablemente es un PDF escaneado (una foto).
  if (lineas.length === 0) throw new ErrorPdf('sin-texto');
  // Devolvemos el nombre y las líneas.
  return { nombre: archivo.name, lineas };
}
