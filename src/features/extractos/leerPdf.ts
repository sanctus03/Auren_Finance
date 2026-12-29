// =============================================================================
// EXTRACTOS · LEER UN PDF (VERSIÓN iOS Y ANDROID)
// -----------------------------------------------------------------------------
// En la app nativa todavía no se pueden leer PDFs: esta función está en la
// versión web (leerPdf.web.ts), que es la que se instala en el iPhone.
// =============================================================================

// Tipos del resultado de la lectura.
import type { PdfLeido } from './tipos';

// En la app nativa no se pueden leer PDFs.
export const PUEDE_LEER_PDF = false;

// Error con un código (igual que en la versión web).
export class ErrorPdf extends Error {
  // Código del problema.
  codigo: 'protegido' | 'sin-texto' | 'no-valido' | 'demasiado-largo'; // Qué ha pasado.
  // Creamos el error con su código.
  constructor(codigo: 'protegido' | 'sin-texto' | 'no-valido' | 'demasiado-largo') { // Se crea con su código.
    // Mensaje interno.
    super(codigo);
    // Guardamos el código.
    this.codigo = codigo;
  }
}

// En la app nativa no hay lectura de PDF (devuelve siempre null).
export async function elegirYLeerPdf(_alElegir?: () => void): Promise<PdfLeido | null> {
  // No hay archivo leído.
  return null;
}
