// =============================================================================
// CALENDARIO DE INGRESOS Y GASTOS DEL MES
// -----------------------------------------------------------------------------
// Un calendario del mes (la semana empieza en lunes) donde cada día muestra lo
// que entró (en verde) y lo que salió (en rojo). Cuanto más se gastó un día,
// más intenso es el rojo de su casilla, así que de un vistazo se ven los días
// de más gasto. Al tocar un día, la lista de abajo muestra solo ese día.
// Si el periodo elegido arriba tiene varios meses, encima del calendario hay
// unas píldoras para elegir cuál de esos meses se ve.
// =============================================================================

// Componentes básicos de React Native.
import { ScrollView, Text, View } from 'react-native';

// Componentes compartidos.
import { FilaDato } from '@/compartido/componentes/Listas';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Fechas: hoy y fecha legible.
import { fechaLegible, hoyTexto, nombreMes } from '@/compartido/fechas';
// Cifra muy corta para las casillas de los días (45 · 1,2k).
import { abreviarImporte } from '@/compartido/formato';
// Tema visual.
import { alfa, crearEstilos, espacio, radio, tinte, tipografia, useTema } from '@/compartido/tema';
// Formato de dinero.
import { useMoneda } from '@/datos/useMoneda';
// Modo privado (cifras ocultas).
import { CIFRA_OCULTA, usePrivado } from '@/features/privacidad/privacidad';
// Cálculos del calendario.
import { casillasCalendario, totalesPorDia } from './calculos';
// Tipo Movimiento.
import type { Movimiento } from './tipos';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Efecto de pulsar (se hunde y vuelve con un muelle suave).
import { Pulsable } from '@/compartido/componentes/Pulsable';

// Propiedades del calendario.
interface Props {
  mes: string; // Mes a mostrar ('AAAA-MM').
  movimientos: Movimiento[]; // Movimientos de ese mes.
  seleccionado: string | null; // Día elegido ('AAAA-MM-DD') o null.
  onSeleccionar: (fecha: string | null) => void; // Cambia el día elegido.
  mesesElegibles?: string[]; // Meses del periodo (si hay más de uno, se puede elegir cuál ver).
  onCambiarMes?: (mes: string) => void; // Cambia el mes que se ve (dentro del periodo).
}

// Iniciales de los días de la semana, empezando en lunes (X = miércoles).
const DIAS_SEMANA = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

