// =============================================================================
// PRESUPUESTOS POR CATEGORÍA · PANTALLA
// -----------------------------------------------------------------------------
// Un límite al mes para las categorías de gasto que quieras vigilar
// («Restaurantes: 60 € al mes»). Arriba, cómo vas este mes con cada una.
// Tocar una abre la hoja para cambiar o quitar su límite; «Añadir límite»
// pone uno nuevo. Los avisos salen en Movimientos al llegar al 80 % y al
// pasarte. No sustituye a la capacidad de gasto del mes: se suma a ella.
// Dirección: /presupuestos.
// =============================================================================

// useMemo evita repetir cálculos; useState guarda la hoja abierta.
import { useMemo, useState } from 'react';
// Componentes básicos de React Native.
import { Text } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { CampoTexto } from '@/compartido/componentes/CampoTexto';
import { HojaInferior } from '@/compartido/componentes/HojaInferior';
import { EstadoVacio } from '@/compartido/componentes/Listas';
import { Pantalla } from '@/compartido/componentes/Pantalla';
import { SelectorOpciones } from '@/compartido/componentes/SelectorOpciones';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// Fechas.
import { mesActual } from '@/compartido/fechas';
// Importes.
import { importeATexto, parsearImporte, simboloMoneda } from '@/compartido/formato';
// Traducción de los textos.
import { t } from '@/compartido/idioma/traducir';
// Tema visual.
import { crearEstilos, espacio, radio, useTema } from '@/compartido/tema';
// Cosa que se toca, con su efecto de pulsar.
import { Pulsable } from '@/compartido/componentes/Pulsable';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Categorías de gasto.
import { buscarCategoria, categoriasDeTipo } from '@/features/movimientos/categorias';
// Seguimiento de los presupuestos.
import { seguimientoPresupuestos } from './calculos';
// Fila de una categoría.
import { FilaPresupuesto } from './FilaPresupuesto';

// Límite máximo de un presupuesto (un millón al mes: más es un error al escribir).
const LIMITE_MAXIMO = 1_000_000;

