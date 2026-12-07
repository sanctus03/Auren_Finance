// =============================================================================
// GEOMETRÍA DE LOS GRÁFICOS DE QUESITOS EN 3D
// -----------------------------------------------------------------------------
// Cálculos (sin dibujar nada) para pintar un anillo de quesitos como si fuera
// una "tarta" de verdad vista en perspectiva: inclinada hacia atrás, con grosor
// y con el quesito elegido levantado y separado del resto.
//
// La idea es sencilla:
//   - Cada punto del anillo se describe por su ÁNGULO (0° arriba y sentido del
//     reloj, como las agujas), su RADIO (distancia al centro) y su ALTURA.
//   - Al inclinar la tarta, los círculos se ven como elipses: la parte vertical
//     se aplasta multiplicándola por "k" (1 = vista desde arriba, plana; 0,6 =
//     bastante inclinada). La altura sube el punto en la pantalla.
//   - La pared de fuera solo se ve en la mitad de delante (de 90° a 270°) y la
//     pared del hueco del centro, en la mitad de atrás (de 270° a 90°).
// Con k = 1 y grosor 0 sale exactamente el gráfico plano de siempre.
//
// Desde la 1.6.6 la tarta está SIEMPRE en 3D (inclinada y con grosor); al
// tocar un quesito se inclina un poco más y ese quesito se levanta. Las
// medidas de las dos posturas están en TARTA y medidasTarta.
// =============================================================================

// Cómo se mira la tarta: centro en la pantalla y cuánto se aplasta en vertical.
export interface Vista3D {
  cx: number; // Centro horizontal (píxeles).
  cy: number; // Centro vertical de la base (píxeles).
  k: number; // Aplastamiento vertical: 1 = plano (desde arriba), menos de 1 = inclinado.
}

// Un punto en la pantalla.
export interface Punto {
  x: number; // Horizontal (píxeles).
  y: number; // Vertical (píxeles, hacia abajo).
}

// Medidas de la tarta en 3D (para un ancho de 200 píxeles; el grosor se escala con el tamaño).
export const TARTA = {
  separacion: 9, // Cuánto se separa hacia fuera el quesito elegido (píxeles).
  kReposo: 0.76, // Aplastamiento en reposo: ya inclinada (1 sería plana, vista desde arriba).
  kElegido: 0.72, // Aplastamiento con un quesito elegido: se inclina solo un poco más (así el texto del centro sigue cabiendo).
  grosor: 12, // Grosor de la tarta (píxeles, para 200 de ancho): fino y elegante, no un bloque.
  elevacion: 12, // Cuánto sube el quesito elegido (píxeles).
} as const;

// Medidas de la tarta para un ancho: radio de fuera, grosor, alto del dibujo y centro de la base.
// El alto es menor que el ancho (la tarta inclinada es una elipse) y deja sitio para que el
// quesito elegido suba y se separe sin salirse del dibujo.
export function medidasTarta(tamano: number) {
  // Proporción respecto a la tarta de referencia (200 píxeles).
  const escala = tamano / 200;
  // Radio de fuera: deja sitio alrededor para separar el quesito elegido.
  const exterior = tamano / 2 - TARTA.separacion - 2;
  // Grosor proporcional al tamaño (con un decimal).
  const grosor = Math.round(TARTA.grosor * escala * 10) / 10;
  // Alto del dibujo: la elipse en reposo (con la separación), el grosor, la subida y un margen para la sombra.
  const alto = Math.ceil(2 * (exterior + TARTA.separacion) * TARTA.kReposo + grosor + TARTA.elevacion + 12);
  // Centro de la base: la tarta en reposo queda centrada en el dibujo (un pelín más abajo, para la subida).
  const cy = alto / 2 + grosor / 2 + 2;
  // Devolvemos las medidas.
  return { exterior, grosor, alto, cy };
}

// Pasa grados a radianes.
const radianes = (grados: number) => (grados * Math.PI) / 180;

// Deja un ángulo entre 0 y 360 grados.
export function normalizar(grados: number): number {
  // Resto de la división entre 360, siempre positivo.
  return ((grados % 360) + 360) % 360;
}

// Posición en la pantalla de un punto del anillo (ángulo, radio y altura).
export function proyectar(vista: Vista3D, radio: number, grados: number, altura = 0): Punto {
  // Ángulo en radianes.
  const angulo = radianes(grados);
  // x: hacia la derecha con el seno; y: hacia arriba con el coseno (aplastado) y la altura.
  return { x: vista.cx + radio * Math.sin(angulo), y: vista.cy - radio * Math.cos(angulo) * vista.k - altura };
}

// Escribe un número para un trazo SVG con 2 decimales (trazos más cortos y estables).
const n = (valor: number) => Math.round(valor * 100) / 100;

