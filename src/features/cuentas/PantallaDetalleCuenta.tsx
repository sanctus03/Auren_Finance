// =============================================================================
// PANTALLA DE UNA CUENTA (DETALLE)
// -----------------------------------------------------------------------------
// Se abre al tocar una cuenta en la página de Inicio. Muestra:
//   1. Una cabecera con el color de la cuenta: saldo, tipo, banco, el IBAN
//      (solo sus últimas cifras; al tocarlo se ve completo) y, si es
//      remunerada, su TAE y los intereses ganados este mes.
//   2. El botón para transferir a otra cuenta (si hay al menos dos).
//   3. En cuentas de inversión, la cartera; en las de inversión y remuneradas,
//      la previsión a 3, 6 y 12 meses con su gráfico interactivo y, si se ha
//      activado, el IRPF a pagar.
//   4. Los ingresos y gastos fijos que van a esta cuenta.
//   5. Sus últimos movimientos y transferencias.
//   6. Los botones para importar el extracto y para editar la cuenta.
// El botón "Editar" de la cabecera abre el formulario de la cuenta.
// =============================================================================

// Navegación.
import { router, Stack, useLocalSearchParams } from 'expo-router';
// useState guarda si se ve el IBAN completo.
import { useState } from 'react';
// Componentes básicos de React Native.
import { Pressable, Text, View } from 'react-native';
// Efecto de pulsar compartido.

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from '@/compartido/componentes/Pulsable';
import { Icono } from '@/compartido/componentes/Icono';
import { EstadoVacio, FilaLista } from '@/compartido/componentes/Listas';
import { Pantalla } from '@/compartido/componentes/Pantalla';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Fechas.
import { fechaCorta, hoyTexto, mesActual } from '@/compartido/fechas';
// Formato de porcentajes.
import { importeATexto } from '@/compartido/formato';
// Tema visual.
import { blancoTranslucido, capsulaTranslucida, circuloTranslucido, crearEstilos, espacio, hexAlfa, tarjetaDeColor, tipografia, useTema } from '@/compartido/tema';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// La cuenta con el valor de su cartera de inversión.
import { useCuentaValorada } from '@/datos/useCuentasValoradas';
// Formato de dinero.
import { useMoneda } from '@/datos/useMoneda';
// IRPF del ahorro (para los intereses netos) y tarjeta de impuestos.
import { irpfAhorro } from '@/features/impuestos/irpf';
import { TarjetaImpuestos } from '@/features/impuestos/TarjetaImpuestos';
// Categorías (icono y color de cada movimiento).
import { buscarCategoria } from '@/features/movimientos/categorias';
// Cartera de inversión de la cuenta.
import { TarjetaCartera } from '@/features/cartera/TarjetaCartera';
// Previsión a 3, 6 y 12 meses.
import { tienePrevision } from '@/features/prevision/calculos';
import { TarjetaPrevision } from '@/features/prevision/TarjetaPrevision';
// Intereses de las cuentas remuneradas.
import { esRemunerada, interesesDelMes, interesesMensualesEstimados, proximoAbono } from './intereses';
// Información de los tipos de cuenta.
import { infoFrecuencia, infoTipoCuenta } from './tipos';
// Últimas cifras del IBAN.
import { finalIban, formatearIban } from './iban';
// Acciones de la cabecera (con el ojo del modo privado).
import { AccionesCabecera } from '@/features/privacidad/AccionesCabecera';
// Transferencias entre cuentas: los últimos apuntes y su fila.
import { ultimosDeCuenta } from '@/features/transferencias/calculos';
import { FilaTransferencia } from '@/features/transferencias/FilaTransferencia';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Número de movimientos recientes que se muestran.
const MOVIMIENTOS_RECIENTES = 5;

// Abre el formulario para editar la cuenta.
function editarCuenta(id: string) {
  // Navegamos a la ruta /editar-cuenta/[id].
  router.push({ pathname: '/editar-cuenta/[id]', params: { id } });
}

