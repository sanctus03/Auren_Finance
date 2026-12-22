// =============================================================================
// FILA DE UNA SECCIÓN DEL REPARTO
// -----------------------------------------------------------------------------
// Muestra una sección del reparto (Gasto, Ahorro, Inversión o una propia) y
// deja cambiar su parte de dos formas:
//   - En porcentaje: escribiendo el número o con los botones − y +.
//   - En euros: escribiendo la cantidad; la app calcula el porcentaje que
//     supone sobre la base del reparto de este mes.
// Las secciones propias, además, se pueden renombrar, cambiar de grupo y borrar.
// =============================================================================

// Componentes básicos de React Native.
import { Pressable, Text, TextInput, View } from 'react-native';

// Componentes compartidos.
import { CampoNumero } from '@/compartido/componentes/CampoNumero';
import { Icono } from '@/compartido/componentes/Icono';
import { SelectorOpciones } from '@/compartido/componentes/SelectorOpciones';
// Símbolo de la moneda.
import { simboloMoneda } from '@/compartido/formato';
// Tema visual.
import { crearEstilos, elevacion, espacio, radio, tipografia, useTema } from '@/compartido/tema';
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from '@/compartido/componentes/Pulsable';
// Datos de la app (moneda elegida).
import { useAlmacen } from '@/datos/almacen';
// Color de la sección.
import { colorSeccion } from './aspecto';
// Cálculos del reparto.
import { normalizarPorcentaje, porcentajeDesdeImporte } from './calculos';
// Tipos y grupos del reparto.
import { GRUPOS_REPARTO, infoGrupo, nombreSeccion, type GrupoReparto, type SeccionReparto } from './tipos';
// Modo privado: la cantidad en euros se tapa.
import { CIFRA_OCULTA, usePrivado } from '@/features/privacidad/privacidad';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Propiedades de la fila.
interface Props {
  seccion: SeccionReparto; // La sección.
  base: number; // Base del reparto de este mes (para pasar de euros a porcentaje).
  onCambiar: (seccion: SeccionReparto) => void; // Se ejecuta con la sección cambiada.
  onEliminar?: () => void; // Borra la sección (solo en las personalizadas).
}