// Trozo de trazo SVG que dibuja un arco de la elipse (círculo inclinado) desde el punto actual hasta "hasta".
// "adelante" = en el sentido del reloj (ángulos crecientes).
function arco(vista: Vista3D, radio: number, desde: number, hasta: number, altura: number, adelante: boolean): string {
  // Punto final del arco.
  const fin = proyectar(vista, radio, hasta, altura);
  // ¿Más de media vuelta? (SVG necesita saberlo).
  const grande = Math.abs(hasta - desde) > 180 ? 1 : 0;
  // Radios de la elipse: el horizontal igual y el vertical aplastado (nunca 0, para que SVG lo dibuje).
  const rx = n(radio);
  const ry = n(Math.max(0.01, radio * vista.k));
  // Comando de arco: rx ry giro grande sentido x y.
  return `A ${rx} ${ry} 0 ${grande} ${adelante ? 1 : 0} ${n(fin.x)} ${n(fin.y)}`;
}

// Mueve el lápiz a un punto del anillo.
function mover(vista: Vista3D, radio: number, grados: number, altura: number): string {
  // Punto de inicio.
  const p = proyectar(vista, radio, grados, altura);
  // Comando "mover".
  return `M ${n(p.x)} ${n(p.y)}`;
}

// Línea recta hasta un punto del anillo.
function linea(vista: Vista3D, radio: number, grados: number, altura: number): string {
  // Punto final.
  const p = proyectar(vista, radio, grados, altura);
  // Comando "línea".
  return `L ${n(p.x)} ${n(p.y)}`;
}

// Cara de arriba de un quesito: trozo de anillo entre dos ángulos, a cierta altura.
export function caraSuperior(vista: Vista3D, exterior: number, interior: number, desde: number, hasta: number, altura: number): string {
  // Borde de fuera hacia delante, línea al hueco, borde del hueco hacia atrás y cerrar.
  return [
    mover(vista, exterior, desde, altura), // Inicio, borde de fuera.
    arco(vista, exterior, desde, hasta, altura, true), // Arco de fuera.
    linea(vista, interior, hasta, altura), // Bajamos al hueco.
    arco(vista, interior, hasta, desde, altura, false), // Arco del hueco, de vuelta.
    'Z', // Cerrar.
  ].join(' ');
}

// Parte común de dos intervalos de ángulos [desde, hasta] (sin dar la vuelta). null si no se tocan.
function comun(desde: number, hasta: number, a: number, b: number): [number, number] | null {
  // Inicio y fin de la parte común.
  const ini = Math.max(desde, a);
  const fin = Math.min(hasta, b);
  // Solo si hay algo de verdad (más de un hilo).
  return fin - ini > 0.01 ? [ini, fin] : null;
}

// Trozos visibles de la pared de FUERA de un quesito: la parte que cae en la mitad de delante (90° a 270°).
export function tramosParedExterior(desde: number, hasta: number): [number, number][] {
  // Los quesitos van de 0° a 360°, así que basta con una comparación.
  const tramo = comun(desde, hasta, 90, 270);
  // Lista con el tramo (o vacía).
  return tramo ? [tramo] : [];
}

// Trozos visibles de la pared del HUECO: la parte que cae en la mitad de atrás (270° a 360° y 0° a 90°).
export function tramosParedInterior(desde: number, hasta: number): [number, number][] {
  // Dos posibles trozos: al principio y al final de la vuelta.
  return [comun(desde, hasta, 0, 90), comun(desde, hasta, 270, 360)].filter((t): t is [number, number] => t !== null);
}

// Pared curva (de fuera o del hueco) entre dos ángulos: de la altura "arriba" bajando "grosor" píxeles.
export function pared(vista: Vista3D, radio: number, desde: number, hasta: number, arriba: number, grosor: number): string {
  // Arco de arriba hacia delante, bajamos, arco de abajo hacia atrás y cerramos.
  return [
    mover(vista, radio, desde, arriba), // Inicio arriba.
    arco(vista, radio, desde, hasta, arriba, true), // Borde de arriba.
    linea(vista, radio, hasta, arriba - grosor), // Bajamos.
    arco(vista, radio, hasta, desde, arriba - grosor, false), // Borde de abajo, de vuelta.
    'Z', // Cerrar.
  ].join(' ');
}

// Cara de corte (la "rebanada" recta) de un quesito en un ángulo: un rectángulo en perspectiva.
export function caraCorte(vista: Vista3D, exterior: number, interior: number, grados: number, arriba: number, grosor: number): string {
  // Cuatro esquinas: fuera arriba, dentro arriba, dentro abajo, fuera abajo.
  return [
    mover(vista, exterior, grados, arriba), // Fuera, arriba.
    linea(vista, interior, grados, arriba), // Dentro, arriba.
    linea(vista, interior, grados, arriba - grosor), // Dentro, abajo.
    linea(vista, exterior, grados, arriba - grosor), // Fuera, abajo.
    'Z', // Cerrar.
  ].join(' ');
}