// Componente de la pantalla.
export default function PantallaDetalleCuenta() {
  // Id de la cuenta, que viene en la dirección (/cuenta/<id>).
  const { id } = useLocalSearchParams<{ id: string }>();
  // Datos del almacén.
  const cuenta = useCuentaValorada(id); // La cuenta (con el valor de su cartera).
  const movimientos = useAlmacen((estado) => estado.movimientos); // Todos los movimientos.
  const recurrentes = useAlmacen((estado) => estado.recurrentes); // Ingresos y gastos fijos.
  const transferencias = useAlmacen((estado) => estado.transferencias); // Transferencias.
  const hayVarias = useAlmacen((estado) => estado.cuentas.length > 1); // ¿Hay al menos dos cuentas?
  // Función para mostrar importes.
  const dinero = useMoneda();
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // ¿Se ve el IBAN completo? (al principio solo sus últimas cifras).
  const [ibanCompleto, setIbanCompleto] = useState(false);

  // Si la cuenta no existe (por ejemplo, se acaba de borrar), lo indicamos.
  if (!cuenta) {
    // Pantalla con un mensaje y un botón para volver.
    return (
      <Pantalla>
        {/* Título de la cabecera. */}
        <Stack.Screen options={{ title: t('Cuenta') }} />
        {/* Mensaje. */}
        <Tarjeta>
          <EstadoVacio icono="help-circle-outline" titulo={t('Esta cuenta ya no existe')} mensaje={t('Puede que la hayas eliminado.')}>
            {/* Botón para volver al inicio. */}
            <Boton titulo={t('Volver al inicio')} icono="home-outline" onPress={() => router.dismissTo('/')} />
          </EstadoVacio>
        </Tarjeta>
      </Pantalla>
    );
  }

  // Información del tipo de cuenta (icono y nombre).
  const tipo = infoTipoCuenta(cuenta.tipo);
  // ¿Da intereses?
  const remunerada = esRemunerada(cuenta);
  // Intereses cobrados este mes en esta cuenta.
  const interesesMes = interesesDelMes(movimientos, mesActual(), cuenta.id);
  // Intereses que da el saldo actual en un mes (solo en las remuneradas).
  const alMes = remunerada ? interesesMensualesEstimados(cuenta.saldo, cuenta.tae as number) : 0;
  // Esos intereses después del IRPF (si está activado).
  const alMesNeto = cuenta.irpf ? alMes - irpfAhorro(alMes) : alMes;
  // Ingresos y gastos fijos que van a esta cuenta.
  const fijos = recurrentes.filter((r) => r.cuentaId === cuenta.id);
  // Últimos movimientos y transferencias de la cuenta, del más reciente al más antiguo.
  const recientes = ultimosDeCuenta(cuenta.id, movimientos, transferencias, MOVIMIENTOS_RECIENTES);

  // Estilo del título de la cabecera: el común (src/app/_layout.tsx) más un margen derecho. En web, a la derecha hay
  // «Editar» y el ojo y la cabecera no les reserva sitio suficiente: con el margen, un nombre largo se corta antes
  // con «…» en vez de quedar encima de «Editar». Va aparte porque el tipo de la opción no admite márgenes (la web sí).
  const estiloTitulo = { color: colores.texto, fontWeight: '800' as const, marginRight: 72 };

  // Dibujamos la pantalla.
  return (
    <Pantalla>
      {/* Cabecera: nombre de la cuenta y botón "Editar". */}
      <Stack.Screen
        options={{
          title: cuenta.nombre, // Nombre de la cuenta como título.
          headerTitleStyle: estiloTitulo, // Título que se corta antes de llegar a «Editar».
          headerRight: () => (
            // Botón "Editar" y, a su derecha, el ojo del modo privado.
            <AccionesCabecera>
              <Pressable onPress={() => editarCuenta(cuenta.id)} hitSlop={10} accessibilityRole="button" style={estilos.botonCabecera}>
                {/* Texto del botón. */}
                <Text style={estilos.textoBotonCabecera}>{t('Editar')}</Text>
              </Pressable>
            </AccionesCabecera>
          ),
        }}
      />

      {/* Bloque de color con el saldo. */}
      <View style={[estilos.cabecera, tarjetaDeColor(colores, { color: cuenta.color, degradado: DEGRADADO_TARJETA, reflejo: 0.14, contacto: '0 1px 2px rgba(0, 0, 0, 0.12)', sombra: { y: 18, difuminado: 36, dispersion: -14, alfa: hexAlfa(1) } })]}>
        {/* Fila: icono del tipo y tipo · banco. */}
        <View style={estilos.filaCabecera}>
          {/* Círculo con el icono. */}
          <View style={estilos.circulo}>
            {/* Icono blanco. */}
            <Icono nombre={tipo.icono} color={colores.blanco} tamano={18} />
          </View>
          {/* Tipo y banco. */}
          <Text style={estilos.textoSuave}>{[tipo.etiqueta, cuenta.banco].filter(Boolean).join(' · ')}</Text>
        </View>
        {/* Saldo grande. */}
        <Text style={estilos.saldo} numberOfLines={1} adjustsFontSizeToFit>
          {dinero(cuenta.saldo)}
        </Text>
        {/* Pastillas con la TAE o la rentabilidad esperada. */}
        <View style={estilos.pastillas}>
          {/* TAE de las cuentas remuneradas. */}
          {/* IBAN: las últimas cifras; al tocarlo, completo (y otra vez, se vuelve a ocultar). */}
          {cuenta.iban ? (
            <Pastilla
              icono="card" // Icono de tarjeta.
              texto={ibanCompleto ? formatearIban(cuenta.iban) : t('IBAN ···{0}', finalIban(cuenta.iban))} // Texto.
              accion={ibanCompleto ? 'eye-off' : 'eye'} // Ojo: ver u ocultar.
              etiqueta={ibanCompleto ? t('Ocultar el IBAN') : t('Ver el IBAN completo')} // Texto para lectores de pantalla.
              onPress={() => setIbanCompleto((visto) => !visto)} // Cambia entre completo y corto.
            />
          ) : null}
          {remunerada ? <Pastilla icono="sparkles" texto={t('TAE {0} %', importeATexto(cuenta.tae as number))} /> : null}
          {/* Cada cuánto se abonan los intereses. */}
          {remunerada ? <Pastilla icono="time" texto={t('Abono {0}', infoFrecuencia(cuenta.abonoIntereses).texto)} /> : null}
          {/* Intereses de este mes (solo si ya se ha ganado algo). */}
          {remunerada && interesesMes > 0 ? <Pastilla icono="trending-up" texto={t('+{0} este mes', dinero(interesesMes))} /> : null}
          {/* Rentabilidad esperada de las cuentas de inversión. */}
          {cuenta.tipo === 'inversion' && cuenta.rentabilidadEsperada ? (
            <Pastilla icono="trending-up" texto={t('{0} % al año (esperado)', importeATexto(cuenta.rentabilidadEsperada))} />
          ) : null}
          {/* Aportación mensual. */}
          {cuenta.aportacionMensual ? <Pastilla icono="add-circle" texto={t('{0} al mes', dinero(cuenta.aportacionMensual))} /> : null}
          {/* IRPF activado. */}
          {tienePrevision(cuenta) && cuenta.irpf ? <Pastilla icono="receipt" texto={t('Con IRPF')} /> : null}
        </View>
        {/* Explicación de los intereses según cada cuánto se abonan. */}
        {remunerada ? (
          <Text style={estilos.textoSuave}>
            {cuenta.abonoIntereses && cuenta.abonoIntereses !== 'diaria'
              ? t('Los intereses se acumulan y se suman al saldo {0}: el próximo abono es el {1}{2}. ', infoFrecuencia(cuenta.abonoIntereses).texto, fechaCorta(proximoAbono(hoyTexto(), cuenta.abonoIntereses)), (cuenta.restoIntereses ?? 0) >= 0.01 ? t(' y llevas {0} acumulados', dinero(cuenta.restoIntereses ?? 0)) : '')
              : t('Los intereses se suman al saldo cada día. ')}
            {t('Con el saldo actual, unos')}{' '}{dinero(alMes)}{' '}{t('al mes')}{cuenta.irpf ? t(' ({0} tras el IRPF)', dinero(alMesNeto)) : ''}.
          </Text>
        ) : null}
      </View>

      {/* Botón para pasar dinero a otra cuenta (hacen falta dos). */}
      {hayVarias ? (
        <Boton
          titulo={t('Transferir a otra cuenta')}
          icono="swap-horizontal"
          variante="secundario"
          onPress={() => router.push({ pathname: '/transferencia/[id]', params: { id: 'nueva', desde: cuenta.id } })}
        />
      ) : null}

      {/* Cartera (solo en cuentas de inversión; la tarjeta lo comprueba). */}
      <TarjetaCartera cuentaId={cuenta.id} />

      {/* Previsión (solo en cuentas de inversión y remuneradas). */}
      {tienePrevision(cuenta) ? <TarjetaPrevision cuenta={cuenta} /> : null}
      {/* Impuestos a pagar (si se ha activado el IRPF y hay algo que prever). */}
      {tienePrevision(cuenta) && cuenta.irpf ? <TarjetaImpuestos cuenta={cuenta} /> : null}

      {/* Ingresos y gastos fijos de esta cuenta (si los hay). */}
      {fijos.length > 0 ? (
        <Tarjeta titulo={t('Ingresos y gastos fijos')} icono="calendar-outline">
          {/* Una fila por cada uno. */}
          {fijos.map((fijo) => {
            // Categoría del ingreso o gasto fijo.
            const categoria = buscarCategoria(fijo.categoriaId);
            // Fila.
            return (
              <FilaLista
                key={fijo.id} // Clave única.
                icono={categoria.icono} // Icono de la categoría.
                colorIcono={categoria.color} // Color de la categoría.
                titulo={fijo.nombre} // Nombre.
                subtitulo={t('Cada mes, día {0}', fijo.diaDelMes)} // Cuándo.
                valor={`${fijo.tipo === 'gasto' ? '−' : '+'}${dinero(fijo.importe)}`} // Importe con signo.
                colorValor={fijo.tipo === 'gasto' ? colores.gasto : colores.ingreso} // Rojo o verde.
              />
            );
          })}
        </Tarjeta>
      ) : null}

      {/* Últimos movimientos. */}
      <Tarjeta titulo={t('Últimos movimientos')} icono="time-outline">
        {/* Si no hay, un mensaje; si hay, la lista. */}
        {recientes.length === 0 ? (
          <Text style={texto.secundario}>{t('Todavía no hay movimientos en esta cuenta.')}</Text>
        ) : (
          recientes.map((apunte) => {
            // Las transferencias tienen su propia fila.
            if (apunte.clase === 'transferencia') return <FilaTransferencia key={apunte.transferencia.id} transferencia={apunte.transferencia} cuentaId={cuenta.id} />;
            // El resto son movimientos.
            const { movimiento } = apunte;
            // Categoría del movimiento.
            const categoria = buscarCategoria(movimiento.categoriaId);
            // ¿Es un gasto?
            const esGasto = movimiento.tipo === 'gasto';
            // Fila; al tocarla se abre el movimiento para editarlo.
            return (
              <FilaLista
                key={movimiento.id} // Clave única.
                icono={categoria.icono} // Icono de la categoría.
                colorIcono={categoria.color} // Color de la categoría.
                titulo={movimiento.nota || categoria.nombre} // Nota o categoría.
                subtitulo={fechaCorta(movimiento.fecha)} // Fecha.
                valor={`${esGasto ? '−' : '+'}${dinero(movimiento.importe)}`} // Importe con signo.
                colorValor={esGasto ? colores.gasto : colores.ingreso} // Rojo o verde.
                onPress={() => router.push({ pathname: '/movimiento/[id]', params: { id: movimiento.id } })} // Editar.
              />
            );
          })
        )}
      </Tarjeta>

      {/* Botón para importar el extracto del banco de esta cuenta. */}
      <Boton
        titulo={t('Importar extracto (PDF)')}
        icono="document-attach-outline"
        variante="secundario"
        onPress={() => router.push({ pathname: '/importar-extracto', params: { cuenta: cuenta.id } })}
      />
      {/* Botón para editar la cuenta. */}
      <Boton titulo={t('Editar cuenta')} icono="create-outline" variante="secundario" onPress={() => editarCuenta(cuenta.id)} />
    </Pantalla>
  );
}

