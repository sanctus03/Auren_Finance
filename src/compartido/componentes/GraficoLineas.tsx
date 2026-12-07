// =============================================================================
// GRÁFICO DE LÍNEAS CON PUNTOS (INTERACTIVO)
// -----------------------------------------------------------------------------
// Dibuja una o varias series de valores como puntos unidos por líneas. La
// primera serie es la principal: lleva un punto en cada valor y una zona
// sombreada debajo. Las demás se dibujan como líneas de apoyo (discontinuas).
//
// Interacción (como en las apps de bolsa): encima del gráfico hay un panel con
// los valores de un punto. Sin tocar nada muestra el último punto; al tocar o
// arrastrar el dedo sobre el gráfico (o al pasar el ratón en el ordenador)
// aparece una línea vertical que se engancha al punto más cercano y el panel
// se actualiza con los valores de ese punto. Al soltar, vuelve al último.
// El panel va fuera del dibujo para no tapar nunca las líneas.
//
// Cómo se dibuja: medimos el ancho disponible, calculamos la escala vertical
// con números "redondos" (por ejemplo 8.000, 9.000, 10.000...) y convertimos
// cada valor en una posición x/y dentro de un lienzo SVG.
//
// En 3D (1.6.6): la línea principal es una CINTA con grosor (se ve su canto
// por debajo, más oscuro), un filo de luz encima y una sombra proyectada en
// el fondo; los puntos son esferas de cristal con un reflejo arriba a la
// izquierda. El panel de valores está hundido en la tarjeta, como una
// pantallita.
// =============================================================================

// useState guarda el punto seleccionado y el ancho medido; useId da un nombre único al degradado.
import { useId, useState } from 'react';
// Componentes y tipos de React Native.
import { Platform, Text, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
// Piezas de dibujo vectorial.
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, RadialGradient, Stop, Text as TextoSvg } from 'react-native-svg';

// Tema visual.
import { crearEstilos, espacio, hueco, radio, tipografia, useTema } from '../tema';
// Oscurecedor de colores (para el canto de la cinta y las esferas).
import { sombrear } from './geometria3d';
// Utilidad para limitar números.
import { limitar } from '../utilidades';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Una serie de valores del gráfico.
export interface SerieGrafico {
  nombre: string; // Nombre de la serie (se ve en el panel de valores).
  valores: number[]; // Un valor por cada punto del eje horizontal.
  color: string; // Color de la línea.
  discontinua?: boolean; // Si es true, la línea se dibuja a trazos (serie de apoyo).
}

// Dato adicional del panel de valores (por ejemplo, "IRPF −95 €").
export interface FilaExtra {
  etiqueta: string; // Nombre del dato.
  valor: string; // Valor ya formateado.
}

// A partir de cuántos puntos se dejan de marcar todos (con 12 meses se marcan todos; con los días de un mes, no).
const MAXIMO_PUNTOS_MARCADOS = 13;

// ¿Se dibuja la esfera del punto «indice»? Con pocos puntos, siempre. Con muchos, solo si cuenta algo:
// el valor cambia respecto al anterior (el primero, si no es cero), es el último o es el que se está tocando.
export function puntoVisible(valores: number[], indice: number, activo: number | null): boolean {
  // Pocos puntos: se marcan todos.
  if (valores.length <= MAXIMO_PUNTOS_MARCADOS) return true;
  // El tocado y el último, siempre.
  if (indice === activo || indice === valores.length - 1) return true;
  // El primero, si no empieza en cero.
  if (indice === 0) return valores[0] !== 0;
  // El resto, solo si el valor cambia respecto al anterior.
  return valores[indice] !== valores[indice - 1];
}

