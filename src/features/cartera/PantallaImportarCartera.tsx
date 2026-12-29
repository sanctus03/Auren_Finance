// =============================================================================
// PANTALLA «IMPORTAR CARTERA»
// -----------------------------------------------------------------------------
// Lee el PDF «X-Ray de Cartera» de Morningstar (el que da MyInvestor) y crea la
// cartera de una cuenta de inversión. Pasos: elegir → leyendo → revisar →
// guardado. El PDF solo trae porcentajes: el usuario escribe cuánto vale hoy
// todo y la app reparte y estima las participaciones. Se puede deshacer.
// =============================================================================

// Navegación y parámetros de la ruta.
import { router, useLocalSearchParams } from 'expo-router';
// Estado local.
import { useState } from 'react';
// Componentes básicos de React Native.
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { HojaInferior } from '@/compartido/componentes/HojaInferior'; // Hoja que sube.
import { Icono } from '@/compartido/componentes/Icono'; // Iconos.
import { EstadoVacio, FilaDato, Separador } from '@/compartido/componentes/Listas'; // Estado vacío y filas.
import { Pantalla } from '@/compartido/componentes/Pantalla'; // Pantalla base.
import { SelectorOpciones } from '@/compartido/componentes/SelectorOpciones'; // Selector de cuenta.
import { Tarjeta } from '@/compartido/componentes/Tarjeta'; // Tarjeta.
// Fechas.
import { aDate, fechaCorta, hoyTexto, mesActual } from '@/compartido/fechas';
// Números.
import { importeATexto, parsearImporte, porcentajeATexto } from '@/compartido/formato';
// Traducción de los textos al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Tema visual.
import { crearEstilos, espacio, esPaletaOscura, radio, tinte, useTema } from '@/compartido/tema';
// Ids nuevos.
import { crearId } from '@/compartido/utilidades';
// Datos de la app y cuentas con su cartera.
import { useAlmacen } from '@/datos/almacen';
import { useCuentasValoradas } from '@/datos/useCuentasValoradas'; // Cuentas valoradas.
// Formato de dinero.
import { useMoneda } from '@/datos/useMoneda';
// Aspecto de las cuentas.
import { infoTipoCuenta } from '@/features/cuentas/tipos';
// Lectura del PDF.
import { elegirYLeerPdf, ErrorPdf, PUEDE_LEER_PDF } from '@/features/extractos/leerPdf';
// Campo para importes (tapado en modo privado).
import { CampoImporte } from '@/features/privacidad/CampoImporte';

// Buscador de valores.
import { BuscadorValores } from './BuscadorValores';
// Cálculos.
import { clavePrecio, posicionesDeCuenta } from './calculos';
// Saber qué PDF se ha elegido.
import { clasificarPdf } from './clasificarPdf';
// Preparar las posiciones.
import { nombreVisible, prepararImportacionCartera, type EleccionValor } from './importacion';
// El informe leído.
import type { InformeCartera } from './informeMorningstar';
// Precios.
import { pedirPrecios, VALORES_POR_PETICION, type ResultadoBusqueda } from './precios/api';
// Tipos.
import type { Posicion, PrecioMercado, TipoPosicion } from './tipos';

// Días a partir de los que se avisa de que el informe es antiguo.
const DIAS_INFORME_ANTIGUO = 15;

// Problema al leer el archivo.
interface Problema {
  mensaje: string; // Qué pasa.
  esExtracto?: boolean; // ¿Parece un extracto del banco?
}

// Lo que se ha guardado (para enseñarlo y poder deshacerlo).
interface Guardado {
  cuentaId: string; // Cuenta.
  antes: Posicion[]; // Cartera anterior.
  saldoAntes: number; // Efectivo anterior.
  conMercado: number; // Siguen el precio de mercado.
  fijas: number; // Con valor fijo.
  pendientes: number; // Con mercado pero sin precio todavía.
}

// Elección del usuario para una posición (con el tipo del resultado elegido).
type Eleccion = EleccionValor & { tipo: TipoPosicion };

