// =============================================================================
// PANTALLA DEL CÓDIGO DE RECUPERACIÓN
// -----------------------------------------------------------------------------
// Se enseña una vez, al crear las llaves. Es la única forma de recuperar los
// datos si se olvida la contraseña: ni el servidor ni la app pueden hacerlo.
// Hay que marcar «Lo he guardado» para seguir.
// =============================================================================

// useState guarda la casilla.
import { useState } from 'react';
// Componentes básicos de React Native.
import { Pressable, Text } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { Icono } from '@/compartido/componentes/Icono';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Tema visual.
import { crearEstilos, espacio, fuenteCifras, useTema } from '@/compartido/tema';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Marco común.
import { MarcoSesion } from './MarcoSesion';
// Estado de la sesión.
import { useSesion } from './sesion';

// Componente PantallaCodigoRecuperacion.
export function PantallaCodigoRecuperacion() {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // El código.
  const codigo = useSesion((s) => s.codigo);
  // ¿Marcada la casilla?
  const [guardado, setGuardado] = useState(false);
  // Dibujamos la pantalla.
  return (
    <MarcoSesion
      titulo={t('Tu código de recuperación')}
      explicacion={t('Si olvidas la contraseña, este código es la única forma de recuperar tus datos. Guárdalo fuera de este dispositivo: en tu gestor de contraseñas o en papel.')}
    >
      <Tarjeta>
        {/* El código, seleccionable para copiarlo. */}
        <Text style={estilos.codigo} selectable>
          {codigo}
        </Text>
        {/* Casilla «Lo he guardado». */}
        <Pressable onPress={() => setGuardado(!guardado)} accessibilityRole="checkbox" aria-checked={guardado} style={estilos.casilla}>
          <Icono nombre={guardado ? 'checkbox' : 'square-outline'} color={guardado ? colores.primario : colores.textoSecundario} tamano={24} />
          <Text style={texto.normal}>{t('Lo he guardado')}</Text>
        </Pressable>
        {/* Seguir. */}
        <Boton titulo={t('Continuar')} onPress={() => void useSesion.getState().confirmarCodigoGuardado()} deshabilitado={!guardado} />
      </Tarjeta>
    </MarcoSesion>
  );
}

// Estilos de la pantalla.
const useEstilos = crearEstilos((c) => ({
  // Código grande y de ancho fijo.
  codigo: { fontSize: 19, lineHeight: 30, fontWeight: '700', textAlign: 'center', color: c.texto, fontFamily: fuenteCifras, letterSpacing: 1 },
  // Casilla y texto en fila, con sitio para el dedo.
  casilla: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: espacio.s, minHeight: 44 },
}));