// Propiedades del gráfico.
interface Props {
  series: SerieGrafico[]; // Series a dibujar; la primera es la principal.
  etiquetasEje: string[]; // Texto bajo cada punto (cadena vacía = no se muestra).
  titulosPunto: string[]; // Título del panel para cada punto (por ejemplo, "marzo 2027").
  formatearValor: (valor: number) => string; // Cómo se muestran los valores en el panel.
  formatearEje: (valor: number) => string; // Cómo se muestran los valores del eje vertical (abreviados).
  filasExtra?: (indice: number) => FilaExtra[]; // Datos adicionales de cada punto para el panel.
  alto?: number; // Alto del gráfico en píxeles (200 por defecto).
}

// Márgenes interiores del lienzo (en píxeles) para dejar sitio a los textos de los ejes.
const MARGEN = { izquierda: 64, derecha: 14, arriba: 14, abajo: 26 };
// Grosor de la cinta 3D de la línea principal (píxeles).
const GROSOR_CINTA = 6;
// Fuente de los textos del gráfico. En web, los textos SVG usan una letra con
// remates si no se indica otra, así que pedimos la misma letra del sistema que el resto de la app.
const FUENTE_SVG = Platform.OS === 'web' ? 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif' : undefined;

// Calcula un paso "redondo" para el eje vertical (1, 2, 2,5 o 5 por una potencia de 10).
export function pasoRedondo(rango: number, divisiones = 4): number {
  // Paso aproximado.
  const bruto = rango / divisiones;
  // Si no hay rango, cualquier paso sirve.
  if (!(bruto > 0)) return 1;
  // Potencia de 10 por debajo del paso (por ejemplo, 1000 para 2.345).
  const potencia = Math.pow(10, Math.floor(Math.log10(bruto)));
  // Elegimos el primer múltiplo "bonito" que alcanza el paso aproximado.
  const multiplo = [1, 2, 2.5, 5, 10].find((m) => m * potencia >= bruto) ?? 10;
  // Devolvemos el paso.
  return multiplo * potencia;
}

// Calcula las marcas del eje vertical a partir del mínimo y el máximo de los datos.
export function marcasEje(minimo: number, maximo: number): number[] {
  // Si todos los valores son iguales, abrimos un poco el rango para que se vea la línea.
  const margen = minimo === maximo ? Math.max(1, Math.abs(minimo) * 0.05) : 0;
  // Rango con ese margen.
  const bajo = minimo - margen;
  // Máximo con ese margen.
  const alto = maximo + margen;
  // Paso redondo para unas 3 o 4 divisiones.
  const paso = pasoRedondo(alto - bajo, 3);
  // Primera marca: el múltiplo del paso justo por debajo del mínimo.
  const inicio = Math.floor(bajo / paso) * paso;
  // Última marca: el múltiplo del paso justo por encima del máximo.
  const fin = Math.ceil(alto / paso) * paso;
  // Lista de marcas.
  const marcas: number[] = [];
  // Añadimos cada marca (redondeando para evitar decimales raros como 0,30000000004).
  for (let valor = inicio; valor <= fin + paso / 2; valor += paso) marcas.push(Math.round(valor * 100) / 100);
  // Devolvemos las marcas.
  return marcas;
}

