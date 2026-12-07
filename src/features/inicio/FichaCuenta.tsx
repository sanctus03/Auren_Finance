// =============================================================================
// FICHAS DE CUENTA
// -----------------------------------------------------------------------------
//   - FichaCuenta: un recuadro por cuenta con su icono, nombre, banco, saldo y
//     una barra con la parte del dinero total que tiene. Al tocarla se edita.
//   - FichaNuevaCuenta: recuadro con borde discontinuo para añadir una cuenta.
// Se colocan en una fila que se desliza de lado en la página de Inicio, así
// que todas tienen el mismo ancho (ANCHO_FICHA).
// =============================================================================

// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Componentes compartidos.
import { BarraProgreso } from '@/compartido/componentes/Barras';
import { Icono } from '@/compartido/componentes/Icono';
// Formato de porcentajes e importes.
import { formatearPorcentaje, importeATexto } from '@/compartido/formato';
// Tema visual.
import { crearEstilos, esPaletaOscura, espacio, fuenteCifras, material, radio, tinte, tipografia, useTema } from '@/compartido/tema';
// Formato de dinero con la moneda elegida.
import { useMoneda } from '@/datos/useMoneda';
// Saber si una cuenta da intereses.
import { esRemunerada } from '@/features/cuentas/intereses';
// Información de cada tipo de cuenta (icono y nombre).
import { infoTipoCuenta } from '@/features/cuentas/tipos';
// Tipo de cada trozo del reparto.
import type { PorcionCuenta } from './calculos';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from '@/compartido/componentes/Pulsable';
// Azulejo de color con un icono.
import { GemaIcono } from '@/compartido/componentes/GemaIcono';

// Ancho de cada ficha en píxeles (la fila deslizable lo usa para "encajar" las fichas).
export const ANCHO_FICHA = 176;

// -----------------------------------------------------------------------------
// FichaCuenta
// -----------------------------------------------------------------------------
// Propiedades de la ficha.
interface PropsFicha {
  porcion: PorcionCuenta; // La cuenta y su parte del total.
  onPress: () => void; // Acción al tocarla (abrir su formulario).
}

// Recuadro con la información de una cuenta.
export function FichaCuenta({ porcion, onPress }: PropsFicha) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Separamos la cuenta y su proporción.
  const { cuenta, proporcion } = porcion;
  // Función para mostrar importes.
  const dinero = useMoneda();
  // Información del tipo de cuenta (icono y nombre).
  const tipo = infoTipoCuenta(cuenta.tipo);
  // Subtítulo: tipo y banco (si lo hay) separados por un punto.
  const subtitulo = [tipo.etiqueta, cuenta.banco].filter(Boolean).join(' · ');
  // Etiqueta de rendimiento: la TAE en cuentas remuneradas o la rentabilidad esperada en las de inversión.
  const rendimiento = esRemunerada(cuenta)
    ? t('TAE {0} %', importeATexto(cuenta.tae as number)) // Cuenta remunerada.
    : cuenta.tipo === 'inversion' && cuenta.rentabilidadEsperada
      ? t('{0} % al año', importeATexto(cuenta.rentabilidadEsperada)) // Inversión con rentabilidad esperada.
      : null; // Sin etiqueta.

  // Dibujamos la ficha.
  return (
    // Recuadro pulsable.
    <Pulsable
      sombraPulsada // Sombra más corta mientras se pulsa.
      onPress={onPress} // Abrir el formulario.
      accessibilityRole="button" // Es un botón.
      accessibilityLabel={`${cuenta.nombre}: ${dinero(cuenta.saldo)}`} // Lo que leen los lectores de pantalla.
      style={estilos.ficha} // Estilo, hundido y sombra corta al pulsar.
    >
      {/* Fila superior: icono a la izquierda y porcentaje a la derecha. */}
      <View style={estilos.filaSuperior}>
        {/* Azulejo con el icono del tipo, en el color de la cuenta. */}
        <GemaIcono icono={tipo.icono} color={cuenta.color} tamano={40} tamanoIcono={20} />
        {/* Porcentaje del dinero total. */}
        <Text style={[texto.secundario, estilos.porcentaje]}>{formatearPorcentaje(proporcion)}</Text>
      </View>
      {/* Nombre de la cuenta (una línea, con "..." si es largo). */}
      <Text style={estilos.nombre} numberOfLines={1}>
        {cuenta.nombre}
      </Text>
      {/* Tipo y banco. */}
      <Text style={[texto.secundario, estilos.subtitulo]} numberOfLines={1}>
        {subtitulo}
      </Text>
      {/* Saldo grande; en rojo si es negativo. */}
      <Text style={[estilos.saldo, cuenta.saldo < 0 && { color: colores.gasto }]} numberOfLines={1} adjustsFontSizeToFit>
        {dinero(cuenta.saldo)}
      </Text>
      {/* Etiqueta de rendimiento (si la hay); si no, un hueco del mismo alto para que las fichas igualen. */}
      {rendimiento ? (
        // Pastilla verde con icono.
        <View style={estilos.etiquetaRendimiento}>
          {/* Icono de crecimiento. */}
          <Icono nombre="trending-up" color={colores.ingreso} tamano={12} />
          {/* Texto. */}
          <Text style={estilos.textoRendimiento} numberOfLines={1}>
            {rendimiento}
            {cuenta.irpf ? t(' · IRPF') : ''}
          </Text>
        </View>
      ) : (
        <View style={estilos.huecoRendimiento} />
      )}
      {/* Barra con la parte del total, en el color de la cuenta. */}
      <BarraProgreso proporcion={proporcion} color={cuenta.color} alto={6} />
    </Pulsable>
  );
}

