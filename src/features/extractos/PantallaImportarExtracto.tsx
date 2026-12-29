// =============================================================================
// PANTALLA "IMPORTAR EXTRACTO"
// -----------------------------------------------------------------------------
// Carga el PDF del extracto del banco y añade sus movimientos a la cuenta del
// extracto, para que el análisis de esos meses (y del año) quede completo y el
// saldo de la cuenta quede al día. Pasos:
//
//   1. Elegir la cuenta y el archivo PDF. Si la app reconoce la cuenta por el
//      número (IBAN) de un extracto anterior, la elige sola.
//   2. La app lee el PDF en el propio móvil y encuentra los movimientos.
//   3. Se añaden SOLOS a la cuenta: lo que ya estaba apuntado no se repite, los
//      traspasos entre tus cuentas no cuentan como gastos y los cobros o pagos
//      de fijos se enlazan con su fijo del Plan. El saldo de la cuenta se pone
//      al día (ver cuenta.ts). Al final se puede deshacer todo con un botón.
//   4. Opcional: con «Revisar antes de añadir» se ve antes la lista para quitar
//      movimientos o cambiar su tipo y categoría.
// =============================================================================

// Navegación y parámetros de la ruta.
import { router, useLocalSearchParams } from 'expo-router';
// Estado local y cálculos memorizados.
import { useMemo, useState } from 'react';
// Componentes básicos de React Native.
import { ActivityIndicator, Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { Icono } from '@/compartido/componentes/Icono';
import { Interruptor } from '@/compartido/componentes/Interruptor';
import { FilaDato, FilaLista, Separador } from '@/compartido/componentes/Listas';
import { Pantalla } from '@/compartido/componentes/Pantalla';
import { SelectorOpciones } from '@/compartido/componentes/SelectorOpciones';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Fechas.
import { fechaCorta, hoyTexto, mesActual, mesDeFecha, nombreMes, mesEnFrase } from '@/compartido/fechas';
// Tema visual.
import { crearEstilos, espacio, esPaletaOscura, radio, tinte, tipografia, useTema } from '@/compartido/tema';
// Ids únicos.
import { crearId } from '@/compartido/utilidades';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Formato de dinero.
import { useMoneda } from '@/datos/useMoneda';
// Tipos e información de las cuentas.
import { infoTipoCuenta, type Cuenta } from '@/features/cuentas/tipos';
// Categorías (para la lista de lo añadido).
import { buscarCategoria } from '@/features/movimientos/categorias';
// Tipos de movimiento.
import type { Movimiento } from '@/features/movimientos/tipos';
// Análisis del texto del extracto.
import { analizarExtracto, type ResultadoAnalisis } from './analizar';
// Categoría propuesta al cambiar el tipo.
import { adivinarCategoria } from './categorizar';
// Comparación con lo que ya hay y creación de movimientos.
import { buscarCoincidencias, type Coincidencia } from './comparar';
// Cuenta del extracto y su saldo.
import { DIAS_EXTRACTO_RECIENTE, ibanDelExtracto, reconocerCuenta, type CuentaReconocida, type MotivoSaldo } from './cuenta';
// Fila de la lista de revisión.
import { FilaExtracto } from './FilaExtracto';
// Qué hace una importación (la misma cuenta para la vista previa y para guardar).
import { aplicarCambios, contarEstados, incluidaPorDefecto, prepararImportacion, type CambioFila } from './importacion';
// Lectura del PDF (en la web; en la app nativa no está disponible).
import { elegirYLeerPdf, ErrorPdf, PUEDE_LEER_PDF } from './leerPdf';
// Tipo de cada movimiento encontrado.
import type { MovimientoExtracto } from './tipos';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Burbuja de cristal de color con un icono.
import { GemaIcono } from '@/compartido/componentes/GemaIcono';
// Aviso de suscripciones detectadas (1.7).
import { AvisoSuscripciones } from '@/features/suscripciones/AvisoSuscripciones';

// Fases de la pantalla.
type Fase = 'inicio' | 'leyendo' | 'revision' | 'hecho';

// Resultado de una importación (para mostrarlo y poder deshacerla).
interface Importacion {
  movimientos: Movimiento[]; // Movimientos añadidos.
  meses: string[]; // Meses que han cambiado.
  cuentaAnterior: Cuenta | null; // Cuenta tal como estaba (para deshacer).
  saldoNuevo: number | null; // Saldo de la cuenta después de importar.
  motivoSaldo: MotivoSaldo | null; // Qué se ha hecho con el saldo.
  hasta: string | null; // Último día del extracto.
  duplicados: number; // Movimientos que ya estaban en la app.
  traspasos: number; // Traspasos entre cuentas (no añadidos).
  fijos: number; // Cobros y pagos de fijos enlazados.
}

// Mensaje para cada problema al leer el PDF.
function mensajeError(error: unknown): string {
  // Código del error (si es un error de lectura de PDF).
  const codigo = error instanceof ErrorPdf ? error.codigo : 'no-valido';
  // PDF con contraseña.
  if (codigo === 'protegido')
    return t('El PDF tiene contraseña. Descárgalo de nuevo sin contraseña (o ábrelo y guárdalo con «Imprimir → Guardar como PDF») y vuelve a probar.');
  // PDF sin texto (escaneado).
  if (codigo === 'sin-texto')
    return t('Este PDF no tiene texto: parece una foto o un escaneo. Descarga el extracto desde la web o la app de tu banco.');
  // PDF enorme.
  if (codigo === 'demasiado-largo') return t('El PDF es demasiado largo. Elige uno de menos de 300 páginas.'); // Cómo resolverlo.
  // Cualquier otro problema.
  return t('No se ha podido abrir el archivo. Comprueba que es un PDF y vuelve a probar.');
}

// Componente de la pantalla.
export default function PantallaImportarExtracto() {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Función para mostrar importes.
  const dinero = useMoneda();
  // Cuenta indicada en la ruta (al abrir desde la pantalla de una cuenta).
  const parametros = useLocalSearchParams<{ cuenta?: string }>();
  // Datos de la app.
  const cuentas = useAlmacen((estado) => estado.cuentas); // Cuentas.
  const movimientos = useAlmacen((estado) => estado.movimientos); // Movimientos.
  const recurrentes = useAlmacen((estado) => estado.recurrentes); // Fijos.
  const transferencias = useAlmacen((estado) => estado.transferencias); // Transferencias entre cuentas.
  const importarMovimientos = useAlmacen((estado) => estado.importarMovimientos); // Acción de importar.
  const deshacerImportacion = useAlmacen((estado) => estado.deshacerImportacion); // Acción de deshacer.
  const cambiarMes = useAlmacen((estado) => estado.cambiarMes); // Cambiar el mes que se ve.

  // Fase actual.
  const [fase, setFase] = useState<Fase>('inicio');
  // Cuenta elegida ('' = ninguna, solo si no hay cuentas). Por defecto, la de la ruta o la primera corriente.
  const [cuentaId, setCuentaId] = useState<string>(
    parametros.cuenta ?? cuentas.find((c) => c.tipo === 'corriente')?.id ?? cuentas[0]?.id ?? '',
  );
  // ¿La cuenta la ha elegido el usuario? (entonces no se cambia por el nombre del banco).
  const [cuentaElegida, setCuentaElegida] = useState(parametros.cuenta !== undefined);
  // ¿Revisar la lista antes de añadir?
  const [revisar, setRevisar] = useState(false);
  // Nombre del archivo leído.
  const [archivo, setArchivo] = useState('');
  // Resultado del análisis del PDF.
  const [analisis, setAnalisis] = useState<ResultadoAnalisis | null>(null);
  // Últimas cifras del IBAN del extracto.
  const [numero, setNumero] = useState<string | null>(null);
  // IBAN completo del extracto (si viene sin tapar).
  const [ibanLeido, setIbanLeido] = useState<string | null>(null);
  // Cuenta reconocida en el PDF (si la hay).
  const [reconocida, setReconocida] = useState<CuentaReconocida | null>(null);
  // Cambios del usuario por fila (al revisar).
  const [cambios, setCambios] = useState<Record<string, CambioFila>>({});
  // Fila con el editor abierto (al revisar).
  const [abierta, setAbierta] = useState<string | null>(null);
  // Mensaje de error.
  const [error, setError] = useState<string | null>(null);
  // Mensaje informativo (por ejemplo, tras deshacer).
  const [informacion, setInformacion] = useState<string | null>(null);
  // Resultado de la última importación.
  const [importacion, setImportacion] = useState<Importacion | null>(null);

  // Cuenta elegida como id o null.
  const cuenta = cuentaId === '' ? null : cuentaId;
  // Datos de la cuenta elegida.
  const datosCuenta = cuentas.find((c) => c.id === cuenta) ?? null;
  // Filas del extracto con los cambios del usuario aplicados.
  const filas = useMemo(() => aplicarCambios(analisis?.movimientos ?? [], cambios), [analisis, cambios]);
  // Qué pasa con cada fila (nuevo, ya apuntado, fijo o traspaso).
  const coincidencias = useMemo(
    () => buscarCoincidencias(filas, movimientos, recurrentes, cuenta, cuentas, transferencias), // Comparación.
    [filas, movimientos, recurrentes, cuenta, cuentas, transferencias], // Datos de los que depende.
  );
  // ¿Se añade la fila? Lo que diga el usuario o, si no ha dicho nada, lo de por defecto.
  const incluida = (id: string) => cambios[id]?.incluir ?? incluidaPorDefecto(coincidencias[id]);
  // Filas que se añadirán.
  const elegidas = filas.filter((f) => incluida(f.id));
  // Meses del extracto, en orden.
  const meses = [...new Set(filas.map((f) => mesDeFecha(f.fecha)))].sort();
  // Recuentos para la revisión: ya apuntadas, cobros o pagos de fijos y traspasos.
  const { duplicado: duplicados, fijo: fijos, traspaso: traspasos } = contarEstados(coincidencias);
  // Cómo quedaría el saldo con lo elegido (vista previa: la misma cuenta que al añadir, sin guardar nada).
  const saldoPrevisto =
    fase === 'revision' && datosCuenta && analisis
      ? prepararImportacion({
          filas: elegidas, // Filas elegidas.
          coincidencias, // Situación de todas las filas.
          recurrentes, // Fijos.
          cuentas, // Cuentas.
          existentes: movimientos, // Lo que ya hay.
          transferencias, // Transferencias apuntadas.
          cuentaId: cuenta, // Cuenta del extracto.
          saldoFinal: analisis.saldoFinal, // Saldo final del extracto.
          hasta: analisis.hasta, // Último día del extracto.
          numero, // Últimas cifras del IBAN.
          iban: ibanLeido, // IBAN completo.
          hoy: hoyTexto(), // Hoy.
          crearId: () => 'previo', // Ids provisionales (no se guarda nada).
        }).saldo
      : null;

  // Cambia algo de una fila.
  function cambiarFila(id: string, cambio: CambioFila) {
    // Mezclamos con los cambios anteriores de esa fila.
    setCambios((anteriores) => ({ ...anteriores, [id]: { ...anteriores[id], ...cambio } }));
  }

  // Cambia la cuenta (elegida por el usuario).
  function elegirCuenta(id: string) {
    // Guardamos la cuenta.
    setCuentaId(id);
    // Y que la ha elegido el usuario.
    setCuentaElegida(true);
  }

  // Añade las filas indicadas a la cuenta y pone su saldo al día.
  function anadir(
    filasAnadir: MovimientoExtracto[], // Filas que se añaden.
    todas: Record<string, Coincidencia>, // Coincidencias de todas las filas.
    idCuenta: string | null, // Cuenta del extracto.
    resultado: ResultadoAnalisis, // Análisis del PDF.
    numeroCuenta: string | null, // Últimas cifras del IBAN.
    ibanCuenta: string | null, // IBAN completo del extracto (si viene sin tapar).
  ) {
    // Preparamos la importación (la misma cuenta que la vista previa, ahora con ids de verdad).
    const plan = prepararImportacion({
      filas: filasAnadir, // Filas que se añaden.
      coincidencias: todas, // Situación de todas las filas.
      recurrentes, // Fijos.
      cuentas, // Cuentas.
      existentes: movimientos, // Lo que ya hay.
      transferencias, // Transferencias apuntadas.
      cuentaId: idCuenta, // Cuenta del extracto.
      saldoFinal: resultado.saldoFinal, // Saldo final del extracto.
      hasta: resultado.hasta, // Último día del extracto.
      numero: numeroCuenta, // Últimas cifras del IBAN.
      iban: ibanCuenta, // IBAN completo.
      hoy: hoyTexto(), // Hoy.
      crearId, // Ids nuevos.
    });
    // Guardamos los movimientos y los cambios de la cuenta.
    importarMovimientos(plan.movimientos, plan.cambioCuenta);
    // Guardamos el resumen y pasamos a la fase final.
    setImportacion({
      movimientos: plan.movimientos, // Lo añadido.
      meses: plan.meses, // Meses cambiados.
      cuentaAnterior: plan.cuentaAnterior, // Para deshacer.
      saldoNuevo: plan.saldo?.saldo ?? null, // Saldo nuevo.
      motivoSaldo: plan.saldo?.motivo ?? null, // Qué se ha hecho con el saldo.
      hasta: resultado.hasta, // Último día del extracto.
      duplicados: plan.duplicados, // Ya estaban.
      traspasos: plan.traspasos, // Traspasos.
      fijos: plan.fijos, // Fijos enlazados.
    });
    // Pasamos a la fase final.
    setFase('hecho');
  }

  // Elige y lee el PDF.
  async function elegirPdf() {
    // Quitamos los mensajes anteriores.
    setError(null);
    setInformacion(null);
    // Intentamos leerlo.
    try {
      // Abrimos el selector; al elegir, mostramos "Leyendo...".
      const leido = await elegirYLeerPdf(() => setFase('leyendo'));
      // Si se cancela, volvemos a donde estábamos.
      if (!leido) return setFase((actual) => (actual === 'leyendo' ? 'inicio' : actual));
      // Analizamos el texto (el año por defecto es el actual).
      const resultado = analizarExtracto(leido.lineas, Number(mesActual().slice(0, 4)));
      // IBAN del extracto, sus últimas cifras y cuenta reconocida.
      const iban = ibanDelExtracto(leido.lineas);
      const numeroCuenta = iban?.final ?? null;
      const porPdf = reconocerCuenta(leido.lineas, numeroCuenta, cuentas);
      // Cuenta que se usa: la reconocida por el número siempre; por el banco, solo si el usuario no eligió otra.
      const usada = porPdf && (porPdf.motivo === 'numero' || !cuentaElegida) ? porPdf.cuentaId : cuentaId;
      // Guardamos lo leído.
      setArchivo(leido.nombre);
      setAnalisis(resultado);
      setNumero(numeroCuenta);
      setIbanLeido(iban?.completo ?? null);
      setReconocida(porPdf && porPdf.cuentaId === usada ? porPdf : null);
      setCuentaId(usada);
      setCambios({});
      setAbierta(null);
      // Si se quiere revisar (o no hay nada), pasamos a la lista.
      if (revisar || resultado.movimientos.length === 0) return setFase('revision');
      // Si no, añadimos ya: comparamos con lo que hay y añadimos lo de por defecto.
      const idCuenta = usada === '' ? null : usada;
      const todas = buscarCoincidencias(resultado.movimientos, movimientos, recurrentes, idCuenta, cuentas, transferencias);
      anadir(
        resultado.movimientos.filter((f) => incluidaPorDefecto(todas[f.id])), // Filas que se añaden.
        todas, // Coincidencias.
        idCuenta, // Cuenta.
        resultado, // Análisis.
        numeroCuenta, // Número de cuenta.
        iban?.completo ?? null, // IBAN completo.
      );
    } catch (problema) {
      // Mostramos un mensaje claro y volvemos al inicio.
      setError(mensajeError(problema));
      setFase('inicio');
    }
  }

  // Vuelve a empezar para importar otro extracto.
  function otroExtracto() {
    // Borramos el resultado anterior.
    setAnalisis(null);
    setImportacion(null);
    setFase('inicio');
  }

  // Deshace la última importación.
  function deshacer() {
    // Si no hay nada que deshacer, nada.
    if (!importacion) return;
    // Quitamos los movimientos y dejamos la cuenta como estaba.
    deshacerImportacion(
      importacion.movimientos.map((m) => m.id),
      importacion.cuentaAnterior ?? undefined,
    );
    // Avisamos y volvemos al inicio.
    setInformacion(t('Importación deshecha: se han quitado los movimientos y la cuenta está como antes.'));
    otroExtracto();
  }

  // Va a una pestaña mostrando el mes indicado.
  function verMes(ruta: '/resumen' | '/movimientos', mes: string) {
    // Cambiamos el mes que se ve.
    cambiarMes(mes);
    // Navegamos a la pestaña.
    router.navigate(ruta);
  }

  // ---------------------------------------------------------------------------
  // FASE FINAL: movimientos añadidos.
  // ---------------------------------------------------------------------------
  if (fase === 'hecho' && importacion) {
    // Último mes cambiado (o el último del extracto, o el actual).
    const ultimo = importacion.meses[importacion.meses.length - 1] ?? (importacion.hasta ? mesDeFecha(importacion.hasta) : mesActual());
    // Cuenta del extracto (antes de importar).
    const anterior = importacion.cuentaAnterior;
    // Cantidad añadida.
    const cantidad = importacion.movimientos.length;
    // Explicación del saldo.
    const explicacionSaldo =
      importacion.motivoSaldo === 'extracto'
        ? t('Es el saldo que indica el banco el {0}, más lo que hayas apuntado después.', fechaCorta(importacion.hasta ?? ''))
        : importacion.motivoSaldo === 'movimientos'
          ? t('El extracto no indica el saldo final: se han sumado los ingresos y restado los gastos añadidos.')
          : t('El extracto es de hace más de {0} días (o anterior al último que importaste), así que el saldo no cambia: ese dinero ya está en el saldo de hoy.', DIAS_EXTRACTO_RECIENTE);
    // Dibujamos el resumen.
    return (
      <Pantalla>
        <Tarjeta>
          {/* Icono de éxito. */}
          <GemaIcono icono="checkmark" color={colores.ingreso} tamano={64} tamanoIcono={34} estilo={estilos.circuloGrande} />
          {/* Título. */}
          <Text style={[texto.titulo, estilos.centrado]}>
            {cantidad === 0
              ? t('No había movimientos nuevos')
              : `${cantidad === 1 ? t('Se ha añadido 1 movimiento') : t('Se han añadido {0} movimientos', cantidad)}${anterior ? t(' a {0}', anterior.nombre) : ''}`}
          </Text>
          {/* Cómo se ha reconocido la cuenta. */}
          {reconocida && anterior ? (
            <Text style={[texto.secundario, estilos.centrado]}>
              {reconocida.motivo === 'numero'
                ? t('Cuenta reconocida por su número (···{0}).', numero ?? '')
                : t('Cuenta reconocida por el banco ({0}).', anterior.banco)}
            </Text>
          ) : null}
          {/* Meses actualizados. */}
          {importacion.meses.length > 0 ? (
            <Text style={[texto.secundario, estilos.centrado]}>
              {t('Ya cuentan en el resumen de')}{' '}{importacion.meses.map((m) => mesEnFrase(nombreMes(m))).join(', ')}{' '}{t('y en el análisis del año.')}</Text>
          ) : null}
          {/* Saldo de la cuenta. */}
          {anterior && importacion.saldoNuevo !== null ? (
            <View style={estilos.cajaSaldo}>
              <FilaDato etiqueta={t('Saldo de {0} antes', anterior.nombre)} valor={dinero(anterior.saldo)} />
              <FilaDato etiqueta={t('Saldo ahora')} valor={dinero(importacion.saldoNuevo)} destacado />
              <Text style={[texto.secundario, estilos.pista]}>{explicacionSaldo}</Text>
            </View>
          ) : null}
          {/* Lo que no se ha añadido o se ha enlazado. */}
          {importacion.duplicados > 0 ? (
            <FilaDato etiqueta={t('Ya estaban en la app (no se repiten)')} valor={String(importacion.duplicados)} />
          ) : null}
          {importacion.traspasos > 0 ? (
            <FilaDato etiqueta={t('Traspasos entre tus cuentas (no son gastos)')} valor={String(importacion.traspasos)} />
          ) : null}
          {importacion.fijos > 0 ? <FilaDato etiqueta={t('Pagos y cobros de tus fijos')} valor={String(importacion.fijos)} /> : null}
          {/* Suscripciones detectadas en lo importado (1.7). */}
          <AvisoSuscripciones />
          {/* Botones para ver el resultado. */}
          <Boton titulo={t('Ver el resumen de {0}', mesEnFrase(nombreMes(ultimo)))} icono="pie-chart-outline" onPress={() => verMes('/resumen', ultimo)} />
          <Boton titulo={t('Ver los movimientos')} icono="list-outline" variante="secundario" onPress={() => verMes('/movimientos', ultimo)} />
          <Boton titulo={t('Importar otro extracto')} icono="document-attach-outline" variante="texto" onPress={otroExtracto} />
        </Tarjeta>

        {/* Lista de lo añadido, por meses. */}
        {importacion.meses.map((mes) => {
          // Movimientos añadidos de ese mes.
          const delMes = importacion.movimientos.filter((m) => mesDeFecha(m.fecha) === mes);
          // Tarjeta del mes.
          return (
            <Tarjeta key={mes} titulo={nombreMes(mes)} derecha={<Text style={texto.secundario}>{delMes.length}</Text>}>
              {delMes.map((m) => {
                // Categoría del movimiento.
                const categoria = buscarCategoria(m.categoriaId);
                // ¿Es un gasto?
                const esGasto = m.tipo === 'gasto';
                // Fila.
                return (
                  <FilaLista
                    key={m.id} // Clave única.
                    icono={categoria.icono} // Icono de la categoría.
                    colorIcono={categoria.color} // Color de la categoría.
                    titulo={m.nota || categoria.nombre} // Concepto.
                    subtitulo={`${fechaCorta(m.fecha)} · ${categoria.nombre}`} // Fecha y categoría.
                    valor={`${esGasto ? '−' : '+'}${dinero(m.importe)}`} // Importe.
                    colorValor={esGasto ? colores.gasto : colores.ingreso} // Color.
                  />
                );
              })}
            </Tarjeta>
          );
        })}

        {/* Deshacer. */}
        {cantidad > 0 || importacion.saldoNuevo !== (anterior?.saldo ?? null) ? (
          <Tarjeta>
            <Text style={texto.secundario}>
              {t('¿Algo no cuadra? Puedes cambiar cualquier movimiento desde Movimientos, o deshacer toda la importación.')}</Text>
            <Boton titulo={t('Deshacer la importación')} icono="arrow-undo-outline" variante="peligro" onPress={deshacer} />
          </Tarjeta>
        ) : null}
      </Pantalla>
    );
  }

  // ---------------------------------------------------------------------------
  // FASES DE INICIO, LECTURA Y REVISIÓN.
  // ---------------------------------------------------------------------------
  return (
    <Pantalla>
      {/* Tarjeta de inicio: cuenta y botón para elegir el PDF (en revisión se puede cambiar la cuenta). */}
      <Tarjeta titulo={t('Extracto del banco')} icono="document-text-outline">
        {/* Explicación (solo antes de leer). */}
        {fase !== 'revision' ? (
          <Text style={texto.secundario}>
            {t('Elige el PDF del extracto que te da tu banco: sus gastos e ingresos se añaden solos a la cuenta, en los meses que correspondan, y el saldo de la cuenta se pone al día. Lo que ya hayas apuntado no se repite. El PDF se lee en tu móvil: no se envía a ningún sitio.')}</Text>
        ) : null}
        {/* Cuenta del extracto (si hay cuentas). */}
        {cuentas.length > 0 ? (
          <SelectorOpciones<string>
            etiqueta={t('¿De qué cuenta es el extracto?')}
            opciones={cuentas.map((c) => ({ valor: c.id, etiqueta: c.nombre, icono: infoTipoCuenta(c.tipo).icono, color: c.color }))}
            valor={cuentaId}
            onCambiar={elegirCuenta}
          />
        ) : (
          <Text style={texto.secundario}>{t('No tienes cuentas: los movimientos se añadirán sin cuenta.')}</Text>
        )}
        {/* Revisar antes de añadir (solo antes de leer). */}
        {fase !== 'revision' ? (
          <Interruptor
            titulo={t('Revisar antes de añadir')}
            descripcion={t('Muestra la lista para quitar movimientos o cambiar su categoría antes de añadirlos.')}
            valor={revisar}
            onCambiar={setRevisar}
          />
        ) : null}
        {/* Botón para elegir el PDF, o aviso si no se puede en esta versión. */}
        {PUEDE_LEER_PDF ? (
          fase === 'leyendo' ? (
            // Leyendo: indicador de carga.
            <View style={estilos.leyendo}>
              <ActivityIndicator color={colores.primario} />
              <Text style={texto.secundario}>{t('Leyendo el extracto…')}</Text>
            </View>
          ) : (
            // Botón para elegir (otro) PDF.
            <Boton
              titulo={fase === 'revision' ? t('Elegir otro PDF') : t('Elegir el PDF del extracto')}
              icono="document-attach-outline"
              variante={fase === 'revision' ? 'secundario' : 'primario'}
              onPress={elegirPdf}
            />
          )
        ) : (
          // App nativa: aún no se puede.
          <Text style={texto.secundario}>{t('Importar extractos solo está disponible en la web app (la que se instala desde Safari).')}</Text>
        )}
        {/* Mensaje informativo. */}
        {informacion ? (
          <View style={[estilos.aviso, tinte(colores.primario, esPaletaOscura(colores))]}>
            <Icono nombre="information-circle-outline" tamano={18} color={colores.primario} />
            <Text style={[texto.normal, estilos.flexible]}>{informacion}</Text>
          </View>
        ) : null}
        {/* Mensaje de error. */}
        {error ? (
          <View style={[estilos.aviso, tinte(colores.gasto, esPaletaOscura(colores))]}>
            <Icono nombre="alert-circle-outline" tamano={18} color={colores.gasto} />
            <Text style={[texto.normal, estilos.flexible]}>{error}</Text>
          </View>
        ) : null}
      </Tarjeta>

      {/* Consejos (solo al principio). */}
      {fase === 'inicio' && !error ? (
        <Tarjeta titulo={t('Cómo funciona')} icono="bulb-outline">
          <Text style={texto.secundario}>{t('• Descarga el extracto en PDF desde la web o la app de tu banco (no una foto).')}</Text>
          <Text style={texto.secundario}>{t('• Funciona con la mayoría de bancos: cada movimiento debe tener su fecha y su importe.')}</Text>
          <Text style={texto.secundario}>
            {t('• El saldo de la cuenta pasa a ser el saldo final del extracto. Si el extracto es antiguo, el saldo no cambia, pero sus movimientos sí cuentan en el análisis de esos meses y del año.')}</Text>
          <Text style={texto.secundario}>
            {t('• Los traspasos a tus otras cuentas (ahorro, bróker…) no cuentan como gastos, y los pagos de tus fijos se marcan como pagados.')}</Text>
          <Text style={texto.secundario}>
            {t('• Apunta el IBAN de tus cuentas (al editarlas): la app reconocerá sola la cuenta del extracto y sabrá qué transferencias van a tus otras cuentas (no son gasto) y cuáles a otras personas (sí lo son).')}</Text>
        </Tarjeta>
      ) : null}

      {/* Revisión: no se ha encontrado nada. */}
      {fase === 'revision' && filas.length === 0 ? (
        <Tarjeta titulo={t('No se han encontrado movimientos')} icono="search-outline">
          <Text style={texto.secundario}>
            {t('La app busca líneas que empiecen por una fecha y tengan un importe, y en «')}{archivo}{t('» no ha encontrado ninguna. Prueba a descargar el extracto en otro formato desde tu banco (por ejemplo, «movimientos de la cuenta» en PDF).')}</Text>
        </Tarjeta>
      ) : null}

      {/* Revisión: resumen y botón de añadir. */}
      {fase === 'revision' && filas.length > 0 && analisis ? (
        <>
          <Tarjeta titulo={t('Revisa los movimientos')} icono="checkmark-done-outline">
            {/* Archivo y periodo. */}
            <Text style={texto.secundario} numberOfLines={2}>
              {t('{0} · del {1} al {2}', archivo, fechaCorta(analisis.desde ?? ''), fechaCorta(analisis.hasta ?? ''))}
            </Text>
            {/* Recuento. */}
            <FilaDato etiqueta={t('Movimientos encontrados')} valor={String(filas.length)} />
            <FilaDato etiqueta={t('Ya estaban en la app')} valor={String(duplicados)} />
            {fijos > 0 ? <FilaDato etiqueta={t('Cobros y pagos de tus fijos')} valor={String(fijos)} /> : null}
            {traspasos > 0 ? <FilaDato etiqueta={t('Traspasos entre tus cuentas')} valor={String(traspasos)} /> : null}
            <FilaDato etiqueta={t('Se van a añadir')} valor={String(elegidas.length)} destacado />
            {/* Cómo quedará el saldo. */}
            {datosCuenta && saldoPrevisto ? (
              <>
                <Separador />
                <FilaDato
                  etiqueta={t('Saldo de {0}', datosCuenta.nombre)}
                  valor={
                    saldoPrevisto.motivo === 'antiguo'
                      ? t('{0} (no cambia)', dinero(datosCuenta.saldo))
                      : `${dinero(datosCuenta.saldo)} → ${dinero(saldoPrevisto.saldo)}`
                  }
                />
              </>
            ) : null}
            {/* Botón principal. */}
            <Boton
              titulo={elegidas.length === 1 ? t('Añadir 1 movimiento') : t('Añadir {0} movimientos', elegidas.length)}
              icono="add-circle-outline"
              onPress={() => anadir(elegidas, coincidencias, cuenta, analisis, numero, ibanLeido)}
            />
            {/* Pista de uso. */}
            <Text style={[texto.secundario, estilos.pista]}>
              {t('Toca un movimiento para cambiar su categoría o si es gasto o ingreso. La casilla decide si se añade.')}</Text>
          </Tarjeta>

          {/* Una tarjeta por mes con sus movimientos. */}
          {meses.map((mes) => {
            // Filas de ese mes.
            const delMes = filas.filter((f) => mesDeFecha(f.fecha) === mes);
            // Cuántas se añadirán.
            const elegidasMes = delMes.filter((f) => incluida(f.id)).length;
            // Tarjeta del mes.
            return (
              <Tarjeta
                key={mes} // Clave única.
                titulo={nombreMes(mes)} // "Noviembre 2026".
                derecha={<Text style={texto.secundario}>{t('{0} de {1}', elegidasMes, delMes.length)}</Text>} // Recuento.
              >
                {/* Filas del mes. */}
                <View style={estilos.lista}>
                  {delMes.map((fila) => {
                    // Coincidencia de la fila.
                    const coincidencia = coincidencias[fila.id];
                    // Nombre del fijo enlazado.
                    const nombreFijo = recurrentes.find((r) => r.id === coincidencia?.recurrenteId)?.nombre ?? null;
                    // Fila con sus acciones.
                    return (
                      <FilaExtracto
                        key={fila.id} // Clave única.
                        fila={fila} // Datos.
                        coincidencia={coincidencia} // Qué pasa con ella.
                        nombreFijo={nombreFijo} // Fijo enlazado.
                        incluida={incluida(fila.id)} // Si se añade.
                        abierta={abierta === fila.id} // Si el editor está abierto.
                        onIncluir={() => cambiarFila(fila.id, { incluir: !incluida(fila.id) })} // Casilla.
                        onAbrir={() => setAbierta(abierta === fila.id ? null : fila.id)} // Editor.
                        onTipo={(tipo) => cambiarFila(fila.id, { tipo, categoriaId: adivinarCategoria(fila.concepto, tipo) })} // Tipo.
                        onCategoria={(categoriaId) => cambiarFila(fila.id, { categoriaId })} // Categoría.
                      />
                    );
                  })}
                </View>
              </Tarjeta>
            );
          })}

          {/* Botón final repetido (para no tener que volver arriba). */}
          <Boton
            titulo={elegidas.length === 1 ? t('Añadir 1 movimiento') : t('Añadir {0} movimientos', elegidas.length)}
            icono="add-circle-outline"
            onPress={() => anadir(elegidas, coincidencias, cuenta, analisis, numero, ibanLeido)}
          />
        </>
      ) : null}
    </Pantalla>
  );
}

// Estilos de la pantalla (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Fila del indicador de lectura.
  leyendo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: espacio.s, paddingVertical: espacio.m },
  // Aviso de error o información.
  aviso: { flexDirection: 'row', alignItems: 'flex-start', gap: espacio.s, borderRadius: radio.m, padding: espacio.m },
  // Elemento que ocupa el espacio libre.
  flexible: { flex: 1 },
  // Pista pequeña.
  pista: { fontSize: tipografia.pequeno },
  // Lista de filas.
  lista: { gap: 2, marginHorizontal: -espacio.xs },
  // Círculo grande del icono de éxito.
  circuloGrande: { alignSelf: 'center' }, // Centrado en la tarjeta.
  // Texto centrado.
  centrado: { textAlign: 'center' },
  // Caja del saldo de la cuenta.
  cajaSaldo: { backgroundColor: c.relleno, gap: espacio.xs, borderRadius: radio.m, padding: espacio.m },
}));
