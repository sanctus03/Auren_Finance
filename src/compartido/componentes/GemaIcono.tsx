// =============================================================================
// AZULEJO DE ICONO (ANTES «GEMA»)
// -----------------------------------------------------------------------------
// El único sitio donde se dibuja un icono dentro de un cuadrado redondeado de
// color, como los iconos de Ajustes de un móvil (1.7.6): en las filas de las
// listas, los accesos rápidos, el menú «¿Qué quieres apuntar?», las fichas de las
// cuentas... Es un azulejo (ver azulejo en tema.ts): color con un degradado muy
// ligero, esquinas del 27 % del lado, una sombra pequeña y el símbolo en blanco.
// Sin brillos ni reflejos. En lugar del icono puede llevar otro contenido (un número).
// El nombre del componente se mantiene para no tocar a quienes lo usan.
// =============================================================================

// Tipos de React.
import type { ReactNode } from 'react';
// Componentes y tipos de React Native.
import { View, type StyleProp, type ViewStyle } from 'react-native';

// Valores del tema visual.
import { azulejo, useTema } from '../tema';
// Icono y su tipo.
import { Icono, type NombreIcono } from './Icono';

// Propiedades del azulejo.
interface Props {
  icono?: NombreIcono; // Icono de dentro (en blanco).
  color?: string; // Color del azulejo (#RRGGBB); el de la marca si no se indica.
  tamano?: number; // Lado en píxeles (30 por defecto).
  tamanoIcono?: number; // Tamaño del icono (el 55 % del lado si no se indica).
  children?: ReactNode; // Contenido en lugar del icono (por ejemplo, un número).
  estilo?: StyleProp<ViewStyle>; // Estilos adicionales (márgenes...).
}

// Componente GemaIcono.
export function GemaIcono({ icono, color, tamano = 30, tamanoIcono, children, estilo }: Props) {
  // Colores del modo actual.
  const { colores } = useTema();
  // Color del azulejo (el de la marca si no se indica otro).
  const tinte = color ?? colores.primario;
  // Cuadrado redondeado con el icono (o el contenido) en el centro.
  return (
    <View
      style={[
        {
          width: tamano, // Ancho.
          height: tamano, // Alto.
          alignItems: 'center', // Centrado en horizontal.
          justifyContent: 'center', // Y en vertical.
        },
        azulejo(tinte, tamano), // Color, degradado, esquinas y sombra pequeña.
        estilo, // Estilos adicionales.
      ]}
    >
      {/* Icono en blanco (o el contenido que se pase). */}
      {children ?? (icono ? <Icono nombre={icono} tamano={tamanoIcono ?? Math.round(tamano * 0.55)} color={colores.blanco} /> : null)}
    </View>
  );
}
