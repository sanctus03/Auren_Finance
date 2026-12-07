// =============================================================================
// TARJETA "CAPACIDAD DE GASTO"
// -----------------------------------------------------------------------------
// La tarjeta más importante del resumen: cuánto dinero te queda para gastar en
// el día a día este mes, cuánto puedes gastar al día y a qué ritmo vas.
// =============================================================================

// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Componentes compartidos.
import { BarraProgreso } from '@/compartido/componentes/Barras';
import { Icono, type NombreIcono } from '@/compartido/componentes/Icono';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Formato de porcentajes.
import { formatearPorcentaje } from '@/compartido/formato';
// Tema visual.
import { crearEstilos, espacio, radio, tinte, tipografia, useTema, type Colores } from '@/compartido/tema';
// Formato de dinero.
import { useMoneda } from '@/datos/useMoneda';
// Tipos del cálculo.
import type { EstadoMes, ResumenMes } from './capacidad';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Aspecto de cada estado (texto de la etiqueta, color e icono) con los colores del modo actual.
// Se exporta porque la página de Inicio también lo usa.
export function aspectoEstado(estado: EstadoMes, c: Colores): { texto: string; color: string; icono: NombreIcono } {
  // Sin ingresos: gris.
  if (estado === 'sin-ingresos') return { texto: t('Sin datos'), color: c.textoSecundario, icono: 'help-circle' };
  // Bien: verde.
  if (estado === 'bien') return { texto: t('Vas bien'), color: c.ingreso, icono: 'happy-outline' };
  // Justo: naranja.
  if (estado === 'justo') return { texto: t('Vas justo'), color: c.aviso, icono: 'warning-outline' };
  // Excedido: rojo.
  return { texto: t('Te has pasado'), color: c.gasto, icono: 'alert-circle-outline' };
}

// Propiedades de la tarjeta.
interface Props {
  resumen: ResumenMes; // Resultado del cálculo del mes.
  media: number | null; // Gasto variable medio de meses anteriores (o null).
}

