// =============================================================================
// FILA DE UNA TRANSFERENCIA ENTRE CUENTAS
// -----------------------------------------------------------------------------
// Se usa en Movimientos y en la pantalla de una cuenta. No es un gasto ni un
// ingreso, así que el importe va siempre en el color normal del texto:
//   - Sin cuentaId (Movimientos): «Origen → Destino» y el importe sin signo.
//   - Con cuentaId (una cuenta): «fecha · A destino» con «−», o «fecha · Desde
//     origen» con «+».
// Al tocarla se abre para editarla.
// =============================================================================

// Navegación.
import { router } from 'expo-router';

// Fila de lista compartida.
import { FilaLista } from '@/compartido/componentes/Listas';
// Fecha corta.
import { fechaCorta } from '@/compartido/fechas';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Colores del tema.
import { useTema } from '@/compartido/tema';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Formato de dinero.
import { useMoneda } from '@/datos/useMoneda';

// Tipo de las transferencias.
import type { Transferencia } from './tipos';

// Propiedades de la fila.
interface Props {
  transferencia: Transferencia; // Transferencia que se enseña.
  cuentaId?: string; // Cuenta desde la que se mira (solo en la pantalla de una cuenta).
}

// Componente de la fila.
export function FilaTransferencia({ transferencia, cuentaId }: Props) {
  // Colores del modo actual.
  const { colores } = useTema();
  // Cuentas, para saber sus nombres.
  const cuentas = useAlmacen((estado) => estado.cuentas);
  // Función para mostrar importes.
  const dinero = useMoneda();
  // Nombre de un lado de la transferencia.
  const nombre = (id: string | null) => cuentas.find((c) => c.id === id)?.nombre ?? t('Cuenta borrada');
  // ¿Sale de la cuenta que se está mirando?
  const sale = cuentaId !== undefined && transferencia.desdeId === cuentaId;
  // Signo: ninguno en Movimientos; en una cuenta, «−» si sale y «+» si llega.
  const signo = cuentaId === undefined ? '' : sale ? '−' : '+';
  // Subtítulo según desde dónde se mira.
  const subtitulo =
    cuentaId === undefined
      ? `${nombre(transferencia.desdeId)} → ${nombre(transferencia.hastaId)}` // De dónde a dónde.
      : `${fechaCorta(transferencia.fecha)} · ${sale ? t('A {0}', nombre(transferencia.hastaId)) : t('Desde {0}', nombre(transferencia.desdeId))}`; // La otra cuenta.

  // Dibujamos la fila.
  return (
    <FilaLista
      icono="swap-horizontal" // Flechas de ida y vuelta.
      colorIcono={colores.primario} // Color de la marca.
      titulo={transferencia.nota || t('Transferencia')} // La nota o, si no hay, «Transferencia».
      subtitulo={subtitulo} // Las cuentas.
      lineasSubtitulo={cuentaId === undefined ? 1 : 2} // En una cuenta lleva también la fecha: que quepa entero.
      valor={`${signo}${dinero(transferencia.importe)}`} // Importe (sin color de gasto ni ingreso).
      onPress={() => router.push({ pathname: '/transferencia/[id]', params: { id: transferencia.id } })} // Editar.
    />
  );
}
