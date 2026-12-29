// =============================================================================
// INICIO A TU GUSTO · LAS TRES RAYAS (≡)
// -----------------------------------------------------------------------------
// El asa por la que se arrastra un bloque, en la hoja «Personalizar Inicio» y en
// la propia página de Inicio. Lleva encima las mismas rayas de otro color, que
// solo se ven mientras el bloque está levantado. Con un lector de pantalla no se
// arrastra: ofrece «Subir» y «Bajar».
// =============================================================================

// Componentes y tipos de React Native.
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

// Icono.
import { Icono } from '@/compartido/componentes/Icono';
// Traducción de los textos.
import { t } from '@/compartido/idioma/traducir';
// Tipo del identificador de un bloque.
import type { IdBloqueInicio } from './diseno';
// Gesto de arrastrar.
import { VistaArrastre, type MotorArrastre } from './useArrastreFilas';

// Propiedades del asa.
interface Props {
  id: IdBloqueInicio; // Bloque que mueve.
  nombre: string; // Nombre del bloque (para el lector de pantalla).
  motor: MotorArrastre<IdBloqueInicio>; // Gesto de arrastrar.
  primero: boolean; // ¿Es el primero? (no puede subir).
  ultimo: boolean; // ¿Es el último? (no puede bajar).
  alMoverUno: (id: IdBloqueInicio, direccion: -1 | 1) => void; // Subir o bajar un puesto.
  color: string; // Color en reposo.
  colorLevantado: string; // Color mientras está levantado.
  tamano: number; // Tamaño del icono.
  estilo?: StyleProp<ViewStyle>; // Posición u otro tamaño de la zona de toque.
}

// Componente del asa.
export function AsaMover({ id, nombre, motor, primero, ultimo, alMoverUno, color, colorLevantado, tamano, estilo }: Props) {
  // Lo que pone el arrastre en las rayas y en lo que solo se ve levantado.
  const rayas = motor.rayas(id);
  const capa = motor.capa(id);
  // Dibujamos las rayas.
  return (
    <View
      {...rayas} // Gesto de arrastrar.
      style={[estilos.zona, estilo]} // Zona para el dedo.
      accessible // Es un elemento para los lectores de pantalla.
      accessibilityRole="adjustable" // Se puede subir o bajar.
      accessibilityLabel={t('Mover «{0}»', nombre)} // Texto leído.
      accessibilityHint={t('Mantén pulsadas las tres rayas y arrastra para cambiar el orden.')} // Cómo se usa.
      // Con un lector de pantalla no se arrastra: se sube o baja un puesto.
      accessibilityActions={[
        ...(primero ? [] : [{ name: 'decrement', label: t('Subir «{0}»', nombre) }]), // Subir (si no es el primero).
        ...(ultimo ? [] : [{ name: 'increment', label: t('Bajar «{0}»', nombre) }]), // Bajar (si no es el último).
      ]}
      onAccessibilityAction={(evento) => alMoverUno(id, evento.nativeEvent.actionName === 'decrement' ? -1 : 1)} // Sube o baja.
    >
      <Icono nombre="reorder-three" tamano={tamano} color={color} />
      {/* Las mismas rayas en otro color, encima: solo se ven mientras está levantado. */}
      <VistaArrastre {...capa} pointerEvents="none" style={[estilos.encima, capa.style]} aria-hidden>
        <Icono nombre="reorder-three" tamano={tamano} color={colorLevantado} />
      </VistaArrastre>
    </View>
  );
}

// Estilos (no dependen del modo claro u oscuro).
const estilos = StyleSheet.create({
  // Zona de las tres rayas (amplia, para el dedo).
  zona: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  // Rayas de color, justo encima de las otras e invisibles hasta coger el bloque.
  encima: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', opacity: 0 },
});
