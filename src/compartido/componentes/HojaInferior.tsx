// =============================================================================
// HOJA INFERIOR DE CRISTAL (VENTANA QUE SUBE DESDE ABAJO)
// -----------------------------------------------------------------------------
// Ventana al estilo del iPhone que sube desde el borde de abajo, con el resto
// de la pantalla oscurecido. Es una lámina de cristal grueso (desenfoca lo de
// detrás) con las esquinas de arriba muy redondeadas (32) y un "asa" de 36×5
// arriba. La cabecera tiene:
//   - "Cancelar", un título y "Hecho" (si se pasa onAceptar): para las ruedas
//     de fecha y de periodo.
//   - Solo el título y una "X" para cerrar (si no hay onAceptar): para menús,
//     como el de "¿Qué quieres apuntar?".
// Al abrirse, el fondo se funde y la hoja sube con la curva de las hojas de
// iOS (unos 460 ms); al cerrarse, baja y el fondo se aclara. Con "Reducir
// movimiento" la hoja solo se funde (no se desplaza). Deja libre la barra de inicio del iPhone (la rayita
// de abajo).
// =============================================================================

// ReactNode es el tipo de "cualquier cosa que se puede dibujar".
import type { ReactNode } from 'react';
// Ganchos de React: estado y efectos.
import { useEffect, useState } from 'react';
// Componentes básicos de React Native.
import { Modal, Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
// Márgenes que el móvil reserva abajo (la barra de inicio del iPhone).
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Tema visual.
import { anchoMaximo, crearEstilos, curvas, elevacion, espacio, radio, tipografia, useTema, vidrio } from '../tema';
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from './Pulsable';
// ¿Hay que reducir el movimiento?
import { useMovimientoReducido } from '../efectos/efectos';
// Botón reutilizable.
import { Boton } from './Boton';
// Icono para la "X" de cerrar.
import { Icono } from './Icono';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Propiedades de la hoja.
interface Props {
  visible: boolean; // ¿Se ve la hoja?
  titulo: string; // Título del centro.
  onCerrar: () => void; // Al pulsar "Cancelar", la "X" o tocar fuera.
  onAceptar?: () => void; // Al pulsar "Hecho" (si no se pasa, la hoja es un menú con "X").
  children: ReactNode; // Contenido de la hoja.
}

// Lo que tarda la hoja en subir en la web (milisegundos).
const DURACION_APERTURA = 460;
// Lo que tarda la hoja en bajar al cerrarse en la web (milisegundos): algo menos que al subir.
const DURACION_CIERRE = 360;
// Margen antes de quitarla: la animación empieza en el siguiente fotograma, así que se le deja terminar
// del todo (ya fuera de la pantalla) antes de quitar la ventana; si no, se vería un salto al final.
const MARGEN_CIERRE = 90;

// Lo que muestra la hoja (se guarda para que no cambie mientras baja al cerrarse).
interface Mostrado {
  titulo: string; // Título.
  onAceptar?: () => void; // Botón "Hecho" (si hay).
  children: ReactNode; // Contenido.
}

// Componente HojaInferior.
export function HojaInferior({ visible, titulo, onCerrar, onAceptar, children }: Props) {
  // ¿Sin movimiento?
  const reducido = useMovimientoReducido();
  // En la web la hoja baja animada al cerrarse (en el móvil ya lo hace el propio Modal).
  const animarCierre = Platform.OS === 'web' && !reducido;
  // ¿Sigue en pantalla? (también mientras baja, aunque ya no sea "visible").
  const [enPantalla, setEnPantalla] = useState(visible);
  // Lo último que se vio con la hoja abierta: mientras baja se sigue viendo igual
  // (aunque la pantalla de debajo ya haya borrado lo que mostraba).
  const [ultimo, setUltimo] = useState<Mostrado>({ titulo, onAceptar, children });
  // Al abrirse, vuelve a estar en pantalla.
  if (visible && !enPantalla) setEnPantalla(true);
  // Mientras está abierta, guardamos lo que muestra.
  if (visible && (ultimo.titulo !== titulo || ultimo.onAceptar !== onAceptar || ultimo.children !== children)) setUltimo({ titulo, onAceptar, children });
  // Se está cerrando: ya no es visible, pero aún baja.
  const cerrando = animarCierre && !visible && enPantalla;
  // Al terminar de bajar, se quita.
  useEffect(() => {
    // Solo mientras se cierra.
    if (!cerrando) return;
    // Cuando acaba la animación...
    const espera = setTimeout(() => setEnPantalla(false), DURACION_CIERRE + MARGEN_CIERRE);
    // ...(o antes, si se vuelve a abrir, se cancela).
    return () => clearTimeout(espera);
  }, [cerrando]);
  // ¿Se dibuja? Abierta o bajando.
  const mostrar = visible || cerrando;
  // Lo que se muestra: lo actual si está abierta; lo último que se vio si está bajando.
  const actual: Mostrado = visible ? { titulo, onAceptar, children } : ultimo;
  // Ventana transparente (las animaciones las hacemos nosotros); el botón "atrás" de Android la cierra.
  return (
    <Modal visible={mostrar} transparent animationType={Platform.OS === 'web' ? 'none' : reducido ? 'fade' : 'slide'} onRequestClose={onCerrar}>
      {/* El contenido solo existe mientras se ve (así empieza siempre de nuevo). */}
      {mostrar ? (
        <ContenidoHoja titulo={actual.titulo} onCerrar={onCerrar} onAceptar={actual.onAceptar} cerrando={cerrando}>
          {actual.children}
        </ContenidoHoja>
      ) : null}
    </Modal>
  );
}

// Contenido de la hoja: fondo oscuro y la hoja con su cabecera.
function ContenidoHoja({ titulo, onCerrar, onAceptar, cerrando, children }: Omit<Props, 'visible'> & { cerrando: boolean }) {
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Margen de abajo del móvil (barra de inicio).
  const margenes = useSafeAreaInsets();
  // ¿Sin movimiento?
  const reducido = useMovimientoReducido();
  // En la web se animan con CSS (en el móvil, el Modal ya sube solo).
  const animar = Platform.OS === 'web' && !reducido;
  // Con movimiento reducido, en la web la hoja solo se funde.
  const fundir = Platform.OS === 'web' && reducido;
  // Dibujamos la hoja (mientras baja al cerrarse no recibe toques).
  return (
    <View style={estilos.pantalla} pointerEvents={cerrando ? 'none' : 'auto'}>
      {/* Fondo oscurecido que se funde: al tocarlo se cierra sin cambiar nada. */}
      <Pressable
        style={[estilos.fondo, (animar || fundir) && (cerrando ? estilosWeb.aclarado : estilosWeb.fundido)]} // Velo.
        onPress={onCerrar} // Cierra.
        accessibilityLabel={t('Cerrar sin cambiar')} // Texto leído.
      />
      {/* Hoja de cristal grueso (deja libre la barra de inicio del iPhone). */}
      <View
        style={[
          estilos.hoja, // Forma y cristal grueso.
          { paddingBottom: espacio.l + margenes.bottom }, // Hueco abajo.
          animar && (cerrando ? estilosWeb.bajada : estilosWeb.subida), // Sube desde abajo (o baja al cerrarse).
          fundir && estilosWeb.fundido, // Sin movimiento: solo se funde.
        ]}
        accessibilityViewIsModal // Los lectores de pantalla solo leen la hoja.
      >
        {/* Asa: rayita de arriba (indica que es una hoja). */}
        <View style={estilos.asa} />
        {/* Cabecera. */}
        {onAceptar ? (
          // Con "Hecho": Cancelar · título · Hecho.
          <View style={estilos.cabecera}>
            <Boton titulo={t('Cancelar')} variante="texto" compacto onPress={onCerrar} />
            <Text style={estilos.titulo} numberOfLines={1}>
              {titulo}
            </Text>
            <Boton titulo={t('Hecho')} variante="texto" compacto onPress={onAceptar} />
          </View>
        ) : (
          // Menú: título a la izquierda y "X" a la derecha.
          <View style={estilos.cabecera}>
            <Text style={[estilos.titulo, estilos.tituloIzquierda]} numberOfLines={1}>
              {titulo}
            </Text>
            <Pulsable
              onPress={onCerrar} // Cierra.
              accessibilityRole="button" // Es un botón.
              accessibilityLabel={t('Cerrar')} // Texto leído.
              hitSlop={10} // Zona táctil ampliada.
              style={estilos.cerrar} // Estilo (el efecto de pulsar lo pone Pulsable).
            >
              {/* Icono de la X. */}
              <Icono nombre="close" tamano={18} color={colores.textoSecundario} />
            </Pulsable>
          </View>
        )}
        {/* Contenido. */}
        {children}
      </View>
    </View>
  );
}

// Estilos de la hoja (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Ocupa toda la pantalla y coloca la hoja abajo.
  pantalla: { flex: 1, justifyContent: 'flex-end' },
  // Velo semitransparente detrás de la hoja.
  fondo: { ...StyleSheet.absoluteFill, backgroundColor: c.velo },
  // Hoja de cristal grueso con las esquinas de arriba muy redondeadas (32).
  hoja: {
    ...vidrio(c, 'grueso'), // Relleno translúcido, desenfoque y filo de luz.
    boxShadow: elevacion(c, 3), // Sombra grande hacia arriba (sustituye a la del cristal fino).
    borderTopLeftRadius: radio.xl, // Esquina de arriba a la izquierda.
    borderTopRightRadius: radio.xl, // Esquina de arriba a la derecha.
    paddingTop: espacio.s, // Relleno de arriba.
    paddingHorizontal: espacio.l, // Relleno de los lados.
    gap: espacio.m, // Separación entre partes.
    width: '100%', // Todo el ancho...
    maxWidth: anchoMaximo, // ...hasta un máximo (tablets y ordenador).
    alignSelf: 'center', // Centrada.
  },
  // Asa de arriba (36×5, redondeada).
  asa: { width: 36, height: 5, borderRadius: radio.total, backgroundColor: c.textoSecundario, opacity: 0.4, alignSelf: 'center' },
  // Cabecera con los botones a los lados y el título en medio.
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espacio.s, minHeight: 36 },
  // Título de la hoja.
  titulo: { flex: 1, textAlign: 'center', fontSize: tipografia.subtitulo, fontWeight: '600', color: c.texto },
  // Título de los menús: a la izquierda y más grande.
  tituloIzquierda: { textAlign: 'left', fontSize: tipografia.titulo, fontWeight: '700', letterSpacing: -0.4 },
  // Botón redondo de la X: círculo gris como el de las hojas de iOS.
  cerrar: {
    width: 30, // Ancho.
    height: 30, // Alto.
    borderRadius: radio.total, // Redondo.
    alignItems: 'center', // Centrado.
    justifyContent: 'center', // Centrado.
    backgroundColor: c.relleno, // Gris.
  },
}));

