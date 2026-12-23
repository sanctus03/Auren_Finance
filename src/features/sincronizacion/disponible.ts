// =============================================================================
// ¿PUEDE FUNCIONAR AQUÍ LA SINCRONIZACIÓN?
// -----------------------------------------------------------------------------
// Solo en la web app y con cifrado. En la app nativa (o en un navegador sin
// cifrado) no hay cuenta ni sincronización: la app funciona como siempre, con
// los datos solo en el dispositivo, y no se enseña nada de la nube.
// =============================================================================

// Plataforma (web, iOS o Android).
import { Platform } from 'react-native';

// ¿Hay cifrado y bóveda en esta plataforma?
import { SEGURIDAD_DISPONIBLE } from '@/features/seguridad/plataforma';

// Web con cifrado.
export const SINCRONIZACION_DISPONIBLE: boolean = Platform.OS === 'web' && SEGURIDAD_DISPONIBLE;
