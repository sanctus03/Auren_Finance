// =============================================================================
// CAMPOS DE RENDIMIENTO DEL FORMULARIO DE CUENTA
// -----------------------------------------------------------------------------
// Parte del formulario de cuenta que cambia según el tipo de cuenta:
//   - Corriente, ahorro u otra: interruptor "Cuenta remunerada", su TAE y cada
//     cuánto paga el banco los intereses (cada día como Revolut, cada mes, cada
//     3 o 6 meses o una vez al año). La app los suma al saldo ese día.
//   - Inversión: rentabilidad anual esperada, solo para calcular la previsión.
//   - En ambos casos, una aportación mensual opcional para la previsión y el
//     interruptor "Descontar IRPF" para que la previsión muestre lo que queda
//     después de pagar el impuesto sobre lo ganado.
//   - Efectivo: no muestra nada (el dinero en mano no da intereses).
// =============================================================================

// Componente de texto de React Native.
import { Text } from 'react-native';

// Componentes compartidos.
import { CampoTexto } from '@/compartido/componentes/CampoTexto';
import { Interruptor } from '@/compartido/componentes/Interruptor';
import { SelectorOpciones } from '@/compartido/componentes/SelectorOpciones';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Formato de importes.
import { parsearImporte } from '@/compartido/formato';
// Tema visual.
import { crearEstilos, espacio, useTema } from '@/compartido/tema';
// Datos de la app (moneda elegida).
import { useAlmacen } from '@/datos/almacen';
// Formato de dinero.
import { useMoneda } from '@/datos/useMoneda';
// Estimación de intereses mensuales.
import { interesesMensualesEstimados } from './intereses';
// ¿Este tipo de cuenta puede ser remunerada? (regla del formulario).
import { admiteTae } from './formulario';
// Tipo de cuenta.
import { FRECUENCIAS_INTERESES, type FrecuenciaIntereses, type TipoCuenta } from './tipos';
// Campo para importes (se tapa en modo privado mientras no se escribe en él).
import { CampoImporte } from '@/features/privacidad/CampoImporte';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Propiedades: los valores de los campos (como texto) y las funciones para cambiarlos.
interface Props {
  tipo: TipoCuenta; // Tipo de cuenta elegido en el formulario.
  saldo: number; // Saldo escrito en el formulario (para la estimación de intereses).
  remunerada: boolean; // ¿Está activado "Cuenta remunerada"?
  onRemunerada: (valor: boolean) => void; // Cambia el interruptor.
  tae: string; // TAE escrita.
  onTae: (texto: string) => void; // Cambia la TAE.
  frecuencia: FrecuenciaIntereses; // Cada cuánto se abonan los intereses.
  onFrecuencia: (frecuencia: FrecuenciaIntereses) => void; // Cambia la frecuencia.
  errorTae: string | null; // Error de la TAE (si lo hay).
  rentabilidad: string; // Rentabilidad esperada escrita.
  onRentabilidad: (texto: string) => void; // Cambia la rentabilidad.
  errorRentabilidad: string | null; // Error de la rentabilidad (si lo hay).
  aportacion: string; // Aportación mensual escrita.
  onAportacion: (texto: string) => void; // Cambia la aportación.
  errorAportacion: string | null; // Error de la aportación (si lo hay).
  irpf: boolean; // ¿Se descuenta el IRPF en la previsión?
  onIrpf: (valor: boolean) => void; // Cambia el interruptor del IRPF.
}

