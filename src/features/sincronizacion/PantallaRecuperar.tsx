// =============================================================================
// PANTALLA DE RECUPERACIÓN
// -----------------------------------------------------------------------------
// Se llega desde el enlace del correo «he olvidado la contraseña» (o si la
// contraseña ya no abre la llave de los datos). Pide el código de recuperación
// y una contraseña nueva: el código abre la llave y la contraseña la vuelve a
// cerrar. Sin el código los datos de la nube no se pueden leer.
// =============================================================================

// useState guarda lo escrito.
import { useState } from 'react';
// Componentes básicos de React Native.
import { ActivityIndicator, Text } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { CampoTexto } from '@/compartido/componentes/CampoTexto';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Tema visual.
import { useTema } from '@/compartido/tema';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Marco común.
import { MarcoSesion } from './MarcoSesion';
// El correo sin la marca de la prueba.
import { correoVisible } from './correo';
// Estado de la sesión.
import { useSesion } from './sesion';

// Componente PantallaRecuperar.
export function PantallaRecuperar() {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Correo de la cuenta.
  const correo = useSesion((s) => s.correo);
  // Lo escrito.
  const [codigo, setCodigo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [repetida, setRepetida] = useState('');
  // Error y trabajo en curso.
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  // Envía el código y la contraseña nueva.
  async function enviar() {
    // Falta algo o ya se está enviando.
    if (ocupado || !codigo || !contrasena) return;
    // Deben coincidir.
    if (contrasena !== repetida) return setError(t('Las contraseñas no coinciden.'));
    // Empezamos.
    setOcupado(true);
    setError(null);
    // Recuperamos (devuelve un error o null).
    const problema = await useSesion.getState().recuperar(codigo, contrasena);
    // Terminado.
    setOcupado(false);
    // Error.
    if (problema) setError(problema);
  }

  // Dibujamos la pantalla.
  return (
    <MarcoSesion titulo={t('Contraseña nueva')} explicacion={correo ? correoVisible(correo) : undefined}>
      <Tarjeta>
        <CampoTexto etiqueta={t('Código de recuperación')} valor={codigo} onCambiar={setCodigo} sinCorreccion autocompletar="off" />
        <CampoTexto etiqueta={t('Contraseña nueva')} valor={contrasena} onCambiar={setContrasena} secreto autocompletar="new-password" sinCorreccion />
        <CampoTexto etiqueta={t('Repite la contraseña')} valor={repetida} onCambiar={setRepetida} secreto autocompletar="new-password" sinCorreccion onEnviar={enviar} />
        {error ? <Text style={[texto.secundario, { color: colores.gasto }]} accessibilityLiveRegion="polite">{error}</Text> : null}
        {ocupado ? <ActivityIndicator color={colores.primario} /> : <Boton titulo={t('Guardar contraseña')} onPress={enviar} deshabilitado={!codigo || !contrasena} />}
      </Tarjeta>
      <Boton titulo={t('Volver a entrar')} variante="texto" compacto onPress={() => void useSesion.getState().volverAEntrar()} />
    </MarcoSesion>
  );
}
