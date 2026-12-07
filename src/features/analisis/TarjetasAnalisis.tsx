// =============================================================================
// TARJETAS DEL ANÁLISIS DEL PERIODO (PESTAÑA RESUMEN)
// -----------------------------------------------------------------------------
//   - TarjetaBalancePeriodo:  lo que entró, lo que salió y lo que sobró en el
//                             periodo elegido arriba, con un gráfico:
//                               · Un mes: ingresos y gastos acumulados día a día.
//                               · Varios meses: ingresos y gastos de cada mes y
//                                 una tabla; al tocar un mes se abre ese mes.
//   - TarjetaAhorroInversion: lo que ganan tus cuentas de ahorro e inversión en
//                             el periodo (cobrado y previsto) en un gráfico y
//                             por cuenta, y tu objetivo de ahorro + inversión
//                             frente a lo que te sobró.
// =============================================================================

// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Componentes compartidos.
import { BarraProgreso } from '@/compartido/componentes/Barras';
import { GraficoLineas } from '@/compartido/componentes/GraficoLineas';
import { Icono } from '@/compartido/componentes/Icono';
import { FilaDato, Separador } from '@/compartido/componentes/Listas';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Fechas legibles y nombres de meses.
import { fechaLegible, nombreMes, mesEnFrase } from '@/compartido/fechas';
// Formatos de porcentaje y cifras abreviadas.
import { formatearPorcentaje } from '@/compartido/formato';
// Tema visual.
import { crearEstilos, espacio, fuenteCifras, radio, tinte, tipografia, useTema } from '@/compartido/tema';
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from '@/compartido/componentes/Pulsable';
// Formato de dinero.
import { useMoneda, useMonedaCompacta } from '@/datos/useMoneda';
// Funciones del periodo.
import { esUnMes, nombreMesSolo, nombrePeriodo, type RangoMeses } from '@/features/periodo/periodo';
// Cálculos del análisis.
import type { AcumuladoDiario, CifrasBalance, GananciasPeriodo, MesAnalizado } from './calculos';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Burbuja de cristal de color con un icono.
import { GemaIcono } from '@/compartido/componentes/GemaIcono';

// Abreviatura del mes: '2026-11' → 'nov'.
function mesCorto(mes: string): string {
  // Tres primeras letras en minúscula.
  return mesEnFrase(nombreMesSolo(mes).slice(0, 3));
}

// -----------------------------------------------------------------------------
// TarjetaBalancePeriodo
// -----------------------------------------------------------------------------
// Propiedades de la tarjeta.
interface PropsBalance {
  periodo: RangoMeses; // Periodo elegido.
  cifras: CifrasBalance; // Cifras principales.
  meses: MesAnalizado[]; // Meses del periodo (para el gráfico y la tabla de varios meses).
  mesesConDatos: MesAnalizado[]; // Meses que se cuentan.
  diario: AcumuladoDiario | null; // Acumulado día a día (solo con un mes).
  onVerMes: (mes: string) => void; // Abre un mes concreto.
}