// Componente CamposRendimiento.
export function CamposRendimiento(props: Props) {
  // Textos del modo actual.
  const { texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Función para mostrar importes.
  const dinero = useMoneda();
  // Campo de aportación mensual, común a las dos secciones.
  const campoAportacion = (
    <CampoImporte
      etiqueta={t('Aportación mensual (opcional)')}
      valor={props.aportacion}
      onCambiar={props.onAportacion}
      placeholder="0,00"
      error={props.errorAportacion}
      ayuda={t('Dinero que añades a esta cuenta cada mes. Solo se usa para la previsión.')}
    />
  );
  // Interruptor del IRPF, común a las dos secciones.
  const interruptorIrpf = (
    <Interruptor
      titulo={t('Descontar IRPF')}
      descripcion={t('La previsión restará el impuesto que pagarías por lo ganado (19 % hasta 6.000 €, luego por tramos).')}
      valor={props.irpf}
      onCambiar={props.onIrpf}
    />
  );

  // Cuentas de inversión: rentabilidad esperada y aportación.
  if (props.tipo === 'inversion') {
    // Dibujamos la sección de inversión.
    return (
      <Tarjeta titulo={t('Previsión de la inversión')}>
        {/* Explicación. */}
        <Text style={texto.secundario}>
          {t('Con estos datos verás cuánto podría valer esta inversión dentro de 3, 6 y 12 meses. No cambian el saldo: el valor real lo actualizas tú cuando quieras.')}</Text>
        {/* Rentabilidad anual esperada. */}
        <CampoTexto
          etiqueta={t('Rentabilidad anual esperada')}
          valor={props.rentabilidad}
          onCambiar={props.onRentabilidad}
          placeholder="5"
          teclado="decimal-pad"
          sufijo="%"
          error={props.errorRentabilidad}
          ayuda={t('Lo que esperas que crezca al año de media. No está garantizada: es solo para la previsión.')}
        />
        {/* Aportación mensual. */}
        {campoAportacion}
        {/* IRPF. */}
        {interruptorIrpf}
      </Tarjeta>
    );
  }

  // El efectivo no tiene sección de rendimiento.
  if (!admiteTae(props.tipo)) return null;

  // TAE escrita convertida en número (null si no es válida).
  const taeNumero = parsearImporte(props.tae);
  // Intereses estimados al mes con el saldo actual (solo si la TAE es válida).
  const alMes = taeNumero && taeNumero > 0 ? interesesMensualesEstimados(props.saldo, taeNumero) : 0;

  // Cuentas corriente, de ahorro u otras: cuenta remunerada.
  return (
    <Tarjeta titulo={t('Cuenta remunerada')}>
      {/* Interruptor sí/no con su explicación. */}
      <Interruptor
        titulo={t('Esta cuenta da intereses')}
        descripcion={t('Los intereses se suman al saldo solos, el día en que los paga tu banco.')}
        valor={props.remunerada}
        onCambiar={props.onRemunerada}
      />
      {/* Si está activado, pedimos la TAE y la aportación. */}
      {props.remunerada ? (
        <>
          {/* TAE. */}
          <CampoTexto
            etiqueta="TAE"
            valor={props.tae}
            onCambiar={props.onTae}
            placeholder="2,27"
            teclado="decimal-pad"
            sufijo="%"
            error={props.errorTae}
            ayuda={t('La Tasa Anual Equivalente que indica tu banco.')}
          />
          {/* Cada cuánto paga el banco los intereses. */}
          <SelectorOpciones<FrecuenciaIntereses>
            etiqueta={t('¿Cada cuánto te paga los intereses el banco?')}
            opciones={FRECUENCIAS_INTERESES.map((f) => ({ valor: f.valor, etiqueta: f.etiqueta }))}
            valor={props.frecuencia}
            onCambiar={props.onFrecuencia}
          />
          {/* Explicación de la frecuencia elegida. */}
          <Text style={texto.secundario}>
            {props.frecuencia === 'diaria'
              ? t('Cada día se suman al saldo los intereses del día anterior (como Revolut o Trade Republic).')
              : props.frecuencia === 'mensual'
                ? t('Los intereses se van acumulando y se suman al saldo el último día de cada mes.')
                : props.frecuencia === 'trimestral'
                  ? t('Se suman al saldo el último día de marzo, junio, septiembre y diciembre.')
                  : props.frecuencia === 'semestral'
                    ? t('Se suman al saldo el último día de junio y de diciembre.')
                    : t('Se suman al saldo el 31 de diciembre.')}
          </Text>
          {/* Estimación de lo que se gana con el saldo actual. */}
          {alMes > 0 ? (
            <Text style={[texto.normal, estilos.estimacion]}>
              {t('Con este saldo ganarás unos')}{' '}{dinero(alMes)}{' '}{t('al mes (')}{dinero(props.saldo * ((taeNumero as number) / 100))}{' '}{t('al año).')}</Text>
          ) : null}
          {/* Aportación mensual. */}
          {campoAportacion}
          {/* IRPF. */}
          {interruptorIrpf}
        </>
      ) : null}
    </Tarjeta>
  );
}

// Estilos del componente (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Texto de la estimación en verde.
  estimacion: { color: c.ingreso, paddingVertical: espacio.xs },
}));
