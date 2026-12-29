// =============================================================================
// PANTALLA "RESUMEN"
// -----------------------------------------------------------------------------
// Arriba se elige el periodo con las ruedas del iPhone: un mes concreto o un
// rango de meses. TODO lo de la pantalla depende de ese periodo:
//   1. Balance: lo que entró, lo que salió y lo que sobró, con su gráfico
//      (día a día si es un mes; mes a mes si son varios).
//   2. Capacidad de gasto (solo con un mes): cuánto te queda y a qué ritmo vas.
//   3. Tu reparto: objetivos de cada sección en el periodo.
//   4. ¿En qué se va tu dinero?: gastos del periodo por categoría (quesitos).
//   5. Ahorro e inversión: lo que ganan (o se prevé que ganen) tus ahorros e
//      inversiones en el periodo y tu objetivo de ahorro.
// Si todavía no hay ingresos ni movimientos, muestra la guía de primeros pasos.
// =============================================================================

// Navegación (para el botón de importar extractos).
import { router } from 'expo-router';
// useMemo evita repetir cálculos si los datos no han cambiado; useState guarda el quesito elegido.
import { useMemo, useState } from 'react';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { EstadoVacio } from '@/compartido/componentes/Listas';
import { Pantalla } from '@/compartido/componentes/Pantalla';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Fechas: hoy y mes actual.
import { hoyTexto, mesActual } from '@/compartido/fechas';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Cuentas con el valor de su cartera de inversión.
import { useCuentasValoradas } from '@/datos/useCuentasValoradas';
// Lo que enseña Resumen del periodo (un mes o varios), ganancias y saldo de ahorro e inversión.
import { calcularVistaPeriodo, gananciasDelPeriodo, saldoAhorroEInversion } from '@/features/analisis/calculos';
// Tarjetas del análisis del periodo.
import { TarjetaAhorroInversion, TarjetaBalancePeriodo } from '@/features/analisis/TarjetasAnalisis';
// Tarjeta de los gastos por categoría (quesitos).
import { TarjetaGastosCategoria } from '@/features/movimientos/TarjetaGastosCategoria';
// Periodo elegido y su selector con ruedas.
import { periodoActual, periodoEnFrase } from '@/features/periodo/periodo';
import { SelectorPeriodo } from '@/features/periodo/SelectorPeriodo';
// Guía de inicio.
import { PrimerosPasos } from './PrimerosPasos';
// Tarjetas del resumen.
import { TarjetaCapacidad } from './TarjetaCapacidad';
import { TarjetaReparto } from './TarjetasResumen';
// Botón del ojo (modo privado).
import { BotonModoPrivado } from '@/features/privacidad/BotonModoPrivado';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Idioma elegido (para volver a dibujar los textos al cambiarlo).
import { useIdioma } from '@/compartido/idioma/useIdioma';
// Presupuestos por categoría del mes (1.7).
import { TarjetaPresupuestos } from '@/features/presupuestos/TarjetaPresupuestos';