// Componente de la pantalla.
export default function PantallaPresupuestos() {
  // Textos del modo actual.
  const { texto } = useTema();
  // Estilos.
  const estilos = useEstilos();
  // Datos del almacén.
  const presupuestos = useAlmacen((estado) => estado.presupuestos); // Límites.
  const movimientos = useAlmacen((estado) => estado.movimientos); // Movimientos.
  const moneda = useAlmacen((estado) => estado.moneda); // Moneda.
  const cambiarPresupuesto = useAlmacen((estado) => estado.cambiarPresupuesto); // Poner o quitar un límite.
  // Hoja abierta: la categoría que se edita ('' = nueva) o null si está cerrada.
  const [hoja, setHoja] = useState<string | null>(null);
  // Categoría elegida en la hoja (al añadir).
  const [categoriaId, setCategoriaId] = useState('');
  // Límite escrito.
  const [limite, setLimite] = useState('');

  // Cómo va cada presupuesto este mes.
  const seguimiento = useMemo(() => seguimientoPresupuestos(presupuestos, movimientos, mesActual()), [presupuestos, movimientos]);
  // Categorías de gasto que aún no tienen límite.
  const libres = categoriasDeTipo('gasto').filter((c) => !presupuestos.some((p) => p.categoriaId === c.id));
  // Límite escrito (número).
  const limiteNumero = parsearImporte(limite);
  // Error del límite.
  const errorLimite = limite.trim() !== '' && (limiteNumero === null || limiteNumero <= 0 || limiteNumero > LIMITE_MAXIMO) ? t('Escribe una cantidad mayor que 0, por ejemplo 60') : null;
  // ¿Se está editando uno que ya existe?
  const editando = hoja !== null && hoja !== '';

  // Abre la hoja para añadir un límite nuevo.
  function abrirNuevo() {
    // Primera categoría libre.
    setCategoriaId(libres[0]?.id ?? '');
    // Campo vacío.
    setLimite('');
    // Hoja abierta (nueva).
    setHoja('');
  }

  // Abre la hoja para cambiar el límite de una categoría.
  function abrirEdicion(id: string) {
    // Esa categoría.
    setCategoriaId(id);
    // Límite actual.
    setLimite(importeATexto(presupuestos.find((p) => p.categoriaId === id)?.limite ?? 0));
    // Hoja abierta.
    setHoja(id);
  }

  // Guarda lo escrito en la hoja.
  function aceptar() {
    // Sin categoría o sin límite válido, nada.
    if (!categoriaId || limiteNumero === null || errorLimite || limiteNumero <= 0) return;
    // Guardamos el límite.
    cambiarPresupuesto(categoriaId, limiteNumero);
    // Cerramos.
    setHoja(null);
  }

  // Quita el límite de la categoría que se edita.
  function quitar() {
    // Solo si se está editando una.
    if (!editando) return;
    // Sin límite.
    cambiarPresupuesto(categoriaId, null);
    // Cerramos.
    setHoja(null);
  }

  // Dibujamos la pantalla.
  return (
    <Pantalla>
      {/* Explicación. */}
      <Text style={[texto.secundario, estilos.explicacion]}>
        {t('Ponle un límite al mes a las categorías que quieras vigilar. Te avisamos en Movimientos al llegar al 80 % y al pasarte.')}
      </Text>

      {/* Lista de este mes, o el mensaje de bienvenida. */}
      {seguimiento.length === 0 ? (
        <Tarjeta>
          <EstadoVacio icono="speedometer-outline" titulo={t('Aún no tienes presupuestos')} mensaje={t('Por ejemplo: un límite al mes para restaurantes, para el súper o para el ocio.')}>
            <Boton titulo={t('Añadir límite')} icono="add" onPress={abrirNuevo} />
          </EstadoVacio>
        </Tarjeta>
      ) : (
        <Tarjeta titulo={t('Este mes')} icono="speedometer-outline">
          {seguimiento.map((s) => (
            <Pulsable
              variante="fila" // Resaltado de fila de lista.
              key={s.categoriaId} // Clave.
              onPress={() => abrirEdicion(s.categoriaId)} // Cambiar el límite.
              accessibilityRole="button" // Botón.
              accessibilityLabel={t('Cambiar el límite de {0}', buscarCategoria(s.categoriaId).nombre)} // Texto leído.
              style={estilos.fila} // Aspecto (el resaltado lo pone Pulsable).
            >
              <FilaPresupuesto seguimiento={s} />
            </Pulsable>
          ))}
        </Tarjeta>
      )}

      {/* Añadir otro (si quedan categorías y ya hay alguno). */}
      {seguimiento.length > 0 && libres.length > 0 ? <Boton titulo={t('Añadir límite')} icono="add" onPress={abrirNuevo} /> : null}

      {/* Hoja para poner, cambiar o quitar un límite. */}
      <HojaInferior
        visible={hoja !== null} // ¿Abierta?
        titulo={editando ? buscarCategoria(categoriaId).nombre : t('Nuevo límite')} // Título.
        onCerrar={() => setHoja(null)} // Cerrar.
        onAceptar={aceptar} // Guardar.
      >
        {/* Al añadir: elegir la categoría. */}
        {!editando ? (
          <SelectorOpciones
            etiqueta={t('Categoría')}
            opciones={libres.map((c) => ({ valor: c.id, etiqueta: c.nombre, icono: c.icono, color: c.color }))}
            valor={categoriaId}
            onCambiar={setCategoriaId}
          />
        ) : null}
        {/* Límite al mes. */}
        <CampoTexto
          etiqueta={t('Límite al mes')}
          valor={limite}
          onCambiar={setLimite}
          placeholder="60"
          teclado="decimal-pad"
          sufijo={simboloMoneda(moneda)}
          error={errorLimite}
        />
        {/* Quitar (solo al editar). */}
        {editando ? <Boton titulo={t('Quitar el límite')} icono="trash-outline" variante="peligro" compacto onPress={quitar} /> : null}
      </HojaInferior>
    </Pantalla>
  );
}

// Estilos (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos(() => ({
  // Explicación de arriba.
  explicacion: { paddingHorizontal: espacio.s },
  // Fila pulsable.
  fila: { paddingVertical: espacio.xs, borderRadius: radio.s }, // Esquinas para el resaltado al pulsar.
}));
