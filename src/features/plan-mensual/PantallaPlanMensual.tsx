// =============================================================================
// PANTALLA "PLAN MENSUAL" (INGRESOS MENSUALES Y GASTOS FIJOS)
// -----------------------------------------------------------------------------
// Aquí el usuario configura lo que se repite cada mes:
//   - Ingresos mensuales: sueldo, pensión, alquiler cobrado...
//   - Gastos fijos: alquiler o hipoteca, luz, internet, gimnasio...
// En cada mes puede marcar cada uno como "cobrado" o "pagado". Al marcarlo se
// apunta el movimiento real y se actualiza el saldo de su cuenta.
//
// De arriba abajo (reordenada en la 1.6.5):
//   1. El mes que se ve.
//   2. "Tu mes fijo": lo que te queda libre tras los gastos fijos y cuánto
//      llevas cobrado y pagado (con barras de progreso).
//   3. Ingresos mensuales y gastos fijos, con su casilla de cobrado/pagado.
// El botón "+" abre el menú "¿Qué quieres apuntar?".
// =============================================================================

// Navegación.
import { router } from 'expo-router';
// Componentes básicos de React Native.
import { Pressable, Text, View } from 'react-native';

// Componentes compartidos.
import { BarraProgreso } from '@/compartido/componentes/Barras';
import { Boton } from '@/compartido/componentes/Boton';
import { Icono } from '@/compartido/componentes/Icono';
import { FilaDato, FilaLista } from '@/compartido/componentes/Listas';
import { Pantalla } from '@/compartido/componentes/Pantalla';
// Selector del mes con las ruedas estilo iPhone.
import { SelectorPeriodo } from '@/features/periodo/SelectorPeriodo';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Tema visual.
import { crearEstilos, espacio, radio, tipografia, useTema } from '@/compartido/tema';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Cuentas con el valor de su cartera de inversión.
import { useCuentasValoradas } from '@/datos/useCuentasValoradas';
// Formato de dinero.
import { useMoneda } from '@/datos/useMoneda';
// Categorías (para el icono de cada fila).
import { buscarCategoria } from '@/features/movimientos/categorias';
// Tipos de movimiento.
import type { TipoMovimiento } from '@/features/movimientos/tipos';
// Plan del mes: filas con su estado (cobrado/pagado o previsto) y totales.
import { planDelMes, type FilaPlan } from './calculos';
// Botón del ojo (modo privado).
import { BotonModoPrivado } from '@/features/privacidad/BotonModoPrivado';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Botón "+" con el menú "¿Qué quieres apuntar?".
import { BotonApuntar } from '@/features/apuntar/BotonApuntar';
// Suscripciones detectadas en tus movimientos (1.7).
import { TarjetaSuscripciones } from '@/features/suscripciones/TarjetaSuscripciones';

// Abre el formulario de un ingreso mensual o gasto fijo ('nuevo' o su id).
function abrirRecurrente(id: string, tipo: TipoMovimiento) {
  // Navegamos a /recurrente/[id] con el tipo.
  router.push({ pathname: '/recurrente/[id]', params: { id, tipo } });
}

