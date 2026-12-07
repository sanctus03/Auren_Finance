// =============================================================================
// INICIO A TU GUSTO · HOJA «PERSONALIZAR INICIO»
// -----------------------------------------------------------------------------
// Hoja que sube desde abajo con todos los bloques de Inicio en su orden. Cada
// bloque se ordena ARRASTRANDO SUS TRES RAYAS (≡): mientras se arrastra, el
// bloque sigue al dedo y los demás se apartan para dejarle hueco; al soltarlo
// cae en su sitio. El ojo lo muestra u oculta. Los cambios se ven al momento y
// se guardan en el dispositivo (cifrados, con el resto de los datos).
// El bloque «Inversión y asistente» no se puede ocultar: es el único acceso al
// asistente. «Restablecer» vuelve al orden de fábrica.
// Las cuentas del arrastre (a qué puesto va, cuánto se apartan los demás...)
// están en arrastre.ts, sin pantallas, para poder probarlas.
// =============================================================================

// Ganchos de React: estado, efectos y valores que se guardan entre dibujos.
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
// Componentes básicos de React Native, animaciones y gestos con el dedo.
import { Animated, Easing, PanResponder, Platform, StyleSheet, Text, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { GemaIcono } from '@/compartido/componentes/GemaIcono';
import { HojaInferior } from '@/compartido/componentes/HojaInferior';
import { Icono, type NombreIcono } from '@/compartido/componentes/Icono';
// Traducción de los textos.
import { t } from '@/compartido/idioma/traducir';
// Tema visual.
import { crearEstilos, elevacion, espacio, material, radio, useTema } from '@/compartido/tema';
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from '@/compartido/componentes/Pulsable';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Cuentas del arrastre.
import { desplazamientoFila, desplazamientoFinal, destinoArrastre, limitarArrastre } from './arrastre';
// Diseño de Inicio.
import {
  BLOQUES_INICIO, // Todos los bloques.
  cambiarVisible, // Mostrar u ocultar.
  DISENO_INICIAL, // Orden de fábrica.
  infoBloque, // Nombre, detalle e icono de un bloque.
  leerDiseno, // Diseño guardado, limpio.
  moverBloque, // Subir o bajar un puesto (lectores de pantalla).
  moverBloqueA, // Llevar a un puesto (al soltar).
  type DisenoInicio, // Tipo del diseño.
  type IdBloqueInicio, // Tipo del identificador de un bloque.
} from './diseno';
// ¿Está abierta la hoja?
import { usePersonalizarInicio } from './personalizar';

// ¿Estamos en la web?
const ES_WEB = Platform.OS === 'web';
// Separación entre filas (la misma que usa la lista).
const SEPARACION = espacio.s;
// Duración de los movimientos de las filas (milisegundos).
const DURACION = 180;
// Duración de levantar el bloque al cogerlo (milisegundos).
const DURACION_LEVANTAR = 140;

// Componente de la hoja.
export function HojaPersonalizarInicio() {
  // Textos del modo actual.
  const { texto } = useTema();
  // ¿Está abierta? y cómo cerrarla.
  const abierta = usePersonalizarInicio((estado) => estado.abierta);
  const cerrar = usePersonalizarInicio((estado) => estado.cerrar);
  // Diseño guardado y la acción de cambiarlo.
  const guardado = useAlmacen((estado) => estado.inicio);
  // Diseño limpio (solo se recalcula si cambia el guardado: así no cambia en mitad de un arrastre).
  const diseno = useMemo(() => leerDiseno(guardado), [guardado]);
  const cambiarDisenoInicio = useAlmacen((estado) => estado.cambiarDisenoInicio);

  // Dibujamos la hoja.
  return (
    <HojaInferior visible={abierta} titulo={t('Personalizar Inicio')} onCerrar={cerrar} onAceptar={cerrar}>
      {/* Explicación. */}
      <Text style={texto.secundario}>{t('Arrastra las tres rayas de un bloque para cambiar el orden. Con el ojo lo muestras u ocultas.')}</Text>
      {/* Bloques en su orden, que se ordenan arrastrando. */}
      <ListaBloques diseno={diseno} onCambiar={cambiarDisenoInicio} />
      {/* Volver al orden de fábrica. */}
      <Boton titulo={t('Restablecer')} icono="refresh" variante="texto" compacto onPress={() => cambiarDisenoInicio(DISENO_INICIAL)} />
    </HojaInferior>
  );
}

// Valor animado del desplazamiento de un bloque.
function valorDe(desplazamientos: Map<IdBloqueInicio, Animated.Value>, id: IdBloqueInicio): Animated.Value {
  // El suyo (siempre existe: se crean todos al empezar) o uno nuevo por si acaso.
  return desplazamientos.get(id) ?? new Animated.Value(0);
}

// Datos de un arrastre en curso (se calculan al empezar y no cambian hasta soltar).
interface Arrastre {
  id: IdBloqueInicio; // Bloque que se arrastra.
  desde: number; // Su puesto al empezar.
  destino: number; // Puesto sobre el que está ahora.
  arriba: number[]; // Dónde empieza cada fila (en el orden de antes de arrastrar).
  altos: number[]; // Lo que mide cada fila.
}

// Lista de bloques que se ordena arrastrando sus tres rayas.
function ListaBloques({ diseno, onCambiar }: { diseno: DisenoInicio; onCambiar: (diseno: DisenoInicio) => void }) {
  // Estilos.
  const estilos = useEstilos();
  // Desplazamiento animado de cada fila (el de la arrastrada sigue al dedo). Uno por bloque, creados una vez.
  const [desplazamientos] = useState(() => new Map(BLOQUES_INICIO.map((bloque) => [bloque.id, new Animated.Value(0)])));
  // Posición y alto de cada fila, medidos al dibujarse (se rellenan en onLayout).
  const [medidas] = useState(() => new Map<IdBloqueInicio, { y: number; alto: number }>());
  // Bloque que se está arrastrando (o null): sirve para levantarlo y dibujarlo encima.
  const [arrastrado, setArrastrado] = useState<IdBloqueInicio | null>(null);
  // Cuánto está levantado el bloque arrastrado (0 = en la lista, 1 = levantado): se anima al cogerlo y al soltarlo.
  const [elevacion] = useState(() => new Animated.Value(0));
  // Arrastre en curso (no hace falta redibujar cada vez que cambia).
  const arrastre = useRef<Arrastre | null>(null);
  // ¿Hay que devolver las filas a su sitio en cuanto se dibuje el orden nuevo?
  const reiniciar = useRef(false);

  // Al dibujarse el orden nuevo (y antes de pintarlo en pantalla), quitamos los desplazamientos:
  // las filas ya están en su puesto de verdad, así que no se ve ningún salto.
  useLayoutEffect(() => {
    // Solo justo después de soltar un bloque en otro puesto.
    if (!reiniciar.current) return;
    // Ya está hecho.
    reiniciar.current = false;
    // Todas las filas, sin desplazar.
    desplazamientos.forEach((valor) => valor.setValue(0));
  });

  // Al poner el dedo en las tres rayas de un bloque.
  const empezar = useCallback((id: IdBloqueInicio) => {
    // Puesto del bloque.
    const desde = diseno.orden.indexOf(id);
    // Dónde empieza y cuánto mide cada fila (si alguna aún no se ha medido, cuenta como 0).
    const arriba = diseno.orden.map((otro) => medidas.get(otro)?.y ?? 0);
    const altos = diseno.orden.map((otro) => medidas.get(otro)?.alto ?? 0);
    // Guardamos el arrastre.
    arrastre.current = { id, desde, destino: desde, arriba, altos };
    // Levantamos el bloque (se marca como arrastrado y se eleva con suavidad).
    setArrastrado(id);
    // Sube su tarjeta.
    Animated.timing(elevacion, {
      toValue: 1, // Levantado.
      duration: DURACION_LEVANTAR, // Muy rápido.
      easing: Easing.out(Easing.cubic), // Frena al final.
      useNativeDriver: false, // En la web no hay animación nativa.
    }).start();
  }, [diseno, medidas, elevacion]);

  // Al mover el dedo «dy» píxeles desde donde empezó.
  const mover = useCallback((id: IdBloqueInicio, dy: number) => {
    // Arrastre en curso de este bloque.
    const datos = arrastre.current;
    // Si no hay (o es de otro), nada.
    if (!datos || datos.id !== id) return;
    // Sin salirse de la lista.
    const movimiento = limitarArrastre(datos.arriba, datos.altos, datos.desde, dy);
    // El bloque sigue al dedo.
    valorDe(desplazamientos, id).setValue(movimiento);
    // Puesto sobre el que está ahora.
    const destino = destinoArrastre(datos.arriba, datos.altos, datos.desde, movimiento);
    // Si no ha cambiado de puesto, los demás se quedan como están.
    if (destino === datos.destino) return;
    // Nuevo puesto.
    datos.destino = destino;
    // Lo que ocupa el bloque arrastrado (su alto y la separación).
    const paso = datos.altos[datos.desde] + SEPARACION;
    // Cada una de las demás filas se aparta (o vuelve) con suavidad.
    diseno.orden.forEach((otro, indice) => {
      // La arrastrada ya sigue al dedo.
      if (otro === id) return;
      // Animación hasta su sitio provisional.
      Animated.timing(valorDe(desplazamientos, otro), {
        toValue: desplazamientoFila(indice, datos.desde, destino, paso), // Arriba, abajo o en su sitio.
        duration: DURACION, // Rápido.
        easing: Easing.out(Easing.cubic), // Frena al final.
        useNativeDriver: false, // En la web no hay animación nativa.
      }).start();
    });
  }, [diseno, desplazamientos]);

  // Al levantar el dedo (o si el sistema corta el gesto).
  const soltar = useCallback((id: IdBloqueInicio) => {
    // Arrastre en curso de este bloque.
    const datos = arrastre.current;
    // Si no hay (o es de otro), nada.
    if (!datos || datos.id !== id) return;
    // Ya no hay arrastre.
    arrastre.current = null;
    // El bloque cae con suavidad en su hueco y, a la vez, vuelve a posarse en la lista
    // (así, al guardar el orden nuevo, ya está igual que las demás filas y no se nota ningún cambio).
    Animated.parallel([
      // Cae en su hueco.
      Animated.timing(valorDe(desplazamientos, id), {
        toValue: desplazamientoFinal(datos.arriba, datos.altos, datos.desde, datos.destino), // Su hueco.
        duration: DURACION, // Rápido.
        easing: Easing.out(Easing.cubic), // Frena al final.
        useNativeDriver: false, // En la web no hay animación nativa.
      }),
      // Se posa.
      Animated.timing(elevacion, {
        toValue: 0, // En la lista.
        duration: DURACION, // Igual que la caída.
        easing: Easing.out(Easing.cubic), // Frena al final.
        useNativeDriver: false, // En la web no hay animación nativa.
      }),
    ]).start(() => {
      // Si ha cambiado de puesto, guardamos el orden nuevo y quitamos los desplazamientos al dibujarlo.
      if (datos.destino !== datos.desde) {
        // Quitar los desplazamientos en cuanto se dibuje.
        reiniciar.current = true;
        // Orden nuevo.
        onCambiar(moverBloqueA(diseno, id, datos.destino));
      }
      // Ya no está levantado.
      setArrastrado(null);
    });
  }, [diseno, desplazamientos, elevacion, onCambiar]);

  // Dibujamos la lista.
  return (
    <View style={estilos.lista}>
      {diseno.orden.map((id, indice) => (
        <FilaBloque
          key={id} // Cada fila es siempre la misma aunque cambie de puesto (así se anima bien).
          id={id} // Bloque.
          visible={!diseno.ocultos.includes(id)} // ¿Se ve en Inicio?
          primero={indice === 0} // ¿Es el primero?
          ultimo={indice === diseno.orden.length - 1} // ¿Es el último?
          levantado={arrastrado === id} // ¿Se está arrastrando?
          elevacion={elevacion} // Cuánto está levantado (si es el arrastrado).
          desplazamiento={valorDe(desplazamientos, id)} // Desplazamiento animado.
          alMedir={(evento) => medidas.set(id, { y: evento.nativeEvent.layout.y, alto: evento.nativeEvent.layout.height })} // Guarda su posición.
          alEmpezar={empezar} // Empieza a arrastrar.
          alMover={mover} // Mueve.
          alSoltar={soltar} // Suelta.
          alMoverUno={(direccion) => onCambiar(moverBloque(diseno, id, direccion))} // Subir o bajar un puesto (lectores de pantalla).
          alCambiarVisible={(visible) => onCambiar(cambiarVisible(diseno, id, visible))} // Mostrar u ocultar.
        />
      ))}
    </View>
  );
}

// Propiedades de una fila.
interface PropsFila {
  id: IdBloqueInicio; // Bloque.
  visible: boolean; // ¿Se ve en Inicio?
  primero: boolean; // ¿Es el primero de la lista?
  ultimo: boolean; // ¿Es el último?
  levantado: boolean; // ¿Se está arrastrando?
  elevacion: Animated.Value; // Cuánto está levantado el bloque arrastrado (0 a 1).
  desplazamiento: Animated.Value; // Desplazamiento vertical animado.
  alMedir: (evento: LayoutChangeEvent) => void; // Al medirse.
  alEmpezar: (id: IdBloqueInicio) => void; // Al poner el dedo en las tres rayas.
  alMover: (id: IdBloqueInicio, dy: number) => void; // Al mover el dedo.
  alSoltar: (id: IdBloqueInicio) => void; // Al levantar el dedo.
  alMoverUno: (direccion: -1 | 1) => void; // Subir o bajar un puesto.
  alCambiarVisible: (visible: boolean) => void; // Mostrar u ocultar.
}

// Una fila: icono, nombre y detalle, el ojo y las tres rayas para arrastrar.
function FilaBloque({ id, visible, primero, ultimo, levantado, elevacion, desplazamiento, alMedir, alEmpezar, alMover, alSoltar, alMoverUno, alCambiarVisible }: PropsFila) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos.
  const estilos = useEstilos();
  // Datos del bloque.
  const info = infoBloque(id);
  // Gesto de arrastrar las tres rayas. Las funciones no cambian durante un arrastre,
  // así que el gesto es el mismo de principio a fin.
  const gesto = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true, // Lo cogemos al tocar las rayas...
        onMoveShouldSetPanResponder: () => true, // ...y al moverse sobre ellas.
        onPanResponderTerminationRequest: () => false, // Mientras se arrastra, nadie nos lo quita.
        onPanResponderGrant: () => alEmpezar(id), // Empieza.
        onPanResponderMove: (_evento, estado) => alMover(id, estado.dy), // Sigue al dedo.
        onPanResponderRelease: () => alSoltar(id), // Suelta.
        onPanResponderTerminate: () => alSoltar(id), // Gesto cortado: suelta igual.
      }),
    [id, alEmpezar, alMover, alSoltar],
  );

  // Tamaño: crece un poco mientras está levantada (solo la arrastrada).
  const escala = levantado ? elevacion.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) : 1;

  // Dibujamos la fila.
  return (
    <Animated.View
      onLayout={alMedir} // Mide su posición.
      style={[
        estilos.fila, // Forma.
        !visible && estilos.apagada, // Más apagada si está oculta.
        levantado && estilos.encima, // La arrastrada, por encima de las demás.
        { transform: [{ translateY: desplazamiento }, { scale: escala }] }, // Sigue al dedo o se aparta.
      ]}
    >
      {/* Tarjeta de debajo de la fila arrastrada: aparece al cogerla y se desvanece al soltarla. */}
      {levantado ? <Animated.View pointerEvents="none" style={[estilos.tarjetaLevantada, { opacity: elevacion }]} /> : null}
      {/* Icono y textos. */}
      <GemaIcono icono={info.icono} color={visible ? colores.primario : colores.textoSecundario} tamano={34} />
      <View style={estilos.flexible}>
        <Text style={[texto.normal, estilos.fuerte]} numberOfLines={1}>
          {info.nombre}
        </Text>
        <Text style={texto.secundario} numberOfLines={2}>
          {info.detalle}
        </Text>
      </View>
      {/* Mostrar u ocultar (los fijos llevan un candado). */}
      <BotonRedondo
        icono={info.fijo ? 'lock-closed-outline' : visible ? 'eye-outline' : 'eye-off-outline'} // Ojo o candado.
        etiqueta={info.fijo ? t('«{0}» siempre se ve', info.nombre) : visible ? t('Ocultar «{0}»', info.nombre) : t('Mostrar «{0}»', info.nombre)} // Texto leído.
        deshabilitado={info.fijo} // Los fijos no se ocultan.
        activo={visible && !info.fijo} // Resaltado si se ve.
        onPress={() => alCambiarVisible(!visible)} // Cambia.
      />
      {/* Las tres rayas: se arrastran para cambiar el orden. */}
      <View
        {...gesto.panHandlers} // Gesto de arrastrar.
        style={[estilos.rayas, ES_WEB && (estilosWeb.rayas as ViewStyle)]} // Zona para el dedo.
        accessible // Es un elemento para los lectores de pantalla.
        accessibilityRole="adjustable" // Se puede subir o bajar.
        accessibilityLabel={t('Mover «{0}»', info.nombre)} // Texto leído.
        accessibilityHint={t('Mantén pulsadas las tres rayas y arrastra para cambiar el orden.')} // Cómo se usa.
        // Con un lector de pantalla no se arrastra: se sube o baja un puesto.
        accessibilityActions={[
          ...(primero ? [] : [{ name: 'decrement', label: t('Subir «{0}»', info.nombre) }]), // Subir (si no es el primero).
          ...(ultimo ? [] : [{ name: 'increment', label: t('Bajar «{0}»', info.nombre) }]), // Bajar (si no es el último).
        ]}
        onAccessibilityAction={(evento) => alMoverUno(evento.nativeEvent.actionName === 'decrement' ? -1 : 1)} // Sube o baja.
      >
        <Icono nombre="reorder-three" tamano={26} color={levantado ? colores.primario : colores.textoSecundario} />
      </View>
    </Animated.View>
  );
}

