// =============================================================================
// PANTALLA DE ENTRADA
// -----------------------------------------------------------------------------
// Sin iniciar sesión no se ve ni se cambia nada. Desde aquí se puede entrar,
// crear la cuenta (hace falta una invitación: con el enlace sale ya puesta y,
// sin él, se escribe el código) o pedir el correo para recuperar la contraseña.
// Si el dispositivo ya tenía datos de antes (nunca vinculado a una cuenta), lo
// explica y deja guardar una copia: nadie se queda sin sus datos, tenga o no
// invitación. En la copia de prueba avisa de usar solo datos inventados y ofrece
// meterlos en este dispositivo.
// =============================================================================

// useState guarda lo escrito.
import { useState } from 'react';
// Componentes básicos de React Native.
import { ActivityIndicator, Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { CampoTexto } from '@/compartido/componentes/CampoTexto';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Tema visual.
import { crearEstilos, espacio, useTema } from '@/compartido/tema';
// Confirmaciones.
import { confirmar } from '@/compartido/utilidades';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// ¿Es la copia de prueba?
import { ES_PRUEBA } from '@/compartido/entorno';
// Copia cifrada de los datos actuales (la misma que la de Ajustes).
import { nombreArchivoCopia } from '@/features/copia-seguridad/copia';
import { crearCopiaCifradaCompleta } from '@/features/copia-seguridad/copiaCompleta';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// ¿Hay algo apuntado aquí?
import { hayDatosLocales } from './campos';
// Guardar una copia en un archivo.
import { BotonCopiaArchivo } from './BotonCopiaArchivo';
// Marco común.
import { MarcoSesion } from './MarcoSesion';
// Estado de la sesión.
import { useSesion } from './sesion';

// Qué formulario se ve.
type Modo = 'entrar' | 'crear' | 'olvidada';

// Copia cifrada de todo lo que hay ahora en el dispositivo (datos y fotos).
async function copiaDeAhora(contrasena: string): Promise<{ nombre: string; contenido: string }> {
  // Momento de la copia.
  const ahora = new Date();
  // Nombre y contenido.
  return { nombre: nombreArchivoCopia(ahora), contenido: await crearCopiaCifradaCompleta(ahora, contrasena) };
}

// Componente PantallaEntrada.
export function PantallaEntrada() {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Aviso y error que vienen del arranque (por ejemplo, «Correo confirmado»).
  const aviso = useSesion((s) => s.aviso);
  const errorSesion = useSesion((s) => s.error);
  // ¿Este dispositivo ya se ha sincronizado con alguna cuenta?
  const vinculado = useSesion((s) => s.vinculado);
  // Invitación que venía en el enlace (si la hay).
  const invitacion = useSesion((s) => s.invitacion);
  // Formulario a la vista (con invitación, directamente el de crear la cuenta).
  const [modo, setModo] = useState<Modo>(invitacion ? 'crear' : 'entrar');
  // Última invitación vista, para notar la que llegue con la pantalla ya abierta.
  const [vista, setVista] = useState(invitacion);
  if (invitacion !== vista) {
    setVista(invitacion);
    if (invitacion) setModo('crear');
  }
  // Código de invitación escrito a mano.
  const [codigo, setCodigo] = useState('');
  // Lo escrito.
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [repetida, setRepetida] = useState('');
  // Mensajes del formulario.
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);
  // Trabajando (derivar las llaves tarda un momento).
  const [ocupado, setOcupado] = useState(false);
  // ¿Hay datos guardados aquí de antes, sin cuenta?
  const conDatos = useAlmacen((s) => hayDatosLocales(s)) && !vinculado;

  // Cambia de formulario y limpia los mensajes.
  function cambiar(nuevo: Modo) {
    // Formulario nuevo.
    setModo(nuevo);
    // Sin mensajes ni contraseñas.
    setError(null);
    setHecho(null);
    setContrasena('');
    setRepetida('');
  }

  // ¿Falta algo por escribir?
  const falta = !correo.trim() || (modo !== 'olvidada' && !contrasena) || (modo === 'crear' && !invitacion && !codigo.trim());

  // Envía el formulario.
  async function enviar() {
    // Ya se está enviando o falta algo.
    if (ocupado || falta) return;
    // Las dos contraseñas deben coincidir.
    if (modo === 'crear' && contrasena !== repetida) return setError(t('Las contraseñas no coinciden.'));
    // Empezamos.
    setOcupado(true);
    setError(null);
    setHecho(null);
    // Acciones de la sesión.
    const sesion = useSesion.getState();
    // La que toque (devuelven un error o null).
    const problema =
      modo === 'entrar'
        ? await sesion.entrar(correo, contrasena)
        : modo === 'crear'
          ? await sesion.crearCuenta(correo, contrasena, invitacion ?? codigo)
          : await sesion.pedirRecuperacion(correo);
    // Terminado.
    setOcupado(false);
    // Error.
    if (problema) return setError(problema);
    // Recuperación pedida.
    if (modo === 'olvidada') setHecho(t('Si hay una cuenta con ese correo, te hemos enviado un enlace para poner una contraseña nueva.'));
  }

  // Mete datos inventados en este dispositivo.
  async function datosInventados() {
    // Si ya hay datos, se pregunta antes de sustituirlos.
    if (hayDatosLocales(useAlmacen.getState())) {
      // Confirmación.
      const aceptado = await confirmar(t('Cargar datos de ejemplo'), t('Se sustituirán los datos que hay en este dispositivo.'), t('Cargar'));
      // Si no, nada.
      if (!aceptado) return;
    }
    // Cargamos el ejemplo.
    useAlmacen.getState().cargarDatosEjemplo();
    // Aviso.
    setHecho(t('Datos inventados listos. Al entrar podrás subirlos a tu cuenta.'));
  }

  // Texto del botón principal.
  const titulos: Record<Modo, string> = { entrar: t('Entrar'), crear: t('Crear cuenta'), olvidada: t('Enviar enlace') };

  // Dibujamos la pantalla.
  return (
    <MarcoSesion
      titulo={modo === 'crear' ? t('Crear cuenta') : modo === 'olvidada' ? t('Recuperar la contraseña') : t('Entrar')}
      explicacion={conDatos ? t('Tus datos siguen guardados en este dispositivo. Entra o crea tu cuenta para verlos y tenerlos en todos tus dispositivos.') : undefined}
    >
      {/* Aviso de la copia de prueba. */}
      {ES_PRUEBA ? <Text style={[texto.secundario, estilos.centrado]}>{t('Versión de prueba: usa solo datos inventados.')}</Text> : null}
      {/* Avisos del arranque. */}
      {aviso ? <Text style={[texto.normal, estilos.centrado, { color: colores.ingreso }]}>{aviso}</Text> : null}
      {errorSesion ? <Text style={[texto.normal, estilos.centrado, { color: colores.gasto }]}>{errorSesion}</Text> : null}
      {/* Venimos de un enlace de invitación. */}
      {modo === 'crear' && invitacion ? <Text style={[texto.normal, estilos.centrado, { color: colores.ingreso }]}>{t('Tienes una invitación. Crea tu cuenta para empezar.')}</Text> : null}
      {/* Formulario. */}
      <Tarjeta>
        <CampoTexto
          etiqueta={t('Correo')} // Nombre del campo.
          valor={correo} // Lo escrito.
          onCambiar={setCorreo} // Al escribir.
          teclado="email-address" // Teclado con la arroba.
          autocompletar="username" // El gestor de contraseñas lo reconoce como usuario.
          sinCorreccion // Sin mayúsculas ni correcciones.
          onEnviar={enviar} // «Intro».
        />
        {modo !== 'olvidada' ? (
          <CampoTexto
            key={modo} // Campo distinto al crear (así el gestor propone una contraseña nueva).
            etiqueta={t('Contraseña')}
            valor={contrasena}
            onCambiar={setContrasena}
            secreto
            autocompletar={modo === 'crear' ? 'new-password' : 'current-password'} // Guardada o nueva.
            sinCorreccion
            onEnviar={enviar}
            ayuda={modo === 'crear' ? t('Con ella se cifran tus datos. Guárdala en tu gestor de contraseñas.') : undefined}
          />
        ) : null}
        {modo === 'crear' ? (
          <CampoTexto etiqueta={t('Repite la contraseña')} valor={repetida} onCambiar={setRepetida} secreto autocompletar="new-password" sinCorreccion onEnviar={enviar} />
        ) : null}
        {/* Sin enlace, el código se escribe o se pega. */}
        {modo === 'crear' && !invitacion ? (
          <CampoTexto
            etiqueta={t('Código de invitación')} // Nombre del campo.
            valor={codigo} // Lo escrito.
            onCambiar={setCodigo} // Al escribir.
            sinCorreccion // Sin mayúsculas ni correcciones.
            onEnviar={enviar} // «Intro».
            ayuda={t('Te la da quien te invita. También vale pegar el enlace entero.')} // De dónde sale.
          />
        ) : null}
        {/* Mensajes. */}
        {error ? <Text style={[texto.secundario, { color: colores.gasto }]} accessibilityLiveRegion="polite">{error}</Text> : null}
        {hecho ? <Text style={[texto.secundario, { color: colores.ingreso }]} accessibilityLiveRegion="polite">{hecho}</Text> : null}
        {/* Botón principal o indicador. */}
        {ocupado ? (
          <ActivityIndicator color={colores.primario} style={estilos.espera} />
        ) : (
          <Boton titulo={titulos[modo]} onPress={enviar} deshabilitado={falta} />
        )}
      </Tarjeta>
      {/* Cambios de formulario. */}
      <View style={estilos.enlaces}>
        {modo === 'entrar' ? (
          <>
            <Boton titulo={t('Crear una cuenta')} variante="secundario" onPress={() => cambiar('crear')} />
            <Boton titulo={t('He olvidado la contraseña')} variante="texto" compacto onPress={() => cambiar('olvidada')} />
          </>
        ) : (
          <Boton titulo={t('Volver a entrar')} variante="texto" compacto onPress={() => cambiar('entrar')} />
        )}
        {/* Sus datos, en un archivo, aunque aún no tenga cuenta. */}
        {conDatos ? <BotonCopiaArchivo titulo={t('Guardar una copia de mis datos')} preparar={copiaDeAhora} /> : null}
        {/* Solo en la prueba y en un dispositivo sin sincronizar (para no pisar datos de una cuenta). */}
        {ES_PRUEBA && !vinculado ? <Boton titulo={t('Meter datos inventados en este dispositivo')} icono="flask-outline" variante="texto" compacto onPress={datosInventados} /> : null}
      </View>
    </MarcoSesion>
  );
}

// Estilos de la pantalla.
const useEstilos = crearEstilos(() => ({
  // Texto centrado.
  centrado: { textAlign: 'center' },
  // Columna de enlaces.
  enlaces: { gap: espacio.s },
  // Hueco del indicador (del alto de un botón).
  espera: { minHeight: 50 },
}));