// Componente GraficoLineas.
export function GraficoLineas({ series, etiquetasEje, titulosPunto, formatearValor, formatearEje, filasExtra, alto = 200 }: Props) {
  // Colores, textos y modo (claro u oscuro) actuales.
  const { colores, texto, oscuro } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Ancho disponible (se mide al dibujar; 0 hasta entonces).
  const [ancho, setAncho] = useState(0);
  // Índice del punto seleccionado con el dedo o el ratón (null = ninguno).
  const [activo, setActivo] = useState<number | null>(null);
  // Nombre único del degradado (sin los dos puntos que añade React, que no valen en SVG).
  const idDegradado = `sombra${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  // Número de puntos (todas las series tienen los mismos).
  const total = series[0]?.valores.length ?? 0;
  // Todos los valores de todas las series, para calcular la escala.
  const todos = series.flatMap((serie) => serie.valores);
  // Marcas del eje vertical.
  const marcas = marcasEje(Math.min(...todos), Math.max(...todos));
  // Valor más bajo y más alto del eje.
  const minimo = marcas[0];
  // Valor más alto del eje.
  const maximo = marcas[marcas.length - 1];
  // Ancho útil para los puntos (sin los márgenes).
  const anchoUtil = Math.max(1, ancho - MARGEN.izquierda - MARGEN.derecha);
  // Alto útil para los puntos.
  const altoUtil = alto - MARGEN.arriba - MARGEN.abajo;
  // Distancia horizontal entre un punto y el siguiente.
  const paso = total > 1 ? anchoUtil / (total - 1) : 0;

  // Posición horizontal de un punto.
  const x = (indice: number) => MARGEN.izquierda + indice * paso;
  // Posición vertical de un valor (los valores altos van arriba).
  const y = (valor: number) => MARGEN.arriba + (1 - (valor - minimo) / (maximo - minimo || 1)) * altoUtil;

  // Trazo de una serie: "M x0 y0 L x1 y1 L x2 y2 ..." (mover al primero y unir con líneas).
  const trazo = (valores: number[]) => valores.map((v, i) => `${i === 0 ? 'M' : 'L'} ${x(i)} ${y(v)}`).join(' ');
  // Zona sombreada bajo la serie principal: el trazo y, después, bajar al eje y volver al principio.
  const zona = total > 0 ? `${trazo(series[0].valores)} L ${x(total - 1)} ${y(minimo)} L ${x(0)} ${y(minimo)} Z` : '';
  // Canto de la cinta 3D: la línea, y de vuelta la misma línea GROSOR_CINTA píxeles más abajo.
  const canto =
    total > 0
      ? `${trazo(series[0].valores)} ${series[0].valores
          .map((_valor, i) => i) // Índices de los puntos...
          .reverse() // ...de atrás hacia delante...
          .map((i) => `L ${x(i)} ${y(series[0].valores[i]) + GROSOR_CINTA}`) // ...bajando el grosor.
          .join(' ')} Z`
      : '';
  // Color principal y su canto (más oscuro).
  const colorPrincipal = series[0]?.color ?? colores.primario;
  const colorCanto = sombrear(colorPrincipal, 0.35);

  // Convierte una posición horizontal del dedo en el índice del punto más cercano.
  function seleccionar(posicionX: number) {
    // Sin puntos no hay nada que seleccionar.
    if (total === 0 || paso === 0) return;
    // Punto más cercano, sin salirse de la lista.
    setActivo(limitar(Math.round((posicionX - MARGEN.izquierda) / paso), 0, total - 1));
  }
  // Al tocar o arrastrar: usamos la posición del dedo dentro del gráfico.
  const alTocar = (evento: GestureResponderEvent) => seleccionar(evento.nativeEvent.locationX);

  // Punto seleccionado (si lo hay) y su posición.
  const xActivo = activo !== null ? x(activo) : 0;
  // Punto que muestra el panel: el seleccionado o, si no hay, el último.
  const mostrado = activo ?? Math.max(0, total - 1);

  // Propiedades extra solo para la web: pasar el ratón por encima también muestra los valores.
  const propsRaton =
    Platform.OS === 'web'
      ? {
          // Al mover el ratón, seleccionamos el punto más cercano.
          onPointerMove: (evento: { nativeEvent: { offsetX: number } }) => seleccionar(evento.nativeEvent.offsetX),
          // Al salir el ratón, quitamos la selección.
          onPointerLeave: () => setActivo(null),
        }
      : {};

  // Dibujamos el gráfico.
  return (
    <View style={estilos.contenedor}>
      {/* Panel con los valores del punto mostrado (fuera del dibujo para no taparlo). */}
      {total > 0 ? (
        <View style={estilos.panel} accessibilityLiveRegion="polite">
          {/* Título del punto (por ejemplo, "Marzo 2027 · en 3 meses") y pista si no se toca. */}
          <View style={estilos.cabeceraPanel}>
            <Text style={estilos.tituloPanel} numberOfLines={1}>
              {titulosPunto[mostrado]}
            </Text>
            {activo === null ? <Text style={[texto.secundario, estilos.pista]}>{t('Toca el gráfico')}</Text> : null}
          </View>
          {/* Datos en dos columnas: primero las series y después los datos extra. */}
          <View style={estilos.datos}>
            {series.map((serie) => (
              <View key={serie.nombre} style={estilos.dato}>
                {/* Rayita del color de la serie (a trazos si es discontinua) y nombre. */}
                <View style={estilos.filaNombre}>
                  {serie.discontinua ? (
                    // Dos trocitos para imitar la línea a trazos.
                    <View style={estilos.trazos}>
                      <View style={[estilos.trazo, { backgroundColor: serie.color }]} />
                      <View style={[estilos.trazo, { backgroundColor: serie.color }]} />
                    </View>
                  ) : (
                    // Rayita continua.
                    <View style={[estilos.rayita, { backgroundColor: serie.color }]} />
                  )}
                  {/* Nombre de la serie. */}
                  <Text style={[texto.secundario, estilos.nombreDato]} numberOfLines={1}>
                    {serie.nombre}
                  </Text>
                </View>
                {/* Valor de la serie en el punto mostrado. */}
                <Text style={estilos.valorDato} numberOfLines={1}>
                  {formatearValor(serie.valores[mostrado])}
                </Text>
              </View>
            ))}
            {/* Datos extra (ganado, IRPF...). */}
            {filasExtra?.(mostrado).map((fila) => (
              <View key={fila.etiqueta} style={estilos.dato}>
                {/* Nombre del dato. */}
                <Text style={[texto.secundario, estilos.nombreDato]} numberOfLines={1}>
                  {fila.etiqueta}
                </Text>
                {/* Valor del dato. */}
                <Text style={estilos.valorDato} numberOfLines={1}>
                  {fila.valor}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
      {/* Zona del dibujo: medimos su ancho para calcular las posiciones. */}
      <View style={{ height: alto }} onLayout={(e: LayoutChangeEvent) => setAncho(e.nativeEvent.layout.width)}>
        {/* El lienzo solo se dibuja cuando ya sabemos el ancho. */}
        {ancho > 0 && total > 0 ? (
          <>
            {/* Lienzo SVG con ejes, líneas y puntos. */}
            <Svg width={ancho} height={alto}>
              {/* Degradado de la zona sombreada: color de la serie arriba y transparente abajo. */}
              <Defs>
                <LinearGradient id={idDegradado} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={colorPrincipal} stopOpacity={0.26} />
                  <Stop offset="1" stopColor={colorPrincipal} stopOpacity={0} />
                </LinearGradient>
                {/* Canto de la cinta: del color oscurecido arriba a aún más oscuro abajo. */}
                <LinearGradient id={`${idDegradado}c`} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={colorCanto} stopOpacity={0.95} />
                  <Stop offset="1" stopColor={sombrear(colorPrincipal, 0.55)} stopOpacity={0.9} />
                </LinearGradient>
                {/* Esfera de cristal: reflejo blanco arriba a la izquierda, su color y el borde de abajo oscuro. */}
                <RadialGradient id={`${idDegradado}e`} cx="0.36" cy="0.3" r="0.72">
                  <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.95} />
                  <Stop offset="0.38" stopColor={colorPrincipal} stopOpacity={1} />
                  <Stop offset="1" stopColor={sombrear(colorPrincipal, 0.4)} stopOpacity={1} />
                </RadialGradient>
              </Defs>
              {/* Líneas horizontales de referencia con su valor a la izquierda. */}
              {marcas.map((marca) => (
                <Line key={`linea-${marca}`} x1={MARGEN.izquierda} x2={ancho - MARGEN.derecha} y1={y(marca)} y2={y(marca)} stroke={colores.borde} strokeWidth={1} />
              ))}
              {marcas.map((marca) => (
                <TextoSvg key={`texto-${marca}`} x={MARGEN.izquierda - 8} y={y(marca) + 4} fontSize={tipografia.diminuto} fontFamily={FUENTE_SVG} fill={colores.textoSecundario} textAnchor="end">
                  {formatearEje(marca)}
                </TextoSvg>
              ))}
              {/* Textos del eje horizontal (solo los que no están vacíos). */}
              {etiquetasEje.map((etiqueta, indice) =>
                etiqueta ? (
                  <TextoSvg
                    key={`eje-${indice}`}
                    x={x(indice)}
                    y={alto - 6}
                    fontSize={tipografia.diminuto}
                    fontFamily={FUENTE_SVG}
                    fill={activo === indice ? colores.texto : colores.textoSecundario}
                    fontWeight={activo === indice ? '700' : '400'}
                    textAnchor={indice === 0 ? 'start' : indice === total - 1 ? 'end' : 'middle'}
                  >
                    {etiqueta}
                  </TextoSvg>
                ) : null,
              )}
              {/* Zona sombreada bajo la serie principal. */}
              <Path d={zona} fill={`url(#${idDegradado})`} />
              {/* Sombra que la cinta proyecta en el fondo (un poco más abajo y difusa). */}
              <Path
                d={trazo(series[0].valores)}
                transform={`translate(0, ${GROSOR_CINTA + 4})`}
                stroke="#000000"
                strokeOpacity={oscuro ? 0.3 : 0.08}
                strokeWidth={7}
                strokeLinejoin="round"
                strokeLinecap="round"
                fill="none"
              />
              {/* Series de apoyo (discontinuas), dibujadas debajo de la principal, con una sombra corta debajo. */}
              {series.slice(1).map((serie) => (
                <G key={serie.nombre}>
                  {/* Sombra (la misma línea, 2 píxeles más abajo y casi transparente). */}
                  <Path
                    d={trazo(serie.valores)}
                    transform="translate(0, 2.5)"
                    stroke="#000000"
                    strokeOpacity={oscuro ? 0.35 : 0.1}
                    strokeWidth={2.5}
                    strokeDasharray={serie.discontinua ? '5 5' : undefined}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    fill="none"
                  />
                  {/* La línea. */}
                  <Path
                    d={trazo(serie.valores)}
                    stroke={serie.color}
                    strokeWidth={2.2}
                    strokeDasharray={serie.discontinua ? '5 5' : undefined}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    fill="none"
                  />
                </G>
              ))}
              {/* Canto de la cinta 3D (el grosor que se ve por debajo de la línea principal). */}
              <Path d={canto} fill={`url(#${idDegradado}c)`} strokeLinejoin="round" />
              {/* Línea principal (la cara de arriba de la cinta). */}
              <Path d={trazo(series[0].valores)} stroke={colorPrincipal} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" fill="none" />
              {/* Filo de luz sobre la cinta (la luz pega desde arriba). */}
              <Path
                d={trazo(series[0].valores)}
                transform="translate(0, -0.9)"
                stroke="#FFFFFF"
                strokeOpacity={oscuro ? 0.3 : 0.6}
                strokeWidth={1}
                strokeLinejoin="round"
                strokeLinecap="round"
                fill="none"
              />
              {/* Línea vertical del punto seleccionado. */}
              {activo !== null ? (
                <Line x1={xActivo} x2={xActivo} y1={MARGEN.arriba - 6} y2={alto - MARGEN.abajo} stroke={colores.textoSecundario} strokeWidth={1} />
              ) : null}
              {/* Una esfera de cristal en los valores de la serie principal, con un aro del color de la tarjeta. Con muchos
                  puntos (por ejemplo, los 31 días de un mes) solo se marcan los que cuentan algo: donde cambia el valor,
                  el último y el tocado. Antes, un mes sin ingresos ponía 19 esferas seguidas sobre la línea del cero. */}
              {series[0].valores.map((valor, indice) =>
                puntoVisible(series[0].valores, indice, activo) ? (
                  <Circle
                    key={`punto-${indice}`} // Clave única.
                    cx={x(indice)} // Posición horizontal.
                    cy={y(valor)} // Posición vertical.
                    r={activo === indice ? 7.5 : 5} // Más grande si es el tocado.
                    fill={`url(#${idDegradado}e)`} // Esfera de cristal.
                    stroke={colores.tarjeta} // Aro del color de la tarjeta.
                    strokeWidth={1.5} // Grosor del aro.
                  />
                ) : null,
              )}
              {/* En el punto seleccionado, también resaltamos las series de apoyo. */}
              {activo !== null
                ? series
                    .slice(1)
                    .map((serie) => (
                      <Circle key={`apoyo-${serie.nombre}`} cx={xActivo} cy={y(serie.valores[activo])} r={4.5} fill={serie.color} stroke={colores.tarjeta} strokeWidth={2} />
                    ))
                : null}
            </Svg>

            {/* Capa transparente encima que recibe los toques (así la posición siempre es la del gráfico). */}
            <View
              style={[estilos.capaToques, Platform.OS === 'web' ? estilos.toqueWeb : null]}
              onStartShouldSetResponder={() => true} // Queremos recibir el toque.
              onMoveShouldSetResponder={() => true} // Y el arrastre.
              onResponderTerminationRequest={() => false} // No soltamos el toque mientras se arrastra.
              onResponderGrant={alTocar} // Al empezar a tocar.
              onResponderMove={alTocar} // Al arrastrar.
              onResponderRelease={() => setActivo(null)} // Al soltar, el panel vuelve al último punto.
              onResponderTerminate={() => setActivo(null)} // Si el sistema cancela el toque, también.
              accessibilityRole="image" // Es un gráfico (en la web, role="img": así su descripción sí se lee).
              accessibilityLabel={t('Gráfico de la previsión. Toca o arrastra para ver el valor de cada mes.')} // Descripción.
              {...propsRaton}
            />
          </>
        ) : null}
      </View>
    </View>
  );
}