// Botón redondo pequeño con un icono.
function BotonRedondo({
  icono,
  etiqueta,
  deshabilitado,
  activo,
  onPress,
}: {
  icono: NombreIcono; // Icono.
  etiqueta: string; // Texto leído.
  deshabilitado?: boolean; // ¿Apagado?
  activo?: boolean; // ¿Resaltado?
  onPress: () => void; // Al tocarlo.
}) {
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos.
  const estilos = useEstilos();
  // Dibujamos el botón.
  return (
    <Pulsable
      onPress={onPress} // Acción.
      disabled={deshabilitado} // Apagado.
      accessibilityRole="button" // Botón.
      accessibilityLabel={etiqueta} // Texto leído.
      aria-disabled={deshabilitado} // Estado.
      hitSlop={4} // Zona de toque algo mayor.
      style={[estilos.boton, deshabilitado && estilos.apagado]} // Aspecto (el efecto de pulsar lo pone Pulsable).
    >
      <Icono nombre={icono} tamano={18} color={activo ? colores.primario : colores.texto} />
    </Pulsable>
  );
}

// Estilos (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Lista de bloques.
  lista: { gap: SEPARACION },
  // Fila de un bloque (con esquinas redondeadas para cuando se levanta).
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio.s, paddingVertical: espacio.xs, paddingLeft: espacio.xs, borderRadius: radio.m, borderWidth: 1, borderColor: 'transparent' },
  // Fila arrastrada: por encima de las demás.
  encima: { zIndex: 10 },
  // Tarjeta de la fila levantada: opaca con sombra alta (no deja ver las filas de debajo y, sin desenfoque,
  // se mueve sin esfuerzo en móviles antiguos). Cubre toda la fila, canto incluido.
  tarjetaLevantada: { ...StyleSheet.absoluteFill, top: -1, left: -1, right: -1, bottom: -1, borderRadius: radio.m, backgroundColor: c.elevada, boxShadow: elevacion(c, 2) }, // Opaca y con sombra de destacado.
  // Fila de un bloque oculto: más apagada.
  apagada: { opacity: 0.55 },
  // Ocupa el espacio sobrante.
  flexible: { flex: 1, minWidth: 0 },
  // Texto en negrita.
  fuerte: { fontWeight: '700' },
  // Botón redondo de material con elevación 1.
  boton: { ...material(c, 1), width: 36, height: 36, borderRadius: radio.total, alignItems: 'center', justifyContent: 'center' },
  // Botón apagado.
  apagado: { opacity: 0.35 },
  // Zona de las tres rayas (amplia, para el dedo).
  rayas: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
}));

// Estilos solo de la web: la mano de «coger» y que el navegador no desplace la página al arrastrar.
const estilosWeb = {
  // Zona de las tres rayas.
  rayas: { cursor: 'grab', touchAction: 'none', userSelect: 'none' },
};