// Componente del calendario.
export function CalendarioMes({ mes, movimientos, seleccionado, onSeleccionar, mesesElegibles = [], onCambiarMes }: Props) {
  // Colores y textos del modo actual.
  const { colores, texto, oscuro } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Efecto de pulsar (respeta «Movimiento: mínimo»).
  // Función para mostrar importes.
  const dinero = useMoneda();
  // ¿Modo privado? (las cifras de las casillas también se ocultan).
  const privado = usePrivado();
  // Cifra corta de una casilla, u oculta.
  const corta = (importe: number) => (privado ? CIFRA_OCULTA : abreviarImporte(importe));
  // Totales de cada día.
  const totales = totalesPorDia(movimientos);
  // Casillas del mes (con huecos al principio).
  const casillas = casillasCalendario(mes);
  // Hoy, para resaltarlo.
  const hoy = hoyTexto();
  // Mayor gasto de un día (para la intensidad del color).
  const mayorGasto = Math.max(0, ...Object.values(totales).map((t) => t.gastos));
  // Día con más gasto.
  const diaMasGasto = Object.entries(totales).find(([, t]) => t.gastos === mayorGasto && mayorGasto > 0)?.[0] ?? null;
  // Días con algún gasto.
  const diasConGasto = Object.values(totales).filter((t) => t.gastos > 0).length;

  // Dibujamos la tarjeta.
  return (
    <Tarjeta titulo={t('Calendario · {0}', nombreMes(mes))} icono="calendar-outline">
      {/* Si el periodo tiene varios meses, píldoras para elegir cuál se ve. */}
      {mesesElegibles.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.meses}>
          {mesesElegibles.map((opcion) => {
            // ¿Es el mes que se ve?
            const activo = opcion === mes;
            // Píldora del mes ("Oct 2026").
            return (
              <Pulsable
                key={opcion} // Clave única.
                onPress={() => onCambiarMes?.(opcion)} // Ver ese mes.
                accessibilityRole="radio" // Opción de una lista: se anuncia como «botón de opción» (elegida o no).
                accessibilityLabel={t('Ver {0}', nombreMes(opcion))} // Texto leído.
                aria-checked={activo} // ¿Es el que se ve?
                style={[estilos.pildoraMes, activo && tinte(colores.primario, oscuro)]} // Cápsula gris; la elegida, teñida de la marca.
              >
                <Text style={[estilos.textoPildora, activo && { color: colores.primario, fontWeight: '700' }]}>
                  {nombreMes(opcion).slice(0, 3)} {opcion.slice(0, 4)}
                </Text>
              </Pulsable>
            );
          })}
        </ScrollView>
      ) : null}
      {/* Cabecera con los días de la semana. */}
      <View style={estilos.semana}>
        {DIAS_SEMANA.map((dia) => (
          <Text key={dia} style={[texto.secundario, estilos.diaSemana]}>
            {dia}
          </Text>
        ))}
      </View>
      {/* Rejilla de casillas. */}
      <View style={estilos.rejilla}>
        {casillas.map((fecha, indice) => {
          // Hueco vacío antes del día 1.
          if (!fecha) return <View key={`hueco-${indice}`} style={estilos.casilla} />;
          // Totales del día (o ceros).
          const total = totales[fecha] ?? { ingresos: 0, gastos: 0 };
          // ¿Es el día elegido?
          const elegido = fecha === seleccionado;
          // ¿Es hoy?
          const esHoy = fecha === hoy;
          // Intensidad del fondo según el gasto del día (de 0,08 a 0,4).
          const intensidad = total.gastos > 0 && mayorGasto > 0 ? 0.08 + (total.gastos / mayorGasto) * 0.32 : 0;
          // Fondo: rojo según el gasto; verde suave si solo hubo ingresos; transparente si no hubo nada (sin cajas grises).
          const fondo =
            intensidad > 0 ? alfa(colores.gasto, intensidad) : total.ingresos > 0 ? tinte(colores.ingreso, oscuro).backgroundColor : 'transparent';
          // Número del día.
          const numero = Number(fecha.slice(8));
          // Casilla pulsable.
          return (
            <View key={fecha} style={estilos.casilla}>
              <Pulsable
                onPress={() => onSeleccionar(elegido ? null : fecha)} // Elegir o quitar el día.
                accessibilityRole="radio" // Opción de una lista: se anuncia como «botón de opción» (elegida o no).
                aria-checked={elegido} // Si está elegido.
                accessibilityLabel={t('{0}: gastos {1}, ingresos {2}', fechaLegible(fecha), dinero(total.gastos), dinero(total.ingresos))} // Lectura.
                style={(pulsado) => [
                  estilos.dia, // Base.
                  { backgroundColor: pulsado ? colores.relleno : fondo }, // Fondo según el dinero; pulsado, gris suave.
                  elegido && estilos.elegido, // Anillo de la marca si está elegido.
                ]}
              >
                {/* Número del día (en un círculo si es hoy). */}
                <View style={[estilos.numero, esHoy && { backgroundColor: colores.primario }]}>
                  <Text style={[estilos.textoNumero, esHoy && { color: colores.sobrePrimario }]}>{numero}</Text>
                </View>
                {/* Ingresos del día. */}
                {total.ingresos > 0 ? (
                  <Text style={[estilos.cifra, { color: colores.ingreso }]} numberOfLines={1}>
                    +{corta(total.ingresos)}
                  </Text>
                ) : null}
                {/* Gastos del día. */}
                {total.gastos > 0 ? (
                  <Text style={[estilos.cifra, { color: colores.gasto }]} numberOfLines={1}>
                    −{corta(total.gastos)}
                  </Text>
                ) : null}
              </Pulsable>
            </View>
          );
        })}
      </View>
      {/* Leyenda. */}
      <View style={estilos.leyenda}>
        {/* Muestra de gasto. */}
        <View style={[estilos.muestra, { backgroundColor: alfa(colores.gasto, 0.3) }]} />
        <Text style={[texto.secundario, estilos.textoLeyenda]}>{t('Más rojo, más gasto')}</Text>
        {/* Muestra de ingreso. */}
        <View style={[estilos.muestra, tinte(colores.ingreso, oscuro)]} />
        <Text style={[texto.secundario, estilos.textoLeyenda]}>{t('Solo ingresos')}</Text>
      </View>
      {/* Datos del mes. */}
      {diaMasGasto ? (
        <>
          <FilaDato etiqueta={t('Día con más gasto')} valor={`${Number(diaMasGasto.slice(8))} · ${dinero(mayorGasto)}`} />
          <FilaDato etiqueta={t('Días con algún gasto')} valor={String(diasConGasto)} />
        </>
      ) : null}
      {/* Pista de uso. */}
      <Text style={[texto.secundario, estilos.textoLeyenda]}>
        {seleccionado ? t('Abajo ves solo ese día. Tócalo otra vez para ver todo el periodo.') : t('Toca un día para ver sus movimientos.')}
      </Text>
    </Tarjeta>
  );
}

