// =============================================================================
// CABECERA DE CRISTAL (ARRIBA DE CADA PESTAÑA)
// -----------------------------------------------------------------------------
// Barra fija arriba, como en iOS:
//   - Las pestañas con título lo muestran GRANDE (34 px, negrita) dentro del
//     contenido: se va con el desplazamiento (lo dibuja Pantalla con TituloGrande).
//   - Esta barra compacta (alto de la muesca + 44 px) es transparente en reposo.
//     Cuando el título grande ya se ha ido, aparece con un fundido el cristal fino
//     (lo de detrás se ve desenfocado, con una línea de medio píxel abajo) y el
//     título pequeño centrado (17 px, seminegrita).
//   - Los botones (derecha) y el logo de Inicio se ven siempre.
// El título pequeño va oculto para los lectores de pantalla (el único encabezado
// de la pantalla es el título grande). El fundido es CSS en la web.
// =============================================================================

// ReactNode es "algo que se dibuja".
import type { ReactNode } from 'react';
// Platform distingue la web; Text y View son texto y cajas.
import { Platform, Text, View } from 'react-native';
// Márgenes que el móvil reserva arriba (la muesca o la isla dinámica).
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Tema visual y utilidades del cristal.
import { anchoMaximo, crearEstilos, curvas, espacio, vidrio } from '../tema';

// Alto de la barra compacta sin contar la zona de la muesca (la de las pestañas con título grande).
export const ALTO_CABECERA = 44;
// Alto de la barra de Inicio (lleva el logo, que necesita algo más de aire).
export const ALTO_CABECERA_LOGO = 60;
// Desplazamiento a partir del cual el título grande ya se ha ido y aparece el cristal.
export const UMBRAL_TITULO = 40;
// Desplazamiento a partir del cual aparece el cristal en Inicio (que no tiene título grande).
export const UMBRAL_LOGO = 8;

// Propiedades.
interface Props {
  titulo?: string; // Título pequeño centrado (solo se ve cuando aparece el cristal).
  centro?: ReactNode; // Algo centrado en lugar del título (el logo de Inicio).
  derecha?: ReactNode; // Botón o elemento a la derecha.
  izquierda?: ReactNode; // Elemento pequeño a la izquierda (la marca «Prueba»).
  conFondo: boolean; // ¿Se ve el cristal? (true cuando el título grande ya se ha ido).
}

// Componente de la cabecera.
export function CabeceraCristal({ titulo, centro, derecha, izquierda, conFondo }: Props) {
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Margen de arriba del móvil.
  const margenes = useSafeAreaInsets();
  // Alto total (zona de la muesca + cabecera).
  const alto = margenes.top + (centro ? ALTO_CABECERA_LOGO : ALTO_CABECERA);
  // Dibujamos la barra.
  return (
    <View style={[estilos.barra, { height: alto, paddingTop: margenes.top }]} pointerEvents="box-none">
      {/* Fondo de cristal (aparece con un fundido al bajar). */}
      <View
        pointerEvents="none" // No recibe toques.
        style={[estilos.fondo, { opacity: conFondo ? 1 : 0 }]} // Visible o no.
      />
      {/* Contenido con el mismo ancho máximo que la pantalla. */}
      <View style={estilos.contenido} pointerEvents="box-none">
        {/* Logo centrado (siempre visible) o título pequeño centrado (solo con el cristal). */}
        {centro ? (
          <View style={estilos.centro} pointerEvents="none">
            {centro}
          </View>
        ) : (
          <View style={[estilos.centro, estilos.fundido, { opacity: conFondo ? 1 : 0 }]} pointerEvents="none">
            <Text style={estilos.titulo} numberOfLines={1} aria-hidden>
              {titulo}
            </Text>
          </View>
        )}
        {/* Elemento de la izquierda (si hay). */}
        {izquierda}
        {/* Elemento de la derecha (si hay). */}
        {derecha ? <View style={estilos.derecha}>{derecha}</View> : null}
      </View>
    </View>
  );
}

// Estilos del componente (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Barra fija arriba, por encima del contenido.
  barra: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 },
  // Fondo de cristal grueso que ocupa toda la barra (sin esquinas: llega a los bordes).
  fondo: {
    ...vidrio(c, 'grueso'), // Cristal grueso (el de la barra de pestañas): más tupido, no deja leer lo de detrás.
    ...(Platform.OS === 'web' ? { backgroundImage: `linear-gradient(${c.vidrioGrueso}, ${c.vidrioGrueso})` } : null), // Segunda capa de relleno (la web ya lo apila sobre el color): casi opaco, no deja leer lo de detrás.
    position: 'absolute', // Encima de todo...
    top: 0, // ...de arriba...
    left: 0, // ...a la izquierda...
    right: 0, // ...a la derecha...
    bottom: 0, // ...y abajo.
    boxShadow: `0 0.5px 0 ${c.separador}`, // Solo una línea de medio píxel abajo (sin sombra: el contenido pasa por debajo).
    // En la web, el fundido lo hace el navegador (sin JavaScript), con la curva de iOS.
    ...(Platform.OS === 'web' ? { transitionProperty: 'opacity', transitionDuration: '180ms', transitionTimingFunction: curvas.ios } : null),
  },
  // Fundido del título pequeño (mismo tiempo y curva que el cristal).
  fundido: { opacity: 1, ...(Platform.OS === 'web' ? { transitionProperty: 'opacity', transitionDuration: '180ms', transitionTimingFunction: curvas.ios } : null) },
  // Fila con el título (o el logo) y el elemento derecho.
  contenido: {
    flex: 1, // Todo el alto de la cabecera.
    width: '100%', // Todo el ancho...
    maxWidth: anchoMaximo, // ...hasta el máximo.
    alignSelf: 'center', // Centrada.
    flexDirection: 'row', // En fila.
    alignItems: 'center', // Centrado vertical.
    paddingHorizontal: espacio.l + 4, // Margen lateral.
    gap: espacio.m, // Separación.
  },
  // Título pequeño de 17 px en seminegrita (como el de las barras de iOS).
  titulo: { fontSize: 17, fontWeight: '600', color: c.texto, maxWidth: '60%' },
  // Caja centrada para el logo o el título pequeño (ocupa todo y centra).
  centro: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  // Elemento derecho, empujado a la derecha.
  derecha: { marginLeft: 'auto' },
}));
