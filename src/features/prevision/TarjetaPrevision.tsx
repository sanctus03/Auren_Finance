// =============================================================================
// TARJETA "PREVISIÓN" (EN LA PANTALLA DE UNA CUENTA)
// -----------------------------------------------------------------------------
// Muestra cuánto podría tener una cuenta de inversión o remunerada:
//   1. Un interruptor para descontar el IRPF de lo ganado.
//   2. Tres filas destacadas: dentro de 3, 6 y 12 meses.
//   3. Un gráfico de puntos unidos con líneas con los próximos 12 meses. Al
//      tocarlo o arrastrar el dedo aparece el valor de cada mes.
//   4. Con qué datos se ha calculado (rentabilidad, aportación e IRPF).
// =============================================================================

// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Componentes compartidos.
import { GraficoLineas, type SerieGrafico } from '@/compartido/componentes/GraficoLineas';
import { Interruptor } from '@/compartido/componentes/Interruptor';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Utilidades de fechas.
import { mesActual, nombreMes, sumarMeses, mesEnFrase } from '@/compartido/fechas';
// Formato de importes.
import { importeATexto, redondear } from '@/compartido/formato';
// Tema visual.
import { crearEstilos, espacio, radio, useTema } from '@/compartido/tema';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Formato de dinero.
import { useMoneda, useMonedaCompacta } from '@/datos/useMoneda';
// Saber si una cuenta es remunerada.
import { esRemunerada } from '@/features/cuentas/intereses';
// Tipo Cuenta.
import { infoFrecuencia, type Cuenta } from '@/features/cuentas/tipos';
// Cálculos de la previsión.
import { PLAZOS_DESTACADOS, previsionDeCuenta, rentabilidadAnual, type PuntoPrevision } from './calculos';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Abreviatura del mes ('ene', 'feb'...).
function mesCorto(mes: string): string {
  // Tres primeras letras del nombre del mes, en minúsculas.
  return mesEnFrase(nombreMes(mes).slice(0, 3));
}

