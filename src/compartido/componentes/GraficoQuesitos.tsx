// =============================================================================
// GRÁFICO DE QUESITOS (TARTA) EN 3D
// -----------------------------------------------------------------------------
// Dibuja un anillo dividido en "quesitos" de colores, cada uno del tamaño
// proporcional a su valor. El centro queda hueco para poner un texto (por
// ejemplo, el total).
//
// Desde la 1.7.6 la tarta es un objeto físico bien iluminado (estética Apple):
//   - inclinada hacia atrás y con un grosor fino (se ven sus paredes),
//   - UNA sola luz, arriba a la izquierda: la cara de arriba lleva un degradado
//     muy leve (algo más clara hacia la luz y algo más profunda al otro lado),
//   - las paredes se sombrean según hacia dónde miran (Lambert) y son más
//     oscuras abajo, con un filo de luz finísimo donde la cara de arriba
//     se encuentra con la pared de fuera (el canto que pilla la luz),
//   - y una sombra de contacto muy suave y desenfocada en el suelo.
// Sin reflejos pintados, cúpulas ni rayas de luz.
// Al tocar un quesito, la tarta se inclina un poco más con una animación: ese
// quesito se levanta y se separa del resto, y los demás se atenúan (opacidad,
// sin teñirse de pastel). Al tocarlo otra vez (o fuera de la tarta), vuelve.
//
// Los cálculos de la perspectiva están en geometria3d.ts. Con "Reducir
// movimiento" (del móvil o de Ajustes → Efectos) el cambio es inmediato.
// =============================================================================

