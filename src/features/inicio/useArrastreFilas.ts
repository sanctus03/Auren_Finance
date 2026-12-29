// =============================================================================
// INICIO A TU GUSTO · ARRASTRAR LAS FILAS (iOS Y ANDROID NATIVOS)
// -----------------------------------------------------------------------------
// El gesto de las tres rayas con PanResponder y Animated: el bloque sigue al
// dedo, los demás se apartan y al soltarlo cae en su hueco. Aquí están también
// los tipos comunes con la versión web (useArrastreFilas.web.ts), que es otra:
// mueve los elementos del navegador sin redibujar React.
// En el móvil nativo la página NO se desplaza sola al arrastrar hasta un borde.
// =============================================================================

// Ganchos de React.
import { useLayoutEffect, useMemo, useState, type ComponentRef, type ComponentType, type Ref } from 'react';
// Animaciones y gestos con el dedo.
import { Animated, Easing, PanResponder, type PanResponderInstance, type View, type ViewProps, type ViewStyle } from 'react-native';

// Cuentas del arrastre.
import { desplazamientoFila, desplazamientoFinal, destinoArrastre, limitarArrastre } from './arrastre';

// Lo que necesita el arrastre de quien lo usa.
export interface OpcionesArrastre<Id extends string> {
  orden: Id[]; // Filas en el orden que se ve.
  alOrdenar: (id: Id, destino: number) => void; // Guarda el orden nuevo.
  alArrastrar: (arrastrando: boolean) => void; // Avisa de que se coge o se suelta un bloque.
  reducido: boolean; // ¿Sin movimiento?
  separacion: number; // Hueco entre filas (píxeles).
  escala?: number; // Cuánto crece el bloque cogido (1.03 si no se indica).
}

// Propiedades que se reparten en una vista.
export type PropsArrastre = ViewProps & { ref?: Ref<ComponentRef<typeof View>> };

// Lo que ofrece el arrastre a cada fila.
export interface MotorArrastre<Id extends string> {
  fila: (id: Id) => PropsArrastre; // Para la fila entera.
  rayas: (id: Id) => PropsArrastre; // Para las tres rayas.
  capa: (id: Id) => PropsArrastre; // Para lo que solo se ve levantado.
}

// Vista que admite los valores animados.
export const VistaArrastre = Animated.View as unknown as ComponentType<PropsArrastre>;

// Duración de los movimientos de las filas (milisegundos).
const DURACION = 180;
// Duración de levantar el bloque al cogerlo (milisegundos).
const DURACION_LEVANTAR = 140;

// Datos de un arrastre en curso (se calculan al empezar y no cambian hasta soltar).
interface Arrastre<Id> {
  id: Id; // Bloque que se arrastra.
  orden: Id[]; // Orden al empezar.
  desde: number; // Su puesto al empezar.
  destino: number; // Puesto sobre el que está ahora.
  arriba: number[]; // Dónde empieza cada fila.
  altos: number[]; // Lo que mide cada fila.
}

// Animación suave hasta un valor (en la web no hay animación nativa).
function animar(valor: Animated.Value, hasta: number, duracion: number) {
  // Frena al final.
  return Animated.timing(valor, { toValue: hasta, duration: duracion, easing: Easing.out(Easing.cubic), useNativeDriver: false });
}

