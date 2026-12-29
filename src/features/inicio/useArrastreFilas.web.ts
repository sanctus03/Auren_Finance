// =============================================================================
// INICIO A TU GUSTO · ARRASTRAR LAS FILAS (VERSIÓN WEB)
// -----------------------------------------------------------------------------
// Mientras se arrastra NO se redibuja React: se escribe directamente en los
// elementos del navegador.
//   - El bloque cogido sigue al dedo, una vez por fotograma.
//   - Si la lista se desplaza (Inicio) y el dedo se acerca a un borde, la página
//     avanza sola y el bloque sigue bajo el dedo.
//   - Los demás se apartan con una transición CSS.
//   - Al soltar, el orden nuevo se dibuja al momento y cada bloque se anima
//     desde donde se veía hasta su sitio (un muelle para el soltado).
// Se mueve con la propiedad «translate» (no «transform») porque «scale», el
// agrandado del bloque cogido, multiplicaría el desplazamiento de «transform» y
// el bloque se separaría del dedo.
// En reposo no queda nada puesto en las filas (ni capas propias del navegador).
// La versión para iOS y Android nativos está en useArrastreFilas.ts.
// =============================================================================

// Ganchos de React.
import { useLayoutEffect, useState, type ComponentRef } from 'react';
// Obliga a React a dibujar ya.
import { flushSync } from 'react-dom';
// Vista normal: aquí no hacen falta valores animados.
import { View } from 'react-native';

// Cuentas del arrastre.
import { conGoma, desplazamientoFila, destinoArrastre, limitarArrastre, muelle, velocidadAlSoltar, velocidadDesplazamiento, type Muestra } from './arrastre';
// Tipos comunes con la versión nativa.
import type { MotorArrastre, OpcionesArrastre, PropsArrastre } from './useArrastreFilas';

// Vista de las filas y de las capas.
export const VistaArrastre = View;

// Curva de los bloques que se apartan o vuelven.
const CURVA = 'cubic-bezier(0.2, 0, 0, 1)';
// Lo que tardan en apartarse (milisegundos).
const DURACION = 220;
// Transición de levantar y posar.
const LEVANTAR = `scale 160ms ${CURVA}`;
// Transición de los bloques que se apartan.
const APARTAR = `translate ${DURACION}ms ${CURVA}, ${LEVANTAR}`;

// Datos de un arrastre en curso.
interface Arrastre<Id> {
  id: Id; // Bloque que se arrastra.
  puntero: number; // Dedo o ratón que lo lleva.
  asa: HTMLElement; // Las rayas cogidas.
  orden: Id[]; // Orden al empezar.
  desde: number; // Su puesto al empezar.
  destino: number; // Puesto sobre el que está.
  arriba: number[]; // Dónde empieza cada fila.
  altos: number[]; // Lo que mide cada fila.
  inicial: number; // Desplazamiento que ya tenía al cogerlo.
  y0: number; // Altura del dedo al empezar.
  y: number; // Última altura del dedo.
  muestras: Muestra[]; // Recorrido reciente, para la velocidad.
  nodos: HTMLElement[]; // Las filas, en su orden.
  caja: HTMLElement | null; // Lo que se desplaza alrededor de la lista (si lo hay).
  scroll0: number; // Cuánto estaba desplazado al coger.
  posicion: number; // Desplazamiento automático, con decimales.
  reloj: number; // Momento del último paso automático (0 = parado).
}

// Texto CSS de un desplazamiento vertical.
const bajar = (y: number) => `0px ${y}px`;

// Desplazamiento que se ve ahora mismo (a mitad de una animación, el de ese instante).
function leerBajada(nodo: HTMLElement): number {
  // El navegador lo da como «0px 12px» (o «none»).
  return parseFloat(getComputedStyle(nodo).translate.split(' ')[1]) || 0;
}