// ¿Se ve la cara de corte? La del principio de un quesito mira "hacia atrás en el reloj" y solo se ve
// en la mitad izquierda (180° a 360°); la del final, en la mitad derecha (0° a 180°).
export function caraCorteVisible(grados: number, esInicio: boolean): boolean {
  // Seno del ángulo: positivo a la derecha, negativo a la izquierda.
  const seno = Math.sin(radianes(grados));
  // Inicio: visible a la izquierda. Final: visible a la derecha.
  return esInicio ? seno < -0.001 : seno > 0.001;
}

// Desplazamiento en pantalla de un quesito que se separa "distancia" píxeles hacia su ángulo central.
export function desplazamiento(vista: Vista3D, grados: number, distancia: number): Punto {
  // Ángulo en radianes.
  const angulo = radianes(grados);
  // Igual que proyectar, pero sin centro: solo el movimiento.
  return { x: distancia * Math.sin(angulo), y: -distancia * Math.cos(angulo) * vista.k };
}

// Al tocar la pantalla: a qué ángulo y a qué distancia del centro de la cara de arriba corresponde el punto.
export function puntoEnTarta(vista: Vista3D, x: number, y: number, altura = 0): { grados: number; distancia: number } {
  // Posición relativa al centro de la cara de arriba, "deshaciendo" el aplastamiento.
  const dx = x - vista.cx;
  const dy = (vista.cy - altura - y) / vista.k;
  // Ángulo (0° arriba, sentido del reloj) y distancia.
  return { grados: normalizar((Math.atan2(dx, dy) * 180) / Math.PI), distancia: Math.hypot(dx, dy) };
}

// Oscurece (o aclara) un color #RRGGBB mezclándolo con negro (o blanco). Si no es #RRGGBB, lo deja igual.
export function sombrear(color: string, cantidad: number): string {
  // Solo sabemos mezclar colores en formato #RRGGBB.
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color;
  // Hacia negro (cantidad positiva) o hacia blanco (negativa).
  const destino = cantidad >= 0 ? 0 : 255;
  // Proporción de la mezcla.
  const p = Math.min(1, Math.abs(cantidad));
  // Mezclamos cada componente (rojo, verde y azul).
  const partes = [1, 3, 5].map((i) => {
    // Valor original del componente.
    const valor = parseInt(color.slice(i, i + 2), 16);
    // Mezcla redondeada, en dos cifras hexadecimales.
    return Math.round(valor + (destino - valor) * p)
      .toString(16)
      .padStart(2, '0');
  });
  // Color final.
  return `#${partes.join('')}`;
}

// Curva de animación suave: arranca rápido y frena al final.
export function suavizar(t: number): number {
  // Limitamos a [0, 1].
  const x = Math.min(1, Math.max(0, t));
  // Cúbica de salida.
  return 1 - Math.pow(1 - x, 3);
}

// -----------------------------------------------------------------------------
// Luz (1.7.6): una sola fuente, arriba a la izquierda
// -----------------------------------------------------------------------------

// Dirección DESDE la que llega la luz, en el mismo sistema de ángulos que la tarta (0° arriba, sentido del reloj): 315° = arriba a la izquierda.
export const ACIMUT_LUZ = 315;

// Cuánta luz recibe una superficie vertical cuya normal (hacia fuera) apunta a "normalGrados": coseno del ángulo con la luz.
// 1 = de cara a la luz, 0 = de canto, -1 = de espaldas.
export function luzPared(normalGrados: number): number {
  // Coseno de la diferencia entre la normal y la dirección de la luz.
  return Math.cos(radianes(normalGrados - ACIMUT_LUZ));
}

// Cuánto se oscurece (0 a 1, para "sombrear") una pared según la luz que recibe (de -1 a 1): mínimo si le da de cara, máximo si está de espaldas.
export function oscuridadLuz(luz: number, minimo = 0.04, maximo = 0.34): number {
  // Interpolación lineal entre los dos extremos (luz 1 → mínimo, luz -1 → máximo).
  return minimo + (maximo - minimo) * ((1 - Math.min(1, Math.max(-1, luz))) / 2);
}

// Borde (solo la línea, sin cerrar) de un arco de la elipse entre dos ángulos y a cierta altura: sirve para el filo de luz del canto.
export function bordeArco(vista: Vista3D, radio: number, desde: number, hasta: number, altura: number): string {
  // Mover al principio y dibujar el arco hacia delante.
  return `${mover(vista, radio, desde, altura)} ${arco(vista, radio, desde, hasta, altura, true)}`;
}
