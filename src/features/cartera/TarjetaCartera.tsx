// =============================================================================
// TARJETA «CARTERA» DEL DETALLE DE UNA CUENTA
// -----------------------------------------------------------------------------
// Para cuentas de inversión: valor de la cartera, cambio del último día, ganancia,
// reparto en un gráfico y una fila por inversión. Vacía, explica las dos formas
// de rellenarla (importar el PDF o añadir a mano).
// =============================================================================

// Navegación.
import { router } from 'expo-router';
// Estado local.
import { useState } from 'react';
// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { GraficoQuesitos } from '@/compartido/componentes/GraficoQuesitos'; // Gráfico circular.
import { EstadoVacio, FilaDato, FilaLista, Separador } from '@/compartido/componentes/Listas'; // Filas y estado vacío.
import { Tarjeta } from '@/compartido/componentes/Tarjeta'; // Tarjeta.
// Formato de números y porcentajes.
import { numeroATexto, porcentajeATexto } from '@/compartido/formato';
// Tema visual.
import { crearEstilos, espacio, tipografia, useTema } from '@/compartido/tema';
// Traducción de los textos al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Formato de dinero.
import { useMoneda } from '@/datos/useMoneda';
// Colores para los trozos del gráfico.
import { COLORES_CUENTA } from '@/features/cuentas/tipos';
// ¿Se pueden leer PDFs aquí?
import { PUEDE_LEER_PDF } from '@/features/extractos/leerPdf';
// Modo privado (para tapar las participaciones).
import { CIFRA_OCULTA, usePrivado } from '@/features/privacidad/privacidad';
// ¿Hay cuenta con la que consultar precios?
import { SINCRONIZACION_DISPONIBLE } from '@/features/sincronizacion/disponible';

// Una línea de la cartera ya valorada.
import type { LineaCartera } from './calculos';
// Nombre en pantalla.
import { nombreVisible } from './importacion';
// Actualización de precios y su estado.
import { actualizarPrecios, usePreciosMercado } from './precios/actualizador';
// Textos comunes.
import { importeConSigno, porcentajeConSigno, textoErrorPrecios, textoFechasPrecios, textoPrecio } from './textos';
// Tipos.
import { infoTipoPosicion } from './tipos';
// Valoración de la cartera.
import { useResumenCartera } from './useResumenCartera';

