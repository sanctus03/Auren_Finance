// =============================================================================
// SUSCRIPCIONES DETECTADAS · TARJETA DEL PLAN
// -----------------------------------------------------------------------------
// En la pestaña Plan, encima de «Gastos fijos» (solo si hay algo que contar):
//   - Suscripciones detectadas: cargos del mismo comercio que se repiten cada
//     mes («Spotify: 11,99 € al mes desde hace 3 meses»). «Añadir como gasto
//     fijo» lo apunta en el plan (y enlaza sus cargos, para no contarlos dos
//     veces); «Ignorar» no la vuelve a proponer.
//   - Subidas de precio de tus gastos fijos («Netflix ha subido de 12,99 € a
//     13,99 €»): «Actualizar a 13,99 €» cambia el importe previsto; «Ignorar»
//     no vuelve a avisar de esa subida.
// Todo se calcula en el dispositivo con tus movimientos (detectar.ts).
// =============================================================================

// useMemo evita repetir cálculos.
import { useMemo } from 'react';
// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { GemaIcono } from '@/compartido/componentes/GemaIcono';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Fechas.
import { hoyTexto } from '@/compartido/fechas';
// Traducción de los textos.
import { t } from '@/compartido/idioma/traducir';
// Tema visual.
import { crearEstilos, espacio, radio, useTema } from '@/compartido/tema';
// Nuevos ids.
import { crearId } from '@/compartido/utilidades';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Formato de dinero (oculto en modo privado).
import { useMoneda } from '@/datos/useMoneda';
// Datos de la categoría.
import { buscarCategoria } from '@/features/movimientos/categorias';
// Detección de suscripciones y subidas.
import { detectarSuscripciones, fijoDeSuscripcion, subidasDeFijos, type SubidaFijo, type Suscripcion } from './detectar';

// Componente de la tarjeta (nada si no hay suscripciones ni subidas).
export function TarjetaSuscripciones() {
  // Datos del almacén.
  const movimientos = useAlmacen((estado) => estado.movimientos); // Movimientos.
  const recurrentes = useAlmacen((estado) => estado.recurrentes); // Gastos fijos.
  const ignoradas = useAlmacen((estado) => estado.suscripcionesIgnoradas); // Descartadas.
  // Suscripciones y subidas de hoy.
  const { suscripciones, subidas } = useMemo(() => {
    // Día de hoy.
    const hoy = hoyTexto();
    // Las dos listas.
    return { suscripciones: detectarSuscripciones(movimientos, recurrentes, ignoradas, hoy), subidas: subidasDeFijos(movimientos, recurrentes, ignoradas, hoy) };
  }, [movimientos, recurrentes, ignoradas]);
  // Sin nada, no se ve.
  if (suscripciones.length === 0 && subidas.length === 0) return null;
  // Dibujamos la tarjeta.
  return (
    <Tarjeta titulo={t('Suscripciones detectadas')} icono="sparkles-outline">
      {/* Subidas de precio primero (son las más urgentes). */}
      {subidas.map((subida) => (
        <AvisoSubida key={subida.clave} subida={subida} />
      ))}
      {/* Suscripciones nuevas. */}
      {suscripciones.length > 0 ? <ListaSuscripciones suscripciones={suscripciones} /> : null}
    </Tarjeta>
  );
}

// Lista de suscripciones detectadas.
function ListaSuscripciones({ suscripciones }: { suscripciones: Suscripcion[] }) {
  // Textos del modo actual.
  const { texto } = useTema();
  // Explicación y una fila por suscripción.
  return (
    <>
      <Text style={texto.secundario}>{t('Estos cargos se repiten cada mes. Si son suscripciones, apúntalas como gasto fijo y cuadrará tu plan.')}</Text>
      {suscripciones.map((suscripcion) => (
        <FilaSuscripcion key={suscripcion.clave} suscripcion={suscripcion} />
      ))}
    </>
  );
}