// Componente TarjetaBalancePeriodo.
export function TarjetaBalancePeriodo({ periodo, cifras, meses, mesesConDatos, diario, onVerMes }: PropsBalance) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Función para mostrar importes.
  const dinero = useMoneda();
  // Formato corto de los ejes (oculto en modo privado).
  const compacto = useMonedaCompacta();
  // ¿Es un solo mes?
  const unMes = esUnMes(periodo);
  // ¿Sobró dinero?
  const sobra = cifras.ahorro >= 0;
  // Gastos totales.
  const gastos = cifras.gastosFijos + cifras.gastosDiaADia;
  // Dibujamos la tarjeta.
  return (
    <Tarjeta titulo={unMes ? t('Balance de {0}', mesEnFrase(nombreMesSolo(periodo.desde))) : t('Balance del periodo')} icono="swap-vertical-outline">
      {/* Cifra grande: lo que sobra o falta. */}
      <View>
        <Text style={texto.secundario}>{sobra ? t('Te sobra') : t('Te falta')}</Text>
        <Text style={[estilos.cifraGrande, { color: sobra ? colores.ingreso : colores.gasto }]}>{dinero(Math.abs(cifras.ahorro))}</Text>
      </View>
      {/* Dos cajas: lo que entró y lo que salió. */}
      <View style={estilos.cajas}>
        <CajaCifra icono="arrow-down" titulo={t('Ingresos')} valor={dinero(cifras.ingresos)} color={colores.ingreso} fondo={colores.ingresoSuave} />
        <CajaCifra icono="arrow-up" titulo={t('Gastos')} valor={dinero(gastos)} color={colores.gasto} fondo={colores.gastoSuave} />
      </View>
      {/* Desglose de los gastos. */}
      <FilaDato etiqueta={t('Gastos fijos')} valor={`−${dinero(cifras.gastosFijos)}`} />
      <FilaDato etiqueta={t('Gastos del día a día')} valor={`−${dinero(cifras.gastosDiaADia)}`} />
      {/* Tasa de ahorro con su barra (si sobró algo). */}
      {cifras.tasaAhorro !== null && sobra && cifras.ahorro > 0 ? (
        <>
          <Text style={texto.secundario}>{t('Te ha sobrado el')}{' '}{formatearPorcentaje(cifras.tasaAhorro)}{' '}{t('de lo que ha entrado.')}</Text>
          <BarraProgreso proporcion={cifras.tasaAhorro} color={colores.ingreso} />
        </>
      ) : null}

      {/* Gráfico de un mes: ingresos y gastos acumulados día a día. */}
      {unMes && diario && diario.dias.length >= 2 && (diario.ingresos[diario.ingresos.length - 1] > 0 || diario.gastos[diario.gastos.length - 1] > 0) ? (
        <>
          <Separador />
          <Leyenda />
          <GraficoLineas
            series={[
              { nombre: t('Ingresos'), valores: diario.ingresos, color: colores.ingreso }, // Ingresos acumulados.
              { nombre: t('Gastos'), valores: diario.gastos, color: colores.gasto }, // Gastos acumulados.
            ]}
            etiquetasEje={diario.dias.map((d, i) => {
              // Número del día.
              const dia = Number(d.slice(8, 10));
              // Solo algunos días para que no se amontonen (1, 5, 10, 15, 20, 25 y el último).
              return dia === 1 || dia % 5 === 0 || i === diario.dias.length - 1 ? String(dia) : '';
            })}
            titulosPunto={diario.dias.map((d) => fechaLegible(d))}
            formatearValor={dinero}
            formatearEje={compacto}
            filasExtra={(indice) => {
              // Balance hasta ese día.
              const balance = diario.ingresos[indice] - diario.gastos[indice];
              // Fila del panel.
              return [{ etiqueta: balance >= 0 ? t('Sobra') : t('Falta'), valor: dinero(Math.abs(balance)) }];
            }}
          />
          <Text style={texto.secundario}>{t('Acumulado día a día con lo que has apuntado. Toca o arrastra para ver cada día.')}</Text>
        </>
      ) : null}

      {/* Varios meses: gráfico y tabla mes a mes. */}
      {!unMes ? <MesAMes meses={meses} mesesConDatos={mesesConDatos} onVerMes={onVerMes} /> : null}

      {/* Nota sobre los importes previstos. */}
      {cifras.hayPrevistos ? (
        <Text style={texto.secundario}>
          {t('Incluye importes previstos de ingresos o gastos fijos que aún no has marcado como cobrados o pagados.')}</Text>
      ) : null}
    </Tarjeta>
  );
}

// Leyenda de las dos líneas (ingresos y gastos).
function Leyenda() {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Fila con las dos marcas.
  return (
    <View style={estilos.leyenda}>
      <View style={[estilos.marca, { backgroundColor: colores.ingreso }]} />
      <Text style={texto.secundario}>{t('Ingresos')}</Text>
      <View style={[estilos.marca, { backgroundColor: colores.gasto }]} />
      <Text style={texto.secundario}>{t('Gastos')}</Text>
    </View>
  );
}

