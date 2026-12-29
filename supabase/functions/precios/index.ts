// =============================================================================
// FUNCIÓN DE SERVIDOR «precios» (Supabase Edge Function, Deno)
// -----------------------------------------------------------------------------
// Solo la entrada. Lo que hace está en atender.ts y fuentes.ts.
// =============================================================================

// El reparto de las peticiones (Deno exige la extensión .ts).
import { atender, crearEntorno } from './atender.ts';

// Lo único de Deno que se usa, declarado para que la comprobación de tipos de la app lo entienda.
declare const Deno: {
  env: { get(nombre: string): string | undefined }; // Variables de entorno.
  serve(manejador: (peticion: Request) => Promise<Response>): unknown; // Servidor.
};

// Un entorno por instancia: aquí viven las cachés.
const entorno = crearEntorno({
  url: Deno.env.get('SUPABASE_URL') ?? '', // Lo pone Supabase.
  claveAnon: Deno.env.get('SUPABASE_ANON_KEY') ?? '', // Lo pone Supabase.
  fetch: (direccion, opciones) => fetch(direccion, opciones), // La red de verdad.
});

// Cada petición pasa por «atender».
Deno.serve((peticion) => atender(peticion, entorno));
