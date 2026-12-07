// =============================================================================
// APARTADO "PLANTILLAS" DE AJUSTES (REPARTO DE GASTO, AHORRO E INVERSIÓN)
// -----------------------------------------------------------------------------
// Una sola tarjeta desplegable. Cerrada muestra el reparto actual (barra y
// porcentajes de cada sección). Al tocar su cabecera se despliega con:
//   1. Plantillas rápidas (repartos típicos que se aplican y guardan con un
//      toque) y la plantilla "Personalizada".
//   2. Si se toca "Personalizada", se despliega el editor: cada sección en %
//      o en euros, añadir secciones propias (por ejemplo "Viajes") y
//      borrarlas. La suma debe ser 100 %; si no llega (o se pasa), se indica
//      lo que falta por asignar (o lo que sobra) en % y en euros. Los cambios
//      se preparan en un "borrador" y se guardan con "Guardar reparto".
//   3. Un poco más abajo, sobre qué se aplican los porcentajes (todos los
//      ingresos o lo que queda tras los gastos fijos).
//   4. Vista previa con los datos del mes actual.
// =============================================================================

// useState guarda el borrador del reparto mientras se edita.
import { useState } from 'react';
// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Componentes compartidos.
import { BarraSegmentada } from '@/compartido/componentes/Barras';
import { Boton } from '@/compartido/componentes/Boton';
import { Icono } from '@/compartido/componentes/Icono';
import { FilaDato, Separador } from '@/compartido/componentes/Listas';
import { SelectorOpciones } from '@/compartido/componentes/SelectorOpciones';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Fechas.
import { hoyTexto, mesActual, nombreMes, mesEnFrase } from '@/compartido/fechas';
// Formato de porcentajes y símbolo de la moneda.
import { porcentajeATexto, simboloMoneda } from '@/compartido/formato';
// Tema visual.
import { crearEstilos, espacio, esPaletaOscura, radio, tinte, tipografia, useTema } from '@/compartido/tema';
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from '@/compartido/componentes/Pulsable';
// Crear identificadores.
import { crearId } from '@/compartido/utilidades';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Formato de dinero.
import { useMoneda } from '@/datos/useMoneda';
// Cálculo del resumen del mes (para la vista previa y para pasar de euros a %).
import { calcularResumenMes } from '@/features/resumen/capacidad';
// Color de cada sección.
import { colorSeccion } from './aspecto';
// Cálculos del reparto.
import { aplicarPlantilla, completarConGasto, crearSeccion, esRepartoValido, importeSinAsignar, repartosIguales, sumaReparto } from './calculos';
// Fila de cada sección.
import { FilaSeccion } from './FilaSeccion';
// Rejilla de plantillas (rápidas + personalizada).
import { RejillaPlantillas } from './RejillaPlantillas';
// Tipos.
import type { BaseReparto, PlantillaReparto, Reparto, SeccionReparto } from './tipos';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Burbuja de cristal de color con un icono.
import { GemaIcono } from '@/compartido/componentes/GemaIcono';