// Caja pequeña con un icono, un título y una cifra.
function CajaCifra({ icono, titulo, valor, color, fondo }: { icono: 'arrow-down' | 'arrow-up'; titulo: string; valor: string; color: string; fondo: string }) {
  // Colores y textos del modo actual.
  const { texto, oscuro } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Caja tranquila: fondo teñido de su color (verde o rojo), sin sombras.
  return (
    <View style={[estilos.caja, tinte(color, oscuro)]}>
      {/* Azulejo y título. */}
      <View style={estilos.filaIcono}>
        <GemaIcono icono={icono} color={color} tamano={22} tamanoIcono={13} />
        <Text style={texto.secundario}>{titulo}</Text>
      </View>
      {/* Cifra. */}
      <Text style={[estilos.cifraCaja, { color }]} numberOfLines={1}>
        {valor}
      </Text>
    </View>
  );
}

// Gráfico y tabla mes a mes (periodos de varios meses).
function MesAMes({ meses, mesesConDatos, onVerMes }: { meses: MesAnalizado[]; mesesConDatos: MesAnalizado[]; onVerMes: (mes: string) => void }) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Función para mostrar importes.
  const dinero = useMoneda();
  // Formato corto de los ejes (oculto en modo privado).
  const compacto = useMonedaCompacta();
  // Importe sin céntimos para que la tabla quepa: 2340,00 € → 2340 €.
  const redondo = (importe: number) => dinero(Math.round(importe)).replace(',00', '');
  // Meses del gráfico: desde el primero con datos hasta el último que ha empezado.
  const desde = meses.findIndex((m) => m.conDatos);
  const delGrafico = desde >= 0 ? meses.slice(desde) : [];
  // ¿Se etiquetan todos los meses en el eje o uno sí y otro no?
  const saltar = delGrafico.length > 6;
  // Sin meses con datos: nada que mostrar.
  if (mesesConDatos.length === 0) return null;
  // Mes con más gasto y con más ahorro.
  const masGasto = mesesConDatos.reduce((mejor, m) => (m.gastos > mejor.gastos ? m : mejor));
  const masAhorro = mesesConDatos.reduce((mejor, m) => (m.ahorro > mejor.ahorro ? m : mejor));
  // Gasto medio al mes.
  const media = mesesConDatos.reduce((suma, m) => suma + m.gastos, 0) / mesesConDatos.length;
  // Dibujamos el bloque.
  return (
    <>
      <Separador />
      {/* Meses que se cuentan. */}
      <Text style={texto.secundario}>
        {mesesConDatos.length === 1
          ? t('Con los datos de {0}.', mesEnFrase(nombreMes(mesesConDatos[0].mes)))
          : t('Con los datos de {0} meses: {1}.', mesesConDatos.length, nombrePeriodo({ desde: mesesConDatos[0].mes, hasta: mesesConDatos[mesesConDatos.length - 1].mes }))}
      </Text>
      {/* Gráfico (con dos meses o más). */}
      {delGrafico.length >= 2 ? (
        <>
          <Leyenda />
          <GraficoLineas
            series={[
              { nombre: t('Ingresos'), valores: delGrafico.map((m) => m.ingresos), color: colores.ingreso }, // Ingresos.
              { nombre: t('Gastos'), valores: delGrafico.map((m) => m.gastos), color: colores.gasto }, // Gastos.
            ]}
            etiquetasEje={delGrafico.map((m, i) => (!saltar || i % 2 === 0 ? mesCorto(m.mes) : ''))}
            titulosPunto={delGrafico.map((m) => nombreMes(m.mes))}
            formatearValor={dinero}
            formatearEje={compacto}
            filasExtra={(indice) =>
              delGrafico[indice].conDatos
                ? [{ etiqueta: delGrafico[indice].ahorro >= 0 ? t('Sobró') : t('Faltó'), valor: dinero(Math.abs(delGrafico[indice].ahorro)) }]
                : [{ etiqueta: t('Sin datos'), valor: 'no cuenta' }]
            }
          />
        </>
      ) : null}
      {/* Datos destacados. */}
      <FilaDato etiqueta={t('Gasto medio al mes')} valor={dinero(media)} />
      {mesesConDatos.length > 1 ? <FilaDato etiqueta={t('Mes con más gasto')} valor={`${nombreMesSolo(masGasto.mes)} · ${dinero(masGasto.gastos)}`} /> : null}
      {mesesConDatos.length > 1 && masAhorro.ahorro > 0 ? (
        <FilaDato etiqueta={t('Mes con más ahorro')} valor={`${nombreMesSolo(masAhorro.mes)} · ${dinero(masAhorro.ahorro)}`} />
      ) : null}
      {/* Cabecera de la tabla. */}
      <View style={estilos.filaTabla}>
        <Text style={[estilos.celdaMes, estilos.cabecera]}>{t('Mes')}</Text>
        <Text style={[estilos.celda, estilos.cabecera]}>{t('Ingresos')}</Text>
        <Text style={[estilos.celda, estilos.cabecera]}>{t('Gastos')}</Text>
        <Text style={[estilos.celda, estilos.cabecera]}>{t('Sobró')}</Text>
      </View>
      {/* Una fila por mes con datos (el más reciente arriba). */}
      {[...mesesConDatos].reverse().map((m) => (
        <Pulsable
          variante="fila" // Resaltado de fila de lista.
          key={m.mes} // Clave única.
          onPress={() => onVerMes(m.mes)} // Abre ese mes.
          accessibilityRole="button" // Es un botón.
          accessibilityLabel={t('{0}: ingresos {1}, gastos {2}. Ver el mes', nombreMes(m.mes), dinero(m.ingresos), dinero(m.gastos))} // Lectura.
          style={[estilos.filaTabla, estilos.filaPulsable]} // Estilo (el resaltado lo pone Pulsable).
        >
          {/* Mes ("nov 26"). */}
          <Text style={[estilos.celdaMes, estilos.textoMes]} numberOfLines={1}>
            {mesCorto(m.mes)} {m.mes.slice(2, 4)}
          </Text>
          {/* Ingresos. */}
          <Text style={[estilos.celda, { color: colores.ingreso }]} numberOfLines={1}>
            {redondo(m.ingresos)}
          </Text>
          {/* Gastos. */}
          <Text style={[estilos.celda, { color: colores.gasto }]} numberOfLines={1}>
            {redondo(m.gastos)}
          </Text>
          {/* Lo que sobró (rojo si faltó). */}
          <Text style={[estilos.celda, estilos.negrita, { color: m.ahorro >= 0 ? colores.ingreso : colores.gasto }]} numberOfLines={1}>
            {m.ahorro < 0 ? '−' : ''}
            {redondo(Math.abs(m.ahorro))}
          </Text>
        </Pulsable>
      ))}
      {/* Pista de uso. */}
      <Text style={[texto.secundario, estilos.pista]}>{t('Toca un mes para verlo solo.')}</Text>
    </>
  );
}

