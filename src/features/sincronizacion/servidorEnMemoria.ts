// =============================================================================
// SINCRONIZACIÓN · SERVIDOR EN MEMORIA (SOLO PARA PRUEBAS)
// -----------------------------------------------------------------------------
// Imita las reglas de la base de datos real (versión = anterior + 1, número de
// cambio creciente, rechazos) y un cifrador que no cifra, para que las pruebas
// vayan rápidas. La app nunca lo usa.
// =============================================================================

// Clave de un registro.
import { claveDe } from './registros';
// Tipos.
import type { CambioServidor, Cifrador, FilaServidor, Registro, RespuestaSubida, Servidor } from './tipos';

// Un usuario del servidor en memoria.
export class ServidorEnMemoria implements Servidor {
  filas = new Map<string, FilaServidor>(); // Filas por id.
  seq = 0; // Último número de cambio.

  // Cambios posteriores al cursor, en orden.
  async bajar(cursor: number, limite: number): Promise<FilaServidor[]> {
    // Filtrar, ordenar y recortar (copias).
    return [...this.filas.values()].filter((f) => f.seq > cursor).sort((a, b) => a.seq - b.seq).slice(0, limite).map((f) => ({ ...f }));
  }

  // Último número de cambio.
  async ultimo(): Promise<number> {
    // El contador.
    return this.seq;
  }

  // Subida: solo entra lo que parte de la última versión.
  async subir(cambios: CambioServidor[]): Promise<RespuestaSubida> {
    // Respuesta.
    const respuesta: RespuestaSubida = { aceptados: [], rechazados: [], ultimo: this.seq };
    // Uno a uno.
    for (const c of cambios) {
      // Versión esperada.
      if (c.version !== (this.filas.get(c.id)?.version ?? 0) + 1) {
        // Rechazado.
        respuesta.rechazados.push(c.id);
        // Siguiente.
        continue;
      }
      // Número de cambio.
      const seq = ++this.seq;
      // Guardado.
      this.filas.set(c.id, { ...c, seq });
      // Aceptado.
      respuesta.aceptados.push({ id: c.id, version: c.version, seq });
    }
    // Último.
    respuesta.ultimo = this.seq;
    // Devolvemos.
    return respuesta;
  }
}

// Cifrador de pruebas: texto en claro y el id opaco es la propia clave.
export function cifradorClaro(): Cifrador {
  // Operaciones.
  return {
    idOpaco: async (clave) => clave, // Id.
    cifrar: async (registro: Registro, id) => {
      // La clave tiene que cuadrar.
      if (id !== claveDe(registro)) throw new Error('id');
      // Texto.
      return JSON.stringify(registro);
    },
    descifrar: async (fila) => JSON.parse(fila.cifrado) as Registro, // Lectura.
  };
}