// Componente de la tarjeta.
export function TarjetaCartera({ cuentaId }: { cuentaId: string }) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos.
  const estilos = useEstilos();
  // Importes (tapados en modo privado).
  const dinero = useMoneda();
  // ¿Modo privado?
  const privado = usePrivado();
  // Cuenta guardada (su saldo es solo el efectivo).
  const cuenta = useAlmacen((estado) => estado.cuentas.find((c) => c.id === cuentaId));
  // Las inversiones de esta cuenta, ya valoradas.
  const { posiciones, moneda, valor, ultimoDia, ganancia: ganado, lineas: reparto, claves, fechasPrecios } = useResumenCartera([cuentaId]);
  // Situación de la actualización de precios.
  const { fase, motivo, fallos } = usePreciosMercado();
  // Trozo del gráfico elegido.
  const [elegido, setElegido] = useState<string | null>(null);

  // Solo en cuentas de inversión (o que ya tengan cartera).
  if (!cuenta || (cuenta.tipo !== 'inversion' && posiciones.length === 0)) return null;

  // Abre el formulario de una inversión nueva en esta cuenta.
  const anadir = () => router.push({ pathname: '/posicion/[id]', params: { id: 'nueva', cuenta: cuentaId } });
  // Abre la pantalla de importar.
  const importar = () => router.push({ pathname: '/importar-cartera', params: { cuenta: cuentaId } });

  // Sin inversiones: explicación de las dos formas.
  if (posiciones.length === 0) {
    return (
      // Tarjeta de la cartera.
      <Tarjeta titulo={t('Cartera')} icono="pie-chart-outline" acento={colores.inversion}>
        <EstadoVacio // Explicación con botones.
          icono="pie-chart-outline" // Icono.
          titulo={t('Aún no hay inversiones')} // Título.
          mensaje={ // Explicación según se pueda leer el PDF o no.
            PUEDE_LEER_PDF // ¿Versión web?
              ? t('Importa el informe en PDF de MyInvestor o añade cada inversión a mano, y el valor seguirá el precio de mercado.') // Las dos formas.
              : t('Añade cada inversión a mano. Importar el PDF de MyInvestor está disponible en la web app.') // Solo a mano.
          }
        >
          {/* Botón principal: importar. */}
          {PUEDE_LEER_PDF ? <Boton titulo={t('Importar PDF')} icono="document-attach-outline" onPress={importar} /> : null}
          {/* Botón de añadir a mano. */}
          <Boton titulo={t('Añadir a mano')} icono="add" variante="secundario" onPress={anadir} />
        </EstadoVacio>
      </Tarjeta>
    );
  }

  // ¿Merece la pena el gráfico?
  const conGrafico = reparto.length > 1;
  // Color de cada inversión según su puesto en el reparto.
  const colorDe = (indice: number) => COLORES_CUENTA[indice % COLORES_CUENTA.length];
  // Inversión elegida en el gráfico.
  const marcada = reparto.find((r) => r.id === elegido);
  // Cuántos se han quedado sin precio.
  const sinPrecio = new Set(claves.filter((c) => fallos.includes(c))).size;
  // Fechas de los precios usados.
  const fechas = textoFechasPrecios(fechasPrecios);
  // Estado de la actualización en palabras (null = todo en orden).
  const aviso =
    claves.length === 0 // Sin valores con mercado...
      ? null // ...no hay nada que avisar.
      : !SINCRONIZACION_DISPONIBLE // App sin cuenta.
        ? textoErrorPrecios('no-disponible') // Se explica.
        : fase === 'actualizando' // Pidiendo precios.
          ? t('Actualizando precios…') // Se dice.
          : fase === 'error' // Ha fallado.
            ? textoErrorPrecios(motivo) // Por qué.
            : sinPrecio === 1 // Un valor sin precio.
              ? t('1 valor sin precio: revisa su ISIN o símbolo.') // En singular.
              : sinPrecio > 1 // Varios.
                ? t('{0} valores sin precio: revisa su ISIN o símbolo.', sinPrecio) // En plural.
                : null; // Todo en orden.

  // Segunda línea de cada inversión: participaciones × precio.
  function detalle({ posicion: p, porcentaje: peso, clave, precio }: LineaCartera): string {
    // Peso en la cartera, en su propia línea (así el gráfico no depende solo del color).
    const parte = conGrafico ? `\n${t('{0} de la cartera', porcentajeATexto(peso, 1))}` : '';
    // Sin mercado.
    if (!clave) return `${t('Valor fijo')}${parte}`;
    // Participaciones (tapadas en modo privado); «≈» si son estimadas.
    const cuantas = p.participaciones === null ? null : `${p.estimadas ? '≈ ' : ''}${t('{0} part.', privado ? CIFRA_OCULTA : numeroATexto(p.participaciones, 4))}`;
    // Sin precio o sin participaciones todavía.
    if (!precio || !cuantas) return `${[cuantas, t('Esperando precio')].filter(Boolean).join(' · ')}${parte}`;
    // Todo conocido.
    return `${cuantas} × ${textoPrecio(precio.precio, moneda)}${parte}`;
  }

  // Tarjeta con la cartera.
  return (
    // Tarjeta.
    <Tarjeta titulo={t('Cartera')} icono="pie-chart-outline" acento={colores.inversion}>
      {/* Valor de la cartera y cambios. */}
      <View style={estilos.total}>
        {/* Etiqueta. */}
        <Text style={texto.secundario}>{t('Valor de la cartera')}</Text>
        {/* Cifra grande. */}
        <Text style={estilos.cifra} numberOfLines={1} adjustsFontSizeToFit>{dinero(valor)}</Text>
        {/* Cambio del último día publicado, con signo además del color. */}
        {ultimoDia ? (
          // Verde o rojo, además del signo.
          <Text style={[texto.normal, { color: ultimoDia.importe < 0 ? colores.gasto : colores.ingreso }]}>
            {/* «Último día: +12,30 € (+0,21 %)». */}
            {t('Último día: {0} ({1})', importeConSigno(ultimoDia.importe, dinero), porcentajeConSigno(ultimoDia.porcentaje))}
          </Text>
        ) : null}
      </View>
      {/* Ganancia sobre lo que costó. */}
      {ganado ? (
        <FilaDato // Fila de la ganancia.
          etiqueta={t('Ganancia total')} // Etiqueta.
          valor={`${importeConSigno(ganado.ganancia, dinero)} (${porcentajeConSigno(ganado.porcentaje)})`} // Importe y porcentaje.
          color={ganado.ganancia < 0 ? colores.gasto : colores.ingreso} // Color (además del signo).
        />
      ) : null}
      {/* Gráfico del reparto. */}
      {conGrafico ? (
        // Gráfico centrado.
        <View style={estilos.grafico}>
          <GraficoQuesitos // Anillo en 3D.
            quesitos={reparto.map((r, i) => ({ id: r.id, valor: r.valor, color: colorDe(i) }))} // Un trozo por inversión.
            seleccionado={elegido} // Trozo levantado.
            onSeleccionar={setElegido} // Al tocar.
          >
            {/* En el centro: el peso del elegido o cuántas hay. */}
            <Text style={estilos.numero}>{marcada ? porcentajeATexto(marcada.porcentaje, 1) : reparto.length}</Text>
            {/* Nombre del elegido. */}
            <Text style={[texto.secundario, estilos.centroTexto]} numberOfLines={2}>
              {/* O la palabra «inversiones». */}
              {marcada ? nombreVisible(marcada.posicion.nombre) : t('inversiones')}
            </Text>
          </GraficoQuesitos>
        </View>
      ) : null}
      {/* Una fila por inversión (con el color de su trozo). */}
      {reparto.map((r, i) => {
        // Su posición y el cambio del día de su precio.
        const { posicion, cambioDia: cambio } = r;
        // Fila pulsable.
        return (
          <FilaLista // Fila de la inversión.
            key={r.id} // Clave única.
            icono={infoTipoPosicion(posicion.tipo).icono} // Icono del tipo.
            colorIcono={colorDe(i)} // Color del trozo.
            titulo={nombreVisible(posicion.nombre)} // Nombre.
            lineasTitulo={2} // Los nombres de fondos son largos.
            subtitulo={detalle(r)} // Participaciones × precio.
            lineasSubtitulo={3} // Participaciones, precio y peso.
            valor={dinero(r.valor)} // Valor.
            detalleValor={cambio === null ? undefined : porcentajeConSigno(cambio)} // % del día.
            colorDetalle={cambio === null ? undefined : cambio < 0 ? colores.gasto : colores.ingreso} // Color (además del signo).
            onPress={() => router.push({ pathname: '/posicion/[id]', params: { id: r.id, cuenta: cuentaId } })} // Editar.
          />
        );
      })}
      {/* Efectivo que no está invertido. */}
      {cuenta.saldo !== 0 ? (
        <FilaLista // Fila del efectivo.
          icono="cash-outline" // Billete.
          colorIcono={colores.textoSecundario} // Gris.
          titulo={t('Efectivo sin invertir')} // Nombre.
          valor={dinero(cuenta.saldo)} // Importe.
          colorValor={cuenta.saldo < 0 ? colores.gasto : undefined} // Rojo si es negativo (ya lleva su signo).
        />
      ) : null}
      {/* Línea separadora. */}
      <Separador />
      {/* Fechas y estado de los precios. */}
      {fechas ? <Text style={texto.secundario}>{fechas}</Text> : null}
      {/* Aviso que anuncia el lector de pantalla. */}
      {aviso ? <Text style={texto.secundario} accessibilityLiveRegion="polite">{aviso}</Text> : null}
      {/* Pedir precios ya. */}
      {claves.length > 0 && SINCRONIZACION_DISPONIBLE ? (
        <Boton titulo={t('Actualizar precios')} icono="refresh-outline" variante="texto" compacto deshabilitado={fase === 'actualizando'} onPress={() => void actualizarPrecios({ forzar: true })} /> // Botón discreto.
      ) : null}
      {/* Acciones. */}
      <Boton titulo={t('Añadir inversión')} icono="add" variante="secundario" onPress={anadir} />
      {/* Importar (solo en la web). */}
      {PUEDE_LEER_PDF ? <Boton titulo={t('Importar PDF')} icono="document-attach-outline" variante="secundario" onPress={importar} /> : null}
      {/* De dónde salen los precios. */}
      <Text style={estilos.nota}>{t('Los precios salen de fuentes públicas y son orientativos.')}</Text>
    </Tarjeta>
  );
}

// Estilos de la tarjeta.
const useEstilos = crearEstilos((c) => ({
  // Bloque del valor.
  total: { gap: espacio.xs },
  // Cifra grande.
  cifra: { fontSize: 30, fontWeight: '800', color: c.texto, letterSpacing: -0.5 },
  // Gráfico centrado.
  grafico: { alignItems: 'center' },
  // Número del centro del gráfico.
  numero: { fontSize: tipografia.titulo, fontWeight: '800', color: c.texto },
  // Texto bajo el número, estrecho para caber en el hueco.
  centroTexto: { textAlign: 'center', maxWidth: 100, fontSize: 11 },
  // Nota final pequeña.
  nota: { fontSize: tipografia.pequeno, color: c.textoSecundario, textAlign: 'center' },
}));
