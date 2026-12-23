// =============================================================================
// SINCRONIZACIÓN · CIFRADO DE LOS REGISTROS
// -----------------------------------------------------------------------------
// Antes de salir del dispositivo, cada registro se cifra con la llave de datos.
// El servidor solo ve un identificador opaco (no se puede saber de qué es) y un
// bloque AES-GCM atado al usuario, al registro y a la versión.
// =============================================================================

// Piezas criptográficas de la app.
import { aBase64, cifrarTexto, deBase64, descifrarTexto } from '@/features/seguridad/cifrado';
// Clave de un registro.
import { claveDe } from './registros';
// Tipos.
import { ErrorSync, type Cifrador, type Datos, type Registro, type TipoRegistro } from './tipos';

// Versión del formato del contenido cifrado.
export const VERSION_CONTENIDO = 1;

// Lo que va dentro del bloque cifrado.
interface Contenido {
  v: number; // Versión del formato.
  tipo: TipoRegistro; // Tipo.
  id: string; // Id.
  orden: number; // Orden.
  dispositivo: string; // Quién lo cambió.
  datos: Datos | null; // Contenido (null = borrado).
}

// Crea el cifrador de un usuario.
export async function crearCifrador(llaveDatos: CryptoKey, usuarioId: string): Promise<Cifrador> {
  // Herramientas del sistema.
  const sutil = globalThis.crypto.subtle;
  // Bytes de la llave de datos (solo un instante).
  const bytes = await sutil.exportKey('raw', llaveDatos);
  // Material para derivar.
  const material = await sutil.importKey('raw', bytes, 'HKDF', false, ['deriveKey']);
  // Borramos la copia en claro.
  new Uint8Array(bytes).fill(0);
  // Llave HMAC para los identificadores.
  const llaveIds = await sutil.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: new TextEncoder().encode('auren-sync-ids-v1') }, // Uso.
    material, // Origen.
    { name: 'HMAC', hash: 'SHA-256', length: 256 }, // Tipo.
    false, // No exportable.
    ['sign'], // Uso.
  );

  // Identificador opaco: los primeros 16 bytes del HMAC, en hexadecimal.
  async function idOpaco(clave: string): Promise<string> {
    // Firma de la clave.
    const firma = new Uint8Array(await sutil.sign('HMAC', llaveIds, new TextEncoder().encode(clave)));
    // 32 cifras.
    return Array.from(firma.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
  }

  // Datos autenticados de un registro.
  const contexto = (id: string, version: number): string => `auren-sync-v1|registro|${usuarioId}|${id}|${version}`;

  // El cifrador.
  return {
    // Id opaco.
    idOpaco,
    // Cifrar.
    async cifrar(registro: Registro, id: string, version: number) {
      // Contenido.
      const contenido: Contenido = { v: VERSION_CONTENIDO, tipo: registro.tipo, id: registro.id, orden: registro.orden, dispositivo: registro.dispositivo, datos: registro.datos };
      // Cifrado.
      const bloque = await cifrarTexto(llaveDatos, JSON.stringify(contenido), contexto(id, version));
      // Texto: vector.datos.
      return `${aBase64(bloque.iv)}.${aBase64(bloque.datos)}`;
    },
    // Descifrar.
    async descifrar(fila) {
      // Cualquier fallo es un dato ilegible.
      try {
        // Las dos partes.
        const [iv, datos, sobra] = fila.cifrado.split('.');
        // Formato.
        if (!iv || !datos || sobra !== undefined) throw new Error('formato');
        // Descifrado (falla si se ha manipulado).
        const texto = await descifrarTexto(llaveDatos, { iv: deBase64(iv), datos: deBase64(datos) }, contexto(fila.id, fila.version));
        // Contenido.
        const c = JSON.parse(texto) as Contenido;
        // De una versión más nueva.
        if (typeof c.v === 'number' && c.v > VERSION_CONTENIDO) throw new ErrorSync('version-nueva');
        // Forma básica.
        if (c.v !== VERSION_CONTENIDO || typeof c.tipo !== 'string' || typeof c.id !== 'string' || typeof c.orden !== 'number' || typeof c.datos !== 'object') throw new Error('contenido');
        // El id de dentro tiene que dar el id de la fila.
        if ((await idOpaco(claveDe(c))) !== fila.id) throw new Error('id');
        // Registro.
        return { tipo: c.tipo, id: c.id, orden: c.orden, dispositivo: c.dispositivo, datos: c.datos };
      } catch (error) {
        // Los errores con motivo pasan tal cual.
        if (error instanceof ErrorSync) throw error;
        // El resto: ilegible.
        throw new ErrorSync('dato-ilegible');
      }
    },
  };
}
