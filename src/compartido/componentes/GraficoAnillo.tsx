// =============================================================================
// GRÁFICO DE ANILLO
// -----------------------------------------------------------------------------
// Dibuja un anillo (un "donut") dividido en trozos de colores, cada uno del
// tamaño proporcional a su valor. En el hueco del centro se puede poner
// cualquier contenido (por ejemplo, un texto).
//
// Es el mismo gráfico que el de quesitos (GraficoQuesitos), con el anillo más
// fino y la misma luz realista (arriba a la izquierda, paredes sombreadas,
// sombra suave en el suelo); al tocar un trozo, el anillo se inclina un poco
// más y ese trozo se levanta; al tocarlo otra vez, vuelve a su postura.
// =============================================================================

// Hooks y tipos de React.
import { useState, type ReactNode } from 'react';

// Gráfico de quesitos (con el efecto 3D).
import { GraficoQuesitos } from './GraficoQuesitos';

// Un trozo del anillo.
export interface SegmentoAnillo {
  valor: number; // Tamaño relativo del trozo (los negativos o cero se ignoran).
  color: string; // Color del trozo.
}

// Propiedades del gráfico.
interface Props {
  segmentos: SegmentoAnillo[]; // Trozos que se dibujan.
  tamano?: number; // Ancho del gráfico en píxeles (160 por defecto); el alto sale de la perspectiva.
  grosor?: number; // Grosor del anillo en píxeles (22 por defecto).
  children?: ReactNode; // Contenido opcional del centro.
}

// Margen que GraficoQuesitos deja alrededor para separar el trozo elegido (debe coincidir con el suyo).
const MARGEN = 11;

// Componente GraficoAnillo.
export function GraficoAnillo({ segmentos, tamano = 160, grosor = 22, children }: Props) {
  // Trozo levantado (su posición en la lista, como texto) o null si el anillo está en reposo.
  const [elegido, setElegido] = useState<string | null>(null);
  // Radio exterior que usará el gráfico.
  const exterior = tamano / 2 - MARGEN;
  // Tamaño del hueco para que el anillo tenga el grosor pedido.
  const proporcionHueco = Math.max(0.3, Math.min(0.9, 1 - grosor / exterior));
  // Dibujamos el gráfico de quesitos con el anillo fino.
  return (
    <GraficoQuesitos
      quesitos={segmentos.map((s, indice) => ({ id: String(indice), valor: s.valor, color: s.color }))} // Trozos con identificador.
      seleccionado={elegido} // Trozo levantado.
      onSeleccionar={setElegido} // Al tocar, se levanta (o vuelve a su postura).
      tamano={tamano} // Tamaño.
      proporcionHueco={proporcionHueco} // Grosor del anillo.
    >
      {children}
    </GraficoQuesitos>
  );
}
