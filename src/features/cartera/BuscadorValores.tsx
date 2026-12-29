// =============================================================================
// CARTERA DE INVERSIÓN · BUSCADOR DE VALORES
// -----------------------------------------------------------------------------
// Caja para buscar un fondo, ETF, acción o cripto por nombre, ISIN o símbolo.
// Solo pregunta al pulsar «Buscar» o Intro (no con cada tecla). Se usa en el
// formulario de una inversión y al importar el informe.
// =============================================================================

// Estado y referencia de React.
import { useRef, useState } from 'react';
// Componentes básicos de React Native.
import { ActivityIndicator, Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { CampoTexto } from '@/compartido/componentes/CampoTexto'; // Caja de texto.
import { FilaLista } from '@/compartido/componentes/Listas'; // Fila de cada resultado.
// Tema visual.
import { crearEstilos, espacio, useTema } from '@/compartido/tema';
// Traducción de los textos al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Búsqueda en el servidor.
import { buscarValores, ErrorPrecios, type ResultadoBusqueda } from './precios/api';
// Nombre e icono de cada tipo.
import { infoTipoPosicion } from './tipos';

// Propiedades del buscador.
interface Props {
  inicial?: string; // Texto con el que empieza la caja.
  onElegir: (resultado: ResultadoBusqueda) => void; // Al tocar un resultado.
}

// En qué está la búsqueda.
type Estado =
  | { fase: 'reposo' } // Sin buscar todavía.
  | { fase: 'buscando' } // Preguntando.
  | { fase: 'resultados'; lista: ResultadoBusqueda[] } // Respuesta.
  | { fase: 'error'; mensaje: string }; // No se ha podido.

// Componente BuscadorValores.
export function BuscadorValores({ inicial = '', onElegir }: Props) {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos.
  const estilos = useEstilos();
  // Lo escrito.
  const [buscado, setBuscado] = useState(inicial);
  // Situación de la búsqueda.
  const [estado, setEstado] = useState<Estado>({ fase: 'reposo' });
  // Número de la última búsqueda (una respuesta atrasada no pisa a la nueva).
  const turno = useRef(0);

  // Pregunta al servidor.
  async function buscar() {
    if (buscado.trim().length < 2) return setEstado({ fase: 'error', mensaje: t('Escribe al menos 2 letras.') }); // Demasiado corto.
    const mio = ++turno.current; // Turno de esta búsqueda.
    setEstado({ fase: 'buscando' }); // Indicador de carga.
    try {
      const lista = await buscarValores(buscado); // Resultados revisados.
      if (mio === turno.current) setEstado({ fase: 'resultados', lista }); // Se enseñan.
    } catch (error) { // No se ha podido.
      if (mio !== turno.current) return; // Ya hay otra búsqueda.
      const motivo = error instanceof ErrorPrecios ? error.motivo : 'servidor'; // Por qué ha fallado.
      // Frase según el motivo; en todos los casos se puede seguir a mano.
      const mensaje =
        motivo === 'sin-conexion' // Sin internet.
          ? t('Sin conexión: no se puede buscar. Puedes rellenar los datos a mano.') // Frase sin conexión.
          : motivo === 'no-disponible' // App sin cuenta.
            ? t('La búsqueda solo está disponible en la web app, con tu cuenta. Puedes rellenar los datos a mano.') // Frase de la app nativa.
            : motivo === 'sesion' // Sesión caducada.
              ? t('Tu sesión ha caducado: vuelve a entrar para buscar. Puedes rellenar los datos a mano.') // Frase de la sesión.
              : t('No se ha podido buscar. Puedes rellenar los datos a mano.'); // Cualquier otro fallo.
      setEstado({ fase: 'error', mensaje }); // Se enseña.
    }
  }

  // Caja, botón y resultados.
  return (
    // Columna del buscador.
    <View style={estilos.columna}>
      {/* Caja de búsqueda (Intro busca). */}
      <CampoTexto etiqueta={t('Busca por nombre, ISIN o símbolo')} valor={buscado} onCambiar={setBuscado} onEnviar={buscar} sinCorreccion seleccionarAlEnfocar placeholder={t('Ej.: MSCI World')} />
      {/* Botón de buscar. */}
      <Boton titulo={t('Buscar')} icono="search" variante="secundario" compacto onPress={buscar} deshabilitado={estado.fase === 'buscando'} />
      {/* Buscando. */}
      {estado.fase === 'buscando' ? <ActivityIndicator color={colores.primario} accessibilityLabel={t('Buscando…')} /> : null}
      {/* Problema. */}
      {estado.fase === 'error' ? <Text style={texto.secundario} accessibilityRole="alert">{estado.mensaje}</Text> : null}
      {/* Sin resultados. */}
      {estado.fase === 'resultados' && estado.lista.length === 0 ? (
        <Text style={texto.secundario}>{t('Sin resultados. Prueba con el ISIN o rellena los datos a mano.')}</Text> // Frase de «nada encontrado».
      ) : null}
      {/* Resultados: al tocar uno se elige y la lista se cierra. */}
      {estado.fase === 'resultados'
        ? estado.lista.map((r) => ( // Una fila por resultado.
            <FilaLista // Fila pulsable.
              key={`${r.isin ?? ''}-${r.simbolo ?? ''}-${r.mercado ?? ''}-${r.nombre}`} // Clave única.
              icono={infoTipoPosicion(r.tipo).icono} // Icono del tipo.
              colorIcono={colores.inversion} // Color de inversión.
              titulo={r.nombre} // Nombre.
              lineasTitulo={2} // Los nombres de fondos son largos.
              subtitulo={[infoTipoPosicion(r.tipo).etiqueta, r.isin ?? r.simbolo, r.mercado].filter(Boolean).join(' · ')} // Tipo, código y mercado.
              lineasSubtitulo={2} // En dos líneas si hace falta.
              onPress={() => { // Al tocar el resultado.
                setEstado({ fase: 'reposo' }); // Se cierran los resultados.
                onElegir(r); // Se avisa.
              }}
            />
          ))
        // Sin resultados a la vista, nada.
        : null}
    </View>
  );
}

// Estilos del buscador.
const useEstilos = crearEstilos(() => ({
  // Elementos en columna con separación.
  columna: { gap: espacio.s },
}));