// -----------------------------------------------------------------------------
// FichaNuevaCuenta
// -----------------------------------------------------------------------------
// Recuadro para añadir una cuenta nueva.
export function FichaNuevaCuenta({ onPress }: { onPress: () => void }) {
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Dibujamos la ficha.
  return (
    // Recuadro pulsable con borde discontinuo.
    <Pulsable
      onPress={onPress} // Abrir el formulario de cuenta nueva.
      accessibilityRole="button" // Es un botón.
      accessibilityLabel={t('Añadir cuenta')} // Lo que leen los lectores de pantalla.
      style={[estilos.ficha, estilos.nueva]} // Estilo y efecto de pulsar.
    >
      {/* Azulejo de la marca con un "+". */}
      <GemaIcono icono="add" tamano={40} tamanoIcono={24} />
      {/* Texto. */}
      <Text style={[estilos.nombre, estilos.textoNueva, { color: colores.primario }]}>{t('Añadir cuenta')}</Text>
    </Pulsable>
  );
}

// Estilos de las fichas (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Recuadro base con ancho fijo (todas iguales en la fila deslizable).
  ficha: {
    width: ANCHO_FICHA, // Ancho fijo.
    ...material(c, 1), // Material: relleno casi opaco y sombras reales.
    borderRadius: radio.l, // Esquinas redondeadas.
    padding: espacio.l, // Relleno interior.
    gap: espacio.xs, // Separación entre elementos.
    overflow: 'hidden', // Recorta el contenido con las esquinas redondeadas.
  },
  // Fila del icono y el porcentaje.
  filaSuperior: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: espacio.xs },
  // Porcentaje del total, en negrita suave.
  porcentaje: { fontWeight: '600' },
  // Nombre de la cuenta en seminegrita.
  nombre: { fontSize: tipografia.normal, fontWeight: '600', color: c.texto },
  // Subtítulo (tipo y banco), algo más pequeño.
  subtitulo: { fontSize: tipografia.pequeno },
  // Saldo grande: redondeado, de ancho fijo y con el espaciado algo cerrado.
  saldo: { fontSize: 22, fontWeight: '700', color: c.texto, marginTop: espacio.s, letterSpacing: -0.4, fontFamily: fuenteCifras, fontVariant: ['tabular-nums'] },
  // Pastilla de rendimiento: cápsula verde teñida, ajustada a su contenido.
  etiquetaRendimiento: {
    flexDirection: 'row', // Icono y texto en fila.
    alignItems: 'center', // Centrados.
    alignSelf: 'flex-start', // Solo ocupa lo que necesita.
    gap: 4, // Separación.
    ...tinte(c.ingreso, esPaletaOscura(c)), // Verde teñido.
    borderRadius: radio.total, // Forma de cápsula.
    paddingVertical: 2, // Relleno vertical.
    paddingHorizontal: espacio.s, // Relleno horizontal.
    marginBottom: espacio.xs, // Separación con la barra.
    maxWidth: '100%', // Nunca más ancha que la ficha.
  },
  // Hueco del mismo alto que la pastilla (para cuentas sin rendimiento).
  huecoRendimiento: { height: 20, marginBottom: espacio.xs },
  // Texto de la pastilla de rendimiento.
  textoRendimiento: { color: c.ingreso, fontSize: 12, fontWeight: '600', flexShrink: 1 },
  // Ficha de "añadir": relleno gris suave con borde discontinuo de la marca y el contenido centrado.
  nueva: {
    backgroundColor: c.relleno, // Gris translúcido.
    boxShadow: 'none', // Sin sombras: es un hueco para rellenar.
    width: 132, // Más estrecha que una ficha normal.
    borderWidth: 1.5, // Borde fino.
    borderStyle: 'dashed', // Borde discontinuo.
    borderColor: c.primario, // Color principal.
    alignItems: 'center', // Centrado en horizontal.
    justifyContent: 'center', // Y en vertical.
    gap: espacio.s, // Separación entre icono y texto.
  },
  // Texto "Añadir cuenta" centrado.
  textoNueva: { textAlign: 'center' },
}));
