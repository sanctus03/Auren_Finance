// =============================================================================
// TARJETA "TU CAPACIDAD ESTE MES" (INICIO)
// -----------------------------------------------------------------------------
// Va debajo de la tarjeta "Tus cuentas". Con el sueldo y el reparto elegido en
// Configuración, resume las tres capacidades del mes en curso (solo cifras,
// sin porcentajes):
//   - Gasto: lo que te queda para el día a día, con una barra que se va
//     llenando con lo gastado hasta el límite del mes. La barra cambia de color
//     según te acercas al límite (verde, amarillo, naranja y rojo) y una
//     rayita marca lo que "tocaría" llevar gastado a día de hoy.
//   - Ahorro: lo que deberías apartar este mes.
//   - Inversión: lo que deberías destinar este mes a invertir.
// Arriba a la derecha se mantiene la valoración: vas bien, vas justo o te has
// pasado. Si has creado secciones propias (por ejemplo, "Viajes" dentro de
// ahorro), aparecen debajo de su grupo con su dinero.
// =============================================================================

// Navegación entre pantallas.
import { router } from 'expo-router';
// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { Icono } from '@/compartido/componentes/Icono';
import { Separador } from '@/compartido/componentes/Listas';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
import { GemaIcono } from '@/compartido/componentes/GemaIcono';
// Nombre del mes y días del mes.
import { diasDelMes, nombreMes, mesEnFrase } from '@/compartido/fechas';
// Tema visual.
import { crearEstilos, espacio, fuenteCifras, radio, rellenoBarra, tinte, tipografia, useTema, type Colores } from '@/compartido/tema';
// Mezcla de colores (para el color de la barra).
import { mezclarColores } from '@/compartido/utilidades';
// Formato de dinero.
import { useMoneda } from '@/datos/useMoneda';
// Colores del reparto.
import { colorGrupo, colorSeccion } from '@/features/reparto/aspecto';
// Información de los grupos y tipos del reparto.
import { infoGrupo, nombreSeccion, type GrupoReparto, type Reparto } from '@/features/reparto/tipos';
// Resultado del cálculo del mes.
import type { ResumenMes } from '@/features/resumen/capacidad';
// Aspecto del estado del mes (vas bien, justo...).
import { aspectoEstado } from '@/features/resumen/TarjetaCapacidad';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Color de la barra según la parte del límite ya gastada:
//   - Hasta el 50 %: verde.
//   - Del 50 % al 80 %: de verde a amarillo.
//   - Del 80 % al 100 %: de amarillo a rojo.
//   - Por encima del 100 %: rojo.
export function colorDelGasto(proporcion: number, c: Colores): string {
  // Verde mientras vas holgado.
  if (proporcion <= 0.5) return c.ingreso;
  // De verde a amarillo.
  if (proporcion <= 0.8) return mezclarColores(c.ingreso, c.presupuestoGasto, (proporcion - 0.5) / 0.3);
  // De amarillo a rojo.
  if (proporcion < 1) return mezclarColores(c.presupuestoGasto, c.gasto, (proporcion - 0.8) / 0.2);
  // Pasado del límite: rojo.
  return c.gasto;
}

// Propiedades de la tarjeta.
interface Props {
  resumen: ResumenMes; // Cálculo del mes en curso.
  reparto: Reparto; // Secciones del reparto.
}