// Pastilla blanca transparente con icono y texto (dentro de la cabecera de color).
// Propiedades de una pastilla.
interface PropsPastilla {
  icono: 'sparkles' | 'trending-up' | 'add-circle' | 'receipt' | 'time' | 'card'; // Icono de la izquierda.
  texto: string; // Texto.
  onPress?: () => void; // Si se indica, la pastilla se puede tocar.
  accion?: 'eye' | 'eye-off'; // Icono pequeño a la derecha que indica qué hace al tocarla.
  etiqueta?: string; // Texto para lectores de pantalla al tocarla.
}

// Pastilla blanca transparente con un icono y un texto (pulsable si tiene onPress).
function Pastilla({ icono, texto, onPress, accion, etiqueta }: PropsPastilla) {
  // Colores del modo actual.
  const { colores } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Contenido: icono, texto (se puede seleccionar para copiarlo) e icono de acción.
  const contenido = (
    <>
      {/* Icono. */}
      <Icono nombre={icono} color={colores.blanco} tamano={14} />
      {/* Texto. */}
      <Text style={estilos.textoPastilla} selectable>
        {texto}
      </Text>
      {/* Icono de la acción (ver u ocultar). */}
      {accion ? <Icono nombre={accion} color={colores.blanco} tamano={14} /> : null}
    </>
  );
  // Sin acción: caja normal.
  if (!onPress) return <View style={estilos.pastilla}>{contenido}</View>;
  // Con acción: pastilla pulsable.
  return (
    <Pulsable
      onPress={onPress} // Acción al tocarla.
      accessibilityRole="button" // Botón.
      accessibilityLabel={etiqueta} // Texto leído.
      hitSlop={6} // Zona táctil algo mayor.
      style={estilos.pastilla} // Estilo (el efecto de pulsar lo pone Pulsable).
    >
      {contenido}
    </Pulsable>
  );
}

