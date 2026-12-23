// =============================================================================
// PANTALLA «OTRA PESTAÑA»
// -----------------------------------------------------------------------------
// La app ya está abierta en otra pestaña o ventana de este navegador. Solo una
// puede escribir a la vez; con «Usar aquí» esta toma el relevo y la otra se para.
// =============================================================================

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Marco común.
import { MarcoSesion } from './MarcoSesion';
// Robar el cerrojo.
import { usarAqui } from './pestanaUnica';

// Componente PantallaOtraPestana.
export function PantallaOtraPestana() {
  // Explicación y botón.
  return (
    <MarcoSesion titulo={t('La app está abierta en otra pestaña')} explicacion={t('Para no pisar tus datos, solo puede estar abierta en una a la vez.')}>
      <Boton titulo={t('Usar aquí')} onPress={usarAqui} />
    </MarcoSesion>
  );
}
