// =============================================================================
// PANTALLA DE LA PRIMERA SINCRONIZACIÓN
// -----------------------------------------------------------------------------
// Este dispositivo tiene datos que no están en la cuenta. Antes de tocar nada
// ya se ha guardado una copia previa; aquí se ve el resumen (nuevos aquí, ya
// estaban, solo en la nube) y se elige «Unir y subir» o «Usar solo lo de la
// nube».
// =============================================================================

// Componentes básicos de React Native.
import { ActivityIndicator, Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Tema visual.
import { crearEstilos, espacio, useTema } from '@/compartido/tema';
// Confirmaciones.
import { confirmar } from '@/compartido/utilidades';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Guardar la copia en un archivo.
import { BotonCopiaArchivo } from './BotonCopiaArchivo';
// Marco común.
import { MarcoSesion } from './MarcoSesion';
// Estado de la sesión.
import { useSesion } from './sesion';

// Componente PantallaPrimeraVez.
export function PantallaPrimeraVez() {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Lo que sabe la sesión.
  const resumen = useSesion((s) => s.resumen);
  const nubeVacia = useSesion((s) => s.nubeVacia);
  const ocupado = useSesion((s) => s.ocupado);
  const error = useSesion((s) => s.error);

  // Sustituye lo de aquí por lo de la nube, tras confirmar.
  async function usarNube() {
    const aceptado = await confirmar(
      t('Usar solo lo de la nube'), // Título.
      t('Los datos de este dispositivo se sustituirán por los de tu cuenta. Queda guardada una copia previa.'), // Mensaje.
      t('Sustituir'), // Botón.
    );
    if (aceptado) await useSesion.getState().elegirPrimeraVez('nube');
  }

  // Filas del resumen (solo los tipos con algo).
  const nombres = [
    ['cuenta', t('Cuentas')],
    ['movimiento', t('Movimientos')],
    ['transferencia', t('Transferencias')],
    ['recurrente', t('Plan mensual')],
    ['objetivo', t('Objetivos')],
    ['posicion', t('Inversiones')],
    ['categoria', t('Categorías')],
    ['presupuesto', t('Presupuestos')],
    ['ignorada', t('Suscripciones descartadas')],
  ] as const;

  // Dibujamos la pantalla.
  return (
    <MarcoSesion titulo={t('Tus datos de este dispositivo')} explicacion={t('Antes de hacer nada se ha guardado una copia previa en este dispositivo.')}>
      {resumen ? (
        <Tarjeta titulo={nubeVacia ? t('Qué se va a subir') : t('Qué hay en cada sitio')} icono="git-compare-outline">
          {nombres.map(([tipo, nombre]) => {
            // Recuento de este tipo.
            const r = resumen.porTipo[tipo];
            // Sin nada, no se enseña.
            if (r.nuevosAqui + r.yaEstaban + r.soloNube === 0) return null;
            return (
              <View key={tipo} style={estilos.fila}>
                <Text style={texto.normal}>{nombre}</Text>
                <Text style={texto.secundario}>
                  {/* Con la cuenta vacía no hay nada «en los dos» ni «solo en la nube» que contar. */}
                  {nubeVacia ? t('{0} para subir', r.nuevosAqui) : t('{0} solo aquí · {1} en los dos · {2} solo en la nube', r.nuevosAqui, r.yaEstaban, r.soloNube)}
                </Text>
              </View>
            );
          })}
          {resumen.total.conflictos > 0 ? (
            <Text style={[texto.secundario, { color: colores.aviso }]}>{t('Diferencias que podrás revisar después: {0}', resumen.total.conflictos)}</Text>
          ) : null}
        </Tarjeta>
      ) : null}
      {error ? <Text style={[texto.normal, estilos.centrado, { color: colores.gasto }]} accessibilityLiveRegion="polite">{error}</Text> : null}
      {ocupado ? <ActivityIndicator color={colores.primario} accessibilityLabel={t('Sincronizando…')} /> : null}
      {!ocupado && resumen ? (
        <View style={estilos.botones}>
          <Boton titulo={nubeVacia ? t('Subir a mi cuenta') : t('Unir y subir')} icono="cloud-upload-outline" onPress={() => void useSesion.getState().elegirPrimeraVez('unir')} />
          {/* Con la cuenta vacía no hay nada "de la nube" que usar. */}
          {!nubeVacia ? <Boton titulo={t('Usar solo lo de la nube')} variante="secundario" onPress={usarNube} /> : null}
        </View>
      ) : null}
      {!ocupado && !resumen ? <Boton titulo={t('Reintentar')} onPress={() => void useSesion.getState().prepararPrimeraVez()} /> : null}
      <BotonCopiaArchivo />
      <Boton titulo={t('Cancelar y volver a entrar')} variante="texto" compacto onPress={() => void useSesion.getState().volverAEntrar()} deshabilitado={ocupado} />
    </MarcoSesion>
  );
}

// Estilos de la pantalla.
const useEstilos = crearEstilos(() => ({
  // Nombre y recuento.
  fila: { gap: 2 },
  // Texto centrado.
  centrado: { textAlign: 'center' },
  // Botones en columna.
  botones: { gap: espacio.s },
}));
