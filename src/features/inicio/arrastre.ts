// =============================================================================
// INICIO A TU GUSTO · CUENTAS DEL ARRASTRE (ORDENAR CON LAS TRES RAYAS)
// -----------------------------------------------------------------------------
// En la hoja «Personalizar Inicio» cada bloque se ordena arrastrando sus tres
// rayas (≡). Aquí están solo las cuentas, sin pantallas (así se prueban solas):
//   - A qué puesto iría el bloque según cuánto se ha movido el dedo.
//   - Cuánto se apartan los demás bloques para dejarle hueco.
//   - Cuánto tiene que moverse el bloque al soltarlo para caer en su hueco.
//   - Hasta dónde se le deja llegar (sin salirse de la lista).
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