// Componente de la tarjeta.
export function TarjetaPrevision({ cuenta }: { cuenta: Cuenta }) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Función para mostrar importes.
  const dinero = useMoneda();
  // Formato corto de los ejes (oculto en modo privado).
  const compacto = useMonedaCompacta();
  // Acción para guardar la cuenta (al activar o desactivar el IRPF).
  const guardarCuenta = useAlmacen((estado) => estado.guardarCuenta);
  // La cuenta tal como está guardada: la que llega puede traer sumada la cartera y esa nunca se guarda.
  const guardada = useAlmacen((estado) => estado.cuentas.find((c) => c.id === cuenta.id));
  // Rentabilidad anual que se usa (TAE o rentabilidad esperada).
  const rentabilidad = rentabilidadAnual(cuenta);
  // Aportación mensual (0 si no hay).
  const aportacion = cuenta.aportacionMensual ?? 0;
  // ¿Es remunerada? (cambia el texto: "intereses" o "rentabilidad").
  const remunerada = esRemunerada(cuenta);
  // ¿Se descuenta el IRPF?
  const conIrpf = cuenta.irpf === true;

  // Si no hay ni rentabilidad ni aportación, no hay nada que prever: lo explicamos.
  if (rentabilidad === 0 && aportacion === 0) {
    // Tarjeta con la explicación.
    return (
      <Tarjeta titulo={t('Previsión')} icono="trending-up">
        {/* Mensaje. */}
        <Text style={texto.secundario}>
          {t('Toca «Editar» y añade la rentabilidad anual que esperas (y, si quieres, lo que aportas cada mes) para ver cuánto podría valer esta inversión dentro de 3, 6 y 12 meses.')}</Text>
      </Tarjeta>
    );
  }

  // Previsión de los próximos 12 meses (13 puntos: hoy y cada mes).
  const puntos = previsionDeCuenta(cuenta, 12);
  // Mes actual, para poner nombre a cada punto.
  const mes = mesActual();
  // Palabra para lo ganado.
  const palabraGanancia = remunerada ? t('intereses') : t('rentabilidad');
  // Saldo que se muestra en cada punto: el neto (tras IRPF) si se descuenta, o el saldo sin más.
  const saldoMostrado = (punto: PuntoPrevision) => (conIrpf ? punto.saldoNeto : punto.saldo);

  // Series del gráfico: la previsión y, como referencia, lo que habría solo con las aportaciones.
  const series: SerieGrafico[] = [
    { nombre: conIrpf ? t('Saldo tras IRPF') : t('Saldo estimado'), valores: puntos.map(saldoMostrado), color: colores.primario }, // Principal.
    {
      nombre: aportacion > 0 ? t('Lo aportado') : t('Saldo de hoy'), // Referencia (lo que habría sin intereses ni rentabilidad).
      valores: puntos.map((p) => redondear(puntos[0].saldo + p.aportado)), // Saldo de hoy + lo aportado.
      color: colores.textoSecundario, // Gris.
      discontinua: true, // A trazos.
    },
  ];

  // Dibujamos la tarjeta.
  return (
    <Tarjeta titulo={t('Previsión')} icono="trending-up">
      {/* Interruptor del IRPF (se guarda al momento en la cuenta). */}
      <Interruptor
        titulo={t('Descontar IRPF')}
        descripcion={t('Resta el impuesto que pagarías por {0} (tramos del ahorro).', remunerada ? t('los intereses') : t('la ganancia'))}
        valor={conIrpf}
        onCambiar={(valor) => guardada && guardarCuenta({ ...guardada, irpf: valor })} // Se guarda sobre la original.
      />

      {/* Filas de 3, 6 y 12 meses. */}
      <View style={estilos.plazos}>
        {PLAZOS_DESTACADOS.map((plazo) => (
          <FilaPlazo
            key={plazo}
            punto={puntos[plazo]}
            saldoHoy={puntos[0].saldo}
            mesFinal={sumarMeses(mes, plazo)}
            palabraGanancia={palabraGanancia}
            conIrpf={conIrpf}
          />
        ))}
      </View>

      {/* Título del gráfico y pista de uso. */}
      <View style={estilos.cabeceraGrafico}>
        {/* Título. */}
        <Text style={[texto.normal, estilos.negrita]}>{t('Mes a mes')}</Text>
        {/* Pista. */}
        <Text style={texto.secundario}>{t('Toca o arrastra el dedo sobre el gráfico para ver el valor de cada mes.')}</Text>
      </View>
      {/* Gráfico de puntos unidos con líneas. */}
      <GraficoLineas
        series={series}
        etiquetasEje={puntos.map((p) => (p.meses === 0 ? t('Hoy') : p.meses % 3 === 0 ? mesCorto(sumarMeses(mes, p.meses)) : ''))}
        titulosPunto={puntos.map((p) =>
          p.meses === 0 ? t('Hoy') : t('{0} · en {1} {2}', nombreMes(sumarMeses(mes, p.meses)), p.meses, p.meses === 1 ? t('mes') : t('meses')),
        )}
        formatearValor={dinero}
        formatearEje={compacto}
        filasExtra={(indice) => {
          // Punto seleccionado.
          const punto = puntos[indice];
          // Filas: lo ganado y, si se descuenta, el IRPF.
          const filas = [{ etiqueta: remunerada ? t('Intereses') : t('Rentabilidad'), valor: `+${dinero(punto.rendimiento)}` }];
          // Fila del IRPF (solo si se descuenta).
          if (conIrpf) filas.push({ etiqueta: 'IRPF', valor: `−${dinero(punto.impuestos)}` });
          // Devolvemos las filas.
          return filas;
        }}
      />

      {/* Con qué datos se ha calculado. */}
      <Text style={texto.secundario}>
        {remunerada
          ? t('Calculado con una TAE del {0} % (intereses abonados {1})', importeATexto(rentabilidad), infoFrecuencia(cuenta.abonoIntereses).texto)
          : t('Calculado con una rentabilidad del {0} % al año', importeATexto(rentabilidad))}
        {aportacion > 0 ? t(' y una aportación de {0} al mes', dinero(aportacion)) : ''}
        {conIrpf ? t(', descontando el IRPF del ahorro') : ''}.{' '}
        {remunerada
          ? t('Es una estimación: tu banco puede cambiar la TAE.')
          : t('Es una estimación: la rentabilidad de una inversión no está garantizada y puede ser negativa.')}
      </Text>
    </Tarjeta>
  );
}