// Componente de la pantalla.
export default function PantallaPlanMensual() {
  // Colores y textos del modo actual (claro u oscuro).
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Datos del almacén.
  const mes = useAlmacen((estado) => estado.mesSeleccionado); // Mes que se está viendo.
  const recurrentes = useAlmacen((estado) => estado.recurrentes); // Ingresos y gastos fijos.
  const movimientos = useAlmacen((estado) => estado.movimientos); // Movimientos.
  const cuentas = useCuentasValoradas(); // Cuentas (con el valor de su cartera).
  const marcarRecurrente = useAlmacen((estado) => estado.marcarRecurrente); // Acción de marcar.
  // Función para mostrar importes.
  const dinero = useMoneda();

  // Plan del mes: filas de ingresos y fijos con su estado, totales, lo libre y lo que falta por pagar
  // (todo se calcula en plan-mensual/calculos.ts, igual que en el asistente).
  const { ingresos, fijos, totalIngresos, totalFijos, libre, cobrados, pagados, faltaPagar } = planDelMes(recurrentes, movimientos, mes);
  // ¿Hay algo configurado? (si no, el resumen invita a empezar).
  const hayPlan = recurrentes.length > 0;

  // Dibuja la fila de un ingreso mensual o gasto fijo, con su casilla de "cobrado/pagado".
  function fila({ recurrente, marcado, importe }: FilaPlan) {
    // (marcado = ya cobrado/pagado este mes; importe = el real si está marcado, el previsto si no).
    // Categoría para el icono.
    const categoria = buscarCategoria(recurrente.categoriaId);
    // Nombre de la cuenta asociada, si la hay.
    const cuenta = cuentas.find((c) => c.id === recurrente.cuentaId)?.nombre;
    // Texto del estado: "Cobrado"/"Pagado" (sin marcar no se dice nada: lo dice la casilla vacía y así cabe la cuenta).
    const estado = marcado ? (recurrente.tipo === 'ingreso' ? t('Cobrado') : t('Pagado')) : null;
    // Devolvemos la fila.
    return (
      <FilaLista
        key={recurrente.id} // Clave única.
        icono={categoria.icono} // Icono de la categoría.
        colorIcono={categoria.color} // Color de la categoría.
        titulo={recurrente.nombre} // Nombre.
        subtitulo={[t('Día {0}', recurrente.diaDelMes), estado, cuenta].filter(Boolean).join(' · ')} // Detalles.
        lineasSubtitulo={2} // Si no cabe (cuentas con nombre largo), pasa a una segunda línea en vez de cortarse.
        valor={dinero(importe)} // Importe.
        colorValor={recurrente.tipo === 'ingreso' ? colores.ingreso : colores.gasto} // Verde o rojo.
        onPress={() => abrirRecurrente(recurrente.id, recurrente.tipo)} // Editar.
        extra={
          // Casilla para marcar/desmarcar como cobrado o pagado.
          <Pressable
            onPress={() => marcarRecurrente(recurrente.id, mes, !marcado)} // Cambia el estado.
            hitSlop={8} // Zona táctil ampliada.
            accessibilityRole="checkbox" // Es una casilla.
            aria-checked={marcado} // Marcada o no.
            accessibilityLabel={t('Marcar {0} como {1}', recurrente.nombre, recurrente.tipo === 'ingreso' ? t('cobrado') : t('pagado'))}
            style={[estilos.casilla, marcado && estilos.casillaMarcada]} // Estilo.
          >
            {/* Icono de marca si está marcado. */}
            {marcado ? <Icono nombre="checkmark" tamano={18} color={colores.blanco} /> : null}
          </Pressable>
        }
      />
    );
  }

  // Dibujamos la pantalla.
  return (
    <Pantalla titulo={t('Plan mensual')} accion={<BotonModoPrivado />} flotante={<BotonApuntar />}>
      {/* Selector de mes. */}
      <SelectorPeriodo soloMes />

      {/* Resumen del mes: lo libre tras los fijos y cuánto llevas cobrado y pagado. */}
      <Tarjeta titulo={t('Tu mes fijo')} icono="calendar-outline">
        {hayPlan ? (
          <>
            {/* Cifra grande: lo que queda libre. */}
            <View style={estilos.libre}>
              <Text style={texto.secundario}>{t('Libre tras gastos fijos')}</Text>
              <Text style={[estilos.cifraLibre, { color: libre < 0 ? colores.gasto : colores.texto }]} numberOfLines={1} adjustsFontSizeToFit>
                {dinero(libre)}
              </Text>
            </View>
            {/* Ingresos: total y progreso de lo cobrado. */}
            <FilaDato etiqueta={t('Ingresos mensuales')} valor={dinero(totalIngresos)} color={colores.ingreso} />
            {ingresos.length > 0 ? (
              <View style={estilos.progreso}>
                {/* Barra de lo cobrado. */}
                <BarraProgreso proporcion={cobrados / ingresos.length} color={colores.ingreso} alto={8} />
                {/* "Cobrados 1 de 2". */}
                <Text style={estilos.progresoTexto}>{t('Cobrados {0} de {1}', cobrados, ingresos.length)}</Text>
              </View>
            ) : null}
            {/* Gastos fijos: total y progreso de lo pagado. */}
            <FilaDato etiqueta={t('Gastos fijos')} valor={`−${dinero(totalFijos)}`} color={colores.gasto} />
            {fijos.length > 0 ? (
              <View style={estilos.progreso}>
                {/* Barra de lo pagado. */}
                <BarraProgreso proporcion={pagados / fijos.length} color={colores.gasto} alto={8} />
                {/* "Pagados 3 de 5 · faltan 120 €". */}
                <Text style={estilos.progresoTexto}>
                  {t('Pagados {0} de {1}', pagados, fijos.length)}
                  {faltaPagar > 0 ? ` · ${t('faltan {0}', dinero(faltaPagar))}` : ''}
                </Text>
              </View>
            ) : null}
            {/* Consejo corto. */}
            <Text style={texto.secundario}>{t('Marca cada casilla cuando lo cobres o lo pagues: se apunta solo y el saldo de la cuenta se actualiza.')}</Text>
          </>
        ) : (
          // Sin nada configurado: explicación de para qué sirve.
          <Text style={texto.secundario}>
            {t('Apunta aquí lo que se repite cada mes (tu sueldo, el alquiler, la luz...). Así la app sabe cuánto te queda libre antes de que llegue el mes.')}
          </Text>
        )}
      </Tarjeta>

      {/* Tarjeta de ingresos mensuales. */}
      <Tarjeta titulo={t('Ingresos mensuales')} derecha={<Text style={[estilos.total, { color: colores.ingreso }]}>{dinero(totalIngresos)}</Text>}>
        {/* Lista o mensaje si está vacía. */}
        {ingresos.length > 0 ? (
          ingresos.map(fila)
        ) : (
          <Text style={texto.secundario}>{t('Añade tu sueldo y cualquier otro ingreso que recibas cada mes.')}</Text>
        )}
        {/* Botón para añadir. */}
        <Boton titulo={t('Añadir ingreso mensual')} icono="add" variante="secundario" onPress={() => abrirRecurrente('nuevo', 'ingreso')} />
      </Tarjeta>

      {/* Suscripciones detectadas y subidas de precio (1.7; solo si hay algo). */}
      <TarjetaSuscripciones />
      {/* Tarjeta de gastos fijos. */}
      <Tarjeta titulo={t('Gastos fijos')} derecha={<Text style={[estilos.total, { color: colores.gasto }]}>{dinero(totalFijos)}</Text>}>
        {/* Lista o mensaje si está vacía. */}
        {fijos.length > 0 ? (
          fijos.map(fila)
        ) : (
          <Text style={texto.secundario}>
            {t('Añade lo que pagas todos los meses: alquiler o hipoteca, luz, agua, internet, seguros, suscripciones...')}</Text>
        )}
        {/* Botón para añadir. */}
        <Boton titulo={t('Añadir gasto fijo')} icono="add" variante="secundario" onPress={() => abrirRecurrente('nuevo', 'gasto')} />
      </Tarjeta>

      {/* Nota final: qué pasa con lo libre. */}
      <Text style={[texto.secundario, estilos.nota]}>
        {t('Con lo libre se cubren tus gastos del día a día, tu ahorro y tu inversión. En Resumen ves cuánto puedes gastar.')}
      </Text>
    </Pantalla>
  );
}