// Estilos del calendario (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Fila de píldoras de meses (cuando el periodo tiene varios).
  meses: { gap: espacio.s, paddingBottom: espacio.xs },
  // Cápsula de un mes: gris suave (la elegida se tiñe de la marca desde el componente).
  pildoraMes: {
    borderRadius: radio.total, // Cápsula.
    backgroundColor: c.relleno, // Gris translúcido.
    paddingHorizontal: espacio.m, // Relleno lateral.
    paddingVertical: 5, // Relleno vertical.
  },
  // Texto de la píldora.
  textoPildora: { fontSize: tipografia.pequeno, color: c.texto },
  // Fila de los días de la semana.
  semana: { flexDirection: 'row' },
  // Cada inicial ocupa una séptima parte.
  diaSemana: { width: `${100 / 7}%`, textAlign: 'center', fontSize: tipografia.diminuto, fontWeight: '700' },
  // Rejilla de casillas que salta de línea cada 7.
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', marginTop: -espacio.s },
  // Casilla: una séptima parte del ancho, con un pequeño margen.
  casilla: { width: `${100 / 7}%`, padding: 2 },
  // Botón del día: celda plana y redondeada, sin sombras. El color de fondo (según lo gastado ese día) lo pone cada casilla.
  dia: {
    minHeight: 54, // Alto mínimo.
    borderRadius: radio.s, // Esquinas redondeadas.
    alignItems: 'center', // Contenido centrado.
    paddingTop: 3, // Relleno arriba.
    paddingBottom: 2, // Relleno abajo.
    gap: 1, // Separación.
  },
  // Día elegido: anillo del color de la marca por dentro (no mueve nada).
  elegido: { boxShadow: `inset 0 0 0 2px ${c.primario}` },
  // Círculo del número del día.
  numero: { minWidth: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  // Número del día.
  textoNumero: { fontSize: 15, fontWeight: '600', color: c.texto },
  // Cifras del día.
  cifra: { fontSize: 11, fontWeight: '600', letterSpacing: -0.2 },
  // Fila de la leyenda.
  leyenda: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: espacio.s },
  // Cuadradito de la leyenda.
  muestra: { width: 12, height: 12, borderRadius: 3 },
  // Texto pequeño.
  textoLeyenda: { fontSize: tipografia.pequeno },
}));