// Antecesor más cercano que se puede desplazar en vertical (o null).
function cajaDesplazable(nodo: HTMLElement): HTMLElement | null {
  // Se sube de padre en padre.
  for (let padre = nodo.parentElement; padre; padre = padre.parentElement) {
    // Le sobra contenido y deja desplazarlo.
    if (padre.scrollHeight > padre.clientHeight && /auto|scroll/.test(getComputedStyle(padre).overflowY)) return padre;
  }
  return null; // Ninguno.
}

// Deja una fila sin nada puesto.
function limpiar(nodo: HTMLElement) {
  nodo.style.transition = ''; // Sin transición.
  nodo.style.translate = ''; // En su puesto.
  nodo.style.scale = ''; // Tamaño normal.
  nodo.style.zIndex = ''; // En su capa.
  nodo.style.willChange = ''; // Sin capa propia del navegador.
}

// Cuando acaban las animaciones de una fila (o ya, si no tiene), pierde su capa propia.
function reposar(nodo: HTMLElement) {
  // Lo que se quita.
  const posar = () => {
    nodo.style.zIndex = ''; // Vuelve a su capa.
    nodo.style.willChange = ''; // Sin capa propia.
  };
  const enMarcha = nodo.getAnimations(); // Caídas en marcha.
  if (!enMarcha.length) posar(); // Ninguna: ya.
  // Al terminar todas (si se cancelan porque se ha vuelto a coger, no se toca nada).
  else Promise.all(enMarcha.map((animacion) => animacion.finished)).then(posar, () => undefined);
}

