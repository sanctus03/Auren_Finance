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
// Los bloques también se ordenan sin abrirla, en la propia página de Inicio
// (BloquesInicio.tsx). Aquí solo están la hoja y las filas. El gesto lo lleva useArrastreFilas
// (versión web y versión nativa), las cuentas están en arrastre.ts y el guardado
// en diferido en useDisenoDiferido.ts.
// =============================================================================

// Ganchos de React: no redibujar si no cambia nada y funciones estables.
import { memo, useCallback } from 'react';
// Componentes básicos de React Native.
import { StyleSheet, Text, View } from 'react-native';

// Las tres rayas para arrastrar.
import { AsaMover } from './AsaMover';
// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { GemaIcono } from '@/compartido/componentes/GemaIcono';
import { HojaInferior } from '@/compartido/componentes/HojaInferior';
import { Icono, type NombreIcono } from '@/compartido/componentes/Icono';
// ¿Hay que reducir el movimiento?
import { useMovimientoReducido } from '@/compartido/efectos/efectos';
// Traducción de los textos.
import { t } from '@/compartido/idioma/traducir';
// Tema visual.
import { crearEstilos, elevacion, espacio, material, radio, useTema } from '@/compartido/tema';
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from '@/compartido/componentes/Pulsable';
// Diseño de Inicio.
import {
  cambiarVisible, // Mostrar u ocultar.
  DISENO_INICIAL, // Orden de fábrica.
  infoBloque, // Nombre, detalle e icono de un bloque.
  moverBloque, // Subir o bajar un puesto (lectores de pantalla).
  moverBloqueA, // Llevar a un puesto (al soltar).
  type IdBloqueInicio, // Tipo del identificador de un bloque.
} from './diseno';
// ¿Está abierta la hoja?
import { usePersonalizarInicio } from './personalizar';
// Gesto de arrastrar las filas.
import { useArrastreFilas, VistaArrastre, type MotorArrastre } from './useArrastreFilas';
// Diseño que se ve y su guardado un momento después.
import { useDisenoDiferido } from './useDisenoDiferido';

// Componente de la hoja.
export function HojaPersonalizarInicio() {
  // ¿Está abierta? y cómo cerrarla.
  const abierta = usePersonalizarInicio((estado) => estado.abierta);
  const cerrar = usePersonalizarInicio((estado) => estado.cerrar);

  // Dibujamos la hoja (el contenido va aparte: así cambiar el orden no la redibuja).
  return (
    <HojaInferior visible={abierta} titulo={t('Personalizar Inicio')} onCerrar={cerrar} onAceptar={cerrar}>
      <ContenidoPersonalizar />
    </HojaInferior>
  );
}

// Contenido de la hoja: la explicación, los bloques y «Restablecer».
function ContenidoPersonalizar() {
  // Textos del modo actual.
  const { texto } = useTema();
  // Estilos.
  const estilos = useEstilos();
  // Diseño que se ve, cómo cambiarlo y cómo avisar de que se está arrastrando.
  const { diseno, cambiar, arrastrar } = useDisenoDiferido();
  // ¿Sin movimiento?
  const reducido = useMovimientoReducido();
  // Gesto de arrastrar las tres rayas.
  const motor = useArrastreFilas<IdBloqueInicio>({
    orden: diseno.orden, // Orden que se ve.
    alOrdenar: (id, destino) => cambiar((actual) => moverBloqueA(actual, id, destino)), // Orden nuevo.
    alArrastrar: arrastrar, // Mientras se arrastra no se guarda.
    reducido, // Sin movimiento.
    separacion: espacio.s, // Hueco entre filas.
  });
  // Subir o bajar un puesto (lectores de pantalla). No cambia nunca, para no redibujar las filas.
  const moverUno = useCallback((id: IdBloqueInicio, direccion: -1 | 1) => cambiar((actual) => moverBloque(actual, id, direccion)), [cambiar]);
  // Mostrar u ocultar.
  const ver = useCallback((id: IdBloqueInicio, visible: boolean) => cambiar((actual) => cambiarVisible(actual, id, visible)), [cambiar]);

  // Dibujamos el contenido.
  return (
    <>
      {/* Explicación. */}
      <Text style={texto.secundario}>{t('Arrastra las tres rayas de un bloque para cambiar el orden. Con el ojo lo muestras u ocultas.')}</Text>
      {/* Bloques en su orden, que se ordenan arrastrando. */}
      <View style={estilos.lista}>
        {diseno.orden.map((id, indice) => (
          <FilaBloque
            key={id} // Cada fila es siempre la misma aunque cambie de puesto (así se anima bien).
            id={id} // Bloque.
            visible={!diseno.ocultos.includes(id)} // ¿Se ve en Inicio?
            primero={indice === 0} // ¿Es el primero?
            ultimo={indice === diseno.orden.length - 1} // ¿Es el último?
            motor={motor} // Gesto de arrastrar.
            alMoverUno={moverUno} // Subir o bajar un puesto.
            alCambiarVisible={ver} // Mostrar u ocultar.
          />
        ))}
      </View>
      {/* Volver al orden de fábrica. */}
      <Boton titulo={t('Restablecer')} icono="refresh" variante="texto" compacto onPress={() => cambiar(() => DISENO_INICIAL)} />
    </>
  );
}

