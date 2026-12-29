// =============================================================================
// TARJETA DEL DINERO TOTAL (CABECERA DE INICIO)
// -----------------------------------------------------------------------------
// Tarjeta de pago de la marca (1.7.6, como las de Apple Wallet) que abre la
// página de Inicio: degradado verde profundo (más claro arriba a la izquierda),
// un brillo muy suave y estático solo en su parte de arriba, filo de luz arriba
// y una sombra realista del color de la marca que la despega del fondo. Sin
// círculos ni rayas de luz. Al tocarla se inclina en 3D hacia el dedo (con la
// sombra más corta) y vuelve a su sitio al soltar. Todas sus medidas (letra,
// rellenos e iconos) son un 15 % más pequeñas que las originales, para
// que ocupe menos y se vean antes las cuentas. Muestra:
//   - El dinero total sumando todas las cuentas.
//   - En cuántas cuentas está repartido (y si alguna está en negativo).
//   - Los intereses ganados este mes por las cuentas remuneradas.
//   - Unos recuadros ("pastillas") con el dinero por tipo de cuenta (corriente, ahorro...).
// Se puede tocar: abre (o cierra) debajo la evolución prevista del dinero total
// con la previsión de las cuentas remuneradas y de inversión.
// =============================================================================

// Lectura de contextos.
import { useContext } from 'react';
// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Sitio que hay que dejar libre en la esquina (las tres rayas de Inicio).
import { HuecoEsquina } from '@/compartido/componentes/HuecoEsquina';
// Componente de icono.
import { Icono } from '@/compartido/componentes/Icono';
// Tema visual.
import { blancoTranslucido, capsulaTranslucida, circuloTranslucido, crearEstilos, useTema, espacio, fuenteCifras, hexAlfa, radio, sombraTarjetaDeColor, tarjetaDeColor, tipografia, type OpcionesTarjetaDeColor } from '@/compartido/tema';
// Cosa que se toca, con su efecto de pulsar y su inclinación 3D.
import { Pulsable } from '@/compartido/componentes/Pulsable';
// Formato de dinero con la moneda elegida.
import { useMoneda } from '@/datos/useMoneda';
// Cálculos de cuentas: total y total por tipo.
import { saldoPorTipo, saldoTotal } from '@/features/cuentas/calculos';
// Tipo Cuenta e información de cada tipo de cuenta.
import { infoTipoCuenta, type Cuenta } from '@/features/cuentas/tipos';
// Suma de las cuentas en negativo.
import { dineroNegativo } from './calculos';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Propiedades: la lista de cuentas del usuario y los intereses cobrados este mes.
interface Props {
  cuentas: Cuenta[]; // Cuentas a sumar.
  interesesMes: number; // Intereses de las cuentas remuneradas cobrados este mes.
  abierta: boolean; // ¿Se está viendo la evolución debajo?
  onPress: () => void; // Se ejecuta al tocar el bloque (abre o cierra la evolución).
}