// Crea el motor de una lista.
function crearMotor<Id extends string>() {
  // Elementos de cada bloque.
  const filas = new Map<Id, HTMLElement>();
  const capas = new Map<Id, Set<HTMLElement>>(); // Tarjeta y rayas de color.
  // Propiedades de cada bloque (siempre las mismas, para que React no vuelva a enganchar nada).
  const propiedades = new Map<string, PropsArrastre>();
  // Últimas opciones recibidas.
  let opciones: OpcionesArrastre<Id>;
  // Arrastre en curso.
  let arrastre: Arrastre<Id> | null = null;
  // Fotograma pedido (0 = ninguno).
  let cuadro = 0;

  // Cuánto se ha movido el bloque desde su puesto (el dedo y lo desplazado) y sus dos topes.
  function recorrido(a: Arrastre<Id>) {
    const movimiento = a.inicial + a.y - a.y0 + (a.caja ? a.caja.scrollTop - a.scroll0 : 0); // Lo movido.
    const minimo = limitarArrastre(a.arriba, a.altos, a.desde, -Infinity); // Lo más arriba.
    const maximo = limitarArrastre(a.arriba, a.altos, a.desde, Infinity); // Lo más abajo.
    return { movimiento, minimo, maximo }; // Los tres.
  }

  // Coloca el bloque cogido y aparta los demás (una vez por fotograma, sin medir nada).
  function pintar() {
    const a = arrastre; // Arrastre en curso.
    if (!a) return; // Sin arrastre, nada.
    // Cuánto se ha movido desde su puesto y los límites de la lista.
    const { movimiento, minimo, maximo } = recorrido(a);
    // El bloque sigue al dedo (con goma en los extremos).
    const cogido = filas.get(a.id);
    if (cogido) cogido.style.translate = bajar(conGoma(movimiento, minimo, maximo)); // Con la goma aplicada.
    // Puesto sobre el que está.
    const antes = a.destino;
    a.destino = destinoArrastre(a.arriba, a.altos, a.desde, limitarArrastre(a.arriba, a.altos, a.desde, movimiento)); // El destino se calcula sin goma.
    if (a.destino === antes) return; // Mismo puesto: nada más.
    // Lo que ocupa el bloque cogido.
    const paso = a.altos[a.desde] + opciones.separacion;
    // Solo se escribe en las filas cuyo sitio cambia; las mueve la transición CSS.
    a.orden.forEach((otro, i) => {
      const sitio = desplazamientoFila(i, a.desde, a.destino, paso); // Sitio provisional.
      const nodo = filas.get(otro); // Su elemento.
      if (nodo && i !== a.desde && sitio !== desplazamientoFila(i, a.desde, antes, paso)) nodo.style.translate = bajar(sitio); // Se escribe.
    });
  }

  // Desplaza la página si el dedo está cerca de un borde; dice si se ha movido.
  function desplazar(a: Arrastre<Id>, ahora: number): boolean {
    const { caja } = a; // Lo que se desplaza.
    if (!caja) return false; // Sin ello, nada.
    const { top, bottom } = caja.getBoundingClientRect(); // Sus bordes en la pantalla.
    const velocidad = velocidadDesplazamiento(a.y, a.y0, top, bottom); // Según lo cerca que esté.
    if (!velocidad) return false; // Lejos de los bordes.
    const { movimiento, minimo, maximo } = recorrido(a); // Dónde está el bloque.
    const margen = (velocidad > 0 ? maximo : minimo) - movimiento; // Lo que le falta hasta el tope de ese lado.
    if (margen * Math.sign(velocidad) < 1) return false; // Ya en el límite de la lista: la página se para.
    // Se parte de la cuenta con decimales, salvo que algo más haya movido la página.
    const antes = a.reloj && Math.abs(caja.scrollTop - a.posicion) < 1.5 ? a.posicion : caja.scrollTop;
    // Según el tiempo pasado (como mucho 50 ms), no según los fotogramas.
    const avance = velocidad * (a.reloj ? Math.min(ahora - a.reloj, 50) : 1000 / 60);
    const paso = velocidad > 0 ? Math.min(avance, margen) : Math.max(avance, margen); // Sin pasar el bloque de su tope.
    const nueva = Math.max(0, Math.min(caja.scrollHeight - caja.clientHeight, antes + paso)); // Sin pasarse de los extremos.
    if (nueva === antes) return false; // Ya en el tope.
    caja.scrollTop = nueva; // Se desplaza.
    a.posicion = nueva; // Se apunta.
    return true; // Se ha movido.
  }

  // En cada fotograma pedido: desplazar (si toca) y pintar.
  function alFotograma(ahora: number) {
    cuadro = 0; // Ya no hay fotograma pedido.
    const a = arrastre; // Arrastre en curso.
    if (!a) return; // Sin arrastre, nada.
    const sigue = desplazar(a, ahora); // ¿Se ha movido la página?
    a.reloj = sigue ? ahora : 0; // Para el siguiente paso.
    pintar(); // El bloque, bajo el dedo.
    if (sigue) pedir(); // Solo sigue vivo mientras se desplaza.
  }

  // Pide un fotograma (como mucho uno a la vez).
  function pedir() {
    cuadro ||= requestAnimationFrame(alFotograma);
  }

  // Si la página se oculta a mitad, se suelta.
  function alOcultarse(evento: Event) {
    if (document.visibilityState === 'hidden') soltar(evento.timeStamp); // Se suelta ya.
  }

  // Termina de escuchar y de pedir fotogramas; devuelve el arrastre que había.
  function terminar(): Arrastre<Id> | null {
    const a = arrastre; // El que había.
    arrastre = null; // Queda libre.
    if (cuadro) cancelAnimationFrame(cuadro); // Fuera el fotograma pendiente.
    cuadro = 0; // Ninguno pedido.
    window.removeEventListener('visibilitychange', alOcultarse, true); // Ya no se vigila la página.
    a?.caja?.removeEventListener('scroll', pedir); // Ni su desplazamiento.
    if (a) a.asa.style.cursor = 'grab'; // Vuelve la mano abierta.
    return a; // Se devuelve.
  }

  // Al poner el dedo (o el botón principal del ratón) en las tres rayas.
  function coger(id: Id, asa: HTMLElement, evento: PointerEvent) {
    // Ni otros botones ni un segundo dedo.
    if (arrastre || evento.button !== 0) return;
    const { orden, reducido } = opciones; // Lo actual.
    const desde = orden.indexOf(id); // Puesto del bloque.
    const nodos = orden.map((otro) => filas.get(otro)).filter((nodo): nodo is HTMLElement => !!nodo); // Elementos en su orden.
    if (desde < 0 || nodos.length !== orden.length) return; // Si falta alguno, no se coge.
    // Sin selección de texto; el dedo queda atado a las rayas aunque se salga.
    evento.preventDefault();
    asa.setPointerCapture(evento.pointerId); // Captura del puntero.
    asa.style.cursor = 'grabbing'; // Mano cerrada.
    // Se mide todo una sola vez (offsetTop no cuenta los desplazamientos).
    const arriba = nodos.map((nodo) => nodo.offsetTop);
    const altos = nodos.map((nodo) => nodo.offsetHeight); // Lo que mide cada fila.
    const vistas = nodos.map(leerBajada); // Dónde se ve cada una.
    nodos.forEach((nodo, i) => { // Fila a fila.
      // Fuera las caídas en marcha: cada fila se queda donde se veía.
      nodo.getAnimations().forEach((animacion) => animacion.cancel());
      nodo.style.willChange = i === desde ? 'transform, translate' : ''; // Capa propia solo la cogida: con todas se pierden fotogramas.
      nodo.style.transition = 'none'; // Sin transición todavía.
      nodo.style.translate = bajar(vistas[i]); // Donde se veía.
      // La cogida, arriba del todo; las que aún caían, por encima de las quietas.
      nodo.style.zIndex = i === desde ? '10' : nodo.style.zIndex && '1';
    });
    // El navegador fija ese punto de partida antes de poner las transiciones.
    void nodos[desde].offsetWidth;
    // Las demás vuelven a su sitio.
    nodos.forEach((nodo, i) => {
      if (i === desde) return; // La cogida no.
      nodo.style.transition = reducido ? 'none' : APARTAR; // Con transición (o al momento).
      nodo.style.translate = ''; // A su sitio.
    });
    // La cogida se levanta.
    nodos[desde].style.transition = reducido ? 'none' : LEVANTAR;
    nodos[desde].style.scale = reducido ? '' : String(opciones.escala ?? 1.03); // Algo más grande.
    capas.get(id)?.forEach((capa) => { // Tarjeta y rayas de color.
      capa.style.transition = reducido ? 'none' : 'opacity 140ms ease-out'; // Aparecen con suavidad.
      capa.style.opacity = '1'; // Visibles.
    });
    const caja = cajaDesplazable(nodos[desde]); // Lo que se podrá desplazar.
    const scroll0 = caja?.scrollTop ?? 0; // Cómo está ahora.
    arrastre = { id, puntero: evento.pointerId, asa, orden, desde, destino: desde, arriba, altos, inicial: vistas[desde], y0: evento.clientY, y: evento.clientY, muestras: [{ t: evento.timeStamp, y: evento.clientY }], nodos, caja, scroll0, posicion: scroll0, reloj: 0 }; // Se apunta todo.
    // La rueda del ratón o un segundo dedo tampoco separan el bloque del dedo.
    caja?.addEventListener('scroll', pedir, { passive: true });
    // En captura de «window»: antes que el guardado de la app, que escucha en «document».
    window.addEventListener('visibilitychange', alOcultarse, true);
    opciones.alArrastrar(true); // Se para el guardado.
    // Por si se ha cogido a mitad de una caída, ya sobre otro puesto.
    pintar();
  }

  // Al soltar (o si el navegador corta el gesto). Solo la primera llamada hace algo.
  function soltar(ahora: number) {
    if (!arrastre) return; // Ya se había soltado.
    // Último movimiento pendiente.
    pintar();
    const a = terminar(); // Se cierra el arrastre.
    if (!a) return; // Por seguridad.
    const { reducido } = opciones; // ¿Sin movimiento?
    const velocidad = velocidadAlSoltar(a.muestras, ahora); // Velocidad del dedo.
    // Dónde se ve cada fila justo ahora.
    const vistas = a.orden.map((id) => {
      const nodo = filas.get(id); // Su elemento.
      return nodo ? nodo.offsetTop + leerBajada(nodo) : 0; // Posición real más desplazamiento.
    });
    // Tamaño que tiene ahora la soltada (puede estar aún creciendo).
    const cogida = filas.get(a.id);
    const escala = cogida ? getComputedStyle(cogida).scale : 'none';
    // React coloca ya los bloques en su puesto real.
    if (a.destino !== a.desde) {
      // Al mover elementos, el navegador pone a cero las listas deslizadas de dentro: se apuntan.
      const deslizados = a.nodos.flatMap((nodo) => [...nodo.querySelectorAll('*')].filter((dentro) => dentro.scrollLeft > 0).map((dentro) => [dentro, dentro.scrollLeft] as const));
      flushSync(() => opciones.alOrdenar(a.id, a.destino)); // Orden nuevo, ya dibujado.
      deslizados.forEach(([dentro, x]) => { // Una a una.
        dentro.scrollLeft = x; // Donde estaba.
      });
    }
    // Se quitan los desplazamientos, sin transición.
    a.orden.forEach((id) => {
      const nodo = filas.get(id); // Su elemento.
      if (!nodo) return; // Si no está, nada.
      nodo.style.transition = ''; // Sin transición.
      nodo.style.translate = ''; // En su puesto.
      nodo.style.scale = ''; // Tamaño normal.
      if (id !== a.id) nodo.style.zIndex = ''; // Solo la soltada sigue por encima.
    });
    // Cada fila se anima desde donde se veía hasta su sitio.
    a.orden.forEach((id, i) => {
      const nodo = filas.get(id); // Su elemento.
      if (!nodo) return; // Si no está, nada.
      // Distancia que le falta.
      const delta = vistas[i] - nodo.offsetTop;
      const cogido = id === a.id; // ¿Es la soltada?
      // La soltada, con muelle y la velocidad del dedo; las demás, con la curva.
      if (cogido && !reducido) {
        const { posiciones, duracion } = muelle(delta, velocidad); // Posiciones del muelle.
        // Solo si hay recorrido; la anima el navegador.
        if (posiciones.length > 1) nodo.animate(posiciones.map((y) => ({ translate: bajar(y) })), { duration: duracion, easing: 'linear' });
        nodo.animate([{ scale: escala }, { scale: '1' }], { duration: 160, easing: CURVA }); // Y a la vez se posa.
      } else if (!reducido && Math.abs(delta) > 0.5) { // Las demás, si les falta algo.
        nodo.animate([{ translate: bajar(delta) }, { translate: bajar(0) }], { duration: DURACION, easing: CURVA }); // Deslizamiento corto.
      }
      reposar(nodo); // Sin capa propia en cuanto llegue.
    });
    capas.get(a.id)?.forEach((capa) => { // Tarjeta y rayas de color.
      capa.style.opacity = ''; // Se desvanecen (en reposo son invisibles).
    });
    opciones.alArrastrar(false); // Vuelve a contar la espera.
  }

  // Propiedades guardadas de un bloque (se crean la primera vez).
  function guardadas(clave: string, crear: () => (vista: ComponentRef<typeof View> | null) => void): PropsArrastre {
    const props = propiedades.get(clave) ?? { ref: crear() }; // Las que ya hubiera.
    propiedades.set(clave, props); // Guardadas.
    return props; // Se devuelven.
  }

  // Lo que se reparte en la fila.
  const fila = (id: Id) =>
    guardadas(`fila ${id}`, () => (vista) => { // Aviso de React con el elemento.
      const nodo = vista as unknown as HTMLElement | null; // En la web es un elemento del navegador.
      // Al quitarse, se olvida todo lo suyo.
      if (!nodo) {
        filas.delete(id); // Su fila.
        capas.delete(id); // Sus capas.
        return; // Nada más.
      }
      filas.set(id, nodo); // Se apunta.
    });

  // Lo que se reparte en las tres rayas: los avisos del dedo.
  const rayas = (id: Id) =>
    guardadas(`rayas ${id}`, () => { // Aviso de React con el elemento.
      // Para dejar de escuchar cuando se quiten.
      let quitar: AbortController | null = null;
      return (vista) => { // Se llama al poner y al quitar.
        const asa = vista as unknown as HTMLElement | null; // Elemento del navegador.
        quitar?.abort(); // Fuera los avisos anteriores.
        if (!asa) { // Se han quitado.
          // Si se quitan a mitad de un arrastre, se abandona.
          if (arrastre?.id === id) {
            const a = terminar(); // Se cierra el arrastre.
            a?.nodos.forEach(limpiar); // Las filas, como estaban.
            a?.orden.forEach((otro) => capas.get(otro)?.forEach((capa) => (capa.style.opacity = ''))); // Y nada levantado.
            opciones.alArrastrar(false); // Y se avisa.
          }
          return; // Nada más.
        }
        // Que el navegador no desplace la página al arrastrar, y la mano de «coger».
        asa.style.touchAction = 'none';
        asa.style.cursor = 'grab'; // Mano abierta.
        // Sin seleccionar texto ni menú al mantener pulsado.
        asa.style.userSelect = 'none';
        asa.style.setProperty('-webkit-user-select', 'none'); // Igual en Safari.
        asa.style.setProperty('-webkit-touch-callout', 'none'); // Sin menú.
        quitar = new AbortController(); // Permite quitar todos los avisos de una vez.
        const { signal } = quitar; // Señal que los quita.
        // ¿Es el dedo que lleva este bloque?
        const esEste = (evento: PointerEvent) => arrastre?.id === id && arrastre.puntero === evento.pointerId;
        asa.addEventListener('pointerdown', (evento) => coger(id, asa, evento), { signal }); // Coger.
        asa.addEventListener( // Aviso de movimiento.
          'pointermove', // Al moverse.
          (evento) => { // Función.
            if (!arrastre || !esEste(evento)) return; // Otro dedo, nada.
            // Solo se apunta; se dibuja en el siguiente fotograma.
            arrastre.y = evento.clientY;
            arrastre.muestras = [...arrastre.muestras.slice(-9), { t: evento.timeStamp, y: evento.clientY }]; // Las últimas diez muestras.
            pedir(); // Un fotograma como mucho.
          },
          { signal }, // Se quita con la señal.
        );
        for (const tipo of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) { // Las tres formas de acabar.
          asa.addEventListener( // Aviso.
            tipo, // Cuál.
            (evento) => { // Función.
              // La pérdida de captura de un hijo (el icono) no cuenta.
              if (esEste(evento) && (tipo !== 'lostpointercapture' || evento.target === asa)) soltar(evento.timeStamp);
            },
            { signal }, // Se quita con la señal.
          );
        }
      };
    });

  // Lo que se reparte en la tarjeta y en las rayas de color.
  const capa = (id: Id) =>
    guardadas(`capa ${id}`, () => (vista) => { // Aviso de React con el elemento.
      // Las dos usan el mismo aviso; al quitarse las borra la fila.
      if (vista) capas.set(id, (capas.get(id) ?? new Set()).add(vista as unknown as HTMLElement));
    });

  return { // Lo que usa el gancho.
    // Siempre el mismo objeto.
    motor: { fila, rayas, capa } satisfies MotorArrastre<Id>,
    // Recibe las opciones actuales.
    alDibujar(nuevas: OpcionesArrastre<Id>) {
      opciones = nuevas; // Guardadas.
    },
  };
}

// Gancho del arrastre.
export function useArrastreFilas<Id extends string>(opciones: OpcionesArrastre<Id>): MotorArrastre<Id> {
  // Motor creado una vez.
  const [nucleo] = useState(() => crearMotor<Id>());
  // Tras cada dibujo, las opciones al día.
  useLayoutEffect(() => nucleo.alDibujar(opciones));
  return nucleo.motor; // Siempre el mismo.
}