// Hooks y tipos de React.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
// Componentes básicos de React Native.
import { View, type GestureResponderEvent } from 'react-native';
// Piezas de dibujo vectorial.
import Svg, { Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

// Tema visual.
import { crearEstilos, useTema } from '../tema';
// ¿Hay que reducir el movimiento? (preferencia de la app + ajuste del móvil).
import { movimientoReducidoAhora } from '../efectos/efectos';
// Cálculos de la perspectiva.
import {
  bordeArco,
  caraCorte,
  caraCorteVisible,
  caraSuperior,
  desplazamiento,
  luzPared,
  medidasTarta,
  oscuridadLuz,
  pared,
  puntoEnTarta,
  sombrear,
  suavizar,
  TARTA,
  tramosParedExterior,
  tramosParedInterior,
  type Vista3D,
} from './geometria3d';

// Un quesito del gráfico.
export interface Quesito {
  id: string; // Identificador (para saber cuál se ha tocado).
  valor: number; // Tamaño relativo (los valores 0 o negativos no se dibujan).
  color: string; // Color del quesito.
}

// Propiedades del gráfico.
interface Props {
  quesitos: Quesito[]; // Trozos a dibujar.
  seleccionado?: string | null; // Id del quesito seleccionado (o null).
  onSeleccionar?: (id: string | null) => void; // Se ejecuta al tocar un quesito (null = ninguno).
  tamano?: number; // Ancho en píxeles (200 por defecto); el alto sale de la perspectiva.
  proporcionHueco?: number; // Tamaño del hueco respecto al radio (0,62 por defecto).
  children?: ReactNode; // Contenido del centro.
}

// Separación entre quesitos, en grados.
const HUECO_GRADOS = 1.6;
// Negro de las sombras y blanco de la luz (neutros físicos: no son colores de marca).
const NEGRO = '#000000';
const BLANCO = '#FFFFFF';
// Opacidad a la que se atenúan los demás quesitos cuando hay uno elegido.
const OPACIDAD_APAGADO = 0.72;
// Duración de la animación (milisegundos).
const DURACION = 380;

// Hook: un número que va de su valor actual a "objetivo" con una animación suave (0 = reposo, 1 = quesito elegido).
function useProgreso(objetivo: number): number {
  // Valor que se dibuja.
  const [valor, setValor] = useState(objetivo);
  // Valor actual, para que cada animación empiece desde donde se quedó la anterior.
  const actual = useRef(objetivo);
  // Cada vez que cambia el objetivo, animamos hacia él.
  useEffect(() => {
    // Punto de partida.
    const desde = actual.current;
    // Si ya estamos ahí, nada que hacer.
    if (desde === objetivo) return;
    // Momento en que empieza.
    const inicio = Date.now();
    // Duración (0 si hay que reducir el movimiento).
    const duracion = movimientoReducidoAhora() ? 0 : DURACION;
    // Número del fotograma pedido (para cancelarlo).
    let fotograma = 0;
    // Un paso de la animación.
    const paso = () => {
      // Parte del recorrido hecha (de 0 a 1).
      const t = duracion === 0 ? 1 : Math.min(1, (Date.now() - inicio) / duracion);
      // Valor intermedio con la curva suave.
      const nuevo = desde + (objetivo - desde) * suavizar(t);
      // Lo guardamos y lo dibujamos.
      actual.current = nuevo;
      setValor(nuevo);
      // Si no hemos llegado, pedimos otro fotograma.
      if (t < 1) fotograma = requestAnimationFrame(paso);
    };
    // Primer fotograma.
    fotograma = requestAnimationFrame(paso);
    // Si cambia el objetivo a mitad o desaparece el gráfico, paramos esta animación.
    return () => cancelAnimationFrame(fotograma);
  }, [objetivo]);
  // Valor actual.
  return valor;
}

// Componente GraficoQuesitos.
export function GraficoQuesitos({ quesitos, seleccionado = null, onSeleccionar, tamano = 200, proporcionHueco = 0.62, children }: Props) {
  // Colores del modo actual y si es oscuro (los brillos son más suaves en oscuro).
  const { colores, oscuro } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Nombre único para los degradados de este gráfico (sin los signos que añade React, que no valen en SVG).
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  // Último quesito elegido: se recuerda mientras la tarta vuelve a su postura (para bajarlo con suavidad).
  const [ultimo, setUltimo] = useState(seleccionado);
  // Si se elige uno nuevo, lo recordamos (patrón de React para "estado derivado de las propiedades").
  if (seleccionado !== null && seleccionado !== ultimo) setUltimo(seleccionado);
  // Progreso de la animación: 1 con un quesito elegido, 0 sin ninguno (reposo, ya en 3D).
  const p = useProgreso(seleccionado !== null ? 1 : 0);
  // Quesito que está (o estaba) levantado.
  const elevado = seleccionado ?? (p > 0 ? ultimo : null);

  // Medidas: radio de fuera, grosor, alto del dibujo y centro de la base.
  const { exterior, grosor, alto, cy } = medidasTarta(tamano);
  // Centro horizontal.
  const cx = tamano / 2;
  // Radio interior (el hueco del centro).
  const interior = exterior * proporcionHueco;
  // Valores que cambian al elegir un quesito.
  const elevacion = TARTA.elevacion * p; // Altura del quesito elegido.
  const separacion = TARTA.separacion * p; // Separación del quesito elegido.
  // Vista: inclinada en reposo y un poco más con un quesito elegido.
  const vista: Vista3D = { cx, cy, k: TARTA.kReposo - (TARTA.kReposo - TARTA.kElegido) * p };
  // Altura de la cara de arriba (la del grosor).
  const arriba = grosor;

  // Solo los quesitos con valor positivo.
  const validos = quesitos.filter((q) => q.valor > 0);
  // Sin datos: un anillo gris de cristal (apagado y sin poder tocarlo).
  const vacio = validos.length === 0;
  // Lo que se dibuja: los quesitos o, si no hay, un anillo entero gris.
  const dibujados = vacio ? [{ id: 'vacio', valor: 1, color: colores.textoSecundario }] : validos;
  // Suma total.
  const total = dibujados.reduce((suma, q) => suma + q.valor, 0);
  // Separación entre quesitos (solo si hay más de uno).
  const hueco = dibujados.length > 1 ? HUECO_GRADOS : 0;

  // Ángulos de inicio y fin de cada quesito (y hasta dónde se dibuja, restando el hueco).
  const trozos = dibujados.map((q, indice) => {
    // Suma de los quesitos anteriores a este.
    const anteriores = dibujados.slice(0, indice).reduce((suma, otro) => suma + otro.valor, 0);
    // Ángulo donde empieza.
    const desde = (anteriores / total) * 360;
    // Ángulo donde termina (lo anterior más su propio valor).
    const hasta = ((anteriores + q.valor) / total) * 360;
    // Un círculo completo no se puede dibujar con un solo arco: lo dejamos en 359,99°.
    const fin = hasta - desde >= 360 ? desde + 359.99 : Math.max(desde + 0.5, hasta - hueco);
    // Devolvemos el quesito con sus ángulos.
    return { ...q, desde, hasta, fin, medio: (desde + hasta) / 2 };
  });
  // El quesito levantado y los demás.
  const levantado = trozos.find((q) => q.id === elevado) ?? null;
  const resto = trozos.filter((q) => q !== levantado);
  // Opacidad de los demás cuando hay uno elegido (se apagan poco a poco).
  const opacidadResto = levantado ? 1 - (1 - OPACIDAD_APAGADO) * p : 1;
  // Vista del quesito levantado: separado hacia fuera en su dirección.
  const mover = levantado ? desplazamiento(vista, levantado.medio, separacion) : { x: 0, y: 0 };
  const vistaLevantado: Vista3D = { ...vista, cx: vista.cx + mover.x, cy: vista.cy + mover.y };
  // Cuánto se mete en el hueco el quesito levantado si está delante (sube más de lo que se separa hacia nosotros).
  const delante = levantado ? Math.max(0, -Math.cos((levantado.medio * Math.PI) / 180)) : 0; // 1 justo delante, 0 a los lados o detrás.
  const intrusion = Math.max(0, elevacion - mover.y) * delante; // Píxeles que tapa del hueco por abajo (sube "elevacion" y baja lo que se acerca).

  // Altura (y) de la base de la tarta y media altura de su elipse (para colocar los degradados).
  const yCara = cy - arriba;
  const medioAlto = exterior * vista.k;
  // Intensidades de la luz de la cara de arriba (algo más suave en modo oscuro, donde el blanco deslumbra).
  const luzCara = oscuro ? 0.1 : 0.16; // Aclarado hacia la luz (arriba a la izquierda).
  const sombraCara = oscuro ? 0.18 : 0.12; // Oscurecido en el lado opuesto.
  // Filo de luz del canto (donde la cara de arriba se une a la pared de fuera).
  const filo = oscuro ? 'rgba(255, 255, 255, 0.28)' : 'rgba(255, 255, 255, 0.55)';
  // Paradas del degradado horizontal de la pared de fuera: la luz de cada ángulo (de 270° a 90° pasando por 180°, de izquierda a derecha).
  const paradasExterior = [270, 240, 210, 180, 150, 120, 90].map((grados) => ({
    // Posición horizontal relativa (0 = borde izquierdo, 1 = derecho): x = radio·sen(ángulo).
    desplazamiento: (1 + Math.sin((grados * Math.PI) / 180)) / 2,
    // Oscuridad según la luz que recibe la normal de la pared (apunta hacia fuera, al mismo ángulo).
    opacidad: oscuridadLuz(luzPared(grados), 0, 0.3),
  }));
  // Lo mismo para la pared del hueco (mitad de atrás, de 270° a 90° pasando por 0°); su normal apunta hacia el centro (ángulo + 180°).
  const paradasInterior = [270, 300, 330, 0, 30, 60, 90].map((grados) => ({
    desplazamiento: (1 + Math.sin((grados * Math.PI) / 180)) / 2, // Posición horizontal relativa.
    opacidad: oscuridadLuz(luzPared(grados + 180), 0.1, 0.4), // Dentro del hueco siempre algo más oscuro (menos luz ambiental).
  }));

  // Dibuja las paredes (de fuera y del hueco) de un quesito, con su cara de arriba a la altura "tope".
  function paredes(q: (typeof trozos)[number], v: Vista3D, tope: number) {
    // Lista de trazos.
    return [
      // Pared del hueco (la de atrás): color algo oscurecido y encima la sombra según hacia dónde mira.
      ...tramosParedInterior(q.desde, q.fin).flatMap(([a, b]) => {
        // Misma forma para el color y para su sombra.
        const d = pared(v, interior, a, b, tope, grosor);
        return [
          <Path key={`i${a}`} d={d} fill={sombrear(q.color, 0.3)} />,
          <Path key={`il${a}`} d={d} fill={`url(#paredInt${id})`} />,
        ];
      }),
      // Pared de fuera (la de delante): color, sombra según la luz y, abajo, algo más oscura.
      ...tramosParedExterior(q.desde, q.fin).flatMap(([a, b]) => {
        // Misma forma para el color y sus dos sombras.
        const d = pared(v, exterior, a, b, tope, grosor);
        return [
          <Path key={`e${a}`} d={d} fill={sombrear(q.color, 0.1)} />,
          <Path key={`el${a}`} d={d} fill={`url(#paredExt${id})`} />,
          <Path key={`ev${a}`} d={d} fill={`url(#paredAbajo${id})`} />,
          // Filo de luz finísimo en el canto de arriba (el bisel que pilla la luz).
          <Path key={`ef${a}`} d={bordeArco(v, exterior, a, b, tope)} stroke={filo} strokeWidth={0.8} strokeLinecap="round" fill="none" />,
        ];
      }),
    ];
  }

  // Cara de arriba de un quesito: su color con el degradado leve de la luz (sin brillos ni bordes pintados).
  function cara(q: (typeof trozos)[number], v: Vista3D, tope: number, aclarar = 0) {
    // Trazo de la cara.
    const d = caraSuperior(v, exterior, interior, q.desde, q.fin, tope);
    // Color y, encima, el degradado de la luz.
    return (
      <G key={`c${q.id}`}>
        {/* Color del quesito (apenas más claro si está levantado, porque recibe más luz). */}
        <Path d={d} fill={aclarar ? sombrear(q.color, -aclarar) : q.color} />
        {/* Degradado de la luz: más claro hacia arriba a la izquierda y algo más profundo al otro lado. */}
        <Path d={d} fill={`url(#luz${id})`} />
      </G>
    );
  }

  // Al tocar: averiguamos qué quesito hay bajo el dedo deshaciendo la perspectiva.
  function alTocar(evento: GestureResponderEvent) {
    // Si no se puede seleccionar (o no hay datos), no hacemos nada.
    if (!onSeleccionar || vacio) return;
    // Posición del dedo dentro del gráfico.
    const { locationX: x, locationY: y } = evento.nativeEvent;
    // ¿Ha tocado el quesito levantado? (está desplazado y más alto que el resto).
    if (levantado) {
      // Ángulo y distancia respecto a su cara de arriba.
      const sobre = puntoEnTarta(vistaLevantado, x, y, arriba + elevacion);
      // Si cae dentro de su trozo de anillo, se deselecciona.
      if (sobre.distancia >= interior && sobre.distancia <= exterior && sobre.grados >= levantado.desde && sobre.grados < levantado.hasta) {
        return onSeleccionar(null);
      }
    }
    // Ángulo y distancia respecto a la cara de arriba del resto.
    const { grados, distancia } = puntoEnTarta(vista, x, y, arriba);
    // Si toca el hueco del centro o fuera de la tarta (contando su pared), quitamos la selección.
    if (distancia < interior * 0.9 || distancia > exterior + TARTA.separacion + grosor) return onSeleccionar(null);
    // Quesito que contiene ese ángulo.
    const tocado = trozos.find((q) => grados >= q.desde && grados < q.hasta);
    // Si se toca el ya seleccionado, se deselecciona; si no, se selecciona el nuevo.
    onSeleccionar(!tocado || tocado.id === seleccionado ? null : tocado.id);
  }

  // Opacidad máxima de la sombra del suelo: unos 18 % en claro; más fuerte en oscuro (negro sobre casi negro).
  const sombraSuelo = oscuro ? 0.42 : 0.18;
  // Las dos sombras: desplazamiento, tamaño relativo a la tarta e intensidad; "hueco" y "borde" son dónde acaba el hueco y dónde está el canto
  // de la tarta dentro de su elipse (de 0 en el centro a 1 en el borde), para dejar el hueco limpio y poner el máximo justo fuera del canto.
  const sombrasSuelo = [
    { dx: 3, dy: 8, escala: 1.1, intensidad: 0.75 }, // Amplia y difusa.
    { dx: 2, dy: 4, escala: 1.03, intensidad: 1 }, // Pegada a la base.
  ].map((sombra) => ({ ...sombra, hueco: interior / (exterior * sombra.escala), borde: 1 / sombra.escala }));

  // Dibujamos el gráfico.
  return (
    <View style={{ width: tamano, height: alto }}>
      {/* Lienzo SVG. */}
      <Svg width={tamano} height={alto}>
        {/* Degradados de la luz. */}
        <Defs>
          {/* Cara de arriba: de la luz (arriba a la izquierda) a la sombra (abajo a la derecha), muy leve. */}
          <LinearGradient id={`luz${id}`} x1={cx - exterior * 0.75} y1={yCara - medioAlto * 0.75} x2={cx + exterior * 0.75} y2={yCara + medioAlto * 0.75} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={BLANCO} stopOpacity={luzCara} />
            <Stop offset="0.5" stopColor={BLANCO} stopOpacity={0} />
            <Stop offset="1" stopColor={NEGRO} stopOpacity={sombraCara} />
          </LinearGradient>
          {/* Pared de fuera: sombra de izquierda (iluminada) a derecha (de espaldas a la luz), según su normal. */}
          <LinearGradient id={`paredExt${id}`} x1={cx - exterior} y1={0} x2={cx + exterior} y2={0} gradientUnits="userSpaceOnUse">
            {paradasExterior.map((parada) => (
              <Stop key={`pe${parada.desplazamiento}`} offset={parada.desplazamiento} stopColor={NEGRO} stopOpacity={parada.opacidad} />
            ))}
          </LinearGradient>
          {/* Pared de fuera: más oscura hacia abajo (llega menos luz al pie). Por defecto se mide con la caja de cada pared. */}
          <LinearGradient id={`paredAbajo${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={NEGRO} stopOpacity={0} />
            <Stop offset="1" stopColor={NEGRO} stopOpacity={0.22} />
          </LinearGradient>
          {/* Pared del hueco: misma idea, según hacia dónde mira (hacia el centro). */}
          <LinearGradient id={`paredInt${id}`} x1={cx - interior} y1={0} x2={cx + interior} y2={0} gradientUnits="userSpaceOnUse">
            {paradasInterior.map((parada) => (
              <Stop key={`pi${parada.desplazamiento}`} offset={parada.desplazamiento} stopColor={NEGRO} stopOpacity={parada.opacidad} />
            ))}
          </LinearGradient>
          {/* Sombras del suelo: una por elipse; el hueco queda casi limpio (se ve el suelo) y la sombra es más fuerte justo fuera del canto y se funde hacia fuera. */}
          {sombrasSuelo.map((sombra) => (
            <RadialGradient key={`gs${sombra.dy}`} id={`suelo${sombra.dy}${id}`} cx="0.5" cy="0.5" r="0.5">
              <Stop offset="0" stopColor={NEGRO} stopOpacity={0} />
              <Stop offset={Math.max(0, sombra.hueco - 0.08)} stopColor={NEGRO} stopOpacity={0} />
              <Stop offset={Math.min(0.95, sombra.borde)} stopColor={NEGRO} stopOpacity={sombraSuelo} />
              <Stop offset="1" stopColor={NEGRO} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {/* Sombra de contacto en el suelo: una elipse amplia y otra más pegada, desplazadas un poco a la derecha (la luz viene de la izquierda). */}
        {sombrasSuelo.map((sombra) => (
          <Ellipse
            key={`s${sombra.dy}`}
            cx={cx + sombra.dx} // Algo a la derecha de la tarta.
            cy={cy + sombra.dy} // Un poco por debajo de la base.
            rx={exterior * sombra.escala} // Del tamaño de la tarta (más grande la difusa).
            ry={exterior * sombra.escala * vista.k} // Aplastada como la tarta.
            fill={`url(#suelo${sombra.dy}${id})`} // Degradado radial que se desvanece.
            opacity={vacio ? sombra.intensidad / 2 : sombra.intensidad} // Más suave si no hay datos.
          />
        ))}
        {/* El resto de quesitos: primero todas las paredes y después las caras de arriba (así nada tapa lo que no debe). */}
        <G opacity={vacio ? 0.28 : opacidadResto}>
          {resto.map((q) => (
            <G key={`p${q.id}`}>{paredes(q, vista, arriba)}</G>
          ))}
          {resto.map((q) => cara(q, vista, arriba))}
        </G>
        {/* El quesito levantado, el último para que quede por encima de todo. */}
        {levantado ? (
          <G>
            {/* Paredes. */}
            {paredes(levantado, vistaLevantado, arriba + elevacion)}
            {/* Cara de corte del principio (si mira hacia nosotros), sombreada según su normal. */}
            {caraCorteVisible(levantado.desde, true) ? (
              <Path d={caraCorte(vistaLevantado, exterior, interior, levantado.desde, arriba + elevacion, grosor)} fill={sombrear(levantado.color, oscuridadLuz(luzPared(levantado.desde - 90), 0.08, 0.38))} />
            ) : null}
            {/* Cara de corte del final (si mira hacia nosotros). */}
            {caraCorteVisible(levantado.fin, false) ? (
              <Path d={caraCorte(vistaLevantado, exterior, interior, levantado.fin, arriba + elevacion, grosor)} fill={sombrear(levantado.color, oscuridadLuz(luzPared(levantado.fin + 90), 0.08, 0.38))} />
            ) : null}
            {/* Cara de arriba, apenas más clara: levantada recibe algo más de luz. */}
            {cara(levantado, vistaLevantado, arriba + elevacion, 0.04 * p)}
          </G>
        ) : null}
      </Svg>
      {/* Contenido del centro (no recibe toques), en la parte del hueco que se ve (la pared de atrás tapa su parte de arriba). */}
      <View pointerEvents="none" style={[estilos.centro, { transform: [{ translateY: cy - arriba / 2 - intrusion / 2 - alto / 2 }] }]}>
        {children}
      </View>
      {/* Capa transparente para los toques. */}
      <View style={estilos.capa} onStartShouldSetResponder={() => !!onSeleccionar && !vacio} onResponderRelease={alTocar} />
    </View>
  );
}

// Estilos del componente.
const useEstilos = crearEstilos(() => ({
  // Capa que ocupa todo el cuadro y centra su contenido.
  centro: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  // Capa transparente para los toques.
  capa: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
}));
