// =============================================================================
// PANTALLA "MOVIMIENTOS"
// -----------------------------------------------------------------------------
// De arriba abajo (reordenada en la 1.6.5 para que lo importante salga antes):
//   1. El periodo que se ve (un mes o varios), elegido con la rueda del iPhone.
//   2. Los totales de ingresos y gastos del periodo (lo primero que se busca).
//   3. El calendario del mes: cada día con lo que entró y salió. Tocar un día
//      filtra la lista para ver solo ese día. Si el periodo tiene varios meses,
//      se elige cuál de ellos enseña el calendario.
//   4. El buscador (por nota, categoría, cuenta o importe) y los filtros
//      (todos / gastos / ingresos y, si hay transferencias, traspasos).
//   5. El historial del periodo, agrupado por día. Las transferencias entre
//      cuentas salen en su día, pero no cuentan como gasto ni como ingreso.
//   6. Al final, el desplegable "Tus categorías" para crear y editar
//      categorías propias de gasto o de ingreso.
// El botón "+" abre el menú "¿Qué quieres apuntar?" (gasto, ingreso, extracto
// del banco...), que sustituye a los antiguos enlaces "Ingreso extra" e
// "Importar extracto".
// =============================================================================

// Navegación entre pantallas.
import { router } from 'expo-router';
// useMemo evita repetir cálculos si los datos no cambian; useState guarda el filtro.
import { useMemo, useState } from 'react';
// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { CampoBusqueda } from '@/compartido/componentes/CampoBusqueda';
import { Icono } from '@/compartido/componentes/Icono';
import { EstadoVacio, FilaLista } from '@/compartido/componentes/Listas';
import { Pantalla } from '@/compartido/componentes/Pantalla';
import { SelectorOpciones } from '@/compartido/componentes/SelectorOpciones';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Fechas legibles.
import { fechaLegible, mesEnFrase } from '@/compartido/fechas';
// Tema visual.
import { crearEstilos, esPaletaOscura, espacio, radio, tinte, tipografia, useTema } from '@/compartido/tema';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Formato de dinero.
import { useMoneda } from '@/datos/useMoneda';
// Desplegable de las categorías propias.
import { TarjetaCategorias } from '@/features/categorias/TarjetaCategorias';
// Periodo elegido (un mes o varios) y su selector con ruedas.
import { mesesDelPeriodo, movimientosDelPeriodo, periodoActual } from '@/features/periodo/periodo';
import { SelectorPeriodo } from '@/features/periodo/SelectorPeriodo';
// Cálculos de movimientos (y el buscador).
import { agruparPorDia, coincideBusqueda, movimientosDelMes, sumarImportes } from './calculos';
// Botón "+" con el menú "¿Qué quieres apuntar?".
import { BotonApuntar } from '@/features/apuntar/BotonApuntar';
// Calendario del mes.
import { CalendarioMes } from './CalendarioMes';
// Categorías.
import { buscarCategoria } from './categorias';
// Tipos.
import type { Movimiento, TipoMovimiento } from './tipos';
// Transferencias entre cuentas: las del periodo, el buscador y su fila.
import { coincideTransferencia, transferenciasDelPeriodo } from '@/features/transferencias/calculos';
import { FilaTransferencia } from '@/features/transferencias/FilaTransferencia';
// Botón del ojo (modo privado).
import { BotonModoPrivado } from '@/features/privacidad/BotonModoPrivado';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Burbuja de cristal de color con un icono.
import { GemaIcono } from '@/compartido/componentes/GemaIcono';
// Avisos de los presupuestos por categoría (1.7).
import { AvisosPresupuesto } from '@/features/presupuestos/AvisosPresupuesto';

// Filtros posibles de la lista.
type Filtro = 'todos' | TipoMovimiento | 'transferencia';

// Días de movimientos que se dibujan en cada tanda de la lista.
const DIAS_POR_TANDA = 31;

