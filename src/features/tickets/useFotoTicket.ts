// =============================================================================
// TICKETS ADJUNTOS · HOOK PARA VER UNA FOTO GUARDADA
// -----------------------------------------------------------------------------
// Lee la foto cifrada, la descifra en memoria y crea una dirección temporal
// ("blob:") para dibujarla. Al dejar de verse, la dirección se libera: la foto
// en claro solo existe mientras está en pantalla. Si la foto es de otro
// dispositivo y aún no ha llegado, se pide a la nube.
// =============================================================================

// Estado y efectos de React.
import { useEffect, useState } from 'react';

// Leer y descifrar una foto, bajarla si falta y saber cuándo llega.
import { alGuardarTickets, descargarTicket, leerTicket } from './almacenTickets';
// Dirección temporal para dibujarla y cómo liberarla.
import { crearVista, liberarVista } from './imagen';

// Resultado del hook.
export interface FotoTicket {
  uri: string | null; // Dirección para dibujar la foto (null mientras carga o si falla).
  error: boolean; // true si no se ha podido leer.
  falta: 'descargando' | 'sin-conexion' | 'no-esta' | null; // La foto no está aquí: en qué situación está.
}

// Estado mientras se lee.
const CARGANDO: FotoTicket = { uri: null, error: false, falta: null };

// Hook: devuelve la dirección de la foto con ese id (o de los bytes indicados, si es una foto nueva sin guardar).
export function useFotoTicket(id: string, bytes?: Uint8Array): FotoTicket {
  // Estado de la foto.
  const [foto, setFoto] = useState<FotoTicket>(CARGANDO);
  // Cambia cuando la foto llega al dispositivo (para volver a leerla).
  const [llegada, setLlegada] = useState(0);
  // Avisos de fotos guardadas (la bajada de fondo puede traer la que se está esperando).
  useEffect(() => alGuardarTickets((ids) => (ids.includes(id) ? setLlegada((n) => n + 1) : undefined)), [id]);
  // Al montar (o si cambia la foto), la preparamos.
  useEffect(() => {
    // ¿Sigue en pantalla? (para no actualizar si ya se ha ido).
    let activa = true;
    // Dirección creada (para liberarla al salir).
    let direccion: string | null = null;
    // Lee la foto y, si falta, la pide a la nube.
    async function preparar(): Promise<void> {
      // Bytes nuevos o la foto guardada (descifrada).
      let leidos = bytes ?? (await leerTicket(id));
      // No está en este dispositivo.
      if (!leidos) {
        // Lo decimos.
        if (activa) setFoto({ uri: null, error: false, falta: 'descargando' });
        // La pedimos.
        const resultado = await descargarTicket(id);
        // Si ha llegado, la leemos.
        leidos = resultado === 'lista' ? await leerTicket(id) : null;
        // Si no, explicamos por qué.
        if (!leidos) {
          // Ya no está en pantalla.
          if (!activa) return;
          // Sin conexión, aún sin subir o dañada.
          return setFoto({ uri: null, error: resultado === 'error', falta: resultado === 'sin-conexion' || resultado === 'no-esta' ? resultado : null });
        }
      }
      // Ya no está en pantalla.
      if (!activa) return;
      // Creamos la dirección temporal.
      direccion = crearVista(leidos);
      // La mostramos.
      setFoto({ uri: direccion, error: false, falta: null });
    }
    // Si no se puede descifrar, error.
    preparar().catch(() => activa && setFoto({ uri: null, error: true, falta: null }));
    // Al salir: marcamos que ya no está y liberamos la dirección.
    return () => {
      // Ya no está en pantalla.
      activa = false;
      // Liberamos la memoria.
      if (direccion) liberarVista(direccion);
    };
  }, [id, bytes, llegada]);
  // Devolvemos la foto.
  return foto;
}
