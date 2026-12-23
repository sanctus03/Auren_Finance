// =============================================================================
// MARCO DE LAS PANTALLAS DE LA CUENTA
// -----------------------------------------------------------------------------
// La base común de las pantallas que se ven antes de entrar en la app (entrar,
// código de recuperación, primera sincronización, otra cuenta, otra pestaña):
// fondo con el aura, el logo, la marca «Prueba», un título y el contenido en
// una columna centrada que se puede desplazar.
// =============================================================================

// Tipo de "algo que se dibuja".
import type { ReactNode } from 'react';
// Componentes básicos de React Native.
import { Image, Platform, ScrollView, Text, View, type ViewStyle } from 'react-native';
// Márgenes seguros (muesca y barra de inicio).
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Fondo con las manchas de luz (móvil).
import { FondoAura } from '@/compartido/cristal/FondoAura';
// Tema visual.
import { crearEstilos, elevacion, espacio, fondoAura, radio, useTema } from '@/compartido/tema';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Marca «Prueba».
import { MarcaPrueba } from './MarcaPrueba';

// Logo de la app.
const LOGO = require('../../../assets/logo.png');

// Componente MarcoSesion.
export function MarcoSesion({ titulo, explicacion, children }: { titulo: string; explicacion?: string; children: ReactNode }) {
  // Textos del modo actual.
  const { texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Márgenes del móvil.
  const margenes = useSafeAreaInsets();
  // Dibujamos el marco.
  return (
    <View style={estilos.pantalla}>
      {/* Manchas de luz (en el móvil). */}
      <FondoAura />
      {/* Contenido desplazable. */}
      <ScrollView
        role="main" // Contenido principal.
        contentContainerStyle={[estilos.contenido, { paddingTop: margenes.top + espacio.xl, paddingBottom: margenes.bottom + espacio.xl }]} // Huecos.
        keyboardShouldPersistTaps="handled" // Los botones responden con el teclado abierto.
      >
        {/* Columna centrada. */}
        <View style={estilos.columna}>
          {/* Cabecera: logo, marca y título. */}
          <View style={estilos.cabecera}>
            <Image source={LOGO} style={estilos.logo} accessibilityLabel="Auren Finance" />
            <MarcaPrueba />
            <Text style={[texto.seccion, estilos.centrado]} accessibilityRole="header">
              {titulo || t('Auren Finance')}
            </Text>
            {explicacion ? <Text style={[texto.secundario, estilos.centrado]}>{explicacion}</Text> : null}
          </View>
          {/* Contenido de cada pantalla. */}
          {children}
        </View>
      </ScrollView>
    </View>
  );
}

// Estilos del marco.
const useEstilos = crearEstilos((c) => ({
  // Pantalla opaca con el aura.
  pantalla: { flex: 1, backgroundColor: c.fondo, ...(Platform.OS === 'web' ? ({ backgroundImage: fondoAura(c) } as ViewStyle) : null) },
  // Centrado vertical cuando cabe; si no, se desplaza.
  contenido: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: espacio.l },
  // Columna estrecha (formularios cómodos en ordenador).
  columna: { width: '100%', maxWidth: 420, alignSelf: 'center', gap: espacio.l },
  // Cabecera centrada.
  cabecera: { alignItems: 'center', gap: espacio.s },
  // Logo con sombra suave.
  logo: { width: 68, height: 68, borderRadius: radio.l, boxShadow: elevacion(c, 2) },
  // Texto centrado.
  centrado: { textAlign: 'center' },
}));
