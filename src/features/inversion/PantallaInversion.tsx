// =============================================================================
// PANTALLA DE INVERSIÓN
// -----------------------------------------------------------------------------
// Dos partes:
//   1. Tus inversiones: el dinero de tus cuentas de tipo "Inversión", lo que
//      esperas ganar al año y la lista de esas cuentas (calculado en el móvil).
//   2. Mercados: IBEX 35 y grandes empresas españolas, índices de todo el mundo,
//      divisas, materias primas y criptomonedas, con los datos de TradingView
//      en un marco aislado (ver mercados.ts y WidgetMercados.web.tsx).
// =============================================================================

// Navegación.
import { router } from 'expo-router';
// Hook para no repetir cálculos.
import { useMemo } from 'react';
// Componentes básicos de React Native.
import { Linking, Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { EstadoVacio, FilaDato, FilaLista, Separador } from '@/compartido/componentes/Listas';
import { Pantalla } from '@/compartido/componentes/Pantalla';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Formato de porcentajes.
import { porcentajeATexto } from '@/compartido/formato';
// Tema visual.
import { crearEstilos, espacio, useTema } from '@/compartido/tema';
// Valoración de las carteras.
import { useResumenCartera } from '@/features/cartera/useResumenCartera';
// Textos comunes de la cartera.
import { importeConSigno, porcentajeConSigno, textoFechasPrecios } from '@/features/cartera/textos';
// Cuentas con el valor de su cartera de inversión.
import { useCuentasValoradas } from '@/datos/useCuentasValoradas';
// Formato de dinero.
import { useMoneda } from '@/datos/useMoneda';
// ¿Se pueden leer PDFs aquí?
import { PUEDE_LEER_PDF } from '@/features/extractos/leerPdf';
// Información de cada tipo de cuenta.
import { infoTipoCuenta } from '@/features/cuentas/tipos';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Resumen de inversiones.
import { resumirInversiones } from './calculos';
// Página de mercados de TradingView.
import { PAGINA_MERCADOS } from './mercados';
// Widget de mercados (web o nativo).
import { WidgetMercados } from './WidgetMercados';

// Componente de la pantalla (ruta /inversion).
export default function PantallaInversion() {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Función para mostrar importes.
  const dinero = useMoneda();
  // Cuentas del usuario.
  const cuentas = useCuentasValoradas(); // Cuentas (con el valor de su cartera).
  // Resumen de las inversiones (solo se recalcula si cambian las cuentas).
  const resumen = useMemo(() => resumirInversiones(cuentas), [cuentas]);

  // Las carteras de las cuentas que se enseñan aquí, juntas.
  const { ultimoDia, fechasPrecios } = useResumenCartera(resumen.cuentas.map((c) => c.id));
  // Fechas de los precios usados, en palabras.
  const fechas = textoFechasPrecios(fechasPrecios);
  // Primera cuenta de inversión (para los accesos rápidos).
  const primera = resumen.cuentas.find((c) => c.tipo === 'inversion');

  // Dibujamos la pantalla.
  return (
    <Pantalla>
      {/* ---------- 1. Tus inversiones ---------- */}
      <Tarjeta titulo={t('Tus inversiones')} icono="trending-up-outline">
        {resumen.cuentas.length === 0 ? (
          // Sin cuentas de inversión: explicación y botón.
          <EstadoVacio
            icono="trending-up-outline"
            titulo={t('Aún no tienes inversiones')}
            mensaje={t('Añade una cuenta de tipo «Inversión» (bróker, fondos, plan de pensiones...) para ver aquí cuánto tienes invertido y lo que esperas ganar.')}
          >
            {/* Crear una cuenta nueva. */}
            <Boton titulo={t('Añadir cuenta')} icono="add" onPress={() => router.push({ pathname: '/editar-cuenta/[id]', params: { id: 'nueva' } })} />
          </EstadoVacio>
        ) : (
          <>
            {/* Total invertido en grande. */}
            <View style={estilos.total}>
              {/* Etiqueta. */}
              <Text style={texto.secundario}>{t('Total invertido')}</Text>
              {/* Importe. */}
              <Text style={estilos.cifra}>{dinero(resumen.total)}</Text>
              {/* Cambio del último día publicado, con signo además del color. */}
              {ultimoDia ? (
                // Verde o rojo, además del signo.
                <Text style={[texto.normal, { color: ultimoDia.importe < 0 ? colores.gasto : colores.ingreso }]}>
                  {/* «Último día: +12,30 € (+0,21 %)». */}
                  {t('Último día: {0} ({1})', importeConSigno(ultimoDia.importe, dinero), porcentajeConSigno(ultimoDia.porcentaje))}
                </Text>
              ) : null}
              {/* De qué día son los precios. */}
              {fechas ? <Text style={texto.secundario}>{fechas}</Text> : null}
            </View>
            {/* Datos del resumen. */}
            <FilaDato etiqueta={t('Ganancia esperada en un año')} valor={dinero(resumen.gananciaAnual)} />
            {resumen.rentabilidadMedia !== null ? (
              <FilaDato etiqueta={t('Rentabilidad media esperada')} valor={porcentajeATexto(resumen.rentabilidadMedia)} />
            ) : null}
            {resumen.aportacionMensual > 0 ? <FilaDato etiqueta={t('Aportas cada mes')} valor={dinero(resumen.aportacionMensual)} /> : null}
            {/* Separación. */}
            <Separador />
            {/* Lista de cuentas de inversión. */}
            {resumen.cuentas.map((c) => (
              <FilaLista
                key={c.id} // Clave única.
                icono={infoTipoCuenta(c.tipo).icono} // Icono del tipo.
                colorIcono={c.color} // Color de la cuenta.
                titulo={c.nombre} // Nombre.
                subtitulo={typeof c.rentabilidadEsperada === 'number' ? t('{0} % al año (esperado)', c.rentabilidadEsperada) : c.banco} // Rentabilidad o banco.
                valor={dinero(c.saldo)} // Saldo.
                colorValor={c.saldo < 0 ? colores.gasto : undefined} // Rojo si es negativo.
                onPress={() => router.push({ pathname: '/cuenta/[id]', params: { id: c.id } })} // Abrir la cuenta.
              />
            ))}
            {/* Aclaración. */}
            {/* Accesos a la cartera (si hay una cuenta de tipo inversión). */}
            {primera ? (
              <>
                {/* Importar (solo en la web). */}
                {PUEDE_LEER_PDF ? <Boton titulo={t('Importar cartera')} icono="document-attach-outline" variante="secundario" onPress={() => router.push('/importar-cartera')} /> : null}
                <Boton // Añadir a mano en la primera cuenta.
                  titulo={t('Añadir inversión')} // Texto.
                  icono="add" // Icono.
                  variante="secundario" // Estilo.
                  onPress={() => router.push({ pathname: '/posicion/[id]', params: { id: 'nueva', cuenta: primera.id } })} // Abre el formulario.
                />
              </>
            ) : null}
            {/* Aclaración de los cálculos. */}
            <Text style={texto.secundario}>{t('La ganancia esperada se calcula con la rentabilidad que pusiste en cada cuenta: es una estimación. El valor de las cuentas con cartera se actualiza solo con el precio de mercado; el de las demás lo actualizas tú.')}</Text>
          </>
        )}
      </Tarjeta>

      {/* ---------- 2. Mercados ---------- */}
      <Tarjeta titulo={t('Mercados')} icono="globe-outline">
        {/* Qué se ve. */}
        <Text style={texto.secundario}>{t('España, grandes índices del mundo, divisas, materias primas y criptomonedas. Toca una pestaña o un valor para ver su gráfico.')}</Text>
        {/* El widget (en la web, un marco aislado de TradingView). */}
        <WidgetMercados />
        {/* De dónde salen los datos y su retraso. */}
        <Text style={texto.secundario}>
          {/* Fuente, retraso y privacidad. */}
          {t('Datos de TradingView. Divisas y criptomonedas van en tiempo real; algunas bolsas, como la de Madrid, llegan con unos 15 minutos de retraso. Tus datos de la app nunca se envían a TradingView. Para los precios de tu cartera solo se consulta el ISIN o símbolo de cada valor, sin importes.')}
        </Text>
        {/* Por si el widget no carga. */}
        <Boton titulo={t('Abrir en TradingView')} icono="open-outline" variante="texto" compacto onPress={() => Linking.openURL(PAGINA_MERCADOS)} />
      </Tarjeta>
    </Pantalla>
  );
}

// Estilos de la pantalla.
const useEstilos = crearEstilos((c) => ({
  // Bloque del total.
  total: { gap: espacio.xs },
  // Cifra grande del total.
  cifra: { fontSize: 30, fontWeight: '800', color: c.texto, letterSpacing: -0.5 },
}));