// Componente de la tarjeta.
export function TarjetaCapacidades({ resumen, reparto }: Props) {
  // Colores y textos del modo actual.
  const { colores, texto, oscuro } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Función para mostrar importes.
  const dinero = useMoneda();
  // Aspecto del estado del mes.
  const estado = aspectoEstado(resumen.estado, colores);
  // Nombre del mes sin el año ("Diciembre 2026" → "diciembre").
  const mes = mesEnFrase(nombreMes(resumen.mes).split(' ')[0]);

  // Sin ingresos no se puede calcular nada: invitamos a apuntar el sueldo.
  if (resumen.estado === 'sin-ingresos') {
    // Tarjeta con explicación y botón.
    return (
      <Tarjeta titulo={t('Tu capacidad este mes')} icono="speedometer-outline">
        {/* Explicación. */}
        <Text style={texto.secundario}>
          {t('Apunta tu sueldo u otros ingresos en la pestaña Plan y aquí verás cuánto puedes gastar, ahorrar e invertir en')}{' '}{mes}.
        </Text>
        {/* Botón para ir al plan. */}
        <Boton titulo={t('Ir al plan mensual')} icono="calendar-outline" variante="secundario" onPress={() => router.navigate('/plan')} />
      </Tarjeta>
    );
  }

  // Secciones propias de un grupo, solo si el grupo tiene más de una sección.
  function detalleGrupo(grupo: GrupoReparto) {
    // Secciones del grupo.
    const secciones = reparto.filter((s) => s.grupo === grupo);
    // Si solo hay una, no hace falta desglosar.
    if (secciones.length < 2) return null;
    // Una fila pequeña por sección.
    return (
      <View style={estilos.detalle}>
        {secciones.map((s) => (
          // Fila: punto de color, nombre y dinero.
          <View key={s.id} style={estilos.filaDetalle}>
            {/* Punto con el color de la sección. */}
            <View style={[estilos.punto, { backgroundColor: colorSeccion(s, colores) }]} />
            {/* Nombre de la sección. */}
            <Text style={[texto.secundario, estilos.flexible]} numberOfLines={1}>
              {nombreSeccion(s)}
            </Text>
            {/* Dinero de la sección. */}
            <Text style={texto.secundario}>{dinero(resumen.objetivosPorSeccion.find((o) => o.id === s.id)?.importe ?? 0)}</Text>
          </View>
        ))}
      </View>
    );
  }

  // Una baldosa de grupo (ahorro o inversión): icono, nombre, cifra, explicación y desglose.
  function baldosaGrupo(grupo: GrupoReparto, cifra: number, explicacion: string) {
    // Información del grupo (nombre e icono).
    const info = infoGrupo(grupo);
    // Color del grupo.
    const color = colorGrupo(grupo, colores);
    // Devolvemos la baldosa.
    return (
      <View style={[estilos.baldosa, tinte(color, oscuro)]}>
        {/* Azulejo del grupo y nombre. */}
        <View style={estilos.cabeceraBaldosa}>
          <GemaIcono icono={info.icono} color={color} tamano={28} />
          <Text style={[texto.normal, estilos.nombre]}>{info.etiqueta}</Text>
        </View>
        {/* Cifra. */}
        <Text style={[estilos.cifra, { color }]} numberOfLines={1} adjustsFontSizeToFit>
          {dinero(cifra)}
        </Text>
        {/* Explicación. */}
        <Text style={texto.secundario}>{explicacion}</Text>
        {/* Desglose de sus secciones (si tiene más de una). */}
        {detalleGrupo(grupo)}
      </View>
    );
  }

  // ¿Queda dinero para el día a día?
  const quedaDinero = resumen.disponible >= 0;
  // Límite del mes para el día a día.
  const limite = Math.max(0, resumen.capacidadGastoVariable);
  // Parte del límite ya gastada (si no hay límite y has gastado algo, la barra está llena).
  const proporcion = limite > 0 ? resumen.gastosVariables / limite : resumen.gastosVariables > 0 ? 1 : 0;
  // Color de la barra.
  const colorBarra = colorDelGasto(proporcion, colores);
  // Días del mes.
  const totalDias = diasDelMes(resumen.mes);
  // Lo que "tocaría" llevar gastado hoy a un ritmo constante (parte del mes ya pasada, contando hoy); solo en el mes en curso.
  const ritmoIdeal = resumen.esMesActual && limite > 0 ? (totalDias - resumen.diasRestantes + 1) / totalDias : null;
  // Ese ritmo en dinero.
  const gastoIdeal = ritmoIdeal !== null ? limite * ritmoIdeal : 0;

  // Dibujamos la tarjeta.
  return (
    <Tarjeta
      titulo={t('Tu capacidad este mes')}
      icono="speedometer-outline"
      // Etiqueta con el estado del mes (vas bien, justo...).
      derecha={
        <View style={[estilos.etiqueta, tinte(estado.color, oscuro)]}>
          <Icono nombre={estado.icono} tamano={14} color={estado.color} />
          <Text style={[estilos.textoEtiqueta, { color: estado.color }]}>{estado.texto}</Text>
        </View>
      }
    >
      {/* Gasto: cifra grande de lo que queda (o de lo que te has pasado). */}
      <View style={estilos.gasto}>
        {/* Azulejo del grupo de gasto. */}
        <GemaIcono icono={infoGrupo('gasto').icono} color={colorGrupo('gasto', colores)} tamano={38} />
        {/* Texto y cifra. */}
        <View style={estilos.flexible}>
          <Text style={texto.secundario}>{quedaDinero ? t('Te queda para el día a día') : t('Te has pasado del día a día')}</Text>
          <Text style={[estilos.cifraGrande, { color: quedaDinero ? colores.texto : colores.gasto }]} numberOfLines={1}>
            {dinero(Math.abs(resumen.disponible))}
          </Text>
        </View>
      </View>
      {/* Barra del gasto hacia el límite del mes. */}
      <View style={estilos.barra}>
        {/* Carril de la barra. */}
        <View style={estilos.carril}>
          {/* Parte gastada, con el color según lo cerca que estés del límite. */}
          <View style={[estilos.relleno, { width: `${Math.min(1, proporcion) * 100}%` }, rellenoBarra(colorBarra)]} />
          {/* Rayita de lo que "tocaría" llevar gastado hoy (solo en el mes en curso). */}
          {ritmoIdeal !== null ? <View style={[estilos.marcaHoy, { left: `${ritmoIdeal * 100}%` }]} /> : null}
        </View>
        {/* Debajo: lo gastado a la izquierda y el límite a la derecha. */}
        <View style={estilos.extremos}>
          <Text style={[estilos.textoExtremo, { color: colorBarra }]}>{t('Gastado')}{' '}{dinero(resumen.gastosVariables)}</Text>
          <Text style={estilos.textoExtremo}>{t('Límite')}{' '}{dinero(Math.max(0, resumen.capacidadGastoVariable))}</Text>
        </View>
        {/* Cuánto puedes gastar al día y explicación de la rayita. */}
        <Text style={[texto.secundario, estilos.textoBarra]}>
          {resumen.disponiblePorDia !== null && quedaDinero ? t('Puedes gastar {0} al día. ', dinero(resumen.disponiblePorDia)) : ''}
          {ritmoIdeal !== null ? t('La línea vertical marca lo que llevarías gastado a un ritmo constante ({0}).', dinero(gastoIdeal)) : ''}
        </Text>
      </View>
      {/* Desglose de las secciones de gasto (si hay más de una). */}
      {detalleGrupo('gasto')}
      {/* Separador. */}
      <Separador />
      {/* Ahorro e inversión del mes, una baldosa al lado de la otra. */}
      <View style={estilos.baldosas}>
        {baldosaGrupo('ahorro', resumen.objetivoAhorro, t('Para apartar en {0}', mes))}
        {baldosaGrupo('inversion', resumen.objetivoInversion, t('Para invertir en {0}', mes))}
      </View>
      {/* Enlaces: ver el resumen completo o cambiar el reparto. */}
      <View style={estilos.enlaces}>
        <Boton titulo={t('Ver resumen')} icono="pie-chart-outline" variante="texto" compacto onPress={() => router.navigate('/resumen')} />
        <Boton titulo={t('Cambiar reparto')} icono="options-outline" variante="texto" compacto onPress={() => router.navigate('/configuracion')} />
      </View>
    </Tarjeta>
  );
}

