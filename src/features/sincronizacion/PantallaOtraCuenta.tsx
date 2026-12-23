// =============================================================================
// PANTALLA «OTRA CUENTA»
// -----------------------------------------------------------------------------
// Este dispositivo guarda los datos de una cuenta y se ha entrado con otra.
// Mezclarlos sería un error, así que se explica y se ofrece volver (sin tocar
// nada) o borrar los datos de este dispositivo y seguir con la cuenta nueva.
// =============================================================================

// Componentes básicos de React Native.
import { Text } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Tema visual.
import { useTema } from '@/compartido/tema';
// Confirmaciones.
import { confirmar } from '@/compartido/utilidades';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Marco común.
import { MarcoSesion } from './MarcoSesion';
// El correo sin la marca de la prueba.
import { correoVisible } from './correo';
// Estado de la sesión.
import { useSesion } from './sesion';

// Componente PantallaOtraCuenta.
export function PantallaOtraCuenta() {
  // Textos del modo actual.
  const { texto } = useTema();
  // Correo con el que se ha entrado.
  const correo = useSesion((s) => s.correo);

  // Borra los datos de este dispositivo tras confirmar.
  async function borrar() {
    // Confirmación: se pierde lo que no estuviera subido.
    const aceptado = await confirmar(
      t('Borrar los datos de este dispositivo'), // Título.
      t('Se borrarán los datos de la otra cuenta que hay aquí. Lo que no se llegara a subir se perderá para siempre.'), // Mensaje.
      t('Borrar'), // Botón.
    );
    // Si acepta, seguimos.
    if (aceptado) await useSesion.getState().borrarDatosYContinuar();
  }

  // Dibujamos la pantalla.
  return (
    <MarcoSesion titulo={t('Este dispositivo es de otra cuenta')}>
      <Tarjeta>
        <Text style={texto.normal}>
          {t('Has entrado con {0}, pero los datos guardados aquí son de otra cuenta. No se van a mezclar ni a subir.', correoVisible(correo ?? ''))}
        </Text>
        <Boton titulo={t('Volver y entrar con la otra cuenta')} onPress={() => void useSesion.getState().volverAEntrar()} />
        <Boton titulo={t('Borrar los datos de este dispositivo')} variante="peligro" onPress={borrar} />
      </Tarjeta>
    </MarcoSesion>
  );
}
