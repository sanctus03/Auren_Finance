// =============================================================================
// PRECIOS DE MERCADO · MANTENERLOS AL DÍA
// -----------------------------------------------------------------------------
// Junta los valores de las carteras, pide sus precios sin repetir peticiones y
// los guarda en el almacén (solo en este dispositivo). Si algo falla, la app
// sigue enseñando el último valor.
// =============================================================================

// Almacén del estado de la actualización.
import { create } from 'zustand';

// Datos de la app.
import { useAlmacen } from '@/datos/almacen';

// Clave con la que se pide cada posición.
import { clavePrecio } from '../calculos';
// Petición al servidor.
import { ErrorPrecios, pedirPrecios, VALORES_POR_PETICION, type MotivoErrorPrecios, type ValorPedido } from './api';

// Sin forzar, no se vuelve a preguntar antes de este tiempo.
export const MINIMO_NORMAL = 30 * 60 * 1000;
// Forzando, tampoco antes de este.
export const MINIMO_FORZADO = 20 * 1000;

// Lo que puede enseñar la pantalla.
interface EstadoPrecios {
  fase: 'reposo' | 'actualizando' | 'error'; // Qué está pasando.
  motivo: MotivoErrorPrecios | null; // Por qué ha fallado.
  ultimaConsulta: string | null; // Última respuesta recibida (fecha ISO).
  fallos: string[]; // Claves que se han quedado sin precio.
}

// Estado de la actualización.
export const usePreciosMercado = create<EstadoPrecios>(() => ({ fase: 'reposo', motivo: null, ultimaConsulta: null, fallos: [] }));

// Último intento: qué se pidió y cuándo.
let intento = { firma: '', momento: 0 };
// Petición en marcha.
let enCurso: { firma: string; promesa: Promise<void> } | null = null;

// Valores distintos que hay en las carteras.
function valoresActuales(): ValorPedido[] {
  const valores = new Map<string, ValorPedido>(); // Sin claves repetidas.
  for (const posicion of useAlmacen.getState().posiciones) { // Cada posición.
    const clave = clavePrecio(posicion); // Las de valor fijo no tienen.
    if (clave) valores.set(clave, { clave, tipo: posicion.tipo }); // Solo las que tienen clave.
  }
  return [...valores.values()]; // La lista sin repetidos.
}

// Texto que cambia cuando cambia lo que hay que pedir.
export function firmaDe(posiciones: Parameters<typeof clavePrecio>[0][], moneda: string): string {
  const claves = [...new Set(posiciones.map(clavePrecio).filter((c): c is string => !!c))].sort(); // Claves ordenadas.
  return claves.length === 0 ? '' : `${moneda}|${claves.join(',')}`; // Sin claves, nada.
}

// Pide todo, de 60 en 60, y lo guarda.
async function consultar(valores: ValorPedido[]): Promise<void> {
  const { moneda } = useAlmacen.getState(); // Moneda de la app.
  usePreciosMercado.setState({ fase: 'actualizando', motivo: null }); // En marcha.
  try {
    const fallos: string[] = []; // Sin precio.
    for (let i = 0; i < valores.length; i += VALORES_POR_PETICION) { // De 60 en 60.
      const respuesta = await pedirPrecios(valores.slice(i, i + VALORES_POR_PETICION), moneda); // Un trozo.
      fallos.push(...respuesta.fallos.map((f) => f.clave)); // Los que han fallado.
      // Si mientras tanto se han borrado posiciones (o todo), sus precios no se guardan.
      const vigentes = new Set(valoresActuales().map((v) => v.clave));
      const precios = respuesta.precios.filter((p) => vigentes.has(p.clave)); // Solo los que siguen en cartera.
      if (precios.length > 0) useAlmacen.getState().aplicarPrecios(precios); // Se guardan en este dispositivo.
    }
    usePreciosMercado.setState({ fase: 'reposo', ultimaConsulta: new Date().toISOString(), fallos }); // Ha terminado bien.
  } catch (error) { // Algo ha fallado.
    // Se conserva la última consulta buena y los precios que ya había.
    usePreciosMercado.setState({ fase: 'error', motivo: error instanceof ErrorPrecios ? error.motivo : 'servidor' });
  }
}

// Actualiza los precios si toca.
export function actualizarPrecios({ forzar = false }: { forzar?: boolean } = {}): Promise<void> {
  const { posiciones, moneda } = useAlmacen.getState(); // Lo que hay ahora.
  const firma = firmaDe(posiciones, moneda); // Qué se pediría.
  if (!firma) return Promise.resolve(); // Nada que preguntar.
  if (enCurso) { // Hay una en marcha.
    // La misma petición se comparte; si ha cambiado algo, se pide después.
    return enCurso.firma === firma ? enCurso.promesa : enCurso.promesa.then(() => actualizarPrecios({ forzar }));
  }
  // Los límites de tiempo solo valen si se pide lo mismo que la última vez.
  if (firma === intento.firma) {
    const hace = Date.now() - intento.momento; // Desde el último intento.
    const { fase, ultimaConsulta } = usePreciosMercado.getState(); // Cómo quedó la última.
    if (hace < MINIMO_FORZADO) return Promise.resolve(); // Demasiado seguido.
    // Con una respuesta reciente (y precios guardados) no hace falta.
    const reciente = fase !== 'error' && ultimaConsulta !== null && Date.now() - Date.parse(ultimaConsulta) < MINIMO_NORMAL;
    if (!forzar && reciente && Object.keys(useAlmacen.getState().precios).length > 0) return Promise.resolve(); // No hace falta preguntar.
  }
  intento = { firma, momento: Date.now() }; // Apuntamos el intento.
  const promesa = consultar(valoresActuales()).finally(() => { // Se pide.
    enCurso = null; // Libre para la siguiente.
  });
  enCurso = { firma, promesa }; // Se comparte mientras dura.
  return promesa; // La promesa para esperar.
}