// Componente de la pantalla.
export default function PantallaImportarCartera() {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos.
  const estilos = useEstilos();
  // Importes (tapados en modo privado).
  const dinero = useMoneda();
  // Cuenta indicada en la ruta.
  const parametros = useLocalSearchParams<{ cuenta?: string }>();
  // Datos de la app.
  const cuentas = useAlmacen((estado) => estado.cuentas); // Cuentas guardadas.
  const posiciones = useAlmacen((estado) => estado.posiciones); // Inversiones.
  const moneda = useAlmacen((estado) => estado.moneda); // Moneda.
  const reemplazarCartera = useAlmacen((estado) => estado.reemplazarCartera); // Sustituir la cartera.
  const aplicarPrecios = useAlmacen((estado) => estado.aplicarPrecios); // Guardar precios.
  const valoradas = useCuentasValoradas(); // Cuentas con su cartera.
  // Cuentas en las que se puede importar.
  const inversiones = cuentas.filter((c) => c.tipo === 'inversion');

  // Cuenta elegida.
  const [cuentaId, setCuentaId] = useState(parametros.cuenta ?? '');
  // Fase.
  const [fase, setFase] = useState<'elegir' | 'leyendo' | 'revisar' | 'guardado'>('elegir');
  // Problema al leer.
  const [problema, setProblema] = useState<Problema | null>(null);
  // Informe leído.
  const [informe, setInforme] = useState<InformeCartera | null>(null);
  // Valor total escrito.
  const [total, setTotal] = useState('');
  // Elecciones del usuario, por nombre del informe (valen mientras dure la visita: también tras deshacer o elegir otro PDF).
  const [elecciones, setElecciones] = useState<Record<string, Eleccion>>({});
  // Posición cuyo valor se está buscando.
  const [buscando, setBuscando] = useState<string | null>(null);
  // ¿Guardando?
  const [guardando, setGuardando] = useState(false);
  // ¿Se ha intentado guardar?
  const [intentado, setIntentado] = useState(false);
  // Resultado.
  const [guardado, setGuardado] = useState<Guardado | null>(null);
  // Aviso tras deshacer.
  const [deshecho, setDeshecho] = useState(false);

  // La cuenta elegida; si no vale, la primera de inversión.
  const cuenta = cuentas.find((c) => c.id === cuentaId) ?? inversiones[0];
  // Selector de cuenta (solo si no venía fijada en la ruta).
  const eligeCuenta = !cuentas.some((c) => c.id === parametros.cuenta);
  // Cartera que tiene ahora.
  const actuales = cuenta ? posicionesDeCuenta(posiciones, cuenta.id) : [];
  // Total leído.
  const leido = parsearImporte(total);
  // ¿Vale para repartir?
  const totalValido = leido !== null && leido > 0;

  // Prepara las posiciones con las elecciones y los precios dados.
  function preparar(conPrecios: Record<string, PrecioMercado>, valorTotal: number) {
    const resultado = prepararImportacionCartera({ // La misma preparación para la vista previa y para guardar.
      informe: informe as InformeCartera, // Informe.
      valorTotal, // Valor de todo.
      cuentaId: cuenta.id, // Cuenta.
      actuales, // Lo que hay.
      isines: elecciones, // Elecciones.
      precios: conPrecios, // Precios.
      moneda, // Moneda.
      hoy: hoyTexto(), // Hoy.
      crearId, // Ids nuevos.
    });
    // El tipo del resultado elegido decide dónde se busca su precio.
    const conTipo = resultado.posiciones.map((p, i) => {
      const elegida = elecciones[(informe as InformeCartera).posiciones[i].nombre]; // Lo elegido para su nombre del informe (el guardado puede ser otro).
      return elegida ? { ...p, tipo: elegida.tipo } : p; // Con su tipo.
    });
    return { ...resultado, posiciones: conTipo }; // Con los tipos corregidos.
  }

  // Vista previa (sin precios: solo importes e identificación).
  const previa = fase === 'revisar' && informe && cuenta ? preparar({}, totalValido ? leido : 0) : null;

  // Elige y lee el PDF.
  async function elegirPdf() {
    setProblema(null); // Fuera mensajes anteriores.
    setDeshecho(false); // Fuera el aviso de deshecho.
    try {
      const pdf = await elegirYLeerPdf(() => setFase('leyendo')); // Selector y lectura.
      if (!pdf) return setFase('elegir'); // Cancelado.
      const leidoPdf = clasificarPdf(pdf.lineas, Number(mesActual().slice(0, 4))); // ¿Qué es?
      if (leidoPdf.clase !== 'informe') { // No se ha leído nada.
        const esExtracto = leidoPdf.clase === 'extracto'; // ¿Tiene movimientos?
        setProblema({ // Se explica qué es.
          mensaje: // Frase según lo que sea.
            leidoPdf.clase === 'informe-vacio' // Informe sin filas legibles.
              ? t('Es un informe de cartera, pero no se ha podido leer ninguna posición.') // Se dice.
              : esExtracto // Extracto del banco.
                ? t('Este PDF no es un informe de cartera: parece un extracto del banco.') // Se dice.
                : t('Este PDF no es un informe de cartera.'), // Otra cosa.
          esExtracto, // Para ofrecer importarlo como tal.
        });
        return setFase('elegir'); // Vuelta a elegir.
      }
      const resultado = leidoPdf.informe; // El informe.
      setInforme(resultado); // Se guarda lo leído.
      setIntentado(false); // Sin errores todavía.
      // El valor actual de la cuenta, si lo hay, como punto de partida.
      const actual = valoradas.find((c) => c.id === cuenta.id)?.saldo ?? 0;
      setTotal(actual > 0 ? importeATexto(actual) : ''); // Total ya escrito (o vacío).
      setFase('revisar'); // A revisar.
    } catch (error) { // El archivo no se ha podido leer.
      const codigo = error instanceof ErrorPdf ? error.codigo : 'no-valido'; // Qué ha pasado.
      setProblema({ // Se enseña el porqué.
        mensaje: // Frase según el problema.
          codigo === 'protegido' // Con contraseña.
            ? t('El PDF tiene contraseña. Descárgalo de nuevo sin contraseña y vuelve a probar.') // Cómo resolverlo.
            : codigo === 'sin-texto' // Sin texto.
              ? t('Este PDF no tiene texto: parece una foto o un escaneo. Descarga el informe desde MyInvestor.') // Cómo resolverlo.
              : codigo === 'demasiado-largo' // Enorme.
                ? t('El PDF es demasiado largo. Elige uno de menos de 300 páginas.') // Cómo resolverlo.
                : t('No se ha podido abrir el archivo. Comprueba que es un PDF y vuelve a probar.'), // Archivo no válido.
      });
      setFase('elegir'); // Vuelta a elegir.
    }
  }

  // Pide los precios y guarda la cartera.
  async function guardar() {
    setIntentado(true); // Desde ahora se ven los errores.
    if (!previa || !totalValido) return; // Falta el total.
    setGuardando(true); // Botón en espera.
    // Valores con mercado.
    const valores = previa.posiciones.flatMap((p) => {
      const clave = clavePrecio(p); // Su clave.
      return clave ? [{ clave, tipo: p.tipo }] : []; // Solo las que tienen mercado.
    });
    const nuevos: PrecioMercado[] = []; // Precios que lleguen.
    try {
      for (let i = 0; i < valores.length; i += VALORES_POR_PETICION) nuevos.push(...(await pedirPrecios(valores.slice(i, i + VALORES_POR_PETICION), moneda)).precios); // Por tandas.
    } catch { // Sin conexión o sin sesión.
      // Sin precios se guarda igual: quedarán esperando.
    }
    const conocidos = { ...useAlmacen.getState().precios, ...Object.fromEntries(nuevos.map((p) => [p.clave, p])) }; // Todos los precios.
    const final = preparar(conocidos, leido as number); // Con participaciones estimadas.
    // Lo que había, para deshacer.
    const antes = posicionesDeCuenta(useAlmacen.getState().posiciones, cuenta.id);
    const saldoAntes = useAlmacen.getState().cuentas.find((c) => c.id === cuenta.id)?.saldo ?? 0; // Efectivo que había.
    reemplazarCartera(cuenta.id, final.posiciones, 0); // Todo el valor está en las posiciones.
    aplicarPrecios(nuevos); // Se guardan los precios.
    setGuardado({ // Resumen de lo guardado.
      cuentaId: cuenta.id, // Cuenta.
      antes, // Cartera anterior.
      saldoAntes, // Efectivo anterior.
      conMercado: final.posiciones.filter((p) => clavePrecio(p)).length, // Siguen el mercado.
      fijas: final.sinMercado, // Valor fijo.
      pendientes: final.posiciones.filter((p) => clavePrecio(p) && p.participaciones === null).length, // Sin precio aún.
    });
    setGuardando(false); // Terminado.
    setFase('guardado'); // Pantalla del resultado.
  }

  // Deja la cartera como estaba.
  function deshacer() {
    if (!guardado) return; // Nada que deshacer.
    reemplazarCartera(guardado.cuentaId, guardado.antes, guardado.saldoAntes); // Cartera y efectivo de antes.
    setGuardado(null); // Se olvida el resultado.
    setDeshecho(true); // Se avisa.
    setFase('elegir'); // Vuelta al principio.
  }

  // Elige un resultado para la posición que se está buscando.
  function elegirValor(r: ResultadoBusqueda) {
    if (!buscando) return; // Sin posición elegida, nada.
    setElecciones((antes) => ({ ...antes, [buscando]: { isin: r.isin, simbolo: r.simbolo, tipo: r.tipo } })); // Se apunta lo elegido.
    setBuscando(null); // Se cierra la hoja.
  }

  // Quita la elección de la posición que se está buscando.
  function quitarEleccion() {
    setElecciones((antes) => Object.fromEntries(Object.entries(antes).filter(([nombre]) => nombre !== buscando))); // Todas menos esta.
    setBuscando(null); // Se cierra la hoja.
  }

  // Sin cuentas de inversión: hay que crear una.
  if (!cuenta) {
    return (
      // Pantalla mínima.
      <Pantalla>
        {/* Tarjeta. */}
        <Tarjeta>
          {/* Explicación. */}
          <EstadoVacio icono="trending-up-outline" titulo={t('No tienes cuentas de inversión')} mensaje={t('Crea primero una cuenta de tipo «Inversión».')}>
            {/* Crear la cuenta ya de tipo inversión. */}
            <Boton titulo={t('Crear cuenta de inversión')} icono="add" onPress={() => router.push({ pathname: '/editar-cuenta/[id]', params: { id: 'nueva', tipo: 'inversion' } })} />
          </EstadoVacio>
        </Tarjeta>
      </Pantalla>
    );
  }

  // Resultado.
  if (fase === 'guardado' && guardado) {
    return (
      // Pantalla del resultado.
      <Pantalla>
        {/* Resumen. */}
        <Tarjeta titulo={t('Cartera importada')} icono="checkmark-circle-outline">
          {/* Cuántas siguen el mercado. */}
          <FilaDato etiqueta={t('Siguen el precio de mercado')} valor={String(guardado.conMercado)} />
          {/* Cuántas tienen valor fijo. */}
          <FilaDato etiqueta={t('Quedan con valor fijo')} valor={String(guardado.fijas)} />
          {guardado.pendientes > 0 ? ( // ¿Falta algún precio?
            <Text style={texto.secundario}>{t('Aún sin precio: {0}. Sus participaciones se calcularán cuando llegue.', guardado.pendientes)}</Text> // Se dice cuántos.
          ) : null}
          {/* Las participaciones son aproximadas. */}
          <Text style={texto.secundario}>{t('Las participaciones son una estimación a partir del porcentaje: puedes poner las exactas tocando cada inversión.')}</Text>
          {/* Acceso directo a la cuenta. */}
          <Boton titulo={t('Ver la cuenta')} icono="pie-chart-outline" onPress={() => router.dismissTo({ pathname: '/cuenta/[id]', params: { id: guardado.cuentaId } })} />
          {/* Deshacer todo. */}
          <Boton titulo={t('Deshacer')} icono="arrow-undo-outline" variante="peligro" onPress={deshacer} />
        </Tarjeta>
      </Pantalla>
    );
  }

  // ¿El informe es antiguo?
  const antiguo = !!informe?.fecha && (aDate(hoyTexto()).getTime() - aDate(informe.fecha).getTime()) / 86_400_000 > DIAS_INFORME_ANTIGUO;

  // Elegir y revisar.
  return (
    // Pantalla principal.
    <Pantalla>
      {/* Archivo y cuenta. */}
      <Tarjeta titulo={t('Informe de cartera')} icono="document-text-outline">
        {fase !== 'revisar' ? ( // Explicación (antes de revisar).
          // Texto de apoyo.
          <Text style={texto.secundario}>
            {/* Qué PDF es y adónde va. */}
            {t('En MyInvestor, descarga el informe «X-Ray de Cartera» de Morningstar en PDF y elígelo aquí. Se lee en tu dispositivo y no se envía a ningún sitio: solo se consultan los precios de los ISIN.')}
          </Text>
        ) : null}
        {eligeCuenta && inversiones.length > 0 ? ( // ¿Se puede elegir cuenta?
          <SelectorOpciones<string> // Selector.
            etiqueta={t('¿En qué cuenta?')} // Pregunta.
            opciones={inversiones.map((c) => ({ valor: c.id, etiqueta: c.nombre, icono: infoTipoCuenta(c.tipo).icono, color: c.color }))} // Cuentas de inversión.
            valor={cuenta.id} // La elegida.
            onCambiar={setCuentaId} // Al cambiar.
          />
        ) : (
          <FilaDato etiqueta={t('Cuenta')} valor={cuenta.nombre} /> // Cuenta fijada.
        )}
        {!PUEDE_LEER_PDF ? ( // App nativa.
          <Text style={texto.secundario}>{t('Importar el PDF solo está disponible en la web app.')}</Text> // No se puede leer aquí.
        ) : fase === 'leyendo' ? ( // ¿Leyendo?
          // Indicador de carga.
          <View style={estilos.leyendo}>
            {/* Rueda. */}
            <ActivityIndicator color={colores.primario} />
            {/* Texto. */}
            <Text style={texto.secundario}>{t('Leyendo el informe…')}</Text>
          </View>
        ) : (
          <Boton // Botón del archivo.
            titulo={fase === 'revisar' ? t('Elegir otro PDF') : t('Elegir el PDF del informe')} // Primer PDF u otro.
            icono="document-attach-outline" // Icono.
            variante={fase === 'revisar' ? 'secundario' : 'primario'} // Menos llamativo si ya hay uno.
            onPress={elegirPdf} // Abre el selector.
          />
        )}
        {deshecho ? ( // Aviso de deshecho.
          // Caja informativa.
          <View style={[estilos.aviso, tinte(colores.primario, esPaletaOscura(colores))]} accessibilityRole="alert">
            {/* Icono. */}
            <Icono nombre="information-circle-outline" tamano={18} color={colores.primario} />
            {/* Frase. */}
            <Text style={[texto.normal, estilos.flexible]}>{t('Importación deshecha: la cartera está como antes.')}</Text>
          </View>
        ) : null}
        {problema ? ( // Problema al leer.
          // Caja de error.
          <View style={[estilos.aviso, tinte(colores.gasto, esPaletaOscura(colores))]} accessibilityRole="alert">
            {/* Icono. */}
            <Icono nombre="alert-circle-outline" tamano={18} color={colores.gasto} />
            {/* Frase. */}
            <Text style={[texto.normal, estilos.flexible]}>{problema.mensaje}</Text>
          </View>
        ) : null}
        {problema?.esExtracto ? ( // Si era un extracto.
          <Boton titulo={t('Importar extracto')} icono="document-attach-outline" variante="secundario" onPress={() => router.replace({ pathname: '/importar-extracto', params: { cuenta: cuenta.id } })} /> // Se ofrece la otra importación.
        ) : null}
      </Tarjeta>

      {/* Revisión. */}
      {previa && informe ? (
        <>
          {/* Fecha y total. */}
          <Tarjeta titulo={t('Valor de hoy')} icono="cash-outline">
            {/* Fecha del informe. */}
            {informe.fecha ? <Text style={texto.secundario}>{t('Informe del {0}', fechaCorta(informe.fecha))}</Text> : null}
            {/* Aviso de antigüedad. */}
            {antiguo ? <Aviso mensaje={t('El informe tiene más de 15 días: los porcentajes pueden haber cambiado.')} /> : null}
            <CampoImporte // Total de la cartera (dinero).
              etiqueta={t('¿Cuánto vale hoy toda tu cartera?')} // Pregunta.
              valor={total} // Lo escrito.
              onCambiar={setTotal} // Al escribir.
              placeholder="0,00" // Ejemplo.
              error={intentado && !totalValido ? t('Escribe el valor total, por ejemplo 1500') : null} // Error.
              ayuda={t('El PDF solo trae porcentajes: escribe el total que enseña tu app.')} // Ayuda.
            />
          </Tarjeta>

          {/* Lista de posiciones. */}
          <Tarjeta titulo={t('Inversiones')} icono="pie-chart-outline" derecha={<Text style={texto.secundario}>{previa.posiciones.length}</Text>}>
            {Math.abs(informe.sumaPesos - 100) > 1 ? ( // ¿Faltan o sobran pesos?
              <Aviso mensaje={t('Los porcentajes leídos suman {0}, no 100. Revisa que estén todas las inversiones.', porcentajeATexto(informe.sumaPesos))} /> // Se avisa.
            ) : null}
            {informe.posiciones.map((leida, i) => { // Una por línea del informe.
              // Cómo queda.
              const preparadaFila = previa.posiciones[i];
              // ¿Identificada?
              const clave = clavePrecio(preparadaFila);
              // La bolsa «Miscellaneous» de Morningstar no es un valor: no se puede buscar.
              const generica = nombreVisible(leida.nombre) !== leida.nombre;
              return (
                // Bloque de la posición.
                <View key={`${leida.nombre}-${i}`} style={estilos.fila}>
                  {/* Separación. */}
                  {i > 0 ? <Separador /> : null}
                  {/* Nombre. */}
                  <Text style={[texto.normal, estilos.nombre]}>{nombreVisible(leida.nombre)}</Text>
                  {/* Peso e importe (tapado en modo privado). */}
                  <FilaDato etiqueta={porcentajeATexto(leida.peso)} valor={totalValido ? dinero(preparadaFila.valorReferencia) : '—'} />
                  {/* Estado y acción. */}
                  <View style={estilos.estado}>
                    {/* Icono distinto además del color. */}
                    <Icono nombre={clave ? 'checkmark-circle' : 'help-circle'} tamano={16} color={clave ? colores.ingreso : colores.aviso} />
                    {/* Estado en palabras. */}
                    <Text style={[texto.secundario, estilos.flexible]}>
                      {/* Qué se sabe de ella. */}
                      {!clave ? (generica ? t('Valor fijo') : t('Sin identificar: valor fijo')) : preparadaFila.isin ? t('ISIN reconocido') : t('Símbolo reconocido')}
                    </Text>
                    {!generica ? ( // ¿Se puede buscar?
                      <Boton // Botón.
                        titulo={clave ? t('Cambiar') : t('Buscar')} // Cambiar o buscar.
                        variante="texto" // Discreto.
                        compacto // Pequeño.
                        onPress={() => setBuscando(leida.nombre)} // Abre la hoja.
                      />
                    ) : null}
                  </View>
                </View>
              );
            })}
          </Tarjeta>

          {/* Qué cambia si ya había cartera. */}
          {actuales.length > 0 ? (
            // Resumen de cambios.
            <Tarjeta titulo={t('Qué va a cambiar')} icono="swap-horizontal-outline">
              {/* Nuevas. */}
              <FilaDato etiqueta={t('Inversiones nuevas')} valor={String(previa.nuevas)} />
              {/* Actualizadas. */}
              <FilaDato etiqueta={t('Actualizadas')} valor={String(previa.cambiadas)} />
              {/* Quitadas. */}
              <FilaDato etiqueta={t('Quitadas')} valor={String(previa.quitadas)} />
              {/* Aviso sobre las escritas a mano. */}
              <Text style={texto.secundario}>{t('Las participaciones que escribiste a mano se sustituyen por las del informe.')}</Text>
              {/* Aviso sobre el efectivo. */}
              {cuenta.saldo !== 0 ? <Text style={texto.secundario}>{t('El efectivo sin invertir ({0}) pasa a 0: el total que escribas ya lo incluye todo.', dinero(cuenta.saldo))}</Text> : null}
            </Tarjeta>
          ) : cuenta.saldo !== 0 ? ( // Sin cartera previa pero con saldo.
            <Text style={texto.secundario}>{t('El total que escribas sustituye al saldo actual de la cuenta.')}</Text> // Se avisa.
          ) : null}

          {/* Guardar. */}
          <Boton titulo={guardando ? t('Guardando…') : t('Guardar cartera')} icono="checkmark" onPress={guardar} deshabilitado={guardando} />
        </>
      ) : null}

      {/* Hoja para buscar el valor de una posición. */}
      <HojaInferior visible={buscando !== null} titulo={t('Buscar el valor')} onCerrar={() => setBuscando(null)}>
        {/* Desplazable. */}
        <ScrollView style={estilos.hoja} keyboardShouldPersistTaps="handled">
          {/* Columna. */}
          <View style={estilos.fila}>
            {/* Qué se está buscando. */}
            <Text style={texto.secundario}>{buscando ?? ''}</Text>
            {/* Buscador. */}
            <BuscadorValores inicial={buscando ?? ''} onElegir={elegirValor} />
            {/* Volver a lo de antes. */}
            {buscando && elecciones[buscando] ? <Boton titulo={t('Quitar lo elegido')} variante="texto" compacto onPress={quitarEleccion} /> : null}
          </View>
        </ScrollView>
      </HojaInferior>
    </Pantalla>
  );
}