// Animaciones CSS de la web (las hace el navegador sin JavaScript).
const estilosWeb = StyleSheet.create({
  // El velo aparece fundiéndose.
  fundido: {
    animationKeyframes: [{ '0%': { opacity: 0 }, '100%': { opacity: 1 } }], // De invisible a visible.
    animationDuration: '260ms', // Rápido.
    animationTimingFunction: 'ease-out', // Frena al final.
  } as ViewStyle,
  // La hoja sube desde abajo.
  subida: {
    animationKeyframes: [{ '0%': { transform: 'translateY(100%)' }, '100%': { transform: 'translateY(0)' } }], // De fuera a su sitio.
    animationDuration: `${DURACION_APERTURA}ms`, // Algo más lenta que el velo.
    animationTimingFunction: curvas.ios, // Curva de las hojas de iOS.
  } as ViewStyle,
  // Al cerrarse, el velo se aclara...
  aclarado: {
    animationKeyframes: [{ '0%': { opacity: 1 }, '100%': { opacity: 0 } }], // De visible a invisible.
    animationDuration: `${DURACION_CIERRE}ms`, // Lo que tarda en cerrarse.
    animationTimingFunction: 'ease-in', // Acelera al final.
    animationFillMode: 'forwards', // Se queda invisible.
  } as ViewStyle,
  // ...y la hoja baja hasta salir por abajo.
  bajada: {
    animationKeyframes: [{ '0%': { transform: 'translateY(0)' }, '100%': { transform: 'translateY(100%)' } }], // De su sitio a fuera.
    animationDuration: `${DURACION_CIERRE}ms`, // Lo que tarda en cerrarse.
    animationTimingFunction: curvas.ios, // Misma curva que al subir.
    animationFillMode: 'forwards', // Se queda fuera.
  } as ViewStyle,
});