// Una suscripción detectada con sus botones.
function FilaSuscripcion({ suscripcion }: { suscripcion: Suscripcion }) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos.
  const estilos = useEstilos();
  // Formato de dinero.
  const dinero = useMoneda();
  // Acciones del almacén.
  const convertirEnFijo = useAlmacen((estado) => estado.convertirEnFijo);
  const ignorarSuscripcion = useAlmacen((estado) => estado.ignorarSuscripcion);
  // Categoría de sus cargos.
  const categoria = buscarCategoria(suscripcion.categoriaId);

  // Crea el gasto fijo y enlaza sus cargos.
  function anadirComoFijo() {
    // Gasto fijo con el último importe, el día, la cuenta y el comercio de sus cargos (ver detectar.ts).
    convertirEnFijo(
      fijoDeSuscripcion(suscripcion, crearId()), // Gasto fijo nuevo.
      suscripcion.movimientoIds, // Sus cargos.
    );
  }

  // Dibujamos la fila.
  return (
    <View style={estilos.caja}>
      {/* Icono, nombre e importe. */}
      <View style={estilos.cabecera}>
        <GemaIcono icono={categoria.icono} color={categoria.color} tamano={34} />
        <View style={estilos.flexible}>
          <Text style={[texto.normal, estilos.fuerte]} numberOfLines={1}>
            {suscripcion.nombre}
          </Text>
          <Text style={texto.secundario}>{t('{0} al mes · {1} meses seguidos', dinero(suscripcion.importe), suscripcion.meses)}</Text>
        </View>
      </View>
      {/* Aviso si el último cargo subió. */}
      {suscripcion.subida ? (
        <Text style={[texto.secundario, { color: colores.aviso }]}>{t('Ha subido de {0} a {1}.', dinero(suscripcion.importeAnterior), dinero(suscripcion.importe))}</Text>
      ) : null}
      {/* Botones. */}
      <View style={estilos.botones}>
        <View style={estilos.flexible}>
          <Boton titulo={t('Añadir como gasto fijo')} icono="add" compacto onPress={anadirComoFijo} />
        </View>
        <Boton titulo={t('Ignorar')} variante="texto" compacto onPress={() => ignorarSuscripcion(suscripcion.clave)} />
      </View>
    </View>
  );
}

// Aviso de subida de precio de un gasto fijo.
function AvisoSubida({ subida }: { subida: SubidaFijo }) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos.
  const estilos = useEstilos();
  // Formato de dinero.
  const dinero = useMoneda();
  // Acciones del almacén.
  const guardarRecurrente = useAlmacen((estado) => estado.guardarRecurrente);
  const ignorarSuscripcion = useAlmacen((estado) => estado.ignorarSuscripcion);
  // Dibujamos el aviso.
  return (
    <View style={estilos.caja}>
      {/* Icono y texto. */}
      <View style={estilos.cabecera}>
        <GemaIcono icono="trending-up" color={colores.aviso} tamano={34} />
        <View style={estilos.flexible}>
          <Text style={[texto.normal, estilos.fuerte]} numberOfLines={1}>
            {t('{0} ha subido', subida.recurrente.nombre)}
          </Text>
          <Text style={texto.secundario}>{t('Tenías previsto {0} y el último cargo fue de {1}.', dinero(subida.recurrente.importe), dinero(subida.importeNuevo))}</Text>
        </View>
      </View>
      {/* Botones. */}
      <View style={estilos.botones}>
        <View style={estilos.flexible}>
          <Boton
            titulo={t('Actualizar a {0}', dinero(subida.importeNuevo))} // Texto.
            icono="refresh" // Icono.
            compacto // Pequeño.
            onPress={() => guardarRecurrente({ ...subida.recurrente, importe: subida.importeNuevo })} // Nuevo importe.
          />
        </View>
        <Boton titulo={t('Ignorar')} variante="texto" compacto onPress={() => ignorarSuscripcion(subida.clave)} />
      </View>
    </View>
  );
}

// Estilos (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Caja tranquila (gris suave) de cada suscripción o aviso.
  caja: { backgroundColor: c.relleno, borderRadius: radio.m, padding: espacio.m, gap: espacio.s },
  // Icono y textos.
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: espacio.m },
  // Ocupa el espacio sobrante.
  flexible: { flex: 1, minWidth: 0 },
  // Texto en negrita.
  fuerte: { fontWeight: '700' },
  // Fila de botones.
  botones: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
}));