// Propiedades de una fila.
interface PropsFila {
  id: IdBloqueInicio; // Bloque.
  visible: boolean; // ¿Se ve en Inicio?
  primero: boolean; // ¿Es el primero de la lista?
  ultimo: boolean; // ¿Es el último?
  motor: MotorArrastre<IdBloqueInicio>; // Gesto de arrastrar.
  alMoverUno: (id: IdBloqueInicio, direccion: -1 | 1) => void; // Subir o bajar un puesto.
  alCambiarVisible: (id: IdBloqueInicio, visible: boolean) => void; // Mostrar u ocultar.
}

// Una fila: icono, nombre y detalle, el ojo y las tres rayas para arrastrar.
// «memo»: solo se redibuja si cambia alguna de sus propiedades.
const FilaBloque = memo(function FilaBloque({ id, visible, primero, ultimo, motor, alMoverUno, alCambiarVisible }: PropsFila) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos.
  const estilos = useEstilos();
  // Datos del bloque.
  const info = infoBloque(id);
  // Lo que pone el arrastre en la fila y en lo que solo se ve levantado.
  const fila = motor.fila(id);
  const capa = motor.capa(id);

  // Dibujamos la fila.
  return (
    <VistaArrastre {...fila} style={[estilos.fila, !visible && estilos.apagada, fila.style]}>
      {/* Tarjeta de debajo de la fila levantada: siempre dibujada, invisible hasta que se coge. */}
      <VistaArrastre {...capa} pointerEvents="none" style={[estilos.tarjetaLevantada, capa.style]} />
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
        onPress={() => alCambiarVisible(id, !visible)} // Cambia.
      />
      {/* Las tres rayas: se arrastran para cambiar el orden. */}
      <AsaMover
        id={id} // Bloque.
        nombre={info.nombre} // Para el lector de pantalla.
        motor={motor} // Gesto de arrastrar.
        primero={primero} // Sin «Subir».
        ultimo={ultimo} // Sin «Bajar».
        alMoverUno={alMoverUno} // Subir o bajar un puesto.
        color={colores.textoSecundario} // Gris en reposo.
        colorLevantado={colores.primario} // De color al cogerlo.
        tamano={26} // Tamaño del icono.
      />
    </VistaArrastre>
  );
});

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
  lista: { gap: espacio.s },
  // Fila de un bloque (con esquinas redondeadas para cuando se levanta).
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio.s, paddingVertical: espacio.xs, paddingLeft: espacio.xs, borderRadius: radio.m, borderWidth: 1, borderColor: 'transparent', userSelect: 'none' },
  // Tarjeta de la fila levantada: opaca con sombra alta (no deja ver las filas de debajo y, sin desenfoque,
  // se mueve sin esfuerzo en móviles antiguos). Cubre toda la fila, canto incluido.
  tarjetaLevantada: { ...StyleSheet.absoluteFill, top: -1, left: -1, right: -1, bottom: -1, borderRadius: radio.m, backgroundColor: c.elevada, boxShadow: elevacion(c, 2), opacity: 0 }, // Opaca, con sombra e invisible hasta cogerla.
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
}));
