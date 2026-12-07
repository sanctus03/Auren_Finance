// =============================================================================
// TARJETA "EVOLUCIÓN DE TU DINERO" (INICIO)
// -----------------------------------------------------------------------------
// Aparece debajo del bloque del dinero total al tocarlo. Muestra cómo
// evolucionaría el dinero total en los próximos meses o años aplicando la
// previsión de las cuentas remuneradas (TAE) y de inversión (rentabilidad
// esperada), con sus aportaciones mensuales y el IRPF si se descuenta:
//   - Un gráfico con el total previsto y, a trazos, lo que habría sin
//     intereses ni rentabilidad.
//   - Botones para elegir el plazo: 6 meses, 1, 3 o 5 años.
//   - Cuánto habría al final del plazo y cuánto se habría ganado.
// =============================================================================

// useMemo evita repetir cálculos; useState guarda el plazo elegido.
import { useMemo, useState } from 'react';
// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Componentes compartidos.
import { GraficoLineas } from '@/compartido/componentes/GraficoLineas';
import { FilaDato } from '@/compartido/componentes/Listas';
import { SelectorOpciones } from '@/compartido/componentes/SelectorOpciones';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Fechas: mes actual, suma de meses y nombres de meses.
import { mesActual, nombreMes, sumarMeses, mesEnFrase } from '@/compartido/fechas';
// Cifras abreviadas para el eje.
// Tema visual.
import { crearEstilos, espacio, useTema } from '@/compartido/tema';
// Formato de dinero.
import { useMoneda, useMonedaCompacta } from '@/datos/useMoneda';
// Tipo Cuenta.
import type { Cuenta } from '@/features/cuentas/tipos';
// Cuentas con previsión.
import { tienePrevision } from '@/features/prevision/calculos';
// Cálculo de la evolución.
import { evolucionDinero } from './calculos';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Plazos que se pueden elegir (en meses).
const PLAZOS = [
  { valor: 6, get etiqueta() { return t('6 meses'); } }, // Medio año.
  { valor: 12, get etiqueta() { return t('1 año'); } }, // Un año.
  { valor: 36, get etiqueta() { return t('3 años'); } }, // Tres años.
  { valor: 60, get etiqueta() { return t('5 años'); } }, // Cinco años.
];

// Texto de un plazo en una frase: 6 → "6 meses", 12 → "1 año", 36 → "3 años".
function plazoEnTexto(meses: number): string {
  // Menos de un año: en meses.
  if (meses < 12) return t('{0} meses', meses);
  // Años.
  const anios = meses / 12;
  // Uno o varios.
  return anios === 1 ? t('1 año') : t('{0} años', anios);
}

// Propiedades de la tarjeta.
interface Props {
  cuentas: Cuenta[]; // Cuentas del usuario.
}

// Componente TarjetaEvolucion.
export function TarjetaEvolucion({ cuentas }: Props) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Función para mostrar importes.
  const dinero = useMoneda();
  // Formato corto de los ejes (oculto en modo privado).
  const compacto = useMonedaCompacta();
  // Plazo elegido (empieza en 1 año).
  const [plazo, setPlazo] = useState(12);
  // Evolución del total (solo se recalcula si cambian las cuentas o el plazo).
  const evolucion = useMemo(() => evolucionDinero(cuentas, plazo), [cuentas, plazo]);
  // Cuentas con previsión.
  const conPrevision = cuentas.filter(tienePrevision).length;
  // Mes actual (para poner nombre a cada punto).
  const hoy = mesActual();
  // Último punto.
  const ultimo = evolucion.meses.length - 1;
  // Ganancia al final del plazo.
  const ganado = evolucion.ganancia[ultimo];
  // Aportaciones al final del plazo (lo que se añade cada mes sin contar lo ganado).
  const aportado = evolucion.sinRendimiento[ultimo] - evolucion.sinRendimiento[0];

  // Etiqueta del eje para el punto "i": con plazos cortos, el mes; con plazos largos, el año.
  function etiquetaEje(i: number): string {
    // Mes de ese punto.
    const mes = sumarMeses(hoy, i);
    // Hasta un año: cada dos meses, el nombre corto del mes.
    if (plazo <= 12) return i % 2 === 0 ? mesEnFrase(nombreMes(mes).slice(0, 3)) : '';
    // Más de un año: el año en cada enero (y "hoy" al principio).
    return i === 0 ? 'hoy' : mes.endsWith('-01') ? mes.slice(0, 4) : '';
  }

  // Dibujamos la tarjeta.
  return (
    <Tarjeta titulo={t('Evolución de tu dinero')} icono="trending-up">
      {/* Elegir el plazo. */}
      <SelectorOpciones<number> opciones={PLAZOS} valor={plazo} onCambiar={setPlazo} />
      {/* Leyenda de las dos líneas. */}
      <View style={estilos.leyenda}>
        <View style={[estilos.marca, { backgroundColor: colores.primario }]} />
        <Text style={texto.secundario}>{t('Con previsión')}</Text>
        <View style={[estilos.marca, { backgroundColor: colores.textoSecundario }]} />
        <Text style={texto.secundario}>{t('Sin intereses ni rentabilidad')}</Text>
      </View>
      {/* Gráfico. */}
      <GraficoLineas
        series={[
          { nombre: t('Con previsión'), valores: evolucion.total, color: colores.primario }, // Total previsto.
          { nombre: t('Sin rentabilidad'), valores: evolucion.sinRendimiento, color: colores.textoSecundario, discontinua: true }, // Sin ganancias.
        ]}
        etiquetasEje={evolucion.meses.map(etiquetaEje)}
        titulosPunto={evolucion.meses.map((i) => (i === 0 ? t('Hoy') : nombreMes(sumarMeses(hoy, i))))}
        formatearValor={dinero}
        formatearEje={compacto}
        filasExtra={(i) => [{ etiqueta: t('Ganado'), valor: `+${dinero(evolucion.ganancia[i])}` }]}
      />
      {/* Cifras al final del plazo. */}
      <FilaDato etiqueta={t('Hoy')} valor={dinero(evolucion.total[0])} />
      <FilaDato etiqueta={t('Dentro de {0}', plazoEnTexto(plazo))} valor={dinero(evolucion.total[ultimo])} destacado />
      <FilaDato etiqueta={t('Ganado con intereses y rentabilidad')} valor={`+${dinero(ganado)}`} color={colores.ingreso} />
      {aportado > 0 ? <FilaDato etiqueta={t('Aportaciones mensuales')} valor={`+${dinero(aportado)}`} /> : null}
      {/* Explicación. */}
      <Text style={texto.secundario}>
        {conPrevision > 0
          ? t('Aplica la TAE de tus cuentas remuneradas y la rentabilidad esperada de tus inversiones ({0}), con sus aportaciones y el IRPF si lo activaste. El resto de cuentas se mantienen igual. Es una estimación.', conPrevision === 1 ? t('1 cuenta') : t('{0} cuentas', conPrevision))
          : t('Ninguna cuenta tiene TAE ni rentabilidad esperada. Añádelas dentro de cada cuenta (botón Editar) para ver cómo crecería tu dinero.')}
      </Text>
    </Tarjeta>
  );
}

// Estilos de la tarjeta (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos(() => ({
  // Leyenda del gráfico.
  leyenda: { flexDirection: 'row', alignItems: 'center', gap: espacio.s, flexWrap: 'wrap' },
  // Marca de color de la leyenda.
  marca: { width: 14, height: 5, borderRadius: 3 }, // Rayita lisa con el color de la línea (el color lo pone el componente).
}));
