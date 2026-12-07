// =============================================================================
// SELECTOR DE PERIODO (MES CONCRETO O RANGO DE MESES)
// -----------------------------------------------------------------------------
// Barra que va arriba del todo en Resumen, Movimientos y Plan. Muestra el
// periodo que se está viendo ("Diciembre 2026" u "Oct – Dic 2026"). Al tocarla
// se abre una ventana con las ruedas del iPhone para elegir:
//   - Un mes: ruedas Mes · Año.
//   - Varios meses: "Desde" y "Hasta", cada uno con sus ruedas Mes · Año, y
//     atajos (últimos 3, 6 y 12 meses, este año y el pasado).
// Con "soloMes" (pestaña Plan) solo se puede elegir un mes.
// El periodo elegido se comparte entre las tres pestañas.
// =============================================================================

// useState guarda lo que se va eligiendo en la ventana.
import { useState } from 'react';
// Componentes básicos de React Native.
import { Pressable, Text, View } from 'react-native';

// Ventana que sube desde abajo.
import { HojaInferior } from '@/compartido/componentes/HojaInferior';
// Icono.
import { Icono } from '@/compartido/componentes/Icono';
// Ruedas de fecha (sin día = mes y año).
import { RuedasFecha } from '@/compartido/componentes/RuedaFecha';
// Funciones de fechas.
import { mesActual, mesEnFrase } from '@/compartido/fechas';
// Tema visual.
import { crearEstilos, elevacion, espacio, material, radio, tipografia, useTema } from '@/compartido/tema';
// Almacén de datos (aquí viven el mes y el rango elegidos).
import { useAlmacen } from '@/datos/almacen';
// Funciones del periodo.
import { atajosDeRango, esUnMes, mesesDelPeriodo, nombrePeriodo, ordenarRango, periodoActual, periodoEnFrase, type RangoMeses } from './periodo';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from '@/compartido/componentes/Pulsable';

// Propiedades del selector.
interface Props {
  soloMes?: boolean; // true: solo se elige un mes (sin rangos).
}

// Componente SelectorPeriodo.
export function SelectorPeriodo({ soloMes = false }: Props) {
  // Mes elegido.
  const mes = useAlmacen((e) => e.mesSeleccionado);
  // Rango elegido (o null si es un solo mes).
  const rango = useAlmacen((e) => e.rango);
  // Acción para elegir un mes.
  const cambiarMes = useAlmacen((e) => e.cambiarMes);
  // Acción para elegir un rango.
  const cambiarRango = useAlmacen((e) => e.cambiarRango);
  // ¿Está abierta la ventana?
  const [abierta, setAbierta] = useState(false);
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Periodo que se ve (con "soloMes", siempre el mes elegido).
  const periodo = soloMes ? periodoActual(mes, null) : periodoActual(mes, rango);
  // ¿Es el mes actual (un solo mes)?
  const esMesActual = esUnMes(periodo) && periodo.desde === mesActual();
  // Dibujamos la barra y la ventana.
  return (
    <View style={estilos.fila}>
      {/* Botón principal: abre la ventana con las ruedas. */}
      <Pulsable
        sombraPulsada // Sombra más corta mientras se pulsa.
        onPress={() => setAbierta(true)} // Abre la ventana.
        accessibilityRole="button" // Botón para lectores de pantalla.
        // Texto leído: empieza por lo mismo que se ve («Mes Diciembre 2026»), para que quien maneja el móvil con la voz
        // pueda decir lo que lee en pantalla.
        accessibilityLabel={t('{0} {1}. Toca para cambiarlo', esUnMes(periodo) ? t('Mes') : t('{0} meses', mesesDelPeriodo(periodo).length), nombrePeriodo(periodo))}
        style={estilos.boton} // Estilo, hundido y sombra corta al pulsar.
      >
        {/* Símbolo de calendario del color de la marca (sin azulejo). */}
        <Icono nombre="calendar-outline" tamano={22} color={colores.primario} />
        {/* Textos: qué se está viendo y el nombre del periodo. */}
        <View style={estilos.textos}>
          <Text style={estilos.pista}>{esUnMes(periodo) ? t('Mes') : t('{0} meses', mesesDelPeriodo(periodo).length)}</Text>
          <Text style={estilos.nombre} numberOfLines={1}>
            {nombrePeriodo(periodo)}
          </Text>
        </View>
        {/* Flecha que indica que se despliega. */}
        <Icono nombre="chevron-down" tamano={18} color={colores.textoSecundario} />
      </Pulsable>
      {/* Si no se ve el mes actual, acceso rápido para volver a él. */}
      {!esMesActual ? (
        <Pulsable
          onPress={() => cambiarMes(mesActual())} // Vuelve al mes actual.
          accessibilityRole="button" // Botón.
          accessibilityLabel={t('Volver al mes actual')} // Texto leído.
          style={estilos.hoy} // Estilo y efecto de pulsar.
        >
          <Text style={estilos.textoHoy}>{t('Este mes')}</Text>
        </Pulsable>
      ) : null}
      {/* Ventana con las ruedas (solo existe mientras está abierta). */}
      {abierta ? (
        <HojaPeriodo
          inicial={periodo} // Empieza en el periodo actual.
          soloMes={soloMes} // ¿Solo un mes?
          onCerrar={() => setAbierta(false)} // Cancelar.
          onAceptar={(elegido) => {
            // Un solo mes: lo elegimos como mes.
            if (esUnMes(elegido)) cambiarMes(elegido.desde);
            // Varios meses: lo elegimos como rango.
            else cambiarRango(elegido.desde, elegido.hasta);
            // Cerramos la ventana.
            setAbierta(false);
          }}
        />
      ) : null}
    </View>
  );
}