// Crea lo que dura mientras la lista está en pantalla: valores animados, medidas y gestos.
function crearNucleo<Id extends string>(marcar: (id: Id | null) => void) {
  // Desplazamiento animado de cada fila.
  const desplazamientos = new Map<Id, Animated.Value>();
  // Posición y alto de cada fila, medidos al dibujarse.
  const medidas = new Map<Id, { y: number; alto: number }>();
  // Gesto de cada fila (uno para siempre: así no se pierde a mitad de un arrastre).
  const gestos = new Map<Id, PanResponderInstance>();
  // Cuánto está levantado el bloque arrastrado (0 = en la lista, 1 = levantado).
  const elevacion = new Animated.Value(0);
  // Últimas opciones recibidas.
  let opciones: OpcionesArrastre<Id>;
  // Arrastre en curso.
  let arrastre: Arrastre<Id> | null = null;
  // ¿Hay que devolver las filas a su sitio en cuanto se dibuje el orden nuevo?
  let reiniciar = false;

  // Desplazamiento de una fila (se crea la primera vez).
  function valorDe(id: Id): Animated.Value {
    // El suyo.
    const valor = desplazamientos.get(id) ?? new Animated.Value(0);
    // Guardado para la próxima.
    desplazamientos.set(id, valor);
    return valor; // Se devuelve.
  }

  // Al poner el dedo en las tres rayas.
  function empezar(id: Id) {
    // Orden actual y puesto del bloque.
    const { orden } = opciones;
    const desde = orden.indexOf(id); // Puesto del bloque.
    // Guardamos el arrastre con las medidas de cada fila.
    arrastre = { id, orden, desde, destino: desde, arriba: orden.map((otro) => medidas.get(otro)?.y ?? 0), altos: orden.map((otro) => medidas.get(otro)?.alto ?? 0) };
    // Aviso.
    opciones.alArrastrar(true);
    // Levantamos el bloque.
    marcar(id);
    animar(elevacion, 1, DURACION_LEVANTAR).start(); // Sube con suavidad.
  }

  // Al mover el dedo «dy» píxeles desde donde empezó.
  function mover(id: Id, dy: number) {
    // Arrastre de este bloque.
    const datos = arrastre;
    if (!datos || datos.id !== id) return; // De otro: nada.
    // Sin salirse de la lista.
    const movimiento = limitarArrastre(datos.arriba, datos.altos, datos.desde, dy);
    // El bloque sigue al dedo.
    valorDe(id).setValue(movimiento);
    // Puesto sobre el que está ahora.
    const destino = destinoArrastre(datos.arriba, datos.altos, datos.desde, movimiento);
    if (destino === datos.destino) return; // Mismo puesto: nada más.
    datos.destino = destino; // Puesto nuevo.
    // Lo que ocupa el bloque arrastrado.
    const paso = datos.altos[datos.desde] + opciones.separacion;
    // Las demás filas se apartan (o vuelven) con suavidad.
    datos.orden.forEach((otro, indice) => {
      if (otro !== id) animar(valorDe(otro), desplazamientoFila(indice, datos.desde, destino, paso), DURACION).start(); // Arriba, abajo o en su sitio.
    });
  }

  // Al levantar el dedo (o si el sistema corta el gesto).
  function soltar(id: Id) {
    // Arrastre de este bloque.
    const datos = arrastre;
    if (!datos || datos.id !== id) return; // De otro: nada.
    arrastre = null; // Ya no hay arrastre.
    // Cae en su hueco y a la vez se posa.
    Animated.parallel([
      animar(valorDe(id), desplazamientoFinal(datos.arriba, datos.altos, datos.desde, datos.destino), DURACION), // Caída.
      animar(elevacion, 0, DURACION), // Se posa.
    ]).start(() => { // Al terminar.
      // Si ha cambiado de puesto, orden nuevo y filas sin desplazar en cuanto se dibuje.
      if (datos.destino !== datos.desde) {
        reiniciar = true; // Quitar desplazamientos al dibujar.
        opciones.alOrdenar(id, datos.destino); // Orden nuevo.
      }
      // Aviso y bloque posado.
      opciones.alArrastrar(false);
      marcar(null); // Ya no está levantado.
    });
  }

  // Gesto de las tres rayas de un bloque.
  function gestoDe(id: Id): PanResponderInstance {
    // El suyo o uno nuevo.
    const gesto =
      gestos.get(id) ?? // El que ya tenía...
      PanResponder.create({ // ...o se crea.
        onStartShouldSetPanResponder: () => true, // Lo cogemos al tocar las rayas...
        onMoveShouldSetPanResponder: () => true, // ...y al moverse sobre ellas.
        onPanResponderTerminationRequest: () => false, // Mientras se arrastra, nadie nos lo quita.
        onPanResponderGrant: () => empezar(id), // Empieza.
        onPanResponderMove: (_evento, estado) => mover(id, estado.dy), // Sigue al dedo.
        onPanResponderRelease: () => soltar(id), // Suelta.
        onPanResponderTerminate: () => soltar(id), // Gesto cortado: suelta igual.
      });
    gestos.set(id, gesto); // Guardado.
    return gesto; // Se devuelve.
  }

  // Lo que usa el gancho.
  return {
    // Recibe las opciones actuales y, justo tras soltar, quita los desplazamientos antes de pintar.
    alDibujar(nuevas: OpcionesArrastre<Id>) {
      opciones = nuevas; // Las más recientes.
      if (!reiniciar) return; // Nada que recolocar.
      reiniciar = false; // Ya está hecho.
      desplazamientos.forEach((valor) => valor.setValue(0)); // Todas sin desplazar.
    },
    // Propiedades según qué bloque está levantado.
    motor(levantado: Id | null): MotorArrastre<Id> {
      return { // Las tres funciones.
        fila: (id) => { // Fila entera.
          // Crece un poco mientras está levantada.
          const escala = levantado === id ? elevacion.interpolate({ inputRange: [0, 1], outputRange: [1, opciones.escala ?? 1.03] }) : 1;
          return { // Sus propiedades.
            onLayout: (evento) => medidas.set(id, { y: evento.nativeEvent.layout.y, alto: evento.nativeEvent.layout.height }), // Mide.
            // Sigue al dedo o se aparta; la arrastrada, por encima.
            style: { zIndex: levantado === id ? 10 : 0, transform: [{ translateY: valorDe(id) }, { scale: escala }] } as unknown as ViewStyle,
          };
        },
        rayas: (id) => gestoDe(id).panHandlers, // Avisos del dedo.
        // Visible solo en la levantada.
        capa: (id) => ({ style: { opacity: levantado === id ? elevacion : 0 } as unknown as ViewStyle }),
      };
    },
  };
}

// Gancho del arrastre.
export function useArrastreFilas<Id extends string>(opciones: OpcionesArrastre<Id>): MotorArrastre<Id> {
  // Bloque levantado (o null).
  const [levantado, setLevantado] = useState<Id | null>(null);
  // Valores y gestos, creados una vez.
  const [nucleo] = useState(() => crearNucleo<Id>(setLevantado));
  // Tras cada dibujo, antes de pintar.
  useLayoutEffect(() => nucleo.alDibujar(opciones));
  // Cambia al coger o soltar: así las filas se redibujan.
  return useMemo(() => nucleo.motor(levantado), [nucleo, levantado]);
}
