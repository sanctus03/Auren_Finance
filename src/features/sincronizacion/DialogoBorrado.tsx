// =============================================================================
// DIÁLOGO DE BORRADO MASIVO
// -----------------------------------------------------------------------------
// Si de golpe se van a borrar muchas cosas, no se sube nada sin preguntar:
// borrar en todos los dispositivos o recuperarlas desde la nube. Si se cierra
// sin elegir, los botones siguen en Ajustes → Sincronización.
// =============================================================================

// useState recuerda si se ha cerrado sin elegir.
import { useState } from 'react';
// Texto.
import { Text } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { HojaInferior } from '@/compartido/componentes/HojaInferior';
// Tema visual.
import { useTema } from '@/compartido/tema';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Acciones del controlador.
import { confirmarBorrado, recuperarDeLaNube } from './controlador';
// Estado de la sincronización.
import { useSync } from './estadoSync';
// Recuento por tipo en palabras.
import { resumenBorrado } from './textos';

// Componente DialogoBorrado.
export function DialogoBorrado() {
  // Textos del modo actual.
  const { texto } = useTema();
  // Estado de la sincronización.
  const { fase, borrados, borradosPorTipo } = useSync((s) => s.visible);
  // ¿Se ha cerrado sin elegir? (se guarda cuántos eran).
  const [cerrado, setCerrado] = useState<number | null>(null);
  // Al salir de la espera, se olvida (así la próxima vez vuelve a salir).
  if (fase !== 'confirmar-borrado' && cerrado !== null) setCerrado(null);
  // Hoja con las dos opciones.
  return (
    <HojaInferior visible={fase === 'confirmar-borrado' && cerrado !== borrados} titulo={t('¿Borrar en todas partes?')} onCerrar={() => setCerrado(borrados)}>
      <Text style={texto.normal}>{t('Se van a borrar: {0}. Si es lo que quieres, se borrarán también en tus otros dispositivos.', resumenBorrado(borrados, borradosPorTipo))}</Text>
      <Boton titulo={t('Recuperar desde la nube')} onPress={() => void recuperarDeLaNube()} />
      <Boton titulo={t('Borrar en todos los dispositivos')} variante="peligro" onPress={confirmarBorrado} />
    </HojaInferior>
  );
}
