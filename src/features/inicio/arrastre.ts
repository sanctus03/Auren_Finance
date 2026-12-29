// =============================================================================
// INICIO A TU GUSTO · CUENTAS DEL ARRASTRE (ORDENAR CON LAS TRES RAYAS)
// -----------------------------------------------------------------------------
// En la hoja «Personalizar Inicio» cada bloque se ordena arrastrando sus tres
// rayas (≡). Aquí están solo las cuentas, sin pantallas (así se prueban solas):
//   - A qué puesto iría el bloque según cuánto se ha movido el dedo.
//   - Cuánto se apartan los demás bloques para dejarle hueco.
//   - Cuánto tiene que moverse el bloque al soltarlo para caer en su hueco.
//   - Hasta dónde se le deja llegar (sin salirse de la lista).
//   - La «goma» de los extremos, la velocidad del dedo y el muelle con el que
//     el bloque se posa al soltarlo.
//   - A qué velocidad se desplaza la página si el dedo se acerca a un borde.
// Las posiciones se miden en píxeles desde arriba de la lista: «arriba» es
// dónde empieza cada fila y «altos» lo que mide cada una.
// =============================================================================

// Centro (en vertical) de la fila «i».
function centro(arriba: number[], altos: number[], i: number): number {
  // Donde empieza más la mitad de lo que mide.
  return arriba[i] + altos[i] / 2;
}

// Puesto al que iría el bloque «desde» si se ha movido «dy» píxeles (positivo = hacia abajo).
// Bajando, ocupa el puesto de otra fila cuando su borde de abajo pasa la mitad de esa fila;
// subiendo, cuando su borde de arriba la pasa. Así el primer y el último puesto siempre se alcanzan.
export function destinoArrastre(arriba: number[], altos: number[], desde: number, dy: number): number {
  // Borde de arriba del bloque arrastrado en su posición actual.
  const bordeArriba = arriba[desde] + dy;
  // Borde de abajo.
  const bordeAbajo = bordeArriba + altos[desde];
  // Empezamos en su puesto.
  let destino = desde;
  // Hacia abajo: cada fila cuya mitad ya ha pasado el borde de abajo.
  if (dy > 0) for (let j = desde + 1; j < arriba.length; j++) if (bordeAbajo > centro(arriba, altos, j)) destino = j;
  // Hacia arriba: cada fila cuya mitad ya ha pasado el borde de arriba.
  if (dy < 0) for (let j = desde - 1; j >= 0; j--) if (bordeArriba < centro(arriba, altos, j)) destino = j;
  // Puesto final.
  return destino;
}

// Cuánto se aparta la fila «i» mientras el bloque «desde» está sobre el puesto «destino».
// «paso» es lo que ocupa el bloque arrastrado (su alto más la separación entre filas).
export function desplazamientoFila(i: number, desde: number, destino: number, paso: number): number {
  // Si el bloque baja, las filas que deja atrás suben un paso.
  if (desde < destino && i > desde && i <= destino) return -paso;
  // Si el bloque sube, las filas que salta bajan un paso.
  if (destino < desde && i >= destino && i < desde) return paso;
  // El resto no se mueve.
  return 0;
}

// Cuánto tiene que moverse el bloque «desde» para quedar justo en el hueco del puesto «destino».
export function desplazamientoFinal(arriba: number[], altos: number[], desde: number, destino: number): number {
  // Bajando: su borde de abajo coincide con el de la última fila que ha saltado.
  if (destino > desde) return arriba[destino] + altos[destino] - (arriba[desde] + altos[desde]);
  // Subiendo: su borde de arriba coincide con el de la primera fila que ha saltado.
  if (destino < desde) return arriba[destino] - arriba[desde];
  // En su sitio: nada.
  return 0;
}

// Limita el movimiento del dedo para que el bloque no se salga de la lista.
export function limitarArrastre(arriba: number[], altos: number[], desde: number, dy: number): number {
  // Lista vacía o puesto raro: sin moverse.
  if (desde < 0 || desde >= arriba.length) return 0;
  // Último puesto.
  const ultimo = arriba.length - 1;
  // Lo más arriba: hasta el principio de la primera fila.
  const minimo = arriba[0] - arriba[desde];
  // Lo más abajo: hasta el final de la última fila.
  const maximo = arriba[ultimo] + altos[ultimo] - (arriba[desde] + altos[desde]);
  // Dentro de esos límites.
  return Math.min(maximo, Math.max(minimo, dy));
}

// Recorrido máximo de la goma de los extremos (píxeles).
const GOMA = 40;

