// =============================================================================
// ACCESOS RÁPIDOS (INICIO)
// -----------------------------------------------------------------------------
// Fila de cuatro botones de esquinas suaves (como las apps de iOS) debajo del dinero total, para lo
// que más se hace en la app sin cambiar de pestaña:
//   Gasto · Ingreso · Extracto · Más
// Los tres primeros abren su formulario directamente; "Más" abre el menú
// completo "¿Qué quieres apuntar?" (gasto fijo, ingreso mensual, cuenta...).
// =============================================================================

// useState guarda si el menú está abierto.
import { useState } from 'react';
// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Icono y su tipo.
import { Icono, type NombreIcono } from '@/compartido/componentes/Icono';
// Tema visual.
import { crearEstilos, elevacion, espacio, material, tipografia, useTema } from '@/compartido/tema';
// Traducción de los textos.
import { t } from '@/compartido/idioma/traducir';
// Menú completo y sus opciones.
import { MenuApuntar } from '@/features/apuntar/MenuApuntar';
import { opcionApuntar } from '@/features/apuntar/opciones';
// Cosa que se toca, con su efecto de pulsar (se hunde y vuelve con un muelle suave).
import { Pulsable } from '@/compartido/componentes/Pulsable';

// Componente de la fila.
export function AccionesRapidas() {
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // ¿Está abierto el menú completo?
  const [menu, setMenu] = useState(false);
  // Opciones que van directas.
  const gasto = opcionApuntar('gasto'); // Gasto.
  const ingreso = opcionApuntar('ingreso'); // Ingreso.
  const extracto = opcionApuntar('extracto'); // Extracto.
  // Fila de botones y menú.
  return (
    <View style={estilos.fila}>
      {/* Gasto. */}
      <Accion icono={gasto.icono} color={gasto.color(colores)} etiqueta={gasto.titulo} onPress={gasto.abrir} />
      {/* Ingreso. */}
      <Accion icono={ingreso.icono} color={ingreso.color(colores)} etiqueta={ingreso.titulo} onPress={ingreso.abrir} />
      {/* Extracto (con un nombre corto que quepa). */}
      <Accion icono={extracto.icono} color={extracto.color(colores)} etiqueta={t('Extracto')} onPress={extracto.abrir} />
      {/* Más: abre el menú completo. */}
      <Accion icono="add" color={colores.primario} etiqueta={t('Más')} onPress={() => setMenu(true)} />
      {/* Menú completo. */}
      <MenuApuntar visible={menu} onCerrar={() => setMenu(false)} />
    </View>
  );
}

// Un botón de material (cuadrado de esquinas suaves) con su icono de color y su nombre debajo.
function Accion({ icono, color, etiqueta, onPress }: { icono: NombreIcono; color: string; etiqueta: string; onPress: () => void }) {
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Botón pulsable.
  return (
    <Pulsable
      onPress={onPress} // Acción.
      accessibilityRole="button" // Es un botón.
      accessibilityLabel={etiqueta} // Texto leído.
      style={estilos.accion} // Estilo (el efecto de pulsar lo pone Pulsable).
    >
      {(pulsado) => (
        <>
          {/* Cuadrado de material con el símbolo de color; al pulsar, su sombra se acorta. */}
          <View style={[estilos.boton, pulsado && { boxShadow: elevacion(colores, 1, true) }]}>
            {/* Símbolo del color de la acción. */}
            <Icono nombre={icono} color={color} tamano={26} />
          </View>
          {/* Nombre. */}
          <Text style={estilos.etiqueta} numberOfLines={1}>
            {etiqueta}
          </Text>
        </>
      )}
    </Pulsable>
  );
}

// Estilos (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Fila con los cuatro botones repartidos.
  fila: { flexDirection: 'row', justifyContent: 'space-between', gap: espacio.s },
  // Cada botón: columna con el cuadrado y el nombre.
  accion: {
    flex: 1, // Todos iguales.
    alignItems: 'center', // Centrados.
    gap: espacio.xs + 2, // Separación.
  },
  // Cuadrado de esquinas suaves (squircle) de material con elevación 1.
  boton: {
    ...material(c, 1), // Relleno casi opaco y sombras reales.
    width: 60, // Ancho.
    height: 60, // Alto.
    borderRadius: 20, // Esquinas suaves.
    alignItems: 'center', // Centrado.
    justifyContent: 'center', // Centrado.
  },
  // Nombre del botón.
  etiqueta: { fontSize: tipografia.pequeno, fontWeight: '500', color: c.texto },
}));