// -----------------------------------------------------------------------------
// Ventana con las ruedas
// -----------------------------------------------------------------------------
// Modo de la ventana: un mes o varios meses.
type Modo = 'mes' | 'rango';
// Extremo del rango que se está cambiando con las ruedas.
type Extremo = 'desde' | 'hasta';

// Propiedades de la ventana.
interface PropsHoja {
  inicial: RangoMeses; // Periodo con el que empieza.
  soloMes: boolean; // ¿Solo un mes?
  onAceptar: (periodo: RangoMeses) => void; // Al pulsar "Hecho".
  onCerrar: () => void; // Al cancelar.
}

// Componente HojaPeriodo.
function HojaPeriodo({ inicial, soloMes, onAceptar, onCerrar }: PropsHoja) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Modo: empieza en "varios meses" si el periodo inicial es un rango.
  const [modo, setModo] = useState<Modo>(!soloMes && !esUnMes(inicial) ? 'rango' : 'mes');
  // Mes elegido en el modo "un mes" (empieza en el último mes del periodo).
  const [mes, setMes] = useState(inicial.hasta);
  // Extremos del rango (si empieza en un solo mes, el rango propuesto son los 3 últimos meses hasta él).
  const [desde, setDesde] = useState(esUnMes(inicial) ? atajosDeRango(fechaDeMes(inicial.hasta))[0].rango.desde : inicial.desde);
  const [hasta, setHasta] = useState(inicial.hasta);
  // Extremo que se está cambiando.
  const [extremo, setExtremo] = useState<Extremo>('desde');
  // Periodo que resultaría al pulsar "Hecho".
  const resultado: RangoMeses = modo === 'mes' ? { desde: mes, hasta: mes } : ordenarRango(desde, hasta);

  // Pone un rango de un atajo.
  function ponerRango(r: RangoMeses) {
    // Primer mes.
    setDesde(r.desde);
    // Último mes.
    setHasta(r.hasta);
  }

  // Dibujamos la ventana.
  return (
    <HojaInferior
      visible // Siempre visible mientras existe.
      titulo={soloMes ? t('Elige el mes') : t('Elige el periodo')} // Título.
      onCerrar={onCerrar} // Cancelar.
      onAceptar={() => onAceptar(resultado)} // Hecho.
    >
      {/* Interruptor de modo (no aparece con "soloMes"). */}
      {!soloMes ? (
        <View style={estilos.segmentos}>
          <Segmento titulo={t('Un mes')} activo={modo === 'mes'} onPress={() => setModo('mes')} />
          <Segmento titulo={t('Varios meses')} activo={modo === 'rango'} onPress={() => setModo('rango')} />
        </View>
      ) : null}

      {modo === 'mes' ? (
        // Un mes: ruedas Mes · Año.
        <RuedasFecha fecha={`${mes}-01`} conDia={false} onCambiar={(f) => setMes(f.slice(0, 7))} />
      ) : (
        <>
          {/* Desde y Hasta: se toca uno para cambiarlo con las ruedas. */}
          <View style={estilos.extremos}>
            <CajaExtremo titulo={t('Desde')} mes={desde} activo={extremo === 'desde'} onPress={() => setExtremo('desde')} />
            <Icono nombre="arrow-forward" tamano={18} color={colores.textoSecundario} />
            <CajaExtremo titulo={t('Hasta')} mes={hasta} activo={extremo === 'hasta'} onPress={() => setExtremo('hasta')} />
          </View>
          {/* Ruedas del extremo elegido (se vuelven a crear al cambiar de extremo). */}
          <RuedasFecha
            key={extremo} // Ruedas nuevas para cada extremo.
            fecha={`${extremo === 'desde' ? desde : hasta}-01`} // Mes del extremo.
            conDia={false} // Sin día.
            onCambiar={(f) => (extremo === 'desde' ? setDesde(f.slice(0, 7)) : setHasta(f.slice(0, 7)))} // Nuevo mes.
          />
          {/* Atajos habituales. */}
          <View style={estilos.atajos}>
            {atajosDeRango().map((atajo) => {
              // ¿Coincide con el rango marcado?
              const marcado = atajo.rango.desde === resultado.desde && atajo.rango.hasta === resultado.hasta;
              // Píldora del atajo.
              return (
                <Pulsable
                  key={atajo.nombre} // Clave única.
                  onPress={() => ponerRango(atajo.rango)} // Pone el rango.
                  accessibilityRole="radio" // Opción de una lista: se anuncia como «botón de opción» (elegida o no).
                  aria-checked={marcado} // ¿Marcado?
                  style={[estilos.atajo, marcado && estilos.atajoMarcado]} // Estilo y efecto de pulsar.
                >
                  <Text style={[estilos.textoAtajo, marcado && estilos.textoAtajoMarcado]}>{atajo.nombre}</Text>
                </Pulsable>
              );
            })}
          </View>
        </>
      )}

      {/* Periodo resultante en palabras. */}
      <Text style={[texto.secundario, estilos.resumen]}>
        {esUnMes(resultado)
          ? t('Verás {0}', mesEnFrase(nombrePeriodo(resultado)))
          : t('Verás {0} meses, {1} ({2})', mesesDelPeriodo(resultado).length, periodoEnFrase(resultado), nombrePeriodo(resultado))}
      </Text>
    </HojaInferior>
  );
}

