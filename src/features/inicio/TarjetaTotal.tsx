// =============================================================================
// TARJETA DEL DINERO TOTAL (CABECERA DE INICIO)
// -----------------------------------------------------------------------------
// Bloque de "cristal de color" que abre la página de Inicio: una lámina gruesa
// con el degradado de la marca, un reflejo de luz arriba a la izquierda, dos
// esferas de cristal flotando en la esquina, su canto verde oscuro asomando
// por debajo (1.6.6) y una sombra del mismo color que la despega del fondo. Al tocarlo se inclina en 3D hacia el dedo (con un brillo
// en ese punto) y vuelve a su sitio al soltar. Todas sus medidas (letra,
// rellenos, iconos y adornos) son un 15 % más pequeñas que las originales, para
// que ocupe menos y se vean antes las cuentas. Muestra:
//   - El dinero total sumando todas las cuentas.
//   - En cuántas cuentas está repartido (y si alguna está en negativo).
//   - Los intereses ganados este mes por las cuentas remuneradas.
//   - Unos recuadros ("pastillas") con el dinero por tipo de cuenta (corriente, ahorro...).
// Se puede tocar: abre (o cierra) debajo la evolución prevista del dinero total
// con la previsión de las cuentas remuneradas y de inversión.
// =============================================================================

// Componentes básicos de React Native.
import { Platform, Pressable, Text, View, type ViewStyle } from 'react-native';

// Componente de icono.
import { Icono } from '@/compartido/componentes/Icono';
// Tema visual.
import { bloqueColor, crearEstilos, espacio, PASTILLA_SOBRE_COLOR, radio, RAYA_BLOQUE, REFLEJO_LENTE, tipografia } from '@/compartido/tema';
// Inclinación 3D al tocar.
import { useInclinacion3D } from '@/compartido/efectos/useInclinacion3D';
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
// Destello de cristal al aparecer y rebote de gelatina al soltar.
import { Destello } from '@/compartido/efectos/Destello';
import { transicionGelatina } from '@/compartido/efectos/gelatina';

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
  // Inclinación 3D al tocar (referencia, manejadores, giro y brillo).
  const { ref, alPulsar, alSoltar, transformacion, brillo } = useInclinacion3D();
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
    <Pressable
      ref={ref} // Para medir dónde está (inclinación hacia el dedo).
      onPress={onPress} // Abre o cierra la evolución.
      onPressIn={alPulsar} // Se inclina hacia el dedo.
      onPressOut={alSoltar} // Vuelve a su sitio.
      disabled={cuentas.length === 0} // Sin cuentas no hay evolución que ver.
      accessibilityRole="button" // Es un botón.
      accessibilityLabel={t('Dinero total: {0}. {1} su evolución', dinero(total), abierta ? t('Ocultar') : t('Ver'))} // Texto leído.
      aria-expanded={abierta} // ¿Abierta?
      style={[estilos.tarjeta, { transform: transformacion }]} // Estilo e inclinación.
    >
      {/* Esferas de cristal flotando en la esquina (solo adorno). */}
      <View style={[estilos.burbuja, estilos.burbujaGrande]} pointerEvents="none" />
      <View style={[estilos.burbuja, estilos.burbujaPequena]} pointerEvents="none" />
      {/* Brillo en el punto que tocas (solo mientras tocas). */}
      <View
        pointerEvents="none" // No recibe toques.
        style={[
          estilos.brillo, // Ocupa toda la tarjeta.
          // Degradado redondo blanco centrado en el dedo.
          { opacity: brillo ? 1 : 0, backgroundImage: `radial-gradient(60% 80% at ${brillo?.x ?? 50}% ${brillo?.y ?? 50}%, rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0) 70%)` } as ViewStyle,
        ]}
      />

      {/* Fila superior: icono de cartera y etiqueta. */}
      <View style={estilos.cabecera}>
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
      {/* Destello de cristal que lo cruza una vez al aparecer. */}
      <Destello esquinas={radio.l + 4} />
    </Pressable>
  );
}

// Blanco puro para las cifras y los iconos (el degradado es oscuro en los dos modos).
const BLANCO = '#FFFFFF';
// Blanco con transparencia, para textos y fondos secundarios sobre el verde.
const BLANCO_SUAVE = 'rgba(255, 255, 255, 0.78)';
// Blanco muy transparente, para los fondos de las pastillas y los adornos.
const BLANCO_FONDO = 'rgba(255, 255, 255, 0.16)';

// Reduce una medida un 15 % (el bloque es un 15 % más pequeño que al principio).
const r = (medida: number) => Math.round(medida * 0.85 * 10) / 10;

