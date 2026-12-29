// =============================================================================
// OBJETIVOS DE AHORRO · PANTALLA
// -----------------------------------------------------------------------------
// Todas tus metas de ahorro con su progreso. Arriba:
//   - Una celebración cuando un objetivo llega al 25, 50, 75 o 100 %.
//   - La comparación con tu reparto: lo que piden tus metas cada mes frente a
//     lo que el reparto dedica a ahorrar.
// Cada objetivo se toca para editarlo. Los que se apuntan a mano tienen los
// botones «Añadir» y «Retirar». Dirección: /objetivos.
// =============================================================================

// Navegación.
import { router } from 'expo-router';
// useMemo evita repetir cálculos; useState guarda la hoja abierta.
import { useMemo, useState } from 'react';
// Componentes básicos de React Native.
import { Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { GemaIcono } from '@/compartido/componentes/GemaIcono';
import { HojaInferior } from '@/compartido/componentes/HojaInferior';
import { EstadoVacio } from '@/compartido/componentes/Listas';
import { Pantalla } from '@/compartido/componentes/Pantalla';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Aparición suave.
import { Aparecer } from '@/compartido/efectos/Aparecer';
// Fechas.
import { hoyTexto, mesActual } from '@/compartido/fechas';
// Importes.
import { parsearImporte } from '@/compartido/formato';
// Campo para importes (se tapa en modo privado mientras no se escribe en él).
import { CampoImporte } from '@/features/privacidad/CampoImporte';
// Traducción de los textos.
import { t } from '@/compartido/idioma/traducir';
// Tema visual.
import { crearEstilos, espacio, radio, tinte, useTema } from '@/compartido/tema';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Cuentas con el valor de su cartera de inversión.
import { useCuentasValoradas } from '@/datos/useCuentasValoradas';
// Formato de dinero (oculto en modo privado).
import { useMoneda } from '@/datos/useMoneda';
// Capacidad del mes (lo que el reparto dedica a ahorrar).
import { calcularResumenMes } from '@/features/resumen/capacidad';
// Cálculos de los objetivos.
import { compararConReparto, hitoPorCelebrar, progresoDeObjetivos } from './calculos';
// Fila de un objetivo.
import { FilaObjetivo } from './FilaObjetivo';
// Tipo de objetivo.
import type { Objetivo } from './tipos';

// Abre el formulario de un objetivo ('nuevo' para crear).
function abrirObjetivo(id: string) {
  // Ruta /objetivo/[id].
  router.push({ pathname: '/objetivo/[id]', params: { id } });
}

// Mensaje de cada hito.
function mensajeHito(hito: number, nombre: string): string {
  // Según el hito alcanzado.
  switch (hito) {
    case 25:
      return t('¡Ya llevas una cuarta parte de «{0}»!', nombre); // 25 %.
    case 50:
      return t('¡Vas por la mitad de «{0}»!', nombre); // 50 %.
    case 75:
      return t('¡Ya tienes tres cuartas partes de «{0}»!', nombre); // 75 %.
    default:
      return t('¡Conseguido! Ya tienes todo para «{0}».', nombre); // 100 %.
  }
}

// Componente de la pantalla.
export default function PantallaObjetivos() {
  // Colores y textos del modo actual.
  const { colores, texto, oscuro } = useTema();
  // Estilos.
  const estilos = useEstilos();
  // Formato de dinero.
  const dinero = useMoneda();
  // Datos del almacén.
  const objetivos = useAlmacen((estado) => estado.objetivos); // Objetivos.
  const cuentas = useCuentasValoradas(); // Cuentas (con el valor de su cartera).
  const movimientos = useAlmacen((estado) => estado.movimientos); // Movimientos.
  const recurrentes = useAlmacen((estado) => estado.recurrentes); // Ingresos y gastos fijos.
  const reparto = useAlmacen((estado) => estado.reparto); // Reparto.
  const baseReparto = useAlmacen((estado) => estado.baseReparto); // Base del reparto.
  const celebrarHito = useAlmacen((estado) => estado.celebrarHito); // Apuntar un hito celebrado.
  const apartarEnObjetivo = useAlmacen((estado) => estado.apartarEnObjetivo); // Añadir o retirar.
  // Hoja de añadir o retirar dinero (o null si está cerrada).
  const [hoja, setHoja] = useState<{ objetivo: Objetivo; signo: 1 | -1 } | null>(null);
  // Cantidad escrita en la hoja.
  const [cantidad, setCantidad] = useState('');

  // Progreso de cada objetivo (los conseguidos, al final).
  const progresos = useMemo(() => progresoDeObjetivos(objetivos, cuentas, hoyTexto()), [objetivos, cuentas]);
  // Lo que el reparto dedica a ahorrar este mes.
  const ahorroDelReparto = useMemo(
    () => calcularResumenMes({ movimientos, recurrentes, reparto, baseReparto }, mesActual(), hoyTexto()).objetivoAhorro, // Cálculo.
    [movimientos, recurrentes, reparto, baseReparto], // Dependencias.
  );
  // Comparación con el reparto.
  const comparacion = compararConReparto(progresos, ahorroDelReparto);
  // Hito pendiente de celebrar (o null).
  const celebracion = hitoPorCelebrar(progresos);
  // Nombres de las cuentas.
  const nombresCuenta = new Map(cuentas.map((c) => [c.id, c.nombre]));
  // Cantidad escrita (número).
  const cantidadNumero = parsearImporte(cantidad);

  // Abre la hoja de añadir (1) o retirar (-1).
  function abrirHoja(objetivo: Objetivo, signo: 1 | -1) {
    // Campo vacío.
    setCantidad('');
    // Hoja abierta.
    setHoja({ objetivo, signo });
  }

  // Aplica lo escrito en la hoja.
  function aceptarHoja() {
    // Sin hoja o sin cantidad válida, nada.
    if (!hoja || cantidadNumero === null || cantidadNumero <= 0) return;
    // Sumamos o restamos.
    apartarEnObjetivo(hoja.objetivo.id, hoja.signo * cantidadNumero);
    // Cerramos.
    setHoja(null);
  }

  // Dibujamos la pantalla.
  return (
    <Pantalla>
      {/* Celebración de un hito (si hay alguno pendiente). */}
      {celebracion ? (
        <Aparecer>
          <View style={[estilos.celebracion, tinte(celebracion.objetivo.color, oscuro)]}>
            <GemaIcono icono={celebracion.hito === 100 ? 'trophy' : 'sparkles'} color={celebracion.objetivo.color} tamano={52} />
            <Text style={[texto.subtitulo, estilos.centrado]}>{mensajeHito(celebracion.hito, celebracion.objetivo.nombre)}</Text>
            <Text style={[texto.secundario, estilos.centrado]}>{t('Has llegado al {0} % de tu meta. ¡Sigue así!', celebracion.hito)}</Text>
            <Boton titulo={t('¡Genial!')} icono="checkmark" compacto onPress={() => celebrarHito(celebracion.objetivo.id, celebracion.hito)} />
          </View>
        </Aparecer>
      ) : null}

      {/* Comparación con el reparto (si alguna meta tiene fecha). */}
      {comparacion.necesarioAlMes > 0 ? (
        <Tarjeta titulo={t('¿Te llega con tu reparto?')} icono="pie-chart-outline">
          <Text style={texto.normal}>
            {t('Tus metas piden {0} al mes. Tu reparto dedica {1} a ahorrar este mes.', dinero(comparacion.necesarioAlMes), dinero(comparacion.ahorroDelReparto))}
          </Text>
          <Text style={[texto.normal, estilos.fuerte, { color: comparacion.llega ? colores.ingreso : colores.gasto }]}>
            {comparacion.llega
              ? t('Te llega, y te sobran {0} al mes.', dinero(comparacion.diferencia))
              : t('Te faltan {0} al mes: sube el ahorro del reparto o mueve alguna fecha.', dinero(-comparacion.diferencia))}
          </Text>
        </Tarjeta>
      ) : null}

      {/* Lista de objetivos, o el mensaje de bienvenida. */}
      {progresos.length === 0 ? (
        <Tarjeta>
          <EstadoVacio
            icono="flag-outline"
            titulo={t('Ponte una meta')}
            mensaje={t('Un viaje, un colchón para imprevistos, el coche… Dile cuánto y para cuándo, y la app te dice cuánto apartar cada mes.')}
          >
            <Boton titulo={t('Crear mi primer objetivo')} icono="add" onPress={() => abrirObjetivo('nuevo')} />
          </EstadoVacio>
        </Tarjeta>
      ) : (
        progresos.map((progreso) => (
          <Tarjeta
            key={progreso.objetivo.id} // Clave.
            onPress={() => abrirObjetivo(progreso.objetivo.id)} // Editar.
            etiquetaAccesible={t('Editar el objetivo {0}', progreso.objetivo.nombre)} // Texto leído.
          >
            {/* Progreso. */}
            <FilaObjetivo progreso={progreso} nombreCuenta={progreso.objetivo.cuentaId ? nombresCuenta.get(progreso.objetivo.cuentaId) : undefined} />
            {/* Añadir o retirar (solo los que se apuntan a mano). */}
            {progreso.objetivo.cuentaId === null ? (
              <View style={estilos.botones}>
                <View style={estilos.flexible}>
                  <Boton titulo={t('Añadir')} icono="add" variante="secundario" compacto onPress={() => abrirHoja(progreso.objetivo, 1)} />
                </View>
                <View style={estilos.flexible}>
                  <Boton
                    titulo={t('Retirar')} // Texto.
                    icono="remove" // Icono.
                    variante="secundario" // Estilo.
                    compacto // Pequeño.
                    deshabilitado={progreso.ahorrado <= 0} // Sin dinero no se puede retirar.
                    onPress={() => abrirHoja(progreso.objetivo, -1)} // Abrir la hoja.
                  />
                </View>
              </View>
            ) : null}
          </Tarjeta>
        ))
      )}

      {/* Crear otro (si ya hay alguno). */}
      {progresos.length > 0 ? <Boton titulo={t('Nuevo objetivo')} icono="add" onPress={() => abrirObjetivo('nuevo')} /> : null}

      {/* Hoja para añadir o retirar dinero. */}
      <HojaInferior
        visible={hoja !== null} // ¿Abierta?
        titulo={hoja?.signo === -1 ? t('Retirar dinero') : t('Añadir dinero')} // Título.
        onCerrar={() => setHoja(null)} // Cerrar.
        onAceptar={aceptarHoja} // Aceptar.
      >
        <Text style={texto.secundario}>
          {hoja?.signo === -1 ? t('¿Cuánto sacas de «{0}»?', hoja.objetivo.nombre) : t('¿Cuánto apartas para «{0}»?', hoja?.objetivo.nombre ?? '')}
        </Text>
        <CampoImporte
          etiqueta={t('Cantidad')}
          valor={cantidad}
          onCambiar={setCantidad}
          placeholder="50"
          error={cantidad.trim() !== '' && (cantidadNumero === null || cantidadNumero <= 0) ? t('Escribe una cantidad mayor que 0') : null}
        />
      </HojaInferior>
    </Pantalla>
  );
}

// Estilos (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos(() => ({
  // Caja de la celebración.
  celebracion: { alignItems: 'center', gap: espacio.s, padding: espacio.l, borderRadius: radio.l },
  // Texto centrado.
  centrado: { textAlign: 'center' },
  // Texto en negrita.
  fuerte: { fontWeight: '700' },
  // Fila de botones.
  botones: { flexDirection: 'row', gap: espacio.s },
  // Ocupa la mitad.
  flexible: { flex: 1 },
}));