// Componente TarjetaTotal.
export function TarjetaTotal({ cuentas, interesesMes, abierta, onPress }: Props) {
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Hueco a la derecha de la cabecera (0 si no hay rayas).
  const hueco = useContext(HuecoEsquina);
  // Colores del modo actual (para la sombra de la tarjeta).
  const { colores } = useTema();
  // Función para mostrar importes.
  const dinero = useMoneda();
  // Dinero total (suma de todos los saldos, incluidos los negativos).
  const total = saldoTotal(cuentas);
  // Parte en negativo (por ejemplo, una tarjeta de crédito). Es 0 o un número negativo.
  const negativo = dineroNegativo(cuentas);
  // Dinero agrupado por tipo de cuenta.
  const porTipo = saldoPorTipo(cuentas);

  // Texto pequeño bajo la cifra según el número de cuentas.
  const detalle =
    cuentas.length === 0
      ? t('Aún no has añadido ninguna cuenta') // Sin cuentas.
      : cuentas.length === 1
        ? t('En 1 cuenta') // Una sola cuenta.
        : t('Repartido en {0} cuentas', cuentas.length); // Varias cuentas.

  // Dibujamos la tarjeta (pulsable si hay cuentas).
  return (
    <Pulsable
      variante="tarjeta" // Se hunde y se inclina hacia el dedo.
      grados={5} // Inclinación máxima de este bloque (5 grados).
      escala={0.98} // Se hunde un 2 %.
      duracionVuelta={480} // La vuelta al soltar es algo más lenta que en el resto.
      sombraPulsada={sombraTarjetaDeColor(colores, { color: colores.degradadoFin, colorSombra: colores.primario, contacto: CONTACTO_PULSADO, sombra: SOMBRA_PULSADA })} // Sombra más corta al tocar.
      onPress={onPress} // Abre o cierra la evolución.
      disabled={cuentas.length === 0} // Sin cuentas no hay evolución que ver.
      accessibilityRole="button" // Es un botón.
      accessibilityLabel={t('Dinero total: {0}. {1} su evolución', dinero(total), abierta ? t('Ocultar') : t('Ver'))} // Texto leído.
      aria-expanded={abierta} // ¿Abierta?
      style={estilos.tarjeta} // Estilo (el efecto de pulsar lo pone Pulsable).
    >

      {/* Fila superior: icono de cartera y etiqueta. */}
      <View style={[estilos.cabecera, { paddingRight: hueco }]}>
        {/* Círculo con el icono. */}
        <View style={estilos.circuloIcono}>
          {/* Icono de cartera en blanco. */}
          <Icono nombre="wallet" color={BLANCO} tamano={15} />
        </View>
        {/* Etiqueta. */}
        <Text style={estilos.etiqueta}>{t('Dinero total')}</Text>
        {/* Pista: tocar para ver la evolución (solo si hay cuentas). */}
        {cuentas.length > 0 ? (
          <View style={estilos.pista}>
            <Icono nombre="trending-up" color={BLANCO} tamano={13} />
            <Text style={estilos.textoPista}>{abierta ? t('Ocultar') : t('Evolución')}</Text>
            <Icono nombre={abierta ? 'chevron-up' : 'chevron-down'} color={BLANCO} tamano={13} />
          </View>
        ) : null}
      </View>

      {/* Cifra grande del total. numberOfLines evita que salte de línea. */}
      <Text style={estilos.total} numberOfLines={1} adjustsFontSizeToFit>
        {dinero(total)}
      </Text>

      {/* Detalle: en cuántas cuentas está repartido. */}
      <Text style={estilos.detalle}>{detalle}</Text>

      {/* Intereses cobrados este mes (si hay cuentas remuneradas). */}
      {interesesMes > 0 ? (
        // Fila con icono y texto.
        <View style={estilos.aviso}>
          {/* Icono de brillo. */}
          <Icono nombre="sparkles" color={BLANCO} tamano={14} />
          {/* Texto. */}
          <Text style={estilos.textoAviso}>+{dinero(interesesMes)}{' '}{t('de intereses este mes')}</Text>
        </View>
      ) : null}

      {/* Aviso si alguna cuenta está en negativo. */}
      {negativo < 0 ? (
        // Fila con icono de aviso y texto.
        <View style={estilos.aviso}>
          {/* Icono de alerta. */}
          <Icono nombre="alert-circle" color={BLANCO} tamano={14} />
          {/* Texto del aviso. */}
          <Text style={estilos.textoAviso}>{t('Incluye')}{' '}{dinero(negativo)}{' '}{t('de cuentas en negativo')}</Text>
        </View>
      ) : null}

      {/* Pastillas con el dinero por tipo de cuenta (solo si hay cuentas). */}
      {porTipo.length > 0 ? (
        // Contenedor que coloca las pastillas en filas.
        <View style={estilos.pastillas}>
          {/* Una pastilla por tipo de cuenta. */}
          {porTipo.map((grupo) => (
            // Pastilla: arriba el icono y el nombre del tipo; debajo, el importe.
            <View key={grupo.tipo} style={estilos.pastilla}>
              {/* Fila con el icono y el nombre del tipo. */}
              <View style={estilos.filaPastilla}>
                {/* Icono del tipo de cuenta. */}
                <Icono nombre={infoTipoCuenta(grupo.tipo).icono} color={BLANCO_SUAVE} tamano={12} />
                {/* Nombre del tipo. */}
                <Text style={estilos.tipoPastilla}>{infoTipoCuenta(grupo.tipo).etiqueta}</Text>
              </View>
              {/* Importe del tipo, en negrita. */}
              <Text style={estilos.importePastilla} numberOfLines={1}>
                {dinero(grupo.total)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </Pulsable>
  );
}

// Blanco puro para las cifras y los iconos (el degradado es oscuro en los dos modos).
const BLANCO = '#FFFFFF';
// Blanco con transparencia, para textos y fondos secundarios sobre el verde.
const BLANCO_SUAVE = blancoTranslucido(0.78);
// Opacidad del blanco translúcido de las pastillas de cuentas, de la pista y del círculo (sobre el verde).
const BLANCO_FONDO = 0.14;
// Filo de luz de las pastillas (medio píxel arriba, por dentro).
const FILO_PASTILLA = 'inset 0 0.5px 0 rgba(255, 255, 255, 0.25)';

// Capas de contacto de la tarjeta en reposo: canto oscuro abajo y sombra corta.
const CONTACTO_REPOSO = 'inset 0 -1px 0 rgba(0, 0, 0, 0.12), 0 4px 10px rgba(0, 0, 0, 0.08)';
// Sombra de color de la tarjeta en reposo (al 55 %; en oscuro, negra con un toque tenue de color).
const SOMBRA_REPOSO: OpcionesTarjetaDeColor['sombra'] = { y: 24, difuminado: 44, dispersion: -18, alfa: hexAlfa(0.55) };
// Capas de contacto mientras se toca: las mismas, más cortas.
const CONTACTO_PULSADO = 'inset 0 -1px 0 rgba(0, 0, 0, 0.12), 0 2px 6px rgba(0, 0, 0, 0.08)';
// Sombra de color mientras se toca: más corta (la tarjeta se acerca al fondo).
const SOMBRA_PULSADA: OpcionesTarjetaDeColor['sombra'] = { y: 12, difuminado: 24, dispersion: -14, alfa: hexAlfa(0.55) };

// Reduce una medida un 15 % (el bloque es un 15 % más pequeño que al principio).
const r = (medida: number) => Math.round(medida * 0.85 * 10) / 10;

// Estilos del componente (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Tarjeta de pago: degradado de la marca con reflejo, filo de luz, canto de sombra abajo y sombra realista del color de la marca (ver tarjetaDeColor).
  tarjeta: {
    ...tarjetaDeColor(c, {
      color: c.degradadoFin, // Color liso de respaldo.
      colorSombra: c.primario, // La sombra es del color de la marca.
      degradado: `linear-gradient(135deg, ${c.degradadoInicio} 0%, ${c.degradadoFin} 100%)`, // De verde azulado claro (arriba a la izquierda) a verde profundo (abajo a la derecha).
      reflejo: 0.16, // Velo blanco del 40 % de arriba.
      contacto: CONTACTO_REPOSO, // Canto oscuro y sombra de contacto.
      sombra: SOMBRA_REPOSO, // Sombra con el color de la marca.
    }),
    padding: r(espacio.xl), // Relleno interior.
    gap: r(espacio.s), // Separación entre elementos.
  },
  // Pista "Evolución" arriba a la derecha (cápsula blanca translúcida).
  pista: {
    ...capsulaTranslucida(BLANCO_FONDO), // Cápsula blanca translúcida con icono, texto y flecha en fila.
    marginLeft: 'auto', // Empujada a la derecha.
    gap: 4, // Separación.
    paddingVertical: 4, // Relleno vertical.
    paddingHorizontal: r(espacio.m), // Relleno lateral.
  },
  // Texto de la pista.
  textoPista: { color: BLANCO, fontSize: r(tipografia.pequeno), fontWeight: '600' },
  // Fila del icono y la etiqueta.
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: r(espacio.s) },
  // Círculo detrás del icono (blanco translúcido, sin bordes ni halos).
  circuloIcono: circuloTranslucido(r(32), BLANCO_FONDO),
  // Etiqueta "Dinero total".
  etiqueta: { color: BLANCO_SUAVE, fontSize: r(tipografia.normal), fontWeight: '600' },
  // Cifra del total: muy grande, blanca, redondeada, de ancho fijo y con el espaciado cerrado.
  total: { color: BLANCO, fontSize: r(42), fontWeight: '800', marginTop: r(espacio.xs), letterSpacing: -1, fontFamily: fuenteCifras, fontVariant: ['tabular-nums'] },
  // Texto de detalle bajo la cifra.
  detalle: { color: BLANCO_SUAVE, fontSize: r(tipografia.normal) },
  // Fila del aviso de cuentas en negativo.
  aviso: { flexDirection: 'row', alignItems: 'center', gap: r(espacio.xs) },
  // Texto del aviso.
  textoAviso: { color: BLANCO, fontSize: r(tipografia.pequeno) },
  // Contenedor de pastillas: en fila y saltando de línea si no caben.
  pastillas: { flexDirection: 'row', flexWrap: 'wrap', gap: r(espacio.s), marginTop: r(espacio.s) },
  // Cada pastilla: casi media fila (caben dos por fila), blanco translúcido con un filo de luz.
  pastilla: {
    backgroundColor: blancoTranslucido(BLANCO_FONDO), // Blanco translúcido.
    boxShadow: FILO_PASTILLA, // Filo de luz arriba.
    flexBasis: '46%', // Algo menos de la mitad (el resto es la separación).
    flexGrow: 1, // Crece para rellenar la fila.
    borderRadius: radio.m, // Esquinas redondeadas.
    paddingVertical: r(espacio.s), // Relleno arriba y abajo.
    paddingHorizontal: r(espacio.m), // Relleno a los lados.
    gap: r(2), // Separación entre el nombre y el importe.
  },
  // Fila del icono y el nombre del tipo.
  filaPastilla: { flexDirection: 'row', alignItems: 'center', gap: r(espacio.xs) },
  // Nombre del tipo, pequeño y en blanco suave.
  tipoPastilla: { color: BLANCO_SUAVE, fontSize: r(tipografia.pequeno) },
  // Importe del tipo, en blanco, redondeado y de ancho fijo.
  importePastilla: { color: BLANCO, fontSize: r(tipografia.normal), fontWeight: '700', fontFamily: fuenteCifras, fontVariant: ['tabular-nums'] },
}));
