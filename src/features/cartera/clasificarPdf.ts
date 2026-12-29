// =============================================================================
// CARTERA DE INVERSIÓN · QUÉ PDF SE HA ELEGIDO
// -----------------------------------------------------------------------------
// Con las líneas de texto del PDF dice si es un informe de cartera (con sus
// posiciones o sin ninguna legible), un extracto del banco u otra cosa. La
// pantalla de importar solo elige qué decir en cada caso.
// =============================================================================

// Reconocer si el PDF es un extracto del banco.
import { analizarExtracto } from '@/features/extractos/analizar';

// Lectura del informe.
import { esInformeCartera, leerInformeCartera, type InformeCartera } from './informeMorningstar';

// Lo que puede ser.
export type PdfClasificado =
  | { clase: 'informe'; informe: InformeCartera } // Informe de cartera leído.
  | { clase: 'informe-vacio' } // Es un informe, pero no se ha leído ninguna posición.
  | { clase: 'extracto' } // Tiene movimientos: parece un extracto.
  | { clase: 'otro' }; // Ninguna de las anteriores.

// Clasifica el PDF. `anio` es el que se supone a las fechas sin año de un extracto.
export function clasificarPdf(lineas: string[], anio: number): PdfClasificado {
  // ¿Se puede leer como informe?
  const informe = leerInformeCartera(lineas);
  // Sí.
  if (informe) return { clase: 'informe', informe };
  // Informe sin filas legibles.
  if (esInformeCartera(lineas)) return { clase: 'informe-vacio' };
  // Con movimientos, un extracto; si no, otra cosa.
  return { clase: analizarExtracto(lineas, anio).movimientos.length > 0 ? 'extracto' : 'otro' };
}
