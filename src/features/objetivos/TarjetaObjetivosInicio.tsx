// =============================================================================
// OBJETIVOS DE AHORRO · BLOQUE DE INICIO
// -----------------------------------------------------------------------------
// En Inicio: tus metas más cercanas (hasta 3, sin las ya conseguidas) con su
// barra de progreso. Tocar el bloque abre la pantalla de objetivos. Si hay un
// hito por celebrar, lo avisa. Sin objetivos, invita a crear el primero.
// =============================================================================

// Navegación.
import { router } from 'expo-router';
// useMemo evita repetir cálculos.
import { useMemo } from 'react';
// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { Icono } from '@/compartido/componentes/Icono';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Fechas.
import { hoyTexto } from '@/compartido/fechas';
// Traducción de los textos.
import { t } from '@/compartido/idioma/traducir';
// Tema visual.
import { crearEstilos, espacio, useTema } from '@/compartido/tema';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Cuentas con el valor de su cartera de inversión.
import { useCuentasValoradas } from '@/datos/useCuentasValoradas';
// Cálculos de los objetivos.
import { hitoPorCelebrar, progresoDeObjetivos } from './calculos';
// Fila de un objetivo.
import { FilaObjetivo } from './FilaObjetivo';

// Cuántos objetivos se ven en Inicio.
const EN_INICIO = 3;

// Abre la pantalla de objetivos.
function abrirObjetivos() {
  // Ruta /objetivos.
  router.push('/objetivos');
}

// Componente del bloque.
export function TarjetaObjetivosInicio() {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos.
  const estilos = useEstilos();
  // Datos del almacén.
  const objetivos = useAlmacen((estado) => estado.objetivos); // Objetivos.
  const cuentas = useCuentasValoradas(); // Cuentas (con el valor de su cartera).
  // Progreso de cada objetivo.
  const progresos = useMemo(() => progresoDeObjetivos(objetivos, cuentas, hoyTexto()), [objetivos, cuentas]);
  // Los que aún no se han conseguido, los primeros.
  const pendientes = progresos.filter((p) => !p.completado).slice(0, EN_INICIO);
  // Hito por celebrar (o null).
  const celebracion = hitoPorCelebrar(progresos);

  // Sin objetivos: invitación.
  if (progresos.length === 0) {
    return (
      <Tarjeta titulo={t('Objetivos de ahorro')} icono="flag-outline">
        <Text style={texto.secundario}>{t('Ponte una meta (un viaje, un colchón…) y la app te dice cuánto apartar cada mes.')}</Text>
        <Boton titulo={t('Crear objetivo')} icono="add" variante="secundario" compacto onPress={() => router.push({ pathname: '/objetivo/[id]', params: { id: 'nuevo' } })} />
      </Tarjeta>
    );
  }

  // Con objetivos: los más cercanos.
  return (
    <Tarjeta
      titulo={t('Objetivos de ahorro')} // Título.
      icono="flag-outline" // Icono.
      derecha={<Icono nombre="chevron-forward" tamano={18} color={colores.textoSecundario} />} // Flecha.
      onPress={abrirObjetivos} // Abre la pantalla.
      etiquetaAccesible={t('Ver tus objetivos de ahorro')} // Texto leído.
    >
      {/* Aviso de hito por celebrar. */}
      {celebracion ? (
        <View style={estilos.aviso}>
          <Icono nombre="sparkles" tamano={16} color={celebracion.objetivo.color} />
          <Text style={[texto.secundario, estilos.flexible, { color: colores.texto }]}>
            {t('¡Has llegado al {0} % de «{1}»!', celebracion.hito, celebracion.objetivo.nombre)}
          </Text>
        </View>
      ) : null}
      {/* Objetivos pendientes (o todos conseguidos). */}
      {pendientes.length > 0 ? (
        pendientes.map((progreso) => <FilaObjetivo key={progreso.objetivo.id} progreso={progreso} corta />)
      ) : (
        <Text style={texto.secundario}>{t('¡Has conseguido todos tus objetivos!')}</Text>
      )}
    </Tarjeta>
  );
}

// Estilos (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos(() => ({
  // Aviso de hito.
  aviso: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  // Ocupa el espacio sobrante.
  flexible: { flex: 1 },
}));