// Fecha (Date) del día 15 de un mes 'AAAA-MM' (para calcular atajos a partir de ese mes).
function fechaDeMes(mes: string): Date {
  // Año y mes (de 1 a 12).
  const [anio, numero] = mes.split('-').map(Number);
  // Día 15 de ese mes (los meses de Date van de 0 a 11).
  return new Date(anio, numero - 1, 15);
}

// Un botón del interruptor "Un mes / Varios meses".
function Segmento({ titulo, activo, onPress }: { titulo: string; activo: boolean; onPress: () => void }) {
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Botón con fondo de tarjeta cuando está activo.
  return (
    <Pressable
      onPress={onPress} // Cambia de modo.
      accessibilityRole="radio" // Opción de una lista: se anuncia como «botón de opción» (elegida o no).
      aria-checked={activo} // ¿Activo?
      style={[estilos.segmento, activo && estilos.segmentoActivo]} // Estilo.
    >
      <Text style={[estilos.textoSegmento, activo && estilos.textoSegmentoActivo]}>{titulo}</Text>
    </Pressable>
  );
}

// Caja de "Desde" o "Hasta" con el mes elegido.
function CajaExtremo({ titulo, mes, activo, onPress }: { titulo: string; mes: string; activo: boolean; onPress: () => void }) {
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Caja pulsable resaltada si es la que se está cambiando.
  return (
    <Pressable
      onPress={onPress} // Elige este extremo.
      accessibilityRole="radio" // Opción de una lista: se anuncia como «botón de opción» (elegida o no).
      accessibilityLabel={`${titulo}: ${nombrePeriodo({ desde: mes, hasta: mes })}`} // Texto leído.
      aria-checked={activo} // ¿Elegido?
      style={[estilos.extremo, activo && estilos.extremoActivo]} // Estilo.
    >
      <Text style={estilos.tituloExtremo}>{titulo}</Text>
      <Text style={[estilos.mesExtremo, activo && estilos.mesExtremoActivo]}>{nombrePeriodo({ desde: mes, hasta: mes })}</Text>
    </Pressable>
  );
}

