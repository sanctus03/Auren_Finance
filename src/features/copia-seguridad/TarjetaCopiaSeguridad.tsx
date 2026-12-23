// =============================================================================
// TARJETA "COPIA DE SEGURIDAD" (EN CONFIGURACIÓN)
// -----------------------------------------------------------------------------
// Además de la sincronización, puedes tener copias tuyas. Esta tarjeta permite:
//   - Guardar una copia CIFRADA: pide una contraseña, cifra todos tus datos con
//     ella y abre el menú "Compartir" para guardarla en Archivos, iCloud
//     Drive... Sin la contraseña, el archivo no deja ver nada. La contraseña
//     se recuerda (cifrada en el dispositivo) y la próxima vez sale ya puesta.
//   - Recuperar una copia: elige un archivo de copia (si está cifrada, pide su
//     contraseña) y sustituye los datos actuales por los de la copia (pidiendo
//     confirmación antes).
//   - Copia automática en Dropbox (sección aparte, ver features/copia-nube).
// =============================================================================

// useState guarda el mensaje que se muestra tras guardar o recuperar.
import { useState } from 'react';
// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { Icono } from '@/compartido/componentes/Icono';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Fecha corta para mostrar la fecha de la copia.
import { fechaCorta } from '@/compartido/fechas';
// Tema visual.
import { crearEstilos, espacio, useTema } from '@/compartido/tema';
// Pedir confirmación.
import { confirmar } from '@/compartido/utilidades';
// Guardar y abrir archivos (Expo elige la versión web o la nativa automáticamente).
import { elegirArchivo, guardarArchivo, PUEDE_RECUPERAR } from './archivos';
// Ventana de contraseña.
import { VentanaContrasena, type PasoFinal } from '@/features/seguridad/VentanaContrasena';
// Crear y leer el contenido de las copias.
import { copiaCifrada, ErrorContrasenaCopia, leerCopia, nombreArchivoCopia, type CopiaLeida } from './copia';
// Copia completa: datos y fotos de los tickets.
import { crearCopiaCifradaCompleta, crearCopiaSinCifrar, restaurarCopiaCompleta } from './copiaCompleta';
// ¿Se puede cifrar en este dispositivo?
import { cifradoDisponible } from '@/features/seguridad/cifrado';
// Contraseña de la última copia, guardada cifrada en el dispositivo.
import { leerContrasenaCopia, recordarContrasenaCopia } from '@/features/seguridad/boveda';
// ¿Hay sincronización aquí?
import { SINCRONIZACION_DISPONIBLE } from '@/features/sincronizacion/disponible';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Sección de la copia automática en Dropbox.
import { SeccionCopiaNube } from '@/features/copia-nube/SeccionCopiaNube';

// Mensaje que se muestra bajo los botones: texto y si es un error o un éxito.
interface Mensaje {
  texto: string; // Texto del mensaje.
  error: boolean; // true = error (rojo); false = todo bien (verde).
}