// Estilos de la tarjeta (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Etiqueta del estado: cápsula teñida (el tinte lo pone el componente).
  etiqueta: {
    flexDirection: 'row', // Icono y texto en fila.
    alignItems: 'center', // Centrados.
    gap: 4, // Separación.
    borderRadius: radio.total, // Forma de píldora.
    paddingVertical: 3, // Relleno vertical.
    paddingHorizontal: espacio.s, // Relleno horizontal.
  },
  // Texto de la etiqueta.
  textoEtiqueta: { fontSize: tipografia.pequeno, fontWeight: '700' },
  // Elemento que ocupa el espacio libre.
  flexible: { flex: 1 },
  // Nombre del grupo.
  nombre: { fontWeight: '700' },
  // Cifra del grupo.
  cifra: { fontSize: tipografia.subtitulo + 3, fontWeight: '700', color: c.texto, letterSpacing: -0.3, fontFamily: fuenteCifras, fontVariant: ['tabular-nums'] }, // Cifra redondeada de ancho fijo.
  // Fila del gasto (icono y cifra grande).
  gasto: { flexDirection: 'row', alignItems: 'center', gap: espacio.m },
  // Cifra grande de lo que queda.
  cifraGrande: { fontSize: 30, fontWeight: '700', letterSpacing: -0.6, fontFamily: fuenteCifras, fontVariant: ['tabular-nums'] }, // Redondeada y de ancho fijo.
  // Bloque de la barra.
  barra: { gap: espacio.xs },
  // Carril de la barra: gris translúcido y liso.
  carril: { backgroundColor: c.relleno, height: 12, borderRadius: radio.total, overflow: 'hidden', justifyContent: 'center' },
  // Parte gastada de la barra.
  relleno: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: radio.total },
  // Rayita del ritmo de hoy.
  marcaHoy: { position: 'absolute', top: 0, bottom: 0, width: 2, marginLeft: -1, backgroundColor: c.texto, opacity: 0.55 },
  // Fila de lo gastado y el límite.
  extremos: { flexDirection: 'row', justifyContent: 'space-between', gap: espacio.s },
  // Texto de los extremos.
  textoExtremo: { fontSize: tipografia.pequeno, fontWeight: '700', color: c.textoSecundario },
  // Texto bajo la barra.
  textoBarra: { fontSize: tipografia.pequeno },
  // Desglose de secciones.
  detalle: { gap: 2 },
  // Fila de las dos baldosas (bajan una debajo de otra si no caben).
  baldosas: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s },
  // Baldosa de ahorro o inversión (tranquila: teñida de su color, sin sombra; el tinte lo pone el componente).
  baldosa: { flexGrow: 1, flexBasis: 140, gap: espacio.xs, borderRadius: radio.m, padding: espacio.m },
  // Cabecera de la baldosa (icono y nombre).
  cabeceraBaldosa: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  // Fila del desglose.
  filaDetalle: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  // Punto de color del desglose.
  punto: { width: 8, height: 8, borderRadius: 4 },
  // Fila de enlaces.
  enlaces: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', marginTop: -espacio.xs },
}));
