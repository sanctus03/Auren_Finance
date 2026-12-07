// =============================================================================
// TARJETA "¿EN QUÉ SE VA TU DINERO?"
// -----------------------------------------------------------------------------
// Gráfico de quesitos con el reparto de los gastos del mes entre categorías
// (supermercado, vivienda, ocio...). Al lado (o debajo, en pantallas
// estrechas) hay una leyenda con el dinero y el porcentaje de cada una.
//
// Tocar un quesito o una fila de la leyenda la selecciona: el centro del
// gráfico muestra sus datos y la lista de movimientos de la pantalla se
// filtra para ver solo esos gastos. Tocarla otra vez quita la selección.
// =============================================================================

// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Gráfico de quesitos compartido.
import { GraficoQuesitos } from '@/compartido/componentes/GraficoQuesitos';
// Icono y su tipo.
import { Icono, type NombreIcono } from '@/compartido/componentes/Icono';
// Tarjeta con título.
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Formato de porcentajes.
import { formatearPorcentaje } from '@/compartido/formato';
// Tema visual.
import { crearEstilos, espacio, radio, tipografia, useTema, type Colores } from '@/compartido/tema';
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from '@/compartido/componentes/Pulsable';
// Formato de dinero.
import { useMoneda } from '@/datos/useMoneda';
// Quesito ya calculado y el id del grupo "Otras categorías".
import { ID_OTRAS, type QuesitoCategoria } from './calculos';
// Datos de cada categoría (nombre, icono y color).
import { buscarCategoria } from './categorias';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Propiedades de la tarjeta.
interface Props {
  quesitos: QuesitoCategoria[]; // Quesitos a dibujar (ya agrupados).
  total: number; // Total gastado en el mes.
  seleccionado: string | null; // Id del quesito seleccionado (o null).
  onSeleccionar: (id: string | null) => void; // Cambia la selección.
  titulo?: string; // Título de la tarjeta (por defecto, "¿En qué se va tu dinero?").
  pistas?: { normal: string; elegido: string }; // Pistas de uso propias (sin elegir y con un quesito elegido).
}

// Nombre, icono y color con los que se muestra un quesito.
export function aspectoQuesito(id: string, colores: Colores): { nombre: string; icono: NombreIcono; color: string } {
  // El grupo "Otras categorías" usa un gris neutro y un icono de puntos.
  if (id === ID_OTRAS) return { nombre: t('Otras categorías'), icono: 'ellipsis-horizontal', color: colores.textoSecundario };
  // Para el resto, los datos de su categoría.
  const categoria = buscarCategoria(id);
  // Devolvemos nombre, icono y color de la categoría.
  return { nombre: categoria.nombre, icono: categoria.icono, color: categoria.color };
}