// Componente de la tarjeta.
export function TarjetaCopiaSeguridad() {
  // Colores y textos del modo actual (claro u oscuro).
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Mensaje actual (null = ninguno).
  const [mensaje, setMensaje] = useState<Mensaje | null>(null);
  // Ventana de contraseña abierta: 'guardar' (cifrar una copia), 'abrir' (descifrar una copia) o null.
  const [ventana, setVentana] = useState<'guardar' | 'abrir' | null>(null);
  // Copia cifrada ya preparada (nombre y contenido), a la espera de pulsar "Guardar archivo".
  const [preparada, setPreparada] = useState<{ nombre: string; contenido: string } | null>(null);
  // Texto del archivo cifrado elegido para recuperar (a la espera de la contraseña).
  const [archivoCifrado, setArchivoCifrado] = useState<string | null>(null);
  // Contraseña de la última copia (para rellenar la ventana al guardar), o null.
  const [ultimaContrasena, setUltimaContrasena] = useState<string | null>(null);

  // Cierra la ventana de contraseña y olvida lo preparado.
  function cerrarVentana() {
    // Sin ventana.
    setVentana(null);
    // Sin copia preparada.
    setPreparada(null);
    // Sin archivo pendiente.
    setArchivoCifrado(null);
    // Olvidamos de la memoria la contraseña recordada (sigue cifrada en el dispositivo).
    setUltimaContrasena(null);
  }

  // Cifra la copia con la contraseña elegida (no la guarda aún: falta pulsar "Guardar archivo").
  async function cifrarCopia(contrasena: string): Promise<string | null> {
    // Intentamos cifrar.
    try {
      // Fecha y hora actuales.
      const ahora = new Date();
      // Texto de la copia cifrada con los datos actuales y las fotos de los tickets.
      const contenido = await crearCopiaCifradaCompleta(ahora, contrasena);
      // La dejamos preparada.
      setPreparada({ nombre: nombreArchivoCopia(ahora), contenido });
      // La recordamos (cifrada) para la próxima copia; si no se puede, la copia sigue adelante igual.
      recordarContrasenaCopia(contrasena).catch(() => undefined);
      // Sin error.
      return null;
    } catch {
      // Error al cifrar.
      return t('No se ha podido cifrar la copia. Inténtalo de nuevo.');
    }
  }

  // Al pulsar "Guardar copia": si se puede cifrar, pedimos la contraseña (ya puesta si hay una recordada);
  // si no (app nativa), copia sin cifrar.
  async function empezarGuardado() {
    // Con cifrado: buscamos la contraseña de la última copia y abrimos la ventana.
    if (cifradoDisponible()) {
      // Contraseña recordada (null si no hay o no se puede leer).
      setUltimaContrasena(await leerContrasenaCopia().catch(() => null));
      // Abrimos la ventana.
      return setVentana('guardar');
    }
    // Sin cifrado: fecha actual.
    const ahora = new Date();
    // Guardamos la copia sin cifrar directamente.
    guardar({ nombre: nombreArchivoCopia(ahora), contenido: crearCopiaSinCifrar(ahora) });
  }

  // Guarda la copia ya preparada. No esperamos a nada antes de llamar a guardarArchivo, porque el
  // navegador solo deja abrir el menú "Compartir" justo después de tocar el botón.
  function guardar(copia = preparada) {
    // Si no hay, nada.
    if (!copia) return;
    // Cerramos la ventana.
    cerrarVentana();
    // Guardamos el archivo y, al terminar, mostramos un mensaje según el resultado.
    guardarArchivo(copia.nombre, copia.contenido)
      .then((resultado) => {
        // Si el usuario canceló, quitamos cualquier mensaje anterior.
        if (resultado === 'cancelado') return setMensaje(null);
        // Si no, confirmamos que la copia está hecha.
        setMensaje({
          texto:
            resultado === 'descargado'
              ? t('Copia cifrada descargada. Recuerda su contraseña: sin ella no se puede abrir.') // Se descargó.
              : t('Copia cifrada creada. Guárdala en Archivos o iCloud Drive y recuerda su contraseña.'), // Se compartió.
          error: false, // Es un éxito.
        });
      })
      // Si algo falla, mostramos un error.
      .catch(() => setMensaje({ texto: t('No se ha podido crear la copia. Inténtalo de nuevo.'), error: true }));
  }

  // Pide confirmación y sustituye los datos por los de una copia ya leída.
  async function aplicarCopia(copia: CopiaLeida) {
    // Fecha de la copia para mostrarla (solo el día).
    const fecha = copia.fecha ? fechaCorta(copia.fecha.slice(0, 10)) : t('fecha desconocida');
    // Pedimos confirmación, porque se sustituyen los datos actuales.
    const aceptado = await confirmar(
      t('Recuperar copia'), // Título.
      // Mensaje (con cuenta, el cambio llega a todos los dispositivos).
      t('Se sustituirán tus datos actuales por los de la copia del {0} ({1} cuentas y {2} movimientos).', fecha, copia.datos.cuentas.length, copia.datos.movimientos.length) +
        (SINCRONIZACION_DISPONIBLE ? ` ${t('También cambiará en tus otros dispositivos.')}` : ''),
      t('Recuperar'), // Texto del botón.
    );
    // Si no acepta, terminamos.
    if (!aceptado) return;
    // Sustituimos los datos (y guardamos las fotos de sus tickets).
    await restaurarCopiaCompleta(copia);
    // Mensaje de éxito.
    setMensaje({ texto: t('Copia del {0} recuperada.', fecha), error: false });
  }

  // Descifra el archivo elegido con la contraseña escrita. Devuelve un error o null.
  async function abrirCifrada(contrasena: string): Promise<string | null> {
    // Archivo pendiente.
    const archivo = archivoCifrado;
    // Si no hay, nada.
    if (!archivo) return null;
    // Intentamos descifrar.
    try {
      // Leemos la copia con la contraseña.
      const copia = await leerCopia(archivo, contrasena);
      // Cerramos la ventana.
      cerrarVentana();
      // Confirmamos y la aplicamos.
      await aplicarCopia(copia);
      // Sin error.
      return null;
    } catch (error) {
      // Contraseña incorrecta u otro problema: se muestra en la ventana.
      return error instanceof Error ? error.message : t('No se ha podido leer el archivo.');
    }
  }

  // Recupera una copia bajada de Dropbox. Primero prueba con la contraseña recordada (con la que la app
  // cifra las copias automáticas); si no vale (copia de otra contraseña u otro móvil), la pide.
  async function recuperarDeNube(contenido: string): Promise<void> {
    // Quitamos el mensaje anterior.
    setMensaje(null);
    // Contraseña recordada (null si no hay).
    const recordada = await leerContrasenaCopia().catch(() => null);
    // Si la hay, probamos con ella.
    if (recordada) {
      // Intentamos leer la copia.
      try {
        // Copia descifrada.
        const copia = await leerCopia(contenido, recordada);
        // Confirmamos y la aplicamos.
        return aplicarCopia(copia);
      } catch (error) {
        // Si no es un problema de contraseña (archivo dañado...), lo enseñamos.
        if (!(error instanceof ErrorContrasenaCopia)) {
          // Mensaje del error.
          return setMensaje({ texto: error instanceof Error ? error.message : t('No se ha podido leer el archivo.'), error: true });
        }
      }
    }
    // Pedimos la contraseña en la ventana.
    setArchivoCifrado(contenido);
    // Abrimos la ventana.
    setVentana('abrir');
  }

  // Recupera una copia elegida por el usuario.
  async function recuperar() {
    // Quitamos el mensaje anterior.
    setMensaje(null);
    // Intentamos todo el proceso; cualquier error se muestra en la tarjeta.
    try {
      // Mostramos el selector de archivos y leemos el texto del archivo elegido.
      const contenido = await elegirArchivo();
      // Si no eligió nada, terminamos.
      if (contenido === null) return;
      // Si está cifrada, pedimos la contraseña en la ventana.
      if (copiaCifrada(contenido)) {
        // Guardamos el archivo pendiente.
        setArchivoCifrado(contenido);
        // Abrimos la ventana.
        return setVentana('abrir');
      }
      // Copia antigua sin cifrar: la leemos (lanza un error si no es válida) y la aplicamos.
      await aplicarCopia(await leerCopia(contenido));
    } catch (error) {
      // Si es una copia cifrada que necesita contraseña, abrimos la ventana.
      if (error instanceof ErrorContrasenaCopia) return setVentana('abrir');
      // Mostramos el mensaje del error (o uno genérico).
      setMensaje({ texto: error instanceof Error ? error.message : t('No se ha podido leer el archivo.'), error: true });
    }
  }

  // Dibujamos la tarjeta.
  return (
    <Tarjeta titulo={t('Copia de seguridad')} icono="cloud-upload-outline">
      {/* Explicación. */}
      <Text style={texto.secundario}>
        {t('Guarda una copia cifrada de vez en cuando: sirve aunque pierdas el acceso a tu cuenta.')}</Text>
      {/* Botón para guardar la copia (primero pide la contraseña). */}
      <Boton titulo={cifradoDisponible() ? t('Guardar copia cifrada') : t('Guardar copia de seguridad')} icono="download-outline" onPress={empezarGuardado} />
      {/* Botón para recuperar una copia (solo donde se puede elegir un archivo). */}
      {PUEDE_RECUPERAR ? (
        <Boton titulo={t('Recuperar una copia')} icono="refresh-outline" variante="secundario" onPress={recuperar} />
      ) : null}
      {/* Mensaje tras guardar o recuperar. */}
      {mensaje ? (
        // Fila con icono y texto.
        <View style={estilos.mensaje}>
          {/* Icono: aviso en rojo o marca en verde. */}
          <Icono
            nombre={mensaje.error ? 'alert-circle-outline' : 'checkmark-circle-outline'}
            color={mensaje.error ? colores.gasto : colores.ingreso}
            tamano={18}
          />
          {/* Texto del mensaje con el mismo color. */}
          <Text style={[texto.normal, estilos.flexible, { color: mensaje.error ? colores.gasto : colores.ingreso }]}>
            {mensaje.texto}
          </Text>
        </View>
      ) : null}
      {/* Copia automática en Dropbox (solo en la web app). */}
      <SeccionCopiaNube recuperarTexto={recuperarDeNube} />
      {/* Ventana de la contraseña (para cifrar o para abrir una copia). */}
      <VentanaContrasena
        visible={ventana !== null}
        titulo={ventana === 'abrir' ? t('Copia cifrada') : t('Contraseña de la copia')}
        explicacion={
          ventana === 'abrir'
            ? t('Escribe la contraseña con la que se guardó esta copia.')
            : t('Elige una contraseña para cifrar la copia (al menos 8 caracteres). Si la olvidas, la copia no se podrá abrir: nadie puede recuperarla.')
        }
        crear={ventana === 'guardar'}
        inicial={ventana === 'guardar' ? ultimaContrasena : null}
        textoBoton={ventana === 'abrir' ? t('Abrir') : t('Cifrar copia')}
        onEnviar={ventana === 'abrir' ? abrirCifrada : cifrarCopia}
        onCerrar={cerrarVentana}
        pasoFinal={preparada ? ({ texto: t('La copia ya está cifrada. Pulsa para guardarla en Archivos, iCloud Drive o donde prefieras.'), boton: t('Guardar archivo'), onPulsar: () => guardar() } satisfies PasoFinal) : null}
      />
    </Tarjeta>
  );
}

// Estilos de la tarjeta (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Fila del mensaje.
  mensaje: { flexDirection: 'row', gap: espacio.s, alignItems: 'flex-start' },
  // Elemento que ocupa el espacio sobrante.
  flexible: { flex: 1 },
}));
