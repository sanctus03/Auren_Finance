// =============================================================================
// FORMULARIO DE TRANSFERENCIA ENTRE CUENTAS
// -----------------------------------------------------------------------------
// Mueve dinero de una cuenta propia a otra: se resta de una y se suma a la otra.
// No es un gasto ni un ingreso.
//   - Ruta /transferencia/nueva           → transferencia nueva.
//   - Ruta /transferencia/nueva?desde=<id> → proponiendo esa cuenta de origen.
//   - Ruta /transferencia/<id>            → editar esa transferencia.
// Antes de guardar se enseña cómo quedarán los saldos.
// =============================================================================

// Navegación.
import { router, Stack, useLocalSearchParams } from 'expo-router';
// Estado local del formulario.
import { useState } from 'react';
// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { CampoTexto } from '@/compartido/componentes/CampoTexto';
import { Icono } from '@/compartido/componentes/Icono';
import { EstadoVacio, FilaDato } from '@/compartido/componentes/Listas';
import { Pantalla } from '@/compartido/componentes/Pantalla';
import { SelectorFecha } from '@/compartido/componentes/SelectorFecha';
import { SelectorOpciones, type Opcion } from '@/compartido/componentes/SelectorOpciones';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Fechas.
import { fechaCorta, fechaEnMes, hoyTexto, mesActual } from '@/compartido/fechas';
// Formato de importes.
import { importeATexto } from '@/compartido/formato';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Tema visual.
import { crearEstilos, esPaletaOscura, espacio, radio, tinte, useTema } from '@/compartido/tema';
// Utilidades.
import { confirmar, crearId } from '@/compartido/utilidades';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Las cuentas con el valor de su cartera (como se enseñan).
import { useCuentasValoradas } from '@/datos/useCuentasValoradas';
// Formato de dinero (respeta el modo privado).
import { useMoneda } from '@/datos/useMoneda';
// Campo para importes (se tapa en modo privado mientras no se escribe en él).
import { CampoImporte } from '@/features/privacidad/CampoImporte';

// Reglas del formulario, cuentas propuestas y vista previa.
import { otraDistinta, prepararTransferencia, previsualizarTransferencia, proponerCuentas, revisarTransferencia, type CamposTransferencia } from './formulario';