// Estilos de la pantalla (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Total en la cabecera de cada tarjeta.
  total: { fontSize: tipografia.normal, fontWeight: '800' },
  // Bloque de la cifra libre.
  libre: { gap: 2 },
  // Cifra grande de lo libre.
  cifraLibre: { fontSize: tipografia.enorme, fontWeight: '800', letterSpacing: -0.8 },
  // Barra de progreso y su texto.
  progreso: { gap: espacio.xs, marginTop: -espacio.xs },
  // Texto bajo la barra ("Pagados 3 de 5").
  progresoTexto: { fontSize: tipografia.pequeno, color: c.textoSecundario, fontWeight: '600' },
  // Nota final centrada.
  nota: { textAlign: 'center', paddingHorizontal: espacio.m },
  // Casilla vacía: un círculo con aro fino (estilo iOS), sin hundidos ni sombras.
  casilla: {
    width: 26, // Ancho.
    height: 26, // Alto.
    borderRadius: radio.total, // Redonda.
    borderWidth: 1.5, // Aro fino.
    borderColor: c.textoSecundario, // Aro gris legible sobre la tarjeta.
    alignItems: 'center', // Icono centrado.
    justifyContent: 'center', // Icono centrado.
    marginLeft: espacio.xs, // Separación del importe.
  },
  // Casilla marcada: círculo liso del color de la marca con la marca blanca dentro.
  casillaMarcada: { backgroundColor: c.primario, borderColor: c.primario },
}));