// Componente TarjetaCapacidad.
export function TarjetaCapacidad({ resumen, media }: Props) {
  // Función para mostrar importes.
  const dinero = useMoneda();
  // Colores y textos del modo actual.
  const { colores, texto, oscuro } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Aspecto según el estado del mes.
  const aspecto = aspectoEstado(resumen.estado, colores);
  // ¿Queda dinero (o justo cero)?
  const quedaDinero = resumen.disponible >= 0;
  // ¿El mes ya ha terminado?
  const mesPasado = !resumen.esMesActual && resumen.diasRestantes === 0;

  // Dibujamos la tarjeta.
  return (
    // Tarjeta con título y etiqueta de estado a la derecha.
    <Tarjeta
      titulo={t('Capacidad de gasto')}
      icono="wallet-outline"
      derecha={
        // Cápsula teñida del color del estado, con icono y texto.
        <View style={[estilos.etiqueta, tinte(aspecto.color, oscuro)]}>
          <Icono nombre={aspecto.icono} tamano={14} color={aspecto.color} />
          <Text style={[estilos.textoEtiqueta, { color: aspecto.color }]}>{aspecto.texto}</Text>
        </View>
      }
    >
      {/* Texto pequeño encima de la cifra. */}
      <Text style={texto.secundario}>
        {mesPasado ? (quedaDinero ? t('Te sobró del día a día') : t('Te pasaste en')) : quedaDinero ? t('Te queda para gastar') : t('Te has pasado en')}
      </Text>
      {/* Cifra grande: lo disponible (en positivo), coloreada según el estado. */}
      <Text style={[texto.cifra, { color: quedaDinero ? colores.texto : colores.gasto }]}>
        {dinero(Math.abs(resumen.disponible))}
      </Text>
      {/* De cuánto era la capacidad total. */}
      <Text style={texto.secundario}>
        {t('de {0} para gastos del día a día este mes', dinero(resumen.capacidadGastoVariable))}</Text>
      {/* Barra con la parte ya gastada. */}
      <BarraProgreso proporcion={resumen.proporcionConsumida} color={aspecto.color === colores.textoSecundario ? colores.primario : aspecto.color} />
      {/* Fila con lo gastado y el porcentaje. */}
      <View style={estilos.fila}>
        {/* Gastado. */}
        <Text style={texto.secundario}>{t('Gastado:')}{' '}{dinero(resumen.gastosVariables)}</Text>
        {/* Porcentaje consumido. */}
        <Text style={texto.secundario}>{formatearPorcentaje(resumen.proporcionConsumida)}</Text>
      </View>

      {/* Consejo diario: solo si quedan días y dinero. */}
      {resumen.disponiblePorDia !== null && resumen.disponible > 0 ? (
        <Consejo icono="calendar-outline">
          {t('Puedes gastar unos')}{' '}<Text style={estilos.negrita}>{dinero(resumen.disponiblePorDia)}{' '}{t('al día')}</Text> {' '}{t('durante los')}{' '}
          {resumen.diasRestantes}{' '}{t('días que quedan.')}</Consejo>
      ) : null}
      {/* Proyección: solo en el mes actual y si ya hay gasto. */}
      {resumen.proyeccionGastoVariable !== null && resumen.gastosVariables > 0 ? (
        <Consejo icono="speedometer-outline">
          {t('A este ritmo terminarás el mes gastando unos')}{' '}
          <Text style={estilos.negrita}>{dinero(resumen.proyeccionGastoVariable)}</Text>
          {resumen.capacidadGastoVariable > 0
            ? t(' ({0} de tu capacidad).', formatearPorcentaje(resumen.proyeccionGastoVariable / resumen.capacidadGastoVariable))
            : '.'}
        </Consejo>
      ) : null}
      {/* Media de meses anteriores, si existe. */}
      {media !== null ? (
        <Consejo icono="stats-chart-outline">
          {t('En los meses anteriores gastaste de media')}{' '}{dinero(media)}{' '}{t('en el día a día.')}</Consejo>
      ) : null}
      {/* Aviso si los gastos fijos superan la parte de gasto del reparto. */}
      {resumen.fijosSuperanPresupuesto ? (
        <Consejo icono="alert-circle-outline" color={colores.gasto}>
          {t('Tus gastos fijos (')}{dinero(resumen.gastosFijos)}{t(') superan la parte de gasto de tu reparto (')}{dinero(resumen.objetivoGasto)}{t('). Sube el porcentaje de gasto o revisa tus gastos fijos.')}</Consejo>
      ) : null}
    </Tarjeta>
  );
}

// Pequeño componente para cada consejo: icono + texto.
function Consejo({ icono, color, children }: { icono: NombreIcono; color?: string; children: React.ReactNode }) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Devolvemos la fila del consejo.
  return (
    <View style={estilos.consejo}>
      {/* Icono. */}
      <Icono nombre={icono} tamano={18} color={color ?? colores.textoSecundario} />
      {/* Texto del consejo (en el color indicado, si lo hay). */}
      <Text style={[texto.normal, estilos.flexible, color ? { color } : null]}>{children}</Text>
    </View>
  );
}

// Estilos de la tarjeta (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos(() => ({
  // Etiqueta de estado tipo cápsula (el tinte lo pone el componente).
  etiqueta: {
    flexDirection: 'row', // Icono y texto en fila.
    alignItems: 'center', // Centrados.
    gap: espacio.xs, // Separación.
    paddingHorizontal: espacio.s, // Relleno lateral.
    paddingVertical: 3, // Relleno vertical.
    borderRadius: radio.total, // Forma de píldora.
  },
  // Texto de la etiqueta.
  textoEtiqueta: { fontSize: tipografia.pequeno, fontWeight: '700' },
  // Fila con extremos separados.
  fila: { flexDirection: 'row', justifyContent: 'space-between' },
  // Fila de consejo.
  consejo: { flexDirection: 'row', gap: espacio.s, alignItems: 'flex-start' },
  // Elemento que ocupa el espacio sobrante.
  flexible: { flex: 1 },
  // Texto en negrita.
  negrita: { fontWeight: '700' },
}));