// Deja que el bloque se salga un poco de sus límites, resistiéndose cada vez más (como en iOS).
export function conGoma(movimiento: number, minimo: number, maximo: number): number {
  // Límite más cercano.
  const limite = Math.min(maximo, Math.max(minimo, movimiento));
  // Cuánto se pasa de él (0 si está dentro).
  const exceso = Math.abs(movimiento - limite);
  // Cuanto más se tira, menos avanza (nunca más que GOMA).
  return limite + Math.sign(movimiento - limite) * ((exceso * 0.55 * GOMA) / (GOMA + 0.55 * exceso));
}

// Dónde estaba el dedo en un momento.
export interface Muestra {
  t: number; // Momento (milisegundos).
  y: number; // Altura (píxeles).
}

// Velocidad del dedo al soltar (píxeles por milisegundo; positiva = hacia abajo).
export function velocidadAlSoltar(muestras: Muestra[], ahora: number): number {
  // Solo cuentan los últimos 80 ms.
  const recientes = muestras.filter((muestra) => ahora - muestra.t <= 80);
  // Primera y última de ellas.
  const primera = recientes[0];
  const ultima = recientes[recientes.length - 1]; // La más nueva.
  // Sin dos momentos distintos, o con el dedo parado hace más de 60 ms: sin velocidad.
  if (!ultima || ahora - ultima.t > 60 || ultima.t <= primera.t) return 0;
  // Recorrido entre tiempo, limitado a ±3.
  return Math.max(-3, Math.min(3, (ultima.y - primera.y) / (ultima.t - primera.t)));
}

// Muelle amortiguado que va de «desde» píxeles a 0, empezando con la velocidad del dedo (px/ms).
// Devuelve una posición por fotograma (60 por segundo) y lo que dura en milisegundos (700 como mucho).
export function muelle(desde: number, velocidad: number): { posiciones: number[]; duracion: number } {
  // Amortiguación (menor que 1: rebota muy poco).
  const zeta = 0.86;
  // Frecuencia propia para una respuesta de 0,32 segundos.
  const w0 = (2 * Math.PI) / 0.32;
  // Frecuencia de la oscilación ya amortiguada.
  const wd = w0 * Math.sqrt(1 - zeta * zeta);
  // Constantes de la solución exacta (la velocidad, en píxeles por segundo).
  const a = desde;
  const b = (velocidad * 1000 + zeta * w0 * desde) / wd; // La otra constante.
  // Posiciones, fotograma a fotograma.
  const posiciones: number[] = [];
  // 42 fotogramas son 700 ms.
  for (let i = 0; i < 42; i++) {
    // Momento en segundos.
    const s = i / 60;
    // Cuánto queda de la oscilación.
    const resto = Math.exp(-zeta * w0 * s);
    // Posición.
    const x = resto * (a * Math.cos(wd * s) + b * Math.sin(wd * s));
    // Velocidad (derivada de la posición).
    const v = resto * ((b * wd - zeta * w0 * a) * Math.cos(wd * s) - (a * wd + zeta * w0 * b) * Math.sin(wd * s));
    // Llegado y casi parado: fin.
    if (Math.abs(x) < 0.3 && Math.abs(v) < 10) break;
    // Se apunta.
    posiciones.push(x);
  }
  // La última es exactamente el destino.
  posiciones.push(0);
  // Cada posición, menos la primera, es un fotograma más.
  return { posiciones, duracion: ((posiciones.length - 1) * 1000) / 60 };
}

// Franja de arriba (bajo la cabecera) en la que la página se desplaza sola, en píxeles.
const ZONA_ARRIBA = 120;
// Franja de abajo (sobre la barra de pestañas).
const ZONA_ABAJO = 150;
// Velocidad máxima: 14 píxeles por fotograma a 60 Hz, expresada en píxeles por milisegundo.
const VELOCIDAD_MAXIMA = (14 * 60) / 1000;
// Lo que tiene que moverse el dedo hacia un lado para que la página se desplace hacia él.
const AVANCE_MINIMO = 8;

// Velocidad de la página (px/ms; negativa = hacia arriba) con el dedo en «y», habiendo cogido en «y0»,
// dentro de una caja que va de «arriba» a «abajo». Cuanto más cerca del borde, más rápido.
export function velocidadDesplazamiento(y: number, y0: number, arriba: number, abajo: number): number {
  // Lo que ha entrado el dedo en la franja de cada lado, si se ha movido hacia él.
  const subiendo = y <= y0 - AVANCE_MINIMO ? arriba + ZONA_ARRIBA - y : 0;
  const bajando = y >= y0 + AVANCE_MINIMO ? y - (abajo - ZONA_ABAJO) : 0; // Lo mismo hacia abajo.
  // Hacia arriba.
  if (subiendo > 0) return -VELOCIDAD_MAXIMA * Math.min(1, subiendo / ZONA_ARRIBA);
  // Hacia abajo, o quieta.
  return bajando > 0 ? VELOCIDAD_MAXIMA * Math.min(1, bajando / ZONA_ABAJO) : 0;
}
