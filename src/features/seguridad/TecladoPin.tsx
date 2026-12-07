// =============================================================================
// TECLADO DEL CÓDIGO (ESTILO iPHONE)
// -----------------------------------------------------------------------------
// Seis puntos que se rellenan al escribir y un teclado de números redondo como
// el de la pantalla de bloqueo del iPhone. Abajo a la izquierda puede ir otro
// botón (por ejemplo, Face ID) y abajo a la derecha está "borrar".
// Si el código es incorrecto, los puntos tiemblan.
// =============================================================================

// Hooks de React; ReactNode es el tipo de "cualquier cosa que se puede dibujar".
import { useEffect, useState, type ReactNode } from 'react';
// Componentes básicos de React Native y Animated para el temblor.
import { Animated, Pressable, Text, View } from 'react-native';

// Icono.
import { Icono } from '@/compartido/componentes/Icono';
// Tema visual.
import { crearEstilos, espacio, useTema } from '@/compartido/tema';
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from '@/compartido/componentes/Pulsable';
// Longitud del PIN.
import { LONGITUD_PIN } from './cifrado';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Propiedades del teclado.
interface Props {
  valor: string; // Cifras escritas.
  onCambiar: (valor: string) => void; // Al escribir o borrar.
  deshabilitado?: boolean; // Si es true, no responde (por ejemplo, durante la espera).
  temblor?: number; // Cada vez que cambia este número, los puntos tiemblan (código incorrecto).
  izquierda?: ReactNode; // Botón opcional abajo a la izquierda (Face ID).
}

// Filas de teclas (la última fila se dibuja aparte).
const FILAS = [
  ['1', '2', '3'], // Primera fila.
  ['4', '5', '6'], // Segunda fila.
  ['7', '8', '9'], // Tercera fila.
];

// Componente TecladoPin.
export function TecladoPin({ valor, onCambiar, deshabilitado, temblor = 0, izquierda }: Props) {
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Desplazamiento horizontal de los puntos (para el temblor). Se crea una sola vez.
  const [desplazamiento] = useState(() => new Animated.Value(0));

  // Cuando cambia "temblor" (y no es el valor inicial), los puntos tiemblan.
  useEffect(() => {
    // La primera vez no tiembla.
    if (temblor === 0) return;
    // Secuencia: derecha, izquierda, derecha... y vuelta al centro.
    Animated.sequence(
      [14, -14, 10, -10, 5, 0].map((x) =>
        // Cada paso dura 45 ms; useNativeDriver mueve la animación fuera del hilo de JavaScript (más fluido).
        Animated.timing(desplazamiento, { toValue: x, duration: 45, useNativeDriver: true }),
      ),
    ).start();
  }, [temblor, desplazamiento]);

  // Añade una cifra (si aún caben).
  function pulsar(cifra: string) {
    // Si está deshabilitado o ya está completo, no hacemos nada.
    if (deshabilitado || valor.length >= LONGITUD_PIN) return;
    // Añadimos la cifra.
    onCambiar(valor + cifra);
  }

  // Borra la última cifra.
  function borrar() {
    // Si está deshabilitado, no hacemos nada.
    if (deshabilitado) return;
    // Quitamos la última.
    onCambiar(valor.slice(0, -1));
  }

  // Dibuja una tecla de número.
  function tecla(cifra: string) {
    // Botón redondo con la cifra.
    return (
      <Pulsable
        key={cifra} // Clave única.
        onPress={() => pulsar(cifra)} // Al pulsar, añadimos la cifra.
        disabled={deshabilitado} // Desactivada durante la espera.
        accessibilityRole="button" // Es un botón.
        accessibilityLabel={cifra} // Se lee la cifra.
        style={(pulsado) => [estilos.tecla, pulsado && estilos.teclaPulsada, deshabilitado && estilos.apagada]} // Estilo con efecto de pulsar.
      >
        {/* Cifra. */}
        <Text style={estilos.cifra}>{cifra}</Text>
      </Pulsable>
    );
  }

  // Dibujamos los puntos y el teclado.
  return (
    <View style={estilos.contenedor}>
      {/* Puntos (tiemblan si el código es incorrecto). */}
      <Animated.View
        style={[estilos.puntos, { transform: [{ translateX: desplazamiento }] }]}
        accessibilityLabel={t('{0} de {1} cifras', valor.length, LONGITUD_PIN)}
      >
        {Array.from({ length: LONGITUD_PIN }, (_, i) => (
          // Punto relleno si ya se ha escrito esa cifra.
          <View key={i} style={[estilos.punto, i < valor.length && estilos.puntoLleno]} />
        ))}
      </Animated.View>
      {/* Teclado. */}
      <View style={estilos.teclado}>
        {/* Filas 1-2-3, 4-5-6 y 7-8-9. */}
        {FILAS.map((fila) => (
          <View key={fila.join('')} style={estilos.fila}>
            {fila.map(tecla)}
          </View>
        ))}
        {/* Última fila: botón opcional · 0 · borrar. */}
        <View style={estilos.fila}>
          {/* Hueco izquierdo (Face ID o vacío). */}
          <View style={estilos.hueco}>{izquierda}</View>
          {/* Cero. */}
          {tecla('0')}
          {/* Borrar (solo si hay algo escrito). */}
          <Pressable
            onPress={borrar} // Borra la última cifra.
            disabled={deshabilitado || valor.length === 0} // Desactivado si no hay nada.
            accessibilityRole="button" // Es un botón.
            accessibilityLabel={t('Borrar')} // Texto leído.
            style={estilos.hueco} // Mismo tamaño que una tecla.
          >
            {/* Icono de borrar (invisible si no hay nada escrito). */}
            {valor.length > 0 ? <Icono nombre="backspace-outline" tamano={28} color={colores.texto} /> : null}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

// Tamaño de cada tecla redonda.
const TECLA = 76;

// Estilos del teclado.
const useEstilos = crearEstilos((c) => ({
  // Columna con los puntos y el teclado.
  contenedor: { alignItems: 'center', gap: espacio.xl },
  // Fila de puntos.
  puntos: { flexDirection: 'row', gap: espacio.l },
  // Cada punto: círculo sencillo con un aro fino (vacío).
  punto: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: c.texto },
  // Punto escrito: relleno del color del texto.
  puntoLleno: { backgroundColor: c.texto },
  // Teclado: filas con separación.
  teclado: { gap: espacio.m },
  // Fila de tres teclas.
  fila: { flexDirection: 'row', gap: espacio.xl },
  // Tecla redonda de material (como el teclado de desbloqueo del iPhone): relleno suave, sin brillos.
  tecla: {
    width: TECLA, // Ancho.
    height: TECLA, // Alto.
    borderRadius: TECLA / 2, // Redonda.
    backgroundColor: c.relleno, // Relleno suave que deja ver el aura.
    alignItems: 'center', // Cifra centrada.
    justifyContent: 'center', // Cifra centrada.
  },
  // Tecla mientras se pulsa: se aclara hacia el color de la marca (la escala la pone el efecto de pulsar).
  teclaPulsada: { backgroundColor: c.primarioSuave },
  // Tecla apagada (durante la espera).
  apagada: { opacity: 0.4 },
  // Número de la tecla.
  cifra: { fontSize: 32, fontWeight: '300', color: c.texto, fontVariant: ['tabular-nums'] },
  // Hueco del tamaño de una tecla (para Face ID y borrar).
  hueco: { width: TECLA, height: TECLA, alignItems: 'center', justifyContent: 'center' },
}));