// -----------------------------------------------------------------------------
// TarjetaAhorroInversion
// -----------------------------------------------------------------------------
// Propiedades de la tarjeta.
interface PropsAhorro {
  ganancias: GananciasPeriodo; // Lo que ganan las cuentas en el periodo.
  objetivo: number; // Objetivo de ahorro + inversión del reparto en el periodo.
  sobrante: number; // Lo que sobró en el periodo (negativo si faltó).
  saldoHoy: number; // Dinero de hoy en cuentas de ahorro e inversión.
  frase: string; // El periodo dentro de una frase ("este mes", "de octubre a diciembre").
}

// Componente TarjetaAhorroInversion.
export function TarjetaAhorroInversion({ ganancias, objetivo, sobrante, saldoHoy, frase }: PropsAhorro) {
  // Colores y textos del modo actual.
  const { colores, texto, oscuro } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Función para mostrar importes.
  const dinero = useMoneda();
  // Formato corto de los ejes (oculto en modo privado).
  const compacto = useMonedaCompacta();
  // Lo que sobró (sin bajar de 0).
  const ahorrado = Math.max(0, sobrante);
  // Parte del objetivo cumplida.
  const proporcion = objetivo > 0 ? ahorrado / objetivo : 0;
  // ¿Se ha cumplido el objetivo?
  const cumplido = objetivo > 0 && ahorrado >= objetivo;
  // Ganancia acumulada mes a mes (para el gráfico).
  const acumulado = ganancias.meses.reduce<number[]>((lista, m) => [...lista, (lista[lista.length - 1] ?? 0) + m.importe], []);
  // Mayor ganancia de una cuenta (para las barras).
  const mayor = Math.max(0, ...ganancias.cuentas.map((c) => c.total));
  // ¿Hay algo que enseñar de ganancias?
  const hayGanancias = ganancias.total > 0;
  // Texto de lo cobrado y lo previsto.
  const partes = [
    ganancias.cobrado > 0 ? t('{0} cobrado', dinero(ganancias.cobrado)) : null,
    ganancias.previsto > 0 ? t('{0} previsto', dinero(ganancias.previsto)) : null,
  ].filter(Boolean);
  // Dibujamos la tarjeta.
  return (
    <Tarjeta titulo={t('Ahorro e inversión')} icono="trending-up">
      {/* Cifra grande: lo que se gana en el periodo. */}
      <View>
        <Text style={texto.secundario}>{t('Lo que ganan tus ahorros e inversiones')}{' '}{frase}</Text>
        <Text style={[estilos.cifraGrande, { color: hayGanancias ? colores.ingreso : colores.texto }]}>
          {hayGanancias ? '+' : ''}
          {dinero(ganancias.total)}
        </Text>
        {partes.length > 0 ? <Text style={texto.secundario}>{partes.join(' · ')}</Text> : null}
      </View>

      {/* Gráfico de la ganancia acumulada (con dos meses o más). */}
      {hayGanancias && ganancias.meses.length >= 2 ? (
        <GraficoLineas
          series={[{ nombre: t('Ganancia acumulada'), valores: acumulado, color: colores.ingreso }]}
          etiquetasEje={ganancias.meses.map((m, i) => (ganancias.meses.length <= 6 || i % 2 === 0 ? mesCorto(m.mes) : ''))}
          titulosPunto={ganancias.meses.map((m) => nombreMes(m.mes))}
          formatearValor={dinero}
          formatearEje={compacto}
          filasExtra={(indice) => [
            { etiqueta: ganancias.meses[indice].tipo === 'cobrado' ? t('Cobrado ese mes') : t('Previsto ese mes'), valor: `+${dinero(ganancias.meses[indice].importe)}` },
          ]}
          alto={170}
        />
      ) : null}

      {/* Barras por cuenta. */}
      {ganancias.cuentas.map((c) => (
        <View key={c.cuentaId || 'otros'} style={estilos.cuenta}>
          {/* Punto de color, nombre y ganancia. */}
          <View style={estilos.filaCuenta}>
            <View style={[estilos.punto, { backgroundColor: c.color ?? colores.inversion }]} />
            <Text style={[texto.normal, estilos.flexible]} numberOfLines={1}>
              {c.nombre}
            </Text>
            <Text style={[texto.normal, estilos.negrita, { color: colores.ingreso }]}>+{dinero(c.total)}</Text>
          </View>
          {/* Barra proporcional. */}
          <BarraProgreso proporcion={mayor > 0 ? c.total / mayor : 0} color={c.color ?? colores.inversion} alto={6} />
        </View>
      ))}

      {/* Explicación o invitación a configurar la previsión. */}
      <Text style={texto.secundario}>
        {ganancias.cuentasConPrevision > 0
          ? t('En los meses pasados cuenta lo cobrado (intereses y dividendos); en este mes y los siguientes, lo que se prevé con la TAE o la rentabilidad de cada cuenta (tras el IRPF si lo activaste). Es una estimación.')
          : t('Añade la TAE de tus cuentas remuneradas o la rentabilidad esperada de tus inversiones (en Inicio, dentro de cada cuenta) para ver lo que se prevé ganar.')}
      </Text>

      {/* Objetivo del reparto frente a lo que sobró. */}
      {objetivo > 0 ? (
        <>
          <Separador />
          <FilaDato etiqueta={t('Tu objetivo (ahorro + inversión)')} valor={dinero(objetivo)} />
          <FilaDato etiqueta={t('Lo que te ha sobrado')} valor={dinero(ahorrado)} color={cumplido ? colores.ingreso : colores.aviso} />
          <BarraProgreso proporcion={Math.min(1, proporcion)} color={cumplido ? colores.ingreso : colores.aviso} />
          {/* Mensaje según se haya cumplido o no. */}
          <View style={[estilos.aviso, tinte(cumplido ? colores.ingreso : colores.aviso, oscuro)]}>
            <Icono nombre={cumplido ? 'checkmark-circle' : 'alert-circle-outline'} tamano={18} color={cumplido ? colores.ingreso : colores.aviso} />
            <Text style={[texto.normal, estilos.flexible]}>
              {cumplido
                ? t('Has cumplido tu objetivo y te han sobrado {0} más.', dinero(ahorrado - objetivo))
                : t('Te faltan {0} para cumplir tu objetivo.', dinero(objetivo - ahorrado))}
            </Text>
          </View>
        </>
      ) : null}

      {/* Dinero de hoy en ahorro e inversión. */}
      {saldoHoy > 0 ? (
        <>
          <Separador />
          <FilaDato etiqueta={t('Hoy en ahorro e inversión')} valor={dinero(saldoHoy)} />
        </>
      ) : null}
    </Tarjeta>
  );
}