// Fila de un plazo: "Dentro de 3 meses (marzo 2027) ......... 10.123,45 €  +123,45 €".
function FilaPlazo({
  punto, // Situación estimada en ese plazo.
  saldoHoy, // Saldo de hoy, para calcular la diferencia.
  mesFinal, // Mes al que se llega ('AAAA-MM').
  palabraGanancia, // "intereses" o "rentabilidad".
  conIrpf, // ¿Se descuenta el IRPF?
}: {
  punto: PuntoPrevision;
  saldoHoy: number;
  mesFinal: string;
  palabraGanancia: string;
  conIrpf: boolean;
}) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Función para mostrar importes.
  const dinero = useMoneda();
  // Saldo que se muestra (neto si se descuenta el IRPF).
  const saldo = conIrpf ? punto.saldoNeto : punto.saldo;
  // Diferencia con el saldo de hoy.
  const diferencia = saldo - saldoHoy;
  // Dibujamos la fila.
  return (
    <View style={estilos.fila}>
      {/* Lado izquierdo: plazo, mes y lo ganado. */}
      <View style={estilos.flexible}>
        {/* Plazo. */}
        <Text style={[texto.normal, estilos.negrita]}>{t('Dentro de {0} meses', punto.meses)}</Text>
        {/* Mes al que se llega, lo ganado y el IRPF. */}
        <Text style={texto.secundario}>
          {t('{0} · +{1} de {2}', nombreMes(mesFinal), dinero(punto.rendimiento), palabraGanancia)}
          {conIrpf ? t(' · −{0} IRPF', dinero(punto.impuestos)) : ''}
        </Text>
      </View>
      {/* Lado derecho: saldo estimado y diferencia. */}
      <View style={estilos.derecha}>
        {/* Saldo estimado. */}
        <Text style={estilos.saldo}>{dinero(saldo)}</Text>
        {/* Diferencia con hoy, en verde si sube y en rojo si baja. */}
        <Text style={[estilos.diferencia, { color: diferencia >= 0 ? colores.ingreso : colores.gasto }]}>
          {diferencia >= 0 ? '+' : '−'}
          {dinero(Math.abs(diferencia))}
        </Text>
      </View>
    </View>
  );
}

// Estilos de la tarjeta (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Bloque de los plazos: relleno gris suave dentro de la tarjeta.
  plazos: { backgroundColor: c.relleno, borderRadius: radio.m, paddingHorizontal: espacio.m, paddingVertical: espacio.xs },
  // Fila de un plazo.
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio.m, paddingVertical: espacio.s },
  // Elemento que ocupa el espacio sobrante.
  flexible: { flex: 1, gap: 2 },
  // Columna derecha alineada a la derecha.
  derecha: { alignItems: 'flex-end', gap: 2 },
  // Texto en negrita.
  negrita: { fontWeight: '700' },
  // Saldo estimado en negrita.
  saldo: { fontSize: 17, fontWeight: '800', color: c.texto },
  // Diferencia con hoy.
  diferencia: { fontSize: 13, fontWeight: '700' },
  // Cabecera del gráfico.
  cabeceraGrafico: { gap: 2, marginTop: espacio.xs },
}));
