// =============================================================================
// GUARDAR LA COPIA PREVIA EN UN ARCHIVO
// -----------------------------------------------------------------------------
// Botón que saca una copia a un archivo CIFRADO con una contraseña, con la
// misma ventana y el mismo formato que las copias de seguridad de Ajustes (se
// puede recuperar desde allí). Sin indicar nada, saca la copia hecha antes de la
// primera sincronización; la pantalla de entrada le pide los datos actuales.
// =============================================================================

// useState guarda la ventana y el archivo preparado.
import { useState } from 'react';

// Botón.
import { Boton } from '@/compartido/componentes/Boton';
// Guardar un archivo (compartir o descargar).
import { guardarArchivo } from '@/features/copia-seguridad/archivos';
// Ventana de contraseña.
import { VentanaContrasena } from '@/features/seguridad/VentanaContrasena';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Copia previa.
import { archivoCopiaPrevia } from './copiaPrevia';

// Qué archivo se guarda (null = no hay nada que copiar).
type Preparar = (contrasena: string) => Promise<{ nombre: string; contenido: string } | null>;

// Componente BotonCopiaArchivo.
export function BotonCopiaArchivo({ titulo, preparar = archivoCopiaPrevia }: { titulo?: string; preparar?: Preparar }) {
  // ¿Ventana abierta?
  const [abierta, setAbierta] = useState(false);
  // Archivo cifrado ya preparado.
  const [preparado, setPreparado] = useState<{ nombre: string; contenido: string } | null>(null);

  // Cierra la ventana y olvida el archivo.
  function cerrar() {
    setAbierta(false);
    setPreparado(null);
  }

  // Cifra con la contraseña elegida (devuelve un error o null).
  async function cifrar(contrasena: string): Promise<string | null> {
    try {
      const archivo = await preparar(contrasena);
      if (!archivo) return t('Ya no hay copia previa.');
      setPreparado(archivo);
      return null;
    } catch {
      return t('No se ha podido cifrar la copia. Inténtalo de nuevo.');
    }
  }

  // Guarda el archivo (justo tras el toque, como exige el navegador).
  function guardar() {
    if (!preparado) return;
    void guardarArchivo(preparado.nombre, preparado.contenido).catch(() => undefined);
    cerrar();
  }

  // Botón y ventana.
  return (
    <>
      <Boton titulo={titulo ?? t('Guardar la copia en un archivo')} icono="download-outline" variante="texto" compacto onPress={() => setAbierta(true)} />
      <VentanaContrasena
        visible={abierta}
        titulo={t('Contraseña de la copia')}
        explicacion={t('Elige una contraseña para cifrar la copia (al menos 8 caracteres). Si la olvidas, la copia no se podrá abrir: nadie puede recuperarla.')}
        crear
        textoBoton={t('Cifrar copia')}
        onEnviar={cifrar}
        onCerrar={cerrar}
        pasoFinal={preparado ? { texto: t('La copia ya está cifrada. Pulsa para guardarla en Archivos, iCloud Drive o donde prefieras.'), boton: t('Guardar archivo'), onPulsar: guardar } : null}
      />
    </>
  );
}