// Componente FilaSeccion.
export function FilaSeccion({ seccion, base, onCambiar, onEliminar }: Props) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Moneda elegida (para el símbolo del campo en euros).
  const moneda = useAlmacen((estado) => estado.moneda);
  // ¿Modo privado? (la caja en euros se ve como «••••»).
  const privado = usePrivado();
  // Color de la sección.
  const color = colorSeccion(seccion, colores);
  // Dinero que supone el porcentaje este mes.
  const importe = Math.round(((Math.max(0, base) * seccion.porcentaje) / 100) * 100) / 100;

  // Cambia el porcentaje (siempre entre 0 y 100).
  function cambiarPorcentaje(porcentaje: number) {
    // Copiamos la sección con el nuevo porcentaje.
    onCambiar({ ...seccion, porcentaje: normalizarPorcentaje(porcentaje) });
  }

  // Dibujamos la fila.
  return (
    <View style={estilos.contenedor}>
      {/* Cabecera: color, nombre y descripción (o grupo), y papelera en las propias. */}
      <View style={estilos.cabecera}>
        {/* Barrita vertical con el color de la sección. */}
        <View style={[estilos.barrita, { backgroundColor: color }]} />
        {/* Nombre y descripción. */}
        <View style={estilos.flexible}>
          {seccion.personalizada ? (
            // Las secciones propias se pueden renombrar escribiendo encima.
            <TextInput
              value={seccion.nombre} // Nombre actual.
              onChangeText={(nombre) => onCambiar({ ...seccion, nombre })} // Al escribir.
              placeholder={t('Nombre de la sección')} // Texto de ejemplo.
              placeholderTextColor={colores.textoSecundario} // Color del texto de ejemplo.
              accessibilityLabel={t('Nombre de la sección')} // Descripción.
              style={[texto.subtitulo, estilos.nombreEditable]} // Estilo.
            />
          ) : (
            // Las básicas muestran su nombre fijo.
            <Text style={texto.subtitulo}>{nombreSeccion(seccion)}</Text>
          )}
          {/* Descripción del grupo (en las básicas) o a qué grupo suma (en las propias). */}
          <Text style={texto.secundario}>
            {seccion.personalizada ? t('Cuenta como {0}', infoGrupo(seccion.grupo).etiqueta.toLowerCase()) : infoGrupo(seccion.grupo).descripcion}
          </Text>
        </View>
        {/* Papelera para borrar las secciones propias. */}
        {onEliminar ? (
          <Pressable onPress={onEliminar} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('Eliminar {0}', nombreSeccion(seccion))} style={estilos.papelera}>
            {/* Icono de papelera en rojo. */}
            <Icono nombre="trash-outline" color={colores.gasto} tamano={18} />
          </Pressable>
        ) : null}
      </View>

      {/* En las secciones propias: a qué grupo suman (gasto, ahorro o inversión). */}
      {seccion.personalizada ? (
        <SelectorOpciones<GrupoReparto>
          opciones={GRUPOS_REPARTO.map((g) => ({ valor: g.valor, etiqueta: g.etiqueta, icono: g.icono }))}
          valor={seccion.grupo}
          onCambiar={(grupo) => onCambiar({ ...seccion, grupo })}
        />
      ) : null}

      {/* Controles: − porcentaje + y la cantidad en euros. */}
      <View style={estilos.controles}>
        {/* Botón para restar un punto. */}
        <Pulsable
          onPress={() => cambiarPorcentaje(Math.ceil(seccion.porcentaje) - 1)} // Resta 1 (y quita decimales).
          accessibilityLabel={t('{0} menos 1 %', nombreSeccion(seccion))} // Descripción.
          style={estilos.botonPaso} // Estilo con efecto de pulsar.
        >
          {/* Signo menos. */}
          <Icono nombre="remove" color={colores.texto} tamano={18} />
        </Pulsable>
        {/* Porcentaje. */}
        <CampoNumero valor={seccion.porcentaje} onCambiar={cambiarPorcentaje} sufijo="%" etiqueta={t('Porcentaje de {0}', nombreSeccion(seccion))} />
        {/* Botón para sumar un punto. */}
        <Pulsable
          onPress={() => cambiarPorcentaje(Math.floor(seccion.porcentaje) + 1)} // Suma 1 (y quita decimales).
          accessibilityLabel={t('{0} más 1 %', nombreSeccion(seccion))} // Descripción.
          style={estilos.botonPaso} // Estilo con efecto de pulsar.
        >
          {/* Signo más. */}
          <Icono nombre="add" color={colores.texto} tamano={18} />
        </Pulsable>
        {/* Signo igual entre las dos cajas. */}
        <Text style={estilos.igual}>=</Text>
        {/* Cantidad en euros (desactivada si este mes no hay base sobre la que calcular). */}
        <CampoNumero
          valor={importe}
          onCambiar={(euros) => cambiarPorcentaje(porcentajeDesdeImporte(euros, base))}
          sufijo={simboloMoneda(moneda)}
          etiqueta={t('Cantidad de {0} en {1}', nombreSeccion(seccion), simboloMoneda(moneda))}
          deshabilitado={base <= 0}
          oculto={privado ? CIFRA_OCULTA : null} // Tapada en modo privado (salvo al escribir).
        />
      </View>
    </View>
  );
}

// Estilos del componente (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Bloque de la sección: relleno gris suave con esquinas concéntricas con la tarjeta.
  contenedor: { backgroundColor: c.relleno, gap: espacio.s, borderRadius: radio.m, padding: espacio.m },
  // Fila de cabecera.
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: espacio.m },
  // Barrita vertical con el color de la sección (lisa).
  barrita: { width: 5, alignSelf: 'stretch', borderRadius: 3 },
  // Elemento que ocupa el espacio sobrante.
  flexible: { flex: 1, gap: 2 },
  // Nombre editable: sin bordes, con una línea fina debajo.
  nombreEditable: { paddingVertical: 2, borderBottomWidth: 1, borderBottomColor: c.borde },
  // Zona táctil de la papelera.
  papelera: { padding: espacio.xs },
  // Fila de controles.
  controles: { flexDirection: 'row', alignItems: 'center', gap: espacio.xs + 2 },
  // Botones − y +.
  botonPaso: {
    width: 38, // Ancho.
    height: 40, // Alto.
    borderRadius: radio.m, // Esquinas.
    backgroundColor: c.elevada, // Botón claro que destaca sobre el bloque gris.
    boxShadow: elevacion(c, 0), // Solo un contorno fino.
    alignItems: 'center', // Centrado.
    justifyContent: 'center', // Centrado.
  },
  // Signo igual.
  igual: { fontSize: tipografia.normal, color: c.textoSecundario, fontWeight: '700' },
}));
