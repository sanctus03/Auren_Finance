// =============================================================================
// TARJETA "IMPUESTOS A PAGAR (IRPF)" (EN LA PANTALLA DE UNA CUENTA)
// -----------------------------------------------------------------------------
// Aparece en las cuentas remuneradas y de inversión que tienen activado
// "Descontar IRPF". Muestra:
//   1. Cuánto se ganaría en 12 meses y cuánto IRPF habría que pagar por ello.
//   2. Lo que queda limpio y el porcentaje real que se paga (tipo medio).
//   3. La tabla de tramos del IRPF del ahorro, resaltando los que se usan.
// =============================================================================

// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Componentes compartidos.
import { FilaDato, Separador } from '@/compartido/componentes/Listas';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Formato de porcentajes.
import { formatearCompacto, porcentajeATexto } from '@/compartido/formato';
// Tema visual.
import { crearEstilos, espacio, radio, relieveInterior, tipografia, useTema } from '@/compartido/tema';
// Datos guardados (para leer la moneda elegida).
import { useAlmacen } from '@/datos/almacen';
// Formato de dinero.
import { useMoneda } from '@/datos/useMoneda';
// Saber si una cuenta es remunerada.
import { esRemunerada } from '@/features/cuentas/intereses';
// Tipo Cuenta.
import type { Cuenta } from '@/features/cuentas/tipos';
// Previsión de la cuenta.
import { previsionDeCuenta } from '@/features/prevision/calculos';
// Cálculo del IRPF por tramos.
import { calcularIrpfAhorro, textoTramo, TRAMOS_IRPF_AHORRO } from './irpf';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Componente TarjetaImpuestos.
export function TarjetaImpuestos({ cuenta }: { cuenta: Cuenta }) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Función para mostrar importes.
  const dinero = useMoneda();
  // Moneda elegida (para escribir los tramos en corto: «6 mil €»).
  const moneda = useAlmacen((estado) => estado.moneda);
  // ¿Es remunerada? (cambia las explicaciones).
  const remunerada = esRemunerada(cuenta);
  // Lo que se ganaría en 12 meses según la previsión.
  const ganancia = previsionDeCuenta(cuenta, 12)[12].rendimiento;
  // IRPF de esa ganancia, tramo a tramo.
  const irpf = calcularIrpfAhorro(ganancia);

  // Dibujamos la tarjeta.
  return (
    <Tarjeta titulo={t('Impuestos a pagar (IRPF)')} icono="receipt-outline">
      {/* Cifra destacada: el IRPF estimado. */}
      <View style={estilos.destacado}>
        {/* Etiqueta. */}
        <Text style={texto.secundario}>{t('IRPF estimado en los próximos 12 meses')}</Text>
        {/* Cifra en rojo. */}
        <Text style={[estilos.cifra, { color: irpf.total > 0 ? colores.gasto : colores.texto }]}>
          {irpf.total > 0 ? '−' : ''}
          {dinero(irpf.total)}
        </Text>
      </View>
      {/* Desglose. */}
      <FilaDato etiqueta={remunerada ? t('Intereses previstos') : t('Ganancia prevista')} valor={`+${dinero(irpf.ganancia)}`} color={colores.ingreso} />
      <FilaDato etiqueta={t('IRPF a pagar')} valor={`−${dinero(irpf.total)}`} color={colores.gasto} />
      <FilaDato etiqueta={t('Tipo medio')} valor={porcentajeATexto(irpf.tipoMedio)} />
      <Separador />
      <FilaDato etiqueta={t('Te quedas limpio')} valor={dinero(irpf.neto)} destacado />

      {/* Tabla de tramos. */}
      <Text style={[texto.normal, estilos.negrita]}>{t('Tramos del IRPF del ahorro')}</Text>
      <View style={estilos.tabla}>
        {TRAMOS_IRPF_AHORRO.map((tramo) => {
          // Cuota de este tramo (si la ganancia llega a él).
          const usado = irpf.tramos.find((t) => t.tramo === tramo);
          // Fila del tramo: resaltada si se usa.
          return (
            <View key={tramo.desde} style={[estilos.filaTramo, usado && estilos.tramoUsado]}>
              {/* Rango del tramo. */}
              <Text style={[texto.secundario, estilos.flexible, usado && estilos.textoUsado]}>{textoTramo(tramo, (importe) => formatearCompacto(importe, moneda))}</Text>
              {/* Porcentaje del tramo. */}
              <Text style={[estilos.tipo, usado && estilos.textoUsado]}>{porcentajeATexto(tramo.tipo)}</Text>
              {/* Impuesto de este tramo (o una raya si no se usa). */}
              <Text style={[estilos.cuota, usado && estilos.textoUsado]}>{usado ? dinero(usado.cuota) : '—'}</Text>
            </View>
          );
        })}
      </View>

      {/* Explicación según el tipo de cuenta. */}
      <Text style={texto.secundario}>
        {remunerada
          ? t('Los bancos suelen retener el 19 % de los intereses al pagarlos. En la declaración de la renta se ajusta con estos tramos, sumando todas tus ganancias del ahorro del año.')
          : t('En una inversión, el IRPF se paga al vender y solo sobre la ganancia. Esta cifra es lo que pagarías si vendieras dentro de 12 meses.')}{' '}
        {t('Es una estimación orientativa con los tramos vigentes desde 2025.')}</Text>
    </Tarjeta>
  );
}

// Estilos de la tarjeta (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Bloque de la cifra destacada.
  destacado: { gap: 2 },
  // Cifra grande.
  cifra: { fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  // Texto en negrita.
  negrita: { fontWeight: '700', marginTop: espacio.xs },
  // Tabla: una lámina de cristal en relieve con las esquinas redondeadas.
  tabla: { ...relieveInterior(c), borderRadius: radio.m, overflow: 'hidden' },
  // Fila de un tramo.
  filaTramo: { flexDirection: 'row', alignItems: 'center', gap: espacio.s, paddingVertical: espacio.s, paddingHorizontal: espacio.m },
  // Fila de un tramo que se usa: fondo suave.
  tramoUsado: { backgroundColor: c.gastoSuave },
  // Elemento que ocupa el espacio sobrante.
  flexible: { flex: 1 },
  // Porcentaje del tramo.
  tipo: { width: 44, textAlign: 'right', fontSize: tipografia.pequeno, color: c.textoSecundario, fontWeight: '700' },
  // Impuesto del tramo.
  cuota: { minWidth: 76, textAlign: 'right', fontSize: tipografia.pequeno, color: c.textoSecundario },
  // Texto de un tramo que se usa.
  textoUsado: { color: c.texto, fontWeight: '700' },
}));
