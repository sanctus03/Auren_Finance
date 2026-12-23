// =============================================================================
// TICKETS ADJUNTOS · TARJETA DEL FORMULARIO DE MOVIMIENTO
// -----------------------------------------------------------------------------
// Dentro del formulario de un gasto o ingreso: miniaturas de las fotos del
// ticket o la factura (como mucho 3) y el botón «Añadir foto». Tocar una
// miniatura la abre a pantalla completa; la «x» la quita.
//
// Las fotos nuevas se quedan en memoria hasta que se pulsa «Guardar» en el
// formulario: entonces se cifran y se guardan (ver FormularioMovimiento).
// =============================================================================

// Estado de React.
import { useState } from 'react';
// Componentes básicos de React Native.
import { ActivityIndicator, Image, Pressable, Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { Icono } from '@/compartido/componentes/Icono';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Tema visual.
import { crearEstilos, espacio, radio, useTema } from '@/compartido/tema';
// Identificadores únicos.
import { crearId } from '@/compartido/utilidades';
// Traducción de los textos.
import { t } from '@/compartido/idioma/traducir';
// Límite de fotos y si hay fotos en este dispositivo.
import { MAXIMO_TICKETS, TICKETS_DISPONIBLES } from './almacenTickets';
// Elegir y reducir la foto.
import { elegirFoto, reducirFoto } from './imagen';
// Foto descifrada para la miniatura.
import { useFotoTicket } from './useFotoTicket';
// Visor a pantalla completa.
import { VisorTicket } from './VisorTicket';

// Una foto en el formulario: su id y, si es nueva (aún sin guardar), sus bytes.
export interface FotoFormulario {
  id: string; // Identificador de la foto.
  bytes?: Uint8Array; // Bytes JPEG si es nueva; sin bytes, es una foto ya guardada (cifrada).
}

// Propiedades de la tarjeta.
interface Props {
  fotos: FotoFormulario[]; // Fotos actuales.
  onCambiar: (fotos: FotoFormulario[]) => void; // Al añadir o quitar una.
}

// Componente de la tarjeta (no aparece donde no se pueden guardar fotos cifradas).
export function TarjetaTickets({ fotos, onCambiar }: Props) {
  // Textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos.
  const estilos = useEstilos();
  // ¿Se está preparando una foto?
  const [preparando, setPreparando] = useState(false);
  // Error al preparar una foto (o null).
  const [error, setError] = useState<string | null>(null);
  // Foto abierta en el visor (o null).
  const [abierta, setAbierta] = useState<FotoFormulario | null>(null);

  // Sin cifrado (app nativa), no se ofrece.
  if (!TICKETS_DISPONIBLES) return null;

  // Elige una foto, la reduce y la añade a la lista.
  async function anadir() {
    // Sin errores anteriores.
    setError(null);
    // Intentamos todo el proceso.
    try {
      // Selector del sistema.
      const archivo = await elegirFoto();
      // Si no eligió nada, terminamos.
      if (!archivo) return;
      // Avisamos de que se está preparando.
      setPreparando(true);
      // Foto reducida y sin datos ocultos.
      const bytes = await reducirFoto(archivo);
      // La añadimos con un id nuevo.
      onCambiar([...fotos, { id: crearId(), bytes }]);
    } catch (e) {
      // Mostramos el error.
      setError(e instanceof Error ? e.message : t('No se ha podido preparar la foto.'));
    } finally {
      // Ya no se está preparando.
      setPreparando(false);
    }
  }

  // Dibujamos la tarjeta.
  return (
    <Tarjeta titulo={t('Ticket o factura')} icono="receipt-outline">
      {/* Explicación corta. */}
      <Text style={texto.secundario}>{t('Guarda una foto del ticket o la factura (hasta 3). Se guarda cifrada y llega a tus otros dispositivos.')}</Text>
      {/* Miniaturas (si hay). */}
      {fotos.length > 0 ? (
        <View style={estilos.fila}>
          {fotos.map((foto, indice) => (
            <Miniatura
              key={foto.id} // Clave.
              foto={foto} // Foto.
              numero={indice + 1} // Número (para los lectores de pantalla).
              onAbrir={() => setAbierta(foto)} // Abrir en grande.
              onQuitar={() => onCambiar(fotos.filter((f) => f.id !== foto.id))} // Quitar.
            />
          ))}
        </View>
      ) : null}
      {/* Preparando la foto. */}
      {preparando ? (
        <View style={estilos.preparando}>
          <ActivityIndicator color={colores.primario} />
          <Text style={texto.secundario}>{t('Preparando la foto…')}</Text>
        </View>
      ) : null}
      {/* Error. */}
      {error ? <Text style={[texto.secundario, { color: colores.gasto }]}>{error}</Text> : null}
      {/* Botón de añadir (hasta el máximo). */}
      {fotos.length < MAXIMO_TICKETS ? (
        <Boton titulo={t('Añadir foto')} icono="camera-outline" variante="secundario" deshabilitado={preparando} onPress={anadir} />
      ) : null}
      {/* Visor a pantalla completa. */}
      <VisorTicket foto={abierta} onCerrar={() => setAbierta(null)} />
    </Tarjeta>
  );
}

// Miniatura de una foto con su botón de quitar.
function Miniatura({ foto, numero, onAbrir, onQuitar }: { foto: FotoFormulario; numero: number; onAbrir: () => void; onQuitar: () => void }) {
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos.
  const estilos = useEstilos();
  // Foto descifrada (o la nueva).
  const { uri, error } = useFotoTicket(foto.id, foto.bytes);
  // Dibujamos.
  return (
    <View>
      {/* Miniatura que abre la foto en grande. */}
      <Pressable onPress={onAbrir} accessibilityRole="imagebutton" accessibilityLabel={t('Ver la foto {0}', numero)} style={estilos.miniatura}>
        {uri ? (
          // Foto recortada al cuadrado.
          <Image source={{ uri }} style={estilos.imagen} resizeMode="cover" />
        ) : (
          // Cargando o error.
          <Icono nombre={error ? 'alert-circle-outline' : 'image-outline'} color={colores.textoSecundario} />
        )}
      </Pressable>
      {/* Botón de quitar en la esquina. */}
      <Pressable onPress={onQuitar} accessibilityRole="button" accessibilityLabel={t('Quitar la foto {0}', numero)} hitSlop={8} style={estilos.quitar}>
        <Icono nombre="close" tamano={14} color={colores.blanco} />
      </Pressable>
    </View>
  );
}

// Estilos (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Fila de miniaturas.
  fila: { flexDirection: 'row', gap: espacio.m, flexWrap: 'wrap' },
  // Miniatura: un hueco redondeado.
  miniatura: {
    backgroundColor: c.relleno, // Relleno gris suave.
    width: 76, // Ancho.
    height: 76, // Alto.
    borderRadius: radio.m, // Esquinas redondeadas.
    overflow: 'hidden', // La foto no se sale de las esquinas.
    alignItems: 'center', // Icono centrado.
    justifyContent: 'center', // Icono centrado.
  },
  // Foto de la miniatura.
  imagen: { width: '100%', height: '100%' },
  // Botón de quitar: círculo rojo en la esquina de arriba a la derecha.
  quitar: {
    position: 'absolute', // Encima de la miniatura.
    top: -6, // Un poco por fuera.
    right: -6, // Un poco por fuera.
    width: 22, // Ancho.
    height: 22, // Alto.
    borderRadius: radio.total, // Redondo.
    backgroundColor: c.gasto, // Rojo.
    alignItems: 'center', // Centrado.
    justifyContent: 'center', // Centrado.
  },
  // Fila de "preparando".
  preparando: { flexDirection: 'row', gap: espacio.s, alignItems: 'center' },
}));