// Componente de la tarjeta.
export function TarjetaGastosCategoria({ quesitos, total, seleccionado, onSeleccionar, titulo, pistas }: Props) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Función para mostrar importes.
  const dinero = useMoneda();
  // Quesito seleccionado (si lo hay).
  const activo = quesitos.find((q) => q.id === seleccionado) ?? null;

  // Dibujamos la tarjeta.
  return (
    <Tarjeta titulo={titulo ?? t('¿En qué se va tu dinero?')} icono="pie-chart-outline">
      {/* Gráfico y leyenda: en fila si caben, uno debajo del otro si no. */}
      <View style={estilos.contenido}>
        {/* Gráfico de quesitos centrado. */}
        <View style={estilos.grafico}>
          <GraficoQuesitos
            quesitos={quesitos.map((q) => ({ id: q.id, valor: q.total, color: aspectoQuesito(q.id, colores).color }))} // Trozos.
            seleccionado={seleccionado} // Trozo seleccionado.
            onSeleccionar={onSeleccionar} // Al tocar un trozo.
            tamano={200} // Tamaño en píxeles.
          >
            {/* Centro: datos del quesito elegido o el total del mes. */}
            {activo ? (
              <>
                {/* Nombre de la categoría elegida. */}
                <Text style={[texto.secundario, estilos.centroEtiqueta]} numberOfLines={2}>
                  {aspectoQuesito(activo.id, colores).nombre}
                </Text>
                {/* Dinero gastado en ella. */}
                <Text style={estilos.centroCifra} numberOfLines={1}>
                  {dinero(activo.total)}
                </Text>
                {/* Parte del total. */}
                <Text style={texto.secundario}>{formatearPorcentaje(activo.proporcion)}</Text>
              </>
            ) : (
              <>
                {/* Etiqueta del total. */}
                <Text style={[texto.secundario, estilos.centroEtiqueta]}>{t('Gastado')}</Text>
                {/* Total gastado en el mes. */}
                <Text style={estilos.centroCifra} numberOfLines={1}>
                  {dinero(total)}
                </Text>
                {/* Número de categorías. */}
                <Text style={texto.secundario}>
                  {quesitos.length === 1 ? t('1 categoría') : t('{0} categorías', quesitos.length)}
                </Text>
              </>
            )}
          </GraficoQuesitos>
        </View>
        {/* Leyenda: una fila por quesito. */}
        <View style={estilos.leyenda}>
          {quesitos.map((q) => {
            // Nombre, icono y color del quesito.
            const aspecto = aspectoQuesito(q.id, colores);
            // ¿Es el seleccionado?
            const elegido = q.id === seleccionado;
            // ¿Hay otro seleccionado? (entonces esta fila se ve más apagada).
            const apagado = seleccionado !== null && !elegido;
            // Devolvemos la fila pulsable.
            return (
              <Pulsable
                variante="fila" // Resaltado de fila de lista.
                key={q.id} // Clave única.
                onPress={() => onSeleccionar(elegido ? null : q.id)} // Selecciona o quita la selección.
                accessibilityRole="radio" // Opción de una lista: se anuncia como «botón de opción» (elegida o no).
                aria-checked={elegido} // Y si está elegida.
                accessibilityLabel={`${aspecto.nombre}: ${dinero(q.total)}, ${formatearPorcentaje(q.proporcion)}`} // Lectura.
                style={[estilos.fila, elegido && estilos.filaElegida, apagado && estilos.filaApagada]} // Estilo (el resaltado lo pone Pulsable).
              >
                {/* Marca de color del quesito. */}
                <View style={[estilos.marca, { backgroundColor: aspecto.color }]} />
                {/* Icono de la categoría (en el color de texto secundario para que se lea bien). */}
                <Icono nombre={aspecto.icono} tamano={15} color={colores.textoSecundario} />
                {/* Nombre de la categoría. */}
                <Text style={[texto.normal, estilos.nombre]} numberOfLines={1}>
                  {aspecto.nombre}
                </Text>
                {/* Porcentaje. */}
                <Text style={[texto.secundario, estilos.porcentaje]}>{formatearPorcentaje(q.proporcion)}</Text>
                {/* Dinero. */}
                <Text style={[texto.normal, estilos.importe]}>{dinero(q.total)}</Text>
              </Pulsable>
            );
          })}
          {/* Pista de uso. */}
          <Text style={[texto.secundario, estilos.pista]}>
            {activo
              ? (pistas?.elegido ?? t('Abajo ves solo estos gastos. Toca otra vez para verlos todos.'))
              : (pistas?.normal ?? t('Toca un sector del gráfico para ver solo sus gastos.'))}
          </Text>
        </View>
      </View>
    </Tarjeta>
  );
}

// Estilos de la tarjeta (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Gráfico y leyenda; si no caben en fila, la leyenda baja.
  contenido: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: espacio.l },
  // Caja del gráfico.
  grafico: { alignItems: 'center' },
  // Leyenda: ocupa el resto del ancho (mínimo 240 px; si no caben, pasa abajo).
  leyenda: { flexGrow: 1, flexBasis: 240, gap: 2 },
  // Etiqueta pequeña del centro.
  centroEtiqueta: { fontSize: tipografia.diminuto, textAlign: 'center', maxWidth: 96 },
  // Cifra grande del centro.
  centroCifra: { fontSize: tipografia.normal + 1, fontWeight: '800', color: c.texto, maxWidth: 104 },
  // Fila de la leyenda.
  fila: {
    flexDirection: 'row', // Elementos en fila.
    alignItems: 'center', // Centrados en vertical.
    gap: espacio.s, // Separación.
    paddingVertical: espacio.s, // Relleno vertical.
    paddingHorizontal: espacio.s, // Relleno horizontal.
    borderRadius: radio.s, // Esquinas redondeadas (se ven al seleccionar).
  },
  // Fila seleccionada: relleno gris suave y liso.
  filaElegida: { backgroundColor: c.relleno },
  // Fila apagada (hay otra seleccionada).
  filaApagada: { opacity: 0.45 },
  // Marca de color (pastilla vertical).
  marca: { width: 10, height: 10, borderRadius: 3 },
  // Nombre: ocupa el espacio libre.
  nombre: { flex: 1 },
  // Porcentaje con ancho fijo para que las columnas queden alineadas.
  porcentaje: { minWidth: 44, textAlign: 'right' },
  // Importe en negrita alineado a la derecha.
  importe: { fontWeight: '700', minWidth: 78, textAlign: 'right' },
  // Pista de uso.
  pista: { fontSize: tipografia.diminuto, paddingHorizontal: espacio.s, paddingTop: espacio.xs },
}));