// Componente ConfiguracionReparto.
export function ConfiguracionReparto() {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Datos del almacén.
  const reparto = useAlmacen((estado) => estado.reparto); // Reparto guardado.
  const baseReparto = useAlmacen((estado) => estado.baseReparto); // Base guardada.
  const movimientos = useAlmacen((estado) => estado.movimientos); // Movimientos.
  const recurrentes = useAlmacen((estado) => estado.recurrentes); // Ingresos y fijos.
  const cambiarReparto = useAlmacen((estado) => estado.cambiarReparto); // Acción guardar reparto.
  const cambiarBaseReparto = useAlmacen((estado) => estado.cambiarBaseReparto); // Acción cambiar base.
  const moneda = useAlmacen((estado) => estado.moneda); // Moneda elegida.
  // Función para mostrar importes.
  const dinero = useMoneda();
  // ¿Está desplegada la tarjeta?
  const [abierta, setAbierta] = useState(false);
  // ¿Está abierto el editor de la plantilla personalizada?
  const [personalizando, setPersonalizando] = useState(false);
  // Cambios sin guardar: null mientras el usuario no toque nada.
  const [cambios, setCambios] = useState<Reparto | null>(null);
  // Borrador: las secciones que se muestran (los cambios si los hay; si no, las guardadas).
  const borrador = cambios ?? reparto;

  // Suma actual del borrador.
  const suma = sumaReparto(borrador);
  // ¿Suma exactamente 100?
  const valido = esRepartoValido(borrador);
  // ¿Hay cambios sin guardar?
  const cambiado = !repartosIguales(borrador, reparto);
  // Vista previa: cálculo del mes actual con el borrador (aunque no esté guardado).
  const vistaPrevia = calcularResumenMes({ movimientos, recurrentes, reparto: borrador, baseReparto }, mesActual(), hoyTexto());
  // Base del reparto de este mes (para pasar de euros a porcentaje).
  const base = vistaPrevia.baseReparto;
  // Euros de la base que quedan sin asignar (en negativo si se asigna de más).
  const sinAsignar = importeSinAsignar(base, borrador);

  // Cambia una sección del borrador.
  function cambiarSeccion(nueva: SeccionReparto) {
    // Sustituimos la sección con el mismo id.
    setCambios(borrador.map((s) => (s.id === nueva.id ? nueva : s)));
  }
  // Añade una sección propia al final.
  function anadirSeccion() {
    // Nueva sección con 0 % (el usuario le pone nombre y porcentaje).
    setCambios([...borrador, crearSeccion(borrador, crearId())]);
  }
  // Borra una sección propia.
  function eliminarSeccion(id: string) {
    // Quitamos la sección de la lista.
    setCambios(borrador.filter((s) => s.id !== id));
  }
  // Aplica una plantilla rápida y la guarda al momento (cierra el editor y descarta cambios).
  function aplicarRapida(plantilla: PlantillaReparto) {
    // Guardamos el reparto con los porcentajes de la plantilla.
    cambiarReparto(aplicarPlantilla(reparto, plantilla));
    // Sin cambios pendientes.
    setCambios(null);
    // Cerramos el editor personalizado.
    setPersonalizando(false);
  }

  // Guarda el borrador como reparto definitivo.
  function guardar() {
    // Ponemos un nombre a las secciones que se quedaron sin él.
    const limpio = borrador.map((s) => ({ ...s, nombre: s.nombre.trim() || t('Sin nombre') }));
    // Guardamos en el almacén.
    cambiarReparto(limpio);
    // Ya no hay cambios pendientes.
    setCambios(null);
  }

  // Reparto actual en una línea: «Gasto 65 % · Ahorro 20 % · …» (se ve bajo el título y lo leen los lectores de pantalla).
  const resumenReparto = reparto.filter((sec) => sec.porcentaje > 0).map((sec) => `${sec.nombre} ${porcentajeATexto(sec.porcentaje)}`).join(' · ');

  // Dibujamos el bloque: una sola tarjeta desplegable.
  return (
    <Tarjeta>
      {/* Cabecera pulsable: título, reparto actual y flecha. */}
      <Pulsable
        onPress={() => setAbierta((a) => !a)} // Abre o cierra la tarjeta.
        accessibilityRole="button" // Es un botón.
        aria-expanded={abierta} // ¿Abierta?
        accessibilityLabel={`${t('Plantillas del reparto')}. ${resumenReparto}`} // Texto leído: lo mismo que se ve (si está abierta lo dice aria-expanded).
        style={estilos.cabecera} // Estilo (el efecto de pulsar lo pone Pulsable).
      >
        {/* Icono en un círculo. */}
        <GemaIcono icono="flash-outline" tamano={30} tamanoIcono={16} />
        {/* Título y reparto actual. */}
        <View style={estilos.flexible}>
          <Text style={estilos.titulo}>{t('Plantillas del reparto')}</Text>
          <Text style={texto.secundario} numberOfLines={2}>
            {resumenReparto}
          </Text>
        </View>
        {/* Flecha de desplegar. */}
        <Icono nombre={abierta ? 'chevron-up' : 'chevron-down'} tamano={20} color={colores.textoSecundario} />
      </Pulsable>
      {/* Barra con el reparto guardado. */}
      <BarraSegmentada segmentos={reparto.map((sec) => ({ valor: sec.porcentaje, color: colorSeccion(sec, colores) }))} />

      {abierta ? (
        <>
          {/* 1. Plantillas rápidas y personalizada. */}
          <Text style={texto.secundario}>{t('Toca una plantilla rápida para usarla al momento, o «Personalizada» para elegir tú los porcentajes.')}</Text>
          <RejillaPlantillas
            reparto={reparto} // Reparto guardado.
            personalizando={personalizando} // ¿Editor abierto?
            onAplicar={aplicarRapida} // Plantilla rápida.
            onPersonalizar={() => setPersonalizando((p) => !p)} // Abre o cierra el editor.
          />

          {/* 2. Editor de la plantilla personalizada (solo si está abierta). */}
          {personalizando ? (
            <View style={estilos.editor}>
              {/* Título del editor. */}
              <Text style={estilos.subtitulo}>{t('Personaliza tu reparto')}</Text>
              {/* Explicación. */}
              <Text style={texto.secundario}>
                {base > 0
                  ? t('Escribe cada parte en % o en {0}. Las cantidades se calculan sobre {1}, la base del reparto de este mes.', simboloMoneda(moneda), dinero(base))
                  : t('Escribe cada parte en %. Para escribirla en euros, añade antes tus ingresos en la pestaña Plan.')}
              </Text>
              {/* Barra con todas las secciones del borrador. */}
              <BarraSegmentada segmentos={borrador.map((sec) => ({ valor: sec.porcentaje, color: colorSeccion(sec, colores) }))} />
              {/* Una fila por sección. */}
              {borrador.map((seccion) => (
                <FilaSeccion
                  key={seccion.id} // Clave única.
                  seccion={seccion} // Sección.
                  base={base} // Base para los euros.
                  onCambiar={cambiarSeccion} // Al cambiarla.
                  onEliminar={seccion.personalizada ? () => eliminarSeccion(seccion.id) : undefined} // Solo las propias se borran.
                />
              ))}
              {/* Botón para añadir una sección propia. */}
              <Boton titulo={t('Añadir sección')} icono="add-circle-outline" variante="secundario" onPress={anadirSeccion} />
              {/* Indicador de la suma: verde si es 100, naranja si no. */}
              <View style={[estilos.suma, valido ? estilos.sumaValida : estilos.sumaInvalida]}>
                {/* Icono según el estado. */}
                <Icono nombre={valido ? 'checkmark-circle' : 'alert-circle'} color={valido ? colores.ingreso : colores.aviso} />
                {/* Texto según el estado. */}
                <Text style={[texto.normal, estilos.flexible]}>
                  {valido
                    ? t('Total: 100 %. ¡Perfecto!') // Suma correcta.
                    : base <= 0
                      ? suma > 100
                        ? t('Total: {0}. Te sobran {1}.', porcentajeATexto(suma), porcentajeATexto(suma - 100)) // Se pasa (sin base, solo en %).
                        : t('Total: {0}. Te falta asignar {1}.', porcentajeATexto(suma), porcentajeATexto(100 - suma)) // Falta (sin base, solo en %).
                      : suma > 100
                        ? t('Total: {0}. Te sobran {1} ({2}).', porcentajeATexto(suma), porcentajeATexto(suma - 100), dinero(-sinAsignar)) // Se pasa: en % y en euros.
                        : t('Total: {0}. Te falta asignar {1} ({2}).', porcentajeATexto(suma), porcentajeATexto(100 - suma), dinero(sinAsignar))}
                </Text>
              </View>
              {/* Si la suma no es 100, ofrecemos completarla automáticamente con el gasto. */}
              {!valido ? (
                <Boton
                  titulo={t('Ajustar el gasto para llegar a 100 %')}
                  icono="color-wand-outline"
                  variante="secundario"
                  onPress={() => setCambios(completarConGasto(borrador))}
                />
              ) : null}
              {/* Botón de guardar: activo solo si es válido y hay cambios. */}
              <Boton titulo={cambiado ? t('Guardar reparto') : t('Reparto guardado')} icono="save-outline" deshabilitado={!valido || !cambiado} onPress={guardar} />
              {/* Si hay cambios, opción de descartarlos. */}
              {cambiado ? <Boton titulo={t('Descartar cambios')} variante="texto" onPress={() => setCambios(null)} /> : null}
            </View>
          ) : null}

          {/* 3. Elección de la base del reparto (se guarda al momento). */}
          <Separador />
          <View style={estilos.bloque}>
            <Text style={estilos.subtitulo}>{t('¿Sobre qué se aplican los porcentajes?')}</Text>
            {/* Selector con las dos opciones. */}
            <SelectorOpciones<BaseReparto>
              opciones={[
                { valor: 'ingresos', etiqueta: t('Todos mis ingresos') }, // Base = ingresos.
                { valor: 'tras-fijos', etiqueta: t('Lo que queda tras los gastos fijos') }, // Base = ingresos − fijos.
              ]}
              valor={baseReparto}
              onCambiar={cambiarBaseReparto}
            />
            {/* Explicación de la opción elegida. */}
            <Text style={texto.secundario}>
              {baseReparto === 'ingresos'
                ? t('Los porcentajes se calculan sobre todo lo que ingresas. Tus gastos fijos se pagan con la parte de gasto y lo que sobra es para el día a día.')
                : t('Primero se apartan los gastos fijos y los porcentajes se aplican a lo que queda. Toda la parte de gasto es para el día a día.')}
            </Text>
          </View>

          {/* 4. Vista previa con los datos del mes actual. */}
          <Separador />
          <View style={estilos.bloque}>
            <Text style={estilos.subtitulo}>{t('Así quedaría')}{' '}{mesEnFrase(nombreMes(mesActual()))}</Text>
            {/* Si no hay ingresos, lo indicamos. */}
            {vistaPrevia.ingresosTotales <= 0 ? (
              <Text style={texto.secundario}>{t('Añade tus ingresos mensuales en la pestaña Plan para ver la vista previa.')}</Text>
            ) : (
              // Si hay ingresos, mostramos el desglose.
              <>
                {/* Ingresos. */}
                <FilaDato etiqueta={t('Ingresos del mes')} valor={dinero(vistaPrevia.ingresosTotales)} color={colores.ingreso} />
                {/* Fijos. */}
                <FilaDato etiqueta={t('Gastos fijos')} valor={`−${dinero(vistaPrevia.gastosFijos)}`} color={colores.gasto} />
                {/* Base. */}
                <FilaDato etiqueta={t('Base del reparto')} valor={dinero(vistaPrevia.baseReparto)} />
                {/* Una fila por sección (salvo la de gasto, que se explica con el día a día). */}
                {borrador
                  .filter((sec) => sec.id !== 'gasto')
                  .map((sec) => (
                    <FilaDato
                      key={sec.id} // Clave única.
                      punto={colorSeccion(sec, colores)} // Puntito de color.
                      etiqueta={`${sec.nombre || t('Sin nombre')} (${porcentajeATexto(sec.porcentaje)})`} // Nombre y porcentaje.
                      valor={dinero(vistaPrevia.objetivosPorSeccion.find((o) => o.id === sec.id)?.importe ?? 0)} // Dinero.
                    />
                  ))}
                {/* Capacidad de gasto del día a día. */}
                <FilaDato
                  etiqueta={t('Para el día a día')}
                  valor={dinero(vistaPrevia.capacidadGastoVariable)}
                  color={vistaPrevia.capacidadGastoVariable < 0 ? colores.gasto : colores.texto}
                  destacado
                />
                {/* Aviso si los fijos no caben en la parte de gasto. */}
                {vistaPrevia.fijosSuperanPresupuesto ? (
                  <Text style={[texto.secundario, { color: colores.gasto }]}>
                    {t('Tus gastos fijos superan la parte de gasto. Sube el porcentaje de gasto o revisa tus gastos fijos.')}</Text>
                ) : null}
              </>
            )}
          </View>
        </>
      ) : null}
    </Tarjeta>
  );
}

// Estilos del componente (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Cabecera pulsable de la tarjeta.
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  // Título de la tarjeta.
  titulo: { fontSize: tipografia.subtitulo, fontWeight: '700', color: c.texto },
  // Subtítulo de cada bloque dentro de la tarjeta.
  subtitulo: { fontSize: tipografia.normal, fontWeight: '700', color: c.texto },
  // Editor de la plantilla personalizada: solo agrupa las secciones (cada una lleva su propio relleno).
  editor: { gap: espacio.m },
  // Bloque con separación interna.
  bloque: { gap: espacio.s },
  // Elemento que ocupa el espacio sobrante.
  flexible: { flex: 1 },
  // Caja del indicador de suma.
  suma: { flexDirection: 'row', alignItems: 'center', gap: espacio.s, padding: espacio.m, borderRadius: radio.m },
  // Fondo teñido de verde si la suma es 100.
  sumaValida: tinte(c.ingreso, esPaletaOscura(c)),
  // Fondo teñido de naranja si no.
  sumaInvalida: tinte(c.aviso, esPaletaOscura(c)),
}));
