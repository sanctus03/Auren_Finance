// =============================================================================
// ENTORNO: APP REAL O COPIA DE PRUEBA
// -----------------------------------------------------------------------------
// La app real y la copia de prueba son EL MISMO código. Lo único que las separa
// es la variable EXPO_PUBLIC_ENTORNO=prueba al exportar. Aquí están TODOS los
// nombres que cambian entre las dos (las dos se publican en el mismo dominio,
// así que no pueden compartir almacenamiento).
//
// SIN la variable, los nombres son los de la app real. NO LOS CAMBIES NUNCA: los
// datos guardados de los usuarios dejarían de abrirse (lo vigila entorno.test.ts).
// El nombre de la app y del service worker están en web-app/entorno.js (lo leen
// los scripts de Node).
// =============================================================================

// ¿Es la copia de prueba? (Expo sustituye la variable al exportar: hay que escribirla entera).
export const ES_PRUEBA: boolean = process.env.EXPO_PUBLIC_ENTORNO === 'prueba';

// Nombres de la app real (los de siempre y, para la sincronización, sin «prueba»).
const REALES = {
  datos: 'cuentas-claras-datos', // Almacén de datos (y la clave antigua sin cifrar).
  boveda: 'auric-boveda', // Base de datos IndexedDB de la bóveda.
  preferencias: 'auric-preferencias', // Apariencia e idioma antes de desbloquear.
  efectos: 'auren-efectos', // Animaciones y transparencia.
  novedades: 'auren-novedades', // Último aviso de novedades visto en este dispositivo.
  nubePkce: 'auric-nube-pkce', // Verificador de Dropbox mientras se conecta.
  nubeEstado: 'auric-nube-estado', // Fecha de la última copia en Dropbox.
  sesion: 'auren-sesion', // Sesión de Supabase.
  pestana: 'auren-pestana', // Cerrojo (Web Lock) de «una sola pestaña».
  secretoSesion: 'auren-sesion-sync-v1', // Contexto de cifrado de la sesión.
  secretoLlave: 'auren-llave-sync-v1', // Contexto de la identidad y la llave de datos.
  secretoEstado: 'auren-estado-sync-v1', // Contexto del estado del motor.
  secretoCopiaPrevia: 'auren-copia-previa-v1', // Contexto de la copia previa.
  secretoFotos: 'auren-fotos-sync-v1', // Contexto de las fotos subidas.
};

// Nombres de la copia de prueba (los que ya usaba).
const PRUEBA: typeof REALES = {
  datos: 'auren-prueba-datos', // Datos.
  boveda: 'auren-prueba-boveda', // Bóveda.
  preferencias: 'auren-prueba-preferencias', // Preferencias.
  efectos: 'auren-prueba-efectos', // Efectos.
  novedades: 'auren-prueba-novedades', // Novedades.
  nubePkce: 'auren-prueba-nube-pkce', // Dropbox (apagado en la prueba, pero no debe tocar lo de la real).
  nubeEstado: 'auren-prueba-nube-estado', // Dropbox.
  sesion: 'auren-prueba-sesion', // Sesión.
  pestana: 'auren-prueba-pestana', // Cerrojo.
  secretoSesion: 'auren-prueba-sesion-sync-v1', // Sesión cifrada.
  secretoLlave: 'auren-prueba-llave-sync-v1', // Identidad.
  secretoEstado: 'auren-prueba-estado-sync-v1', // Estado del motor.
  secretoCopiaPrevia: 'auren-prueba-copia-previa-v1', // Copia previa.
  secretoFotos: 'auren-prueba-fotos-sync-v1', // Fotos.
};

// Los nombres que tocan en esta exportación.
export const NOMBRES: Readonly<typeof REALES> = ES_PRUEBA ? PRUEBA : REALES;

// ¿Se ofrece la copia en Dropbox? La prueba usaría la misma carpeta que la app real: apagada.
export const DROPBOX_PERMITIDO: boolean = !ES_PRUEBA;
