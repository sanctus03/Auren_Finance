// =============================================================================
// MODO PRIVADO · BOTÓN DEL OJO (CABECERAS)
// -----------------------------------------------------------------------------
// Botón redondo de cristal a la derecha de la cabecera de todas las pantallas.
// Un toque oculta todas las cifras («•••• €»); otro toque las vuelve a mostrar.
// =============================================================================

// Botón que se puede tocar.

// Icono.
import { Icono } from '@/compartido/componentes/Icono';
// Tema visual.
import { crearEstilos, material, radio, useTema } from '@/compartido/tema';
// Traducción de los textos.
import { t } from '@/compartido/idioma/traducir';
// Almacén de datos (acción de cambiar el modo privado).
import { useAlmacen } from '@/datos/almacen';
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from '@/compartido/componentes/Pulsable';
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
    <Pulsable
      sombraPulsada // Sombra más corta mientras se pulsa.
      onPress={() => cambiarModoPrivado(!privado)} // Cambia de estado.
      accessibilityRole="switch" // Es un interruptor.
      aria-checked={privado} // Encendido o apagado.
      accessibilityLabel={t('Ocultar las cifras')} // Nombre fijo: si está activado lo dice aria-checked.
      hitSlop={8} // Zona de toque algo mayor.
      style={estilos.boton} // Aspecto, hundido y sombra corta al pulsar.
    >
      {/* Ojo abierto (cifras visibles) o tachado (ocultas). */}
      <Icono nombre={privado ? 'eye-off' : 'eye-outline'} tamano={20} color={colores.texto} />
    </Pulsable>
  );
}

// Estilos (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Botón redondo de material con elevación 1.
  boton: {
    ...material(c, 1), // Relleno casi opaco y sombras reales.
    width: 40, // Ancho.
    height: 40, // Alto.
    borderRadius: radio.total, // Redondo.
    alignItems: 'center', // Icono centrado.
    justifyContent: 'center', // Icono centrado.
  },
}));