// Estilos del componente (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Tarjeta con esquinas redondeadas; overflow oculta los adornos que se salen.
  tarjeta: {
    backgroundColor: c.degradadoFin, // Color de respaldo.
    ...bloqueColor(c.degradadoFin), // Bloque grueso: canto verde oscuro en dos tonos, abombado y sombra de color.
    // Raya de luz a la derecha, reflejo de luz arriba a la izquierda, sombra suave abajo y el degradado de la marca (de arriba a la izquierda a abajo a la derecha).
    backgroundImage: `${RAYA_BLOQUE}, radial-gradient(120% 95% at 0% 0%, rgba(255, 255, 255, 0.26) 0%, rgba(255, 255, 255, 0) 46%), linear-gradient(180deg, rgba(255, 255, 255, 0) 55%, rgba(0, 0, 0, 0.12) 100%), linear-gradient(135deg, ${c.degradadoInicio} 0%, ${c.degradadoFin} 100%)`,
    borderRadius: radio.l + 4, // Esquinas algo más redondeadas que una tarjeta normal.
    padding: r(espacio.xl), // Relleno interior.
    gap: r(espacio.s), // Separación entre elementos.
    overflow: 'hidden', // Recorta las esferas decorativas.
    // En la web, la inclinación se suaviza con una transición (la hace el navegador).
    ...transicionGelatina(480),
  },
  // Brillo que sigue al dedo (ocupa toda la tarjeta).
  brillo: {
    position: 'absolute', // Encima del fondo.
    top: 0, // Arriba.
    left: 0, // Izquierda.
    right: 0, // Derecha.
    bottom: 0, // Abajo.
    ...(Platform.OS === 'web' ? ({ transitionProperty: 'opacity', transitionDuration: '200ms' } as ViewStyle) : null), // Fundido.
  },
  // Pista "Evolución" arriba a la derecha (pastilla blanca transparente).
  pista: {
    marginLeft: 'auto', // Empujada a la derecha.
    flexDirection: 'row', // Icono, texto y flecha en fila.
    alignItems: 'center', // Centrados.
    gap: 4, // Separación.
    ...PASTILLA_SOBRE_COLOR, // Cristal blanco en relieve.
    borderRadius: radio.total, // Forma de píldora.
    paddingVertical: 4, // Relleno vertical.
    paddingHorizontal: r(espacio.m), // Relleno lateral.
  },
  // Texto de la pista.
  textoPista: { color: BLANCO, fontSize: r(tipografia.pequeno), fontWeight: '700' },
  // Base de las esferas: redondas, de cristal (reflejo arriba a la izquierda, canto claro) y colocadas a mano.
  burbuja: {
    position: 'absolute', // Colocadas a mano.
    borderRadius: radio.total, // Redondas.
    backgroundColor: 'rgba(255, 255, 255, 0.08)', // Cristal muy tenue.
    backgroundImage: 'radial-gradient(70% 70% at 30% 25%, rgba(255, 255, 255, 0.35) 0%, rgba(255, 255, 255, 0) 60%)', // Reflejo de esfera.
    borderWidth: 1, // Canto...
    borderColor: 'rgba(255, 255, 255, 0.18)', // ...claro.
  },
  // Círculo grande arriba a la derecha.
  burbujaGrande: { width: r(180), height: r(180), top: r(-70), right: r(-50) },
  // Círculo pequeño a su izquierda, sin tapar la cifra.
  burbujaPequena: { width: r(70), height: r(70), top: r(-25), right: r(110), opacity: 0.6 },
  // Fila del icono y la etiqueta.
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: r(espacio.s) },
  // Círculo detrás del icono.
  circuloIcono: {
    width: r(32), // Ancho.
    height: r(32), // Alto.
    borderRadius: radio.total, // Redondo.
    backgroundColor: BLANCO_FONDO, // Blanco transparente.
    backgroundImage: REFLEJO_LENTE, // Reflejo de canica (lente de cristal).
    boxShadow: 'inset 0 1px 0.5px 0 rgba(255, 255, 255, 0.45), inset 0 0 8px 0 rgba(255, 255, 255, 0.12), inset 0 -3px 5px -3px rgba(0, 0, 0, 0.2), 0 2px 4px -1px rgba(0, 0, 0, 0.18)', // Burbuja: brillo, halo, curva de abajo y sombra suave.
    alignItems: 'center', // Icono centrado en horizontal.
    justifyContent: 'center', // Y en vertical.
  },
  // Etiqueta "Dinero total".
  etiqueta: { color: BLANCO_SUAVE, fontSize: r(tipografia.normal), fontWeight: '600' },
  // Cifra del total: muy grande, blanca y en negrita.
  total: { color: BLANCO, fontSize: r(40), fontWeight: '800', marginTop: r(espacio.xs), letterSpacing: r(-0.8) },
  // Texto de detalle bajo la cifra.
  detalle: { color: BLANCO_SUAVE, fontSize: r(tipografia.normal) },
  // Fila del aviso de cuentas en negativo.
  aviso: { flexDirection: 'row', alignItems: 'center', gap: r(espacio.xs) },
  // Texto del aviso.
  textoAviso: { color: BLANCO, fontSize: r(tipografia.pequeno) },
  // Contenedor de pastillas: en fila y saltando de línea si no caben.
  pastillas: { flexDirection: 'row', flexWrap: 'wrap', gap: r(espacio.s), marginTop: r(espacio.s) },
  // Cada pastilla: casi media fila (caben dos por fila), una lámina de cristal blanco en relieve.
  pastilla: {
    ...PASTILLA_SOBRE_COLOR, // Cristal blanco con brillo arriba, canto y sombra.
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
  // Importe del tipo, en blanco y negrita.
  importePastilla: { color: BLANCO, fontSize: r(tipografia.normal), fontWeight: '700' },
}));