// Estilos del componente (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Capa transparente que ocupa todo el gráfico.
  capaToques: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  // En la web, el desplazamiento vertical de la página sigue funcionando, pero el
  // arrastre horizontal es para el gráfico. También quitamos la selección de texto.
  toqueWeb: { touchAction: 'pan-y', userSelect: 'none', cursor: 'crosshair' } as object,
  // Contenedor: panel de valores encima y dibujo debajo.
  contenedor: { gap: espacio.s },
  // Panel de valores: hundido en la tarjeta, como una pantallita.
  panel: { ...hueco(c), borderRadius: radio.m, paddingVertical: espacio.s, paddingHorizontal: espacio.m, gap: espacio.xs },
  // Cabecera del panel: título a la izquierda y pista a la derecha.
  cabeceraPanel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espacio.s },
  // Título del panel.
  tituloPanel: { fontSize: tipografia.pequeno, fontWeight: '700', color: c.texto, flexShrink: 1 },
  // Pista "Toca el gráfico".
  pista: { fontSize: tipografia.diminuto },
  // Datos en dos columnas.
  datos: { flexDirection: 'row', flexWrap: 'wrap', rowGap: espacio.xs },
  // Cada dato ocupa media fila.
  dato: { width: '50%', paddingRight: espacio.s },
  // Rayita y nombre en fila.
  filaNombre: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  // Rayita continua de la serie.
  rayita: { width: 12, height: 3, borderRadius: 2 },
  // Contenedor de los trocitos de una serie a trazos.
  trazos: { flexDirection: 'row', gap: 2, width: 12 },
  // Cada trocito de la serie a trazos.
  trazo: { width: 5, height: 3, borderRadius: 1 },
  // Nombre del dato.
  nombreDato: { fontSize: tipografia.pequeno, flexShrink: 1 },
  // Valor del dato, en negrita.
  valorDato: { fontSize: tipografia.normal, fontWeight: '800', color: c.texto },
}));