// Capas propias de la tarjeta de pago: más claro arriba a la izquierda y más profundo abajo a la derecha
// (el reflejo suave del 40 % de arriba y la sombra los pone `tarjetaDeColor`, sobre el color liso).
const DEGRADADO_TARJETA = [
  'linear-gradient(135deg, rgba(255, 255, 255, 0.20) 0%, rgba(255, 255, 255, 0) 55%)', // Más claro arriba a la izquierda.
  'linear-gradient(135deg, rgba(0, 0, 0, 0) 35%, rgba(0, 0, 0, 0.26) 100%)', // Más profundo abajo a la derecha.
].join(', ');

// Blanco con transparencia para textos secundarios sobre el color de la cuenta.
const BLANCO_SUAVE = blancoTranslucido(0.85);
// Opacidad del blanco de los fondos translúcidos (el círculo del icono).
const BLANCO_FONDO = 0.2;

// Estilos de la pantalla (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Botón "Editar" de la cabecera.
  botonCabecera: { paddingLeft: espacio.l }, // El margen derecho lo pone AccionesCabecera.
  // Texto del botón "Editar".
  textoBotonCabecera: { color: c.primario, fontSize: tipografia.normal, fontWeight: '600' },
  // Tarjeta de pago del color de la cuenta con el saldo (el color y la sombra se ponen al dibujarla).
  cabecera: { padding: espacio.xl, gap: espacio.s }, // Solo el tamaño interior: el fondo, la sombra y las esquinas los da tarjetaDeColor.
  // Fila del icono y el tipo.
  filaCabecera: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  // Círculo del icono.
  circulo: circuloTranslucido(32, BLANCO_FONDO), // Blanco transparente de 32 px.
  // Texto blanco suave.
  textoSuave: { color: BLANCO_SUAVE, fontSize: tipografia.normal },
  // Saldo grande en blanco.
  saldo: { color: c.blanco, fontSize: 38, fontWeight: '800' },
  // Contenedor de pastillas.
  pastillas: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s },
  // Pastilla.
  pastilla: {
    ...capsulaTranslucida(0.18), // Cápsula de blanco translúcido sobre el color de la cuenta, con icono y texto en fila.
    gap: espacio.xs, // Separación.
    paddingVertical: espacio.xs + 2, // Relleno vertical.
    paddingHorizontal: espacio.m, // Relleno horizontal.
  },
  // Texto de la pastilla.
  textoPastilla: { color: c.blanco, fontSize: tipografia.pequeno, fontWeight: '600' },
}));