// Componente de la pantalla.
export default function PantallaMovimientos() {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Mes elegido arriba.
  const mes = useAlmacen((estado) => estado.mesSeleccionado);
  // Rango elegido arriba (o null si es un solo mes).
  const rango = useAlmacen((estado) => estado.rango);
  // Todos los movimientos guardados.
  const movimientos = useAlmacen((estado) => estado.movimientos);
  // Todas las transferencias guardadas.
  const transferencias = useAlmacen((estado) => estado.transferencias);
  // Cuentas, para mostrar en qué cuenta se hizo cada movimiento.
  const cuentas = useAlmacen((estado) => estado.cuentas);
  // Función para mostrar importes.
  const dinero = useMoneda();
  // Filtro elegido (empieza mostrando todos).
  const [filtroElegido, setFiltro] = useState<Filtro>('todos');
  // Si ya no queda ninguna transferencia, su filtro deja de valer.
  const filtro: Filtro = filtroElegido === 'transferencia' && transferencias.length === 0 ? 'todos' : filtroElegido;
  // Día elegido en el calendario; null = ninguno.
  const [dia, setDia] = useState<string | null>(null);
  // Mes que enseña el calendario cuando el periodo tiene varios meses (null = el último).
  const [mesCalendario, setMesCalendario] = useState<string | null>(null);
  // Texto escrito en el buscador.
  const [busqueda, setBusqueda] = useState('');

  // Periodo que se ve (un mes o varios).
  const periodo = useMemo(() => periodoActual(mes, rango), [mes, rango]);
  // Meses del periodo.
  const meses = useMemo(() => mesesDelPeriodo(periodo), [periodo]);
  // Mes del calendario: el elegido si está dentro del periodo; si no, el último mes del periodo.
  const mesVisible = mesCalendario && meses.includes(mesCalendario) ? mesCalendario : periodo.hasta;
  // Movimientos del periodo (solo se recalcula si cambian los movimientos o el periodo).
  const delPeriodo = useMemo(() => movimientosDelPeriodo(movimientos, periodo), [movimientos, periodo]);
  // Transferencias del periodo.
  const traspasosPeriodo = useMemo(() => transferenciasDelPeriodo(transferencias, periodo), [transferencias, periodo]);
  // Movimientos del mes que enseña el calendario.
  const delMesCalendario = useMemo(() => movimientosDelMes(movimientos, mesVisible), [movimientos, mesVisible]); // De la lista guardada: ordenar dos veces daría la vuelta a cada día.
  // Día elegido (solo si es del mes que enseña el calendario).
  const diaElegido = dia !== null && dia.startsWith(mesVisible) ? dia : null;
  // Nombre de cada cuenta por su id (buscar en un mapa es instantáneo, aunque haya cientos de movimientos).
  const nombresCuenta = useMemo(() => new Map(cuentas.map((c) => [c.id, c.nombre])), [cuentas]);
  // Movimientos según el filtro de tipo.
  const porTipo = filtro === 'todos' ? delPeriodo : delPeriodo.filter((m) => m.tipo === filtro);
  // Si hay un día elegido, solo ese día; si no, todo el periodo.
  const porDia = diaElegido ? porTipo.filter((m) => m.fecha === diaElegido) : porTipo;
  // Si hay algo escrito en el buscador, solo los que coinciden (nota, categoría, cuenta o importe).
  const filtrados = busqueda.trim()
    ? porDia.filter((m) => coincideBusqueda(m, busqueda, buscarCategoria(m.categoriaId).nombre, m.cuentaId ? (nombresCuenta.get(m.cuentaId) ?? '') : ''))
    : porDia;
  // Las transferencias solo salen sin filtro o con el suyo, y respetan el día y la búsqueda.
  const traspasosFiltrados = (filtro === 'todos' || filtro === 'transferencia' ? traspasosPeriodo : [])
    .filter((x) => !diaElegido || x.fecha === diaElegido) // Solo el día elegido.
    .filter((x) => coincideTransferencia(x, busqueda, nombresCuenta.get(x.desdeId ?? '') ?? '', nombresCuenta.get(x.hastaId ?? '') ?? '')); // Lo buscado.
  // Agrupamos por día para la lista.
  const grupos = agruparPorDia(filtrados, traspasosFiltrados);
  // Cuántos apuntes hay en la lista.
  const cuantos = filtrados.length + traspasosFiltrados.length;
  // Cuántos días de la lista se dibujan. Para que la pantalla vaya fluida aunque haya cientos de
  // movimientos (por ejemplo, tras importar extractos), se dibujan por tandas: "Mostrar más" añade otra.
  // Si cambia el periodo, el filtro o el día, se vuelve a empezar por la primera tanda.
  const claveLista = `${periodo.desde}|${periodo.hasta}|${filtro}|${diaElegido ?? ''}|${busqueda}`;
  // Tanda guardada (con la clave de la lista a la que pertenece).
  const [tanda, setTanda] = useState({ clave: claveLista, dias: DIAS_POR_TANDA });
  // Días visibles: los guardados si son de esta misma lista; si no, la primera tanda.
  const diasVisibles = tanda.clave === claveLista ? tanda.dias : DIAS_POR_TANDA;
  // Días que se dibujan ahora.
  const gruposVisibles = grupos.slice(0, diasVisibles);
  // Total de ingresos del periodo.
  const totalIngresos = sumarImportes(delPeriodo.filter((m) => m.tipo === 'ingreso'));
  // Total de gastos del periodo.
  const totalGastos = sumarImportes(delPeriodo.filter((m) => m.tipo === 'gasto'));

  // Quita el día elegido, el filtro y la búsqueda (botón "Ver todos").
  function verTodo() {
    // Sin día.
    setDia(null);
    // Todos los tipos.
    setFiltro('todos');
    // Sin búsqueda.
    setBusqueda('');
  }

  // Construye el subtítulo de un movimiento: categoría, si es fijo y la cuenta.
  function subtitulo(movimiento: Movimiento): string {
    // Datos de la categoría.
    const categoria = buscarCategoria(movimiento.categoriaId);
    // Nombre de la cuenta (si tiene).
    const cuenta = movimiento.cuentaId ? nombresCuenta.get(movimiento.cuentaId) : undefined;
    // Etiqueta para los cobros y pagos que vienen del plan mensual.
    const origen = movimiento.recurrenteId ? (movimiento.tipo === 'ingreso' ? t('Ingreso mensual') : t('Gasto fijo')) : null;
    // Si la nota ocupa el título, mostramos la categoría aquí.
    const nombreCategoria = movimiento.nota ? categoria.nombre : null;
    // Unimos las partes que existan con " · ".
    return [nombreCategoria, origen, cuenta].filter(Boolean).join(' · ');
  }

  // Dibujamos la pantalla.
  return (
    // Pantalla con el botón "+" (menú "¿Qué quieres apuntar?").
    <Pantalla titulo={t('Movimientos')} accion={<BotonModoPrivado />} flotante={<BotonApuntar />}>
      {/* Periodo que se ve. */}
      <SelectorPeriodo />
      {/* Avisos de los presupuestos de este mes (80 % y pasados). */}
      <AvisosPresupuesto />
      {/* Fila con los totales de ingresos y gastos del periodo. */}
      <View style={estilos.totales}>
        {/* Total de ingresos. */}
        <Tarjeta estilo={estilos.total}>
          {/* Icono y etiqueta. */}
          <View style={estilos.etiquetaTotal}>
            <GemaIcono icono="arrow-down" color={colores.ingreso} tamano={24} tamanoIcono={14} />
            <Text style={texto.secundario}>{t('Ingresos')}</Text>
          </View>
          {/* Cifra. */}
          <Text style={[estilos.cifra, { color: colores.ingreso }]} numberOfLines={1} adjustsFontSizeToFit>
            {dinero(totalIngresos)}
          </Text>
        </Tarjeta>
        {/* Total de gastos. */}
        <Tarjeta estilo={estilos.total}>
          {/* Icono y etiqueta. */}
          <View style={estilos.etiquetaTotal}>
            <GemaIcono icono="arrow-up" color={colores.gasto} tamano={24} tamanoIcono={14} />
            <Text style={texto.secundario}>{t('Gastos')}</Text>
          </View>
          {/* Cifra. */}
          <Text style={[estilos.cifra, { color: colores.gasto }]} numberOfLines={1} adjustsFontSizeToFit>
            {dinero(totalGastos)}
          </Text>
        </Tarjeta>
      </View>
      {/* Calendario del mes (con píldoras si el periodo tiene varios meses). */}
      <CalendarioMes
        mes={mesVisible} // Mes que se ve.
        movimientos={delMesCalendario} // Sus movimientos.
        seleccionado={diaElegido} // Día elegido.
        onSeleccionar={setDia} // Elegir o quitar un día.
        mesesElegibles={meses} // Meses del periodo.
        onCambiarMes={(m) => {
          // Enseñamos ese mes...
          setMesCalendario(m);
          // ...y quitamos el día elegido.
          setDia(null);
        }}
      />
      {/* Buscador y filtros del historial. */}
      <View style={estilos.filtros}>
        {/* Buscador por nota, categoría, cuenta o importe. */}
        <CampoBusqueda valor={busqueda} onCambiar={setBusqueda} placeholder={t('Buscar por nota, categoría o importe')} />
        {/* Selector del filtro. */}
        <SelectorOpciones<Filtro>
          opciones={[
            { valor: 'todos', etiqueta: t('Todos') }, // Sin filtrar.
            { valor: 'gasto', etiqueta: t('Gastos') }, // Solo gastos.
            { valor: 'ingreso', etiqueta: t('Ingresos') }, // Solo ingresos.
            // Solo transferencias (si hay alguna guardada).
            ...(transferencias.length > 0 ? [{ valor: 'transferencia' as const, etiqueta: t('Traspasos') }] : []),
          ]}
          valor={filtro}
          onCambiar={setFiltro}
        />
      </View>

      {/* Aviso de que la lista está filtrada (por un día del calendario o por la búsqueda). */}
      {diaElegido || busqueda.trim() ? (
        <View style={estilos.aviso}>
          {/* Icono: calendario si hay día elegido; lupa si solo hay búsqueda. */}
          <Icono nombre={diaElegido ? 'calendar-outline' : 'search'} tamano={16} color={colores.primario} />
          {/* Qué se está viendo y cuántos movimientos son. */}
          <Text style={[texto.normal, estilos.avisoTexto]} numberOfLines={1}>
            {diaElegido ? `${t('Solo el')} ${mesEnFrase(fechaLegible(diaElegido))} · ` : ''}
            {cuantos === 1 ? t('1 movimiento') : t('{0} movimientos', cuantos)}
          </Text>
          {/* Botón para volver a ver todo el periodo. */}
          <Boton titulo={t('Ver todos')} variante="texto" compacto onPress={verTodo} />
        </View>
      ) : null}

      {/* Si no hay movimientos, mensaje vacío; si los hay, una tarjeta por día. */}
      {grupos.length === 0 ? (
        // Tarjeta del mensaje vacío.
        <Tarjeta>
          <EstadoVacio
            icono="receipt-outline"
            titulo={t('Sin movimientos')}
            mensaje={
              busqueda.trim()
                ? t('Nada coincide con «{0}» en este periodo. Prueba con otra palabra o elige otro periodo arriba.', busqueda.trim())
                : t('Toca el botón + para apuntar un gasto o un ingreso, o importa el extracto de tu banco. El sueldo y los gastos fijos se marcan en la pestaña Plan.')
            }
          />
        </Tarjeta>
      ) : (
        // Recorremos los días de las tandas visibles.
        gruposVisibles.map((grupo) => (
          // Tarjeta del día con su balance a la derecha.
          <Tarjeta
            key={grupo.fecha} // Clave única: la fecha.
            titulo={fechaLegible(grupo.fecha)} // "Martes, 1 de diciembre".
            derecha={grupo.movimientos.length > 0 ? <Text style={texto.secundario}>{dinero(grupo.balance)}</Text> : undefined} // Balance del día (sin él si solo hay transferencias).
          >
            {/* Una fila por movimiento. */}
            {grupo.movimientos.map((movimiento) => {
              // Datos de la categoría del movimiento.
              const categoria = buscarCategoria(movimiento.categoriaId);
              // ¿Es un gasto?
              const esGasto = movimiento.tipo === 'gasto';
              // Devolvemos la fila.
              return (
                <FilaLista
                  key={movimiento.id} // Clave única.
                  icono={categoria.icono} // Icono de la categoría.
                  colorIcono={categoria.color} // Color de la categoría.
                  titulo={movimiento.nota || categoria.nombre} // La nota o, si no hay, la categoría.
                  subtitulo={subtitulo(movimiento)} // Detalles.
                  valor={`${esGasto ? '−' : '+'}${dinero(movimiento.importe)}`} // Importe con signo.
                  colorValor={esGasto ? colores.gasto : colores.ingreso} // Rojo o verde.
                  // Icono de ticket si tiene fotos adjuntas.
                  extra={movimiento.tickets?.length ? <Icono nombre="receipt-outline" tamano={16} color={colores.textoSecundario} /> : undefined}
                  onPress={() => router.push({ pathname: '/movimiento/[id]', params: { id: movimiento.id } })} // Editar.
                />
              );
            })}
            {/* Y una por transferencia. */}
            {grupo.transferencias.map((transferencia) => (
              <FilaTransferencia key={transferencia.id} transferencia={transferencia} />
            ))}
          </Tarjeta>
        ))
      )}

      {/* Si quedan días sin dibujar, botón para ver la siguiente tanda. */}
      {grupos.length > diasVisibles ? (
        <Boton
          titulo={t('Mostrar más ({0} días)', grupos.length - diasVisibles)}
          icono="chevron-down"
          variante="secundario"
          onPress={() => setTanda({ clave: claveLista, dias: diasVisibles + DIAS_POR_TANDA })}
        />
      ) : null}

      {/* Categorías propias (crear, editar y borrar). */}
      <TarjetaCategorias />
    </Pantalla>
  );
}

// Estilos de la pantalla (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Fila de totales.
  totales: { flexDirection: 'row', gap: espacio.m },
  // Cada total ocupa la mitad.
  total: { flex: 1, gap: espacio.s },
  // Icono y etiqueta de cada total.
  etiquetaTotal: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  // Cifra de los totales.
  cifra: { fontSize: tipografia.titulo, fontWeight: '800', letterSpacing: -0.3 },
  // Aviso de filtro por día.
  aviso: {
    flexDirection: 'row', // En fila.
    alignItems: 'center', // Centrado en vertical.
    gap: espacio.s, // Separación.
    ...tinte(c.primario, esPaletaOscura(c)), // Fondo teñido de la marca, sin sombras.
    borderRadius: radio.m, // Esquinas redondeadas.
    paddingLeft: espacio.m, // Relleno a la izquierda.
    paddingVertical: espacio.xs, // Relleno vertical.
  },
  // Texto del aviso: ocupa el espacio libre.
  avisoTexto: { flex: 1, fontWeight: '600' },
  // Buscador y filtros, uno debajo de otro.
  filtros: { gap: espacio.s + 2 },
}));