// Aviso con icono (no depende solo del color).
function Aviso({ mensaje }: { mensaje: string }) {
  const { colores, texto } = useTema(); // Tema.
  const estilos = useEstilos(); // Estilos.
  return (
    // Caja del aviso.
    <View style={[estilos.aviso, tinte(colores.aviso, esPaletaOscura(colores))]}>
      {/* Icono. */}
      <Icono nombre="warning-outline" tamano={18} color={colores.aviso} />
      {/* Frase. */}
      <Text style={[texto.normal, estilos.flexible]}>{mensaje}</Text>
    </View>
  );
}

// Estilos de la pantalla.
const useEstilos = crearEstilos(() => ({
  // Indicador de lectura.
  leyendo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: espacio.s },
  // Caja de un aviso.
  aviso: { flexDirection: 'row', gap: espacio.s, alignItems: 'flex-start', padding: espacio.m, borderRadius: radio.s },
  // Texto que ocupa el sitio libre.
  flexible: { flex: 1 },
  // Bloque de una inversión.
  fila: { gap: espacio.s },
  // Nombre de la inversión.
  nombre: { fontWeight: '600' },
  // Estado y botón en la misma línea.
  estado: { flexDirection: 'row', alignItems: 'center', gap: espacio.xs },
  // La hoja no pasa de esta altura: lo demás se desplaza.
  hoja: { maxHeight: 440 },
}));
