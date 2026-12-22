// =============================================================================
// MODO PRIVADO · CAMPO DE IMPORTE
// -----------------------------------------------------------------------------
// La caja para escribir una cantidad de dinero en los formularios: teclado
// numérico y el símbolo de la moneda a la derecha. Con el modo privado, la
// cantidad se ve como «••••» mientras no se está escribiendo en ella; al
// tocarla aparece la de verdad para poder corregirla.
// =============================================================================

// Para heredar las propiedades del campo de texto.
import type { ComponentProps } from 'react';

// Campo de texto compartido.
import { CampoTexto } from '@/compartido/componentes/CampoTexto';
// Símbolo de la moneda.
import { simboloMoneda } from '@/compartido/formato';
// Datos de la app (moneda elegida).
import { useAlmacen } from '@/datos/almacen';
// Puntos que tapan una cifra y ¿está encendido el modo privado?
import { CIFRA_OCULTA, usePrivado } from './privacidad';

// Las propiedades de CampoTexto, salvo las que este campo pone solo.
type Props = Omit<ComponentProps<typeof CampoTexto>, 'teclado' | 'sufijo' | 'oculto' | 'multilinea'>;

// Componente CampoImporte.
export function CampoImporte({ onCambiar, ...resto }: Props) {
  // Moneda elegida.
  const moneda = useAlmacen((estado) => estado.moneda);
  // ¿Modo privado?
  const privado = usePrivado();
  // El campo de texto, preparado para dinero.
  return (
    <CampoTexto
      {...resto} // Etiqueta, valor, error...
      onCambiar={(texto) => onCambiar(texto.replace(/•/g, ''))} // Los puntos que tapan nunca llegan a los datos.
      teclado="decimal-pad" // Teclado numérico con coma.
      sufijo={simboloMoneda(moneda)} // €, US$...
      oculto={privado ? CIFRA_OCULTA : null} // Tapado en modo privado (salvo al escribir).
    />
  );
}
