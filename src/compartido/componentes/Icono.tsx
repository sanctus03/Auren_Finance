// =============================================================================
// ICONO
// -----------------------------------------------------------------------------
// Muestra un icono de la colección "Ionicons" (incluida en Expo). Los pocos
// iconos que no tiene (como el +18 de las categorías propias) se piden a
// "MaterialIcons" escribiendo su nombre con el prefijo "mi:" ('mi:18-up-rating').
// Todos los iconos de la app pasan por aquí, así que es fácil cambiar de colección.
// Lista de iconos disponibles: https://icons.expo.fyi (filtrar por Ionicons o MaterialIcons).
// =============================================================================

// Ionicons es la colección de iconos principal.
import Ionicons from '@expo/vector-icons/Ionicons';
// MaterialIcons es una segunda colección para los pocos iconos que Ionicons no tiene (como el +18).
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
// ComponentProps permite saber qué propiedades acepta un componente.
import type { ComponentProps } from 'react';

// Tema actual (para el color por defecto).
import { useTema } from '../tema';

// Nombres de los iconos de Ionicons (por ejemplo 'cart').
type NombreIonicons = ComponentProps<typeof Ionicons>['name'];
// Nombres de los iconos de MaterialIcons (por ejemplo '18-up-rating').
type NombreMaterial = ComponentProps<typeof MaterialIcons>['name'];
// Prefijo que indica que el icono es de MaterialIcons: 'mi:18-up-rating'.
const PREFIJO_MATERIAL = 'mi:';
// Tipo con todos los nombres de icono válidos (TypeScript avisa si escribimos uno que no existe):
// los de Ionicons tal cual y los de MaterialIcons con el prefijo "mi:".
export type NombreIcono = NombreIonicons | `mi:${NombreMaterial}`;

// Propiedades que acepta el componente Icono.
interface Props {
  nombre: NombreIcono; // Nombre del icono, por ejemplo 'cart'.
  tamano?: number; // Tamaño en píxeles (opcional, 20 por defecto).
  color?: string; // Color (opcional, el color de texto del modo actual por defecto).
}

// Componente que dibuja el icono.
export function Icono({ nombre, tamano = 20, color }: Props) {
  // Colores del modo actual (claro u oscuro).
  const { colores } = useTema();
  // Color final: el indicado o el del texto.
  const colorFinal = color ?? colores.texto;
  // Si el nombre empieza por "mi:", dibujamos el icono de MaterialIcons (sin el prefijo).
  if (nombre.startsWith(PREFIJO_MATERIAL)) {
    // Nombre sin el prefijo.
    const material = nombre.slice(PREFIJO_MATERIAL.length) as NombreMaterial;
    // Icono de MaterialIcons.
    return <MaterialIcons name={material} size={tamano} color={colorFinal} aria-hidden />;
  }
  // Si no, el icono de Ionicons con el nombre, tamaño y color indicados.
  // aria-hidden (en los dos): el icono es una letra especial de una fuente de iconos que los lectores de pantalla
  // leerían como un símbolo raro; lo que significa ya lo dice el texto o la etiqueta del botón que lo lleva.
  return <Ionicons name={nombre as NombreIonicons} size={tamano} color={colorFinal} aria-hidden />;
}
