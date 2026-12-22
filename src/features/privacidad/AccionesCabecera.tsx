// =============================================================================
// MODO PRIVADO · ACCIONES DE LA CABECERA
// -----------------------------------------------------------------------------
// Lo que va a la derecha de la cabecera de las pantallas de la pila (las que se
// abren encima de las pestañas): las acciones propias de la pantalla, si las
// tiene (por ejemplo, «Editar»), y siempre el ojo del modo privado.
// Se pone una sola vez para todas en src/app/_layout.tsx.
// =============================================================================

// Tipo de "algo que se dibuja".
import type { ReactNode } from 'react';
// Caja de React Native.
import { View } from 'react-native';

// Valores del tema visual.
import { crearEstilos, espacio } from '@/compartido/tema';
// Botón del ojo.
import { BotonModoPrivado } from './BotonModoPrivado';

// Componente de las acciones.
export function AccionesCabecera({ children }: { children?: ReactNode }) {
  // Estilos.
  const estilos = useEstilos();
  // Las acciones de la pantalla y, al final, el ojo.
  return (
    <View style={estilos.fila}>
      {children}
      <BotonModoPrivado />
    </View>
  );
}

// Estilos del componente.
const useEstilos = crearEstilos(() => ({
  // En fila, centradas, con separación entre ellas y margen con el borde derecho.
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio.m, paddingRight: espacio.l },
}));