// Componente del formulario.
export default function FormularioTransferencia() {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Parámetros de la ruta: id ('nueva' o el id) y cuenta de origen propuesta.
  const parametros = useLocalSearchParams<{ id: string; desde?: string }>();
  // Datos del almacén.
  const transferencias = useAlmacen((estado) => estado.transferencias); // Transferencias.
  const cuentas = useAlmacen((estado) => estado.cuentas); // Cuentas guardadas.
  const mesSeleccionado = useAlmacen((estado) => estado.mesSeleccionado); // Mes que se está viendo.
  const guardarTransferencia = useAlmacen((estado) => estado.guardarTransferencia); // Acción guardar.
  const eliminarTransferencia = useAlmacen((estado) => estado.eliminarTransferencia); // Acción eliminar.
  // Cuentas tal como se enseñan (para el antes y el después).
  const valoradas = useCuentasValoradas();
  // Función para mostrar importes.
  const dinero = useMoneda();

  // Transferencia original si estamos editando.
  const existente = transferencias.find((x) => x.id === parametros.id);
  // Cuentas propuestas al crear (la de la ruta, la de la última vez...).
  const propuesta = proponerCuentas(cuentas, transferencias, parametros.desde);
  // Fecha propuesta: hoy si estamos viendo el mes actual; si no, el día 1 del mes que se está viendo.
  const fechaPropuesta = mesSeleccionado === mesActual() ? hoyTexto() : fechaEnMes(mesSeleccionado, 1);

  // Estado de cada campo.
  const [importe, setImporte] = useState(existente ? importeATexto(existente.importe) : ''); // Importe (texto).
  const [desdeId, setDesdeId] = useState<string | null>(existente ? existente.desdeId : propuesta.desdeId); // Cuenta de origen.
  const [hastaId, setHastaId] = useState<string | null>(existente ? existente.hastaId : propuesta.hastaId); // Cuenta de destino.
  const [fecha, setFecha] = useState(existente?.fecha ?? fechaPropuesta); // Fecha.
  const [nota, setNota] = useState(existente?.nota ?? ''); // Nota.
  const [intentado, setIntentado] = useState(false); // ¿Se intentó guardar?

  // Título de la ventana según el caso.
  const titulo = existente ? t('Editar transferencia') : t('Nueva transferencia');

  // Sin dos cuentas no se puede crear una transferencia.
  if (!existente && cuentas.length < 2) {
    // Explicamos qué falta.
    return (
      <Pantalla>
        {/* Título de la ventana. */}
        <Stack.Screen options={{ title: titulo }} />
        {/* Mensaje. */}
        <Tarjeta>
          <EstadoVacio icono="swap-horizontal" titulo={t('Necesitas al menos dos cuentas')} mensaje={t('Añade otra cuenta para poder mover dinero entre ellas.')}>
            {/* Botón para crear la cuenta que falta. */}
            <Boton titulo={t('Añadir cuenta')} icono="add" onPress={() => router.push({ pathname: '/editar-cuenta/[id]', params: { id: 'nueva' } })} />
          </EstadoVacio>
        </Tarjeta>
      </Pantalla>
    );
  }

  // Lo escrito en el formulario.
  const campos: CamposTransferencia = { importe, desdeId, hastaId, fecha, nota };
  // Errores de cada campo (se muestran solo tras intentar guardar).
  const errores = revisarTransferencia(campos, existente);
  // Opciones de un selector: las cuentas y, si ese lado ya estaba sin cuenta, «Cuenta borrada».
  function opciones(excluida: string | null, sinCuenta: boolean): Opcion<string | null>[] {
    // Una opción por cuenta (menos la excluida).
    const lista: Opcion<string | null>[] = cuentas
      .filter((c) => c.id !== excluida) // Quitamos la excluida.
      .map((c) => ({ valor: c.id, etiqueta: c.nombre, icono: 'card', color: c.color })); // Nombre y color.
    // La opción sin cuenta va primero.
    return sinCuenta ? [{ valor: null, etiqueta: t('Cuenta borrada'), icono: 'remove-circle-outline' }, ...lista] : lista;
  }

  // Cambia la cuenta de origen.
  function cambiarDesde(id: string | null) {
    // Si era la de destino, el destino pasa a ser el origen anterior (o, si no lo había, otra cuenta).
    if (id !== null && id === hastaId) setHastaId(desdeId ?? otraDistinta(cuentas, id));
    // Guardamos el origen.
    setDesdeId(id);
  }

  // Cambia origen por destino.
  function intercambiar() {
    // El destino pasa a ser el origen.
    setDesdeId(hastaId);
    // Y el origen, el destino.
    setHastaId(desdeId);
  }

  // Cómo quedarán las cuentas y los avisos que tocan.
  const { filas, enNegativo, conExtracto } = previsualizarTransferencia(valoradas, campos, existente);

  // Se ejecuta al pulsar "Guardar".
  function guardar() {
    // Marcamos el intento para mostrar errores.
    setIntentado(true);
    // Transferencia lista (o null si hay errores).
    const transferencia = prepararTransferencia(campos, existente, crearId);
    // Con errores no se guarda.
    if (!transferencia) return;
    // Guardamos (el almacén actualiza los dos saldos).
    guardarTransferencia(transferencia);
    // Cerramos el formulario.
    router.back();
  }

  // Se ejecuta al pulsar "Eliminar".
  async function eliminar() {
    // Solo se puede eliminar algo que existe.
    if (!existente) return;
    // Pedimos confirmación.
    const aceptado = await confirmar(t('Eliminar transferencia'), t('¿Seguro que quieres eliminarla? El dinero volverá a la cuenta de origen.'));
    // Si cancela, no hacemos nada.
    if (!aceptado) return;
    // Eliminamos la transferencia.
    eliminarTransferencia(existente.id);
    // Cerramos el formulario.
    router.back();
  }

  // Texto de error bajo un selector (solo tras intentar guardar).
  const textoError = (error: string | null) => (intentado && error ? <Text style={[texto.secundario, { color: colores.gasto }]}>{error}</Text> : null);

  // Dibujamos el formulario.
  return (
    // Pantalla con scroll.
    <Pantalla>
      {/* Título de la ventana. */}
      <Stack.Screen options={{ title: titulo }} />
      {/* Tarjeta con los campos. */}
      <Tarjeta>
        {/* Campo del importe. */}
        <CampoImporte etiqueta={t('Importe')} valor={importe} onCambiar={setImporte} placeholder="0,00" error={intentado ? errores.importe : null} />
        {/* Cuenta de la que sale. */}
        <SelectorOpciones<string | null>
          etiqueta={t('Desde')}
          opciones={opciones(null, existente?.desdeId === null)}
          valor={desdeId}
          onCambiar={cambiarDesde}
        />
        {textoError(errores.desde)}
        {/* Intercambiar las dos (no se ofrece si un lado está sin cuenta). */}
        {desdeId !== null && hastaId !== null ? <Boton titulo={t('Intercambiar')} icono="swap-vertical" variante="texto" compacto onPress={intercambiar} /> : null}
        {/* Cuenta a la que llega (cualquiera menos la de origen). */}
        <SelectorOpciones<string | null>
          etiqueta={t('Hacia')}
          opciones={opciones(desdeId, existente?.hastaId === null)}
          valor={hastaId}
          onCambiar={setHastaId}
        />
        {textoError(errores.hasta)}
        {/* Selector de fecha. */}
        <SelectorFecha etiqueta={t('Fecha')} fecha={fecha} onCambiar={setFecha} />
        {/* Campo de nota. */}
        <CampoTexto etiqueta={t('Nota (opcional)')} valor={nota} onCambiar={setNota} placeholder={t('Ej.: Ahorro del mes')} />
        {/* Aclaración. */}
        <Text style={texto.secundario}>{t('No cuenta como gasto ni como ingreso.')}</Text>
      </Tarjeta>
      {/* Vista previa de los saldos. */}
      {filas.length > 0 ? (
        <Tarjeta titulo={t('Así quedarán')}>
          {/* Una fila por cuenta: saldo actual → saldo final. */}
          {filas.map(({ cuenta, final }) => (
            <FilaDato key={cuenta.id} etiqueta={cuenta.nombre} valor={`${dinero(cuenta.saldo)} → ${dinero(final)}`} />
          ))}
          {/* Aviso si la cuenta de origen se queda en negativo. */}
          {enNegativo ? (
            <View style={estilos.negativo}>
              {/* Icono de aviso. */}
              <Icono nombre="warning-outline" tamano={16} color={colores.aviso} />
              {/* Texto. */}
              <Text style={[texto.secundario, estilos.flexible]}>{t('{0} se quedará en negativo.', enNegativo.nombre)}</Text>
            </View>
          ) : null}
        </Tarjeta>
      ) : null}
      {/* Aviso si el saldo de alguna viene de un extracto que ya llega hasta esta fecha. */}
      {conExtracto.map((cuenta) => (
        <View key={cuenta.id} style={estilos.aviso}>
          {/* Icono de documento. */}
          <Icono nombre="document-text-outline" color={colores.primario} />
          {/* Texto explicativo. */}
          <Text style={[texto.secundario, estilos.flexible]}>
            {t('El saldo de {0} viene de un extracto hasta el {1}. Si esta transferencia ya estaba incluida, corrige después su saldo en Editar cuenta.', cuenta.nombre, fechaCorta(cuenta.extractoHasta as string))}
          </Text>
        </View>
      ))}
      {/* Botón de guardar. */}
      <Boton titulo={t('Guardar')} icono="checkmark" onPress={guardar} />
      {/* Botón de eliminar si estamos editando. */}
      {existente ? <Boton titulo={t('Eliminar transferencia')} icono="trash-outline" variante="peligro" onPress={eliminar} /> : null}
    </Pantalla>
  );
}

// Estilos del formulario (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Caja de aviso teñida de la marca.
  aviso: {
    flexDirection: 'row', // Icono y texto en fila.
    gap: espacio.s, // Separación.
    padding: espacio.m, // Relleno.
    borderRadius: radio.m, // Esquinas redondeadas.
    ...tinte(c.primario, esPaletaOscura(c)), // Fondo teñido de la marca, sin sombras.
  },
  // Línea del aviso de saldo negativo.
  negativo: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  // Elemento que ocupa el espacio sobrante.
  flexible: { flex: 1 },
}));