// Estilos (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Fila con el botón principal y "Este mes".
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  // Botón principal: tarjeta tranquila de material con elevación 1.
  boton: {
    ...material(c, 1), // Relleno casi opaco y sombras reales.
    flex: 1, // Ocupa el espacio sobrante.
    flexDirection: 'row', // Icono, textos y flecha en fila.
    alignItems: 'center', // Centrados en vertical.
    gap: espacio.m, // Separación.
    borderRadius: radio.l, // Esquinas redondeadas.
    paddingVertical: espacio.s + 2, // Relleno vertical.
    paddingHorizontal: espacio.l, // Relleno lateral.
  },
  // Columna de textos.
  textos: { flex: 1 },
  // Texto pequeño de arriba ("Mes" o "3 meses").
  pista: { fontSize: 11, fontWeight: '600', color: c.textoSecundario, textTransform: 'uppercase', letterSpacing: 0.6 },
  // Nombre del periodo.
  nombre: { fontSize: tipografia.subtitulo, fontWeight: '600', color: c.texto, letterSpacing: -0.2 },
  // Botón "Este mes": cápsula teñida de la marca.
  hoy: {
    backgroundColor: c.primarioSuave, // Tinte suave.
    borderRadius: radio.total, // Cápsula.
    paddingHorizontal: espacio.m, // Relleno lateral.
    paddingVertical: espacio.s + 2, // Relleno vertical.
  },
  // Texto de "Este mes".
  textoHoy: { fontSize: tipografia.pequeno, fontWeight: '600', color: c.primario },
  // Interruptor de modo: carril gris con dos botones.
  segmentos: { backgroundColor: c.relleno, flexDirection: 'row', borderRadius: radio.s, padding: 3 },
  // Cada botón del interruptor.
  segmento: { flex: 1, paddingVertical: espacio.s, borderRadius: radio.s - 3, alignItems: 'center' },
  // Botón activo: pastilla elevada que flota sobre el carril.
  segmentoActivo: { backgroundColor: c.elevada, boxShadow: elevacion(c, 1) },
  // Texto de los botones.
  textoSegmento: { fontSize: tipografia.pequeno, fontWeight: '500', color: c.textoSecundario },
  // Texto del botón activo.
  textoSegmentoActivo: { color: c.texto, fontWeight: '600' },
  // Fila Desde → Hasta.
  extremos: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  // Caja de un extremo: relleno gris suave.
  extremo: { backgroundColor: c.relleno, flex: 1, borderRadius: radio.m, padding: espacio.s, alignItems: 'center' },
  // Caja del extremo que se está cambiando: teñida de la marca.
  extremoActivo: { backgroundColor: c.primarioSuave },
  // Título "Desde"/"Hasta".
  tituloExtremo: { fontSize: 11, fontWeight: '600', color: c.textoSecundario, textTransform: 'uppercase', letterSpacing: 0.6 },
  // Mes del extremo.
  mesExtremo: { fontSize: tipografia.normal, fontWeight: '600', color: c.texto },
  // Mes del extremo activo.
  mesExtremoActivo: { color: c.primario },
  // Atajos en filas que saltan de línea.
  atajos: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s, justifyContent: 'center' },
  // Cápsula de un atajo: gris suave.
  atajo: {
    borderRadius: radio.total, // Cápsula.
    backgroundColor: c.relleno, // Gris translúcido.
    paddingHorizontal: espacio.m, // Relleno lateral.
    paddingVertical: 6, // Relleno vertical.
  },
  // Atajo marcado: teñido de la marca.
  atajoMarcado: { backgroundColor: c.primarioSuave },
  // Texto del atajo.
  textoAtajo: { fontSize: tipografia.pequeno, color: c.texto },
  // Texto del atajo marcado.
  textoAtajoMarcado: { color: c.primario, fontWeight: '600' },
  // Periodo resultante en palabras.
  resumen: { textAlign: 'center' },
}));