// Componente de la pantalla.
export default function PantallaResumen() {
  // Se vuelve a dibujar al cambiar el idioma (sus textos usan t()).
  useIdioma();
  // Datos del almacén.
  const mes = useAlmacen((estado) => estado.mesSeleccionado); // Mes elegido.
  const rango = useAlmacen((estado) => estado.rango); // Rango elegido (o null).
  const movimientos = useAlmacen((estado) => estado.movimientos); // Movimientos.
  const recurrentes = useAlmacen((estado) => estado.recurrentes); // Ingresos y fijos.
  const reparto = useAlmacen((estado) => estado.reparto); // Porcentajes.
  const baseReparto = useAlmacen((estado) => estado.baseReparto); // Base del reparto.
  const cuentas = useCuentasValoradas(); // Cuentas (con el valor de su cartera).
  const cambiarMes = useAlmacen((estado) => estado.cambiarMes); // Cambia el mes elegido.
  // Quesito (categoría) elegido en el gráfico de gastos.
  const [categoria, setCategoria] = useState<string | null>(null);
  // Fecha de hoy.
  const hoy = hoyTexto();

  // Periodo que se ve (un mes o varios).
  const periodo = useMemo(() => periodoActual(mes, rango), [mes, rango]);
  // Todo lo que enseña la pantalla para ese periodo (cifras, reparto, quesitos, día a día...):
  // con un mes sale del cálculo de ese mes y con varios, de la suma de sus meses (ver analisis/calculos.ts).
  const vista = useMemo(
    () => calcularVistaPeriodo({ movimientos, recurrentes, reparto, baseReparto }, periodo, hoy), // Cálculo.
    [movimientos, recurrentes, reparto, baseReparto, periodo, hoy], // Datos de los que depende.
  );
  // Lo que se usa directamente al dibujar.
  const { unMes, resumenMes, resumenPeriodo, cifras, objetivosPorSeccion, objetivo, quesitos, totalGastos, diario, media, sinEmpezar, periodoVacio } = vista;
  // Ganancias de ahorro e inversión en el periodo.
  const ganancias = useMemo(() => gananciasDelPeriodo(cuentas, movimientos, periodo, hoy), [cuentas, movimientos, periodo, hoy]);
  // Quesito elegido (si ya no existe al cambiar de periodo, se ignora).
  const quesitoElegido = quesitos.find((q) => q.id === categoria)?.id ?? null;
  // El periodo dentro de una frase ("este mes", "en noviembre", "de octubre a diciembre").
  const frase = unMes && mes === mesActual() ? t('este mes') : periodoEnFrase(periodo);

  // Dibujamos la pantalla.
  return (
    <Pantalla titulo={t('Resumen')} accion={<BotonModoPrivado />}>
      {/* Periodo que se ve (un mes o varios). */}
      <SelectorPeriodo />
      {sinEmpezar ? (
        // Aún no hay nada: guía de inicio.
        <PrimerosPasos />
      ) : periodoVacio ? (
        // Varios meses sin datos: mensaje e invitación a importar extractos.
        <Tarjeta>
          <EstadoVacio
            icono="calendar-outline"
            titulo={t('Aún no hay datos en este periodo')}
            mensaje={t('Apunta tus movimientos o importa los extractos de tu banco en PDF para ver cómo te fue.')}
          >
            <Boton titulo={t('Importar extracto')} icono="document-text-outline" variante="secundario" onPress={() => router.push('/importar-extracto')} />
          </EstadoVacio>
        </Tarjeta>
      ) : (
        <>
          {/* 1. Balance del periodo. */}
          <TarjetaBalancePeriodo
            periodo={periodo} // Periodo.
            cifras={cifras} // Cifras.
            meses={resumenPeriodo.meses} // Meses (varios).
            mesesConDatos={resumenPeriodo.mesesConDatos} // Meses que cuentan.
            diario={diario} // Día a día (un mes).
            onVerMes={cambiarMes} // Tocar un mes de la tabla lo abre solo.
          />
          {/* 2. Capacidad de gasto (solo con un mes y si hay ingresos). */}
          {unMes && resumenMes.estado !== 'sin-ingresos' ? <TarjetaCapacidad resumen={resumenMes} media={media} /> : null}
          {/* 3. Reparto. */}
          <TarjetaReparto reparto={reparto} objetivosPorSeccion={objetivosPorSeccion} objetivo={objetivo} sobrante={cifras.ahorro} frase={frase} />
          {/* 4. Gastos por categoría (si hay gastos). */}
          {quesitos.length > 0 ? (
            <TarjetaGastosCategoria
              titulo={t('¿En qué se va tu dinero {0}?', frase)}
              quesitos={quesitos}
              total={totalGastos}
              seleccionado={quesitoElegido}
              onSeleccionar={setCategoria}
              pistas={{ normal: t('Toca un sector del gráfico para ver sus datos en el centro.'), elegido: t('Toca otra vez para ver el total.') }}
            />
          ) : null}
          {/* 4 bis. Presupuestos por categoría (con un solo mes y si hay alguno). */}
          {unMes ? <TarjetaPresupuestos mes={mes} frase={frase} /> : null}
          {/* 5. Ahorro e inversión. */}
          <TarjetaAhorroInversion
            ganancias={ganancias} // Ganancias del periodo.
            objetivo={objetivo} // Objetivo del reparto.
            sobrante={cifras.ahorro} // Lo que sobró.
            saldoHoy={saldoAhorroEInversion(cuentas)} // Dinero de hoy en ahorro e inversión.
            frase={frase} // Periodo en una frase.
          />
        </>
      )}
    </Pantalla>
  );
}
