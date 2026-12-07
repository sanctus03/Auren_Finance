// =============================================================================
// MODO PRIVADO · BOTÓN DEL OJO (CABECERA DE INICIO)
// -----------------------------------------------------------------------------
// Botón redondo de cristal a la derecha de la cabecera de Inicio. Un toque
// oculta todas las cifras («•••• €»); otro toque las vuelve a mostrar.
// =============================================================================

// Botón que se puede tocar.
import { Pressable } from 'react-native';

// Icono.
import { Icono } from '@/compartido/componentes/Icono';
// Tema visual.
import { crearEstilos, radio, superficieCristal, useTema } from '@/compartido/tema';
// Traducción de los textos.
import { t } from '@/compartido/idioma/traducir';
// Almacén de datos (acción de cambiar el modo privado).
import { useAlmacen } from '@/datos/almacen';
// ¿Está encendido?
import { usePrivado } from './privacidad';

// Componente del botón.
export function BotonModoPrivado() {
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos.
  const estilos = useEstilos();
  // ¿Está encendido el modo privado?
  const privado = usePrivado();
  // Acción de encenderlo o apagarlo.
  const cambiarModoPrivado = useAlmacen((estado) => estado.cambiarModoPrivado);
  // Dibujamos el botón.
  return (
    <Pressable
      onPress={() => cambiarModoPrivado(!privado)} // Cambia de estado.
      accessibilityRole="switch" // Es un interruptor.
      aria-checked={privado} // Encendido o apagado.
      accessibilityLabel={privado ? t('Mostrar las cifras') : t('Ocultar las cifras')} // Lo que hará.
      hitSlop={8} // Zona de toque algo mayor.
      style={({ pressed }) => [estilos.boton, privado && { borderColor: colores.primario }, pressed && estilos.pulsado]} // Aspecto.
    >
      {/* Ojo abierto (cifras visibles) o tachado (ocultas). */}
      <Icono nombre={privado ? 'eye-off' : 'eye-outline'} tamano={20} color={privado ? colores.primario : colores.texto} />
    </Pressable>
  );
}

// Estilos (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Botón redondo de cristal.
  boton: {
    ...superficieCristal(c), // Cristal.
    width: 40, // Ancho.
    height: 40, // Alto.
    borderRadius: radio.total, // Redondo.
    alignItems: 'center', // Icono centrado.
    justifyContent: 'center', // Icono centrado.
  },
  // Al pulsarlo, se hunde un poco.
  pulsado: { transform: [{ scale: 0.94 }] },
}));
