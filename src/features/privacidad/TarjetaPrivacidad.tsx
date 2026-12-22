// =============================================================================
// MODO PRIVADO · TARJETA DE AJUSTES
// -----------------------------------------------------------------------------
// En Ajustes → Seguridad y privacidad: un interruptor para ocultar las cifras
// ahora mismo (el mismo que el ojo, y se recuerda) y otro para que se oculten
// solas cada vez que se sale de la app o se bloquea.
// =============================================================================

// Componentes compartidos.
import { Interruptor } from '@/compartido/componentes/Interruptor';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Traducción de los textos.
import { t } from '@/compartido/idioma/traducir';
// Almacén de datos.
import { useAlmacen } from '@/datos/almacen';

// Componente de la tarjeta.
export function TarjetaPrivacidad() {
  // ¿Está encendido ahora?
  const modoPrivado = useAlmacen((estado) => estado.modoPrivado);
  // ¿Se enciende solo al volver a la app?
  const privadoAlAbrir = useAlmacen((estado) => estado.privadoAlAbrir);
  // Acciones.
  const cambiarModoPrivado = useAlmacen((estado) => estado.cambiarModoPrivado);
  const cambiarPrivadoAlAbrir = useAlmacen((estado) => estado.cambiarPrivadoAlAbrir);
  // Dibujamos la tarjeta.
  return (
    <Tarjeta titulo={t('Modo privado')} icono="eye-off-outline">
      {/* Ocultar ahora. */}
      <Interruptor
        titulo={t('Ocultar las cifras')}
        descripcion={t('Todas las cantidades se ven como «••••». Es lo mismo que el ojo de arriba, que está en todas las pantallas. La app recuerda cómo lo dejas.')}
        valor={modoPrivado}
        onCambiar={cambiarModoPrivado}
      />
      {/* Ocultar al abrir. */}
      <Interruptor
        titulo={t('Ocultar las cifras al abrir la app')}
        descripcion={t('Cada vez que salgas de la app y vuelvas, las cifras empezarán ocultas. Si está apagado, siguen como las dejaste.')}
        valor={privadoAlAbrir}
        onCambiar={cambiarPrivadoAlAbrir}
      />
    </Tarjeta>
  );
}
