// =============================================================================
// SINCRONIZACIÓN · A QUÉ PROYECTO DE SUPABASE SE CONECTA LA APP
// -----------------------------------------------------------------------------
// La dirección y la clave salen de las variables de entorno
// EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_CLAVE (útiles para probar
// contra un Supabase local) y, si no están, de proyecto.json.
//
// La clave que aparece aquí es la PÚBLICA ("publishable"): está pensada para ir
// dentro de la web y cualquiera puede verla. No da acceso a ningún dato: lo que
// protege los datos es el inicio de sesión y la seguridad por filas (RLS) de la
// base de datos. La clave secreta ("service_role") NUNCA va en el repositorio.
// =============================================================================

// Datos del proyecto de Supabase (los mismos que lee web-app/preparar-web-app.mjs).
import proyecto from './proyecto.json';

// Dirección del proyecto (Expo sustituye la variable al exportar la web; hay que escribirla entera).
export const URL_SUPABASE: string = process.env.EXPO_PUBLIC_SUPABASE_URL || proyecto.url;
// Clave pública del proyecto.
export const CLAVE_PUBLICA_SUPABASE: string = process.env.EXPO_PUBLIC_SUPABASE_CLAVE || proyecto.clavePublica;