// Estilos de las tarjetas (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Cifra grande de la tarjeta.
  cifraGrande: { fontSize: 30, fontWeight: '700', letterSpacing: -0.6, fontFamily: fuenteCifras, fontVariant: ['tabular-nums'] }, // Cifra redondeada de ancho fijo.
  // Fila de las dos cajas.
  cajas: { flexDirection: 'row', gap: espacio.s },
  // Caja de una cifra (el tinte lo pone el componente).
  caja: { flex: 1, gap: espacio.xs, borderRadius: radio.m, padding: espacio.m },
  // Icono y título de la caja.
  filaIcono: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  // Cifra de la caja.
  cifraCaja: { fontSize: 19, fontWeight: '700', letterSpacing: -0.3, fontFamily: fuenteCifras, fontVariant: ['tabular-nums'] }, // Cifra redondeada de ancho fijo.
  // Leyenda del gráfico.
  leyenda: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  // Marca de color de la leyenda.
  marca: { width: 12, height: 3, borderRadius: 2 },
  // Fila de la tabla.
  filaTabla: { flexDirection: 'row', alignItems: 'center', gap: espacio.xs, paddingHorizontal: espacio.xs },
  // Fila pulsable: plana, con esquinas redondeadas.
  filaPulsable: { paddingVertical: espacio.s, borderRadius: radio.s, marginBottom: 2 },
  // Columna del mes.
  celdaMes: { width: 52, fontSize: tipografia.pequeno, color: c.texto },
  // Texto del mes.
  textoMes: { fontWeight: '700' },
  // Columnas de importes.
  celda: { flex: 1, textAlign: 'right', fontSize: tipografia.pequeno, color: c.texto },
  // Cabecera de la tabla.
  cabecera: { color: c.textoSecundario, fontSize: tipografia.diminuto, fontWeight: '700', textTransform: 'uppercase' },
  // Texto en negrita.
  negrita: { fontWeight: '700' },
  // Pista bajo la tabla.
  pista: { fontSize: tipografia.pequeno },
  // Bloque de una cuenta.
  cuenta: { gap: espacio.xs },
  // Fila de una cuenta.
  filaCuenta: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  // Punto de color de la cuenta.
  punto: { width: 10, height: 10, borderRadius: 5 },
  // Ocupa el espacio sobrante.
  flexible: { flex: 1 },
  // Caja de aviso del objetivo (el tinte lo pone el componente).
  aviso: { flexDirection: 'row', alignItems: 'center', gap: espacio.s, padding: espacio.m, borderRadius: radio.m },
}));
