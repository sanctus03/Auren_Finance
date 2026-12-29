// =============================================================================
// FORMULARIO DE UNA INVERSIÓN
// -----------------------------------------------------------------------------
// Ventana para añadir a mano o editar una inversión de una cuenta:
//   - /posicion/nueva?cuenta=<id> → crear.
//   - /posicion/<id>              → editar.
// Arriba se puede buscar el valor; debajo, sus datos y una vista previa con el
// precio de mercado, lo que vale y lo ganado. Las reglas están en formulario.ts.
// =============================================================================

// Navegación y parámetros de la ruta.
import { router, Stack, useLocalSearchParams } from 'expo-router';
// Estado, efecto y referencia de React.
import { useEffect, useRef, useState } from 'react';
// Componentes básicos de React Native.
import { Text } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { CampoTexto } from '@/compartido/componentes/CampoTexto'; // Caja de texto.
import { EstadoVacio, FilaDato } from '@/compartido/componentes/Listas'; // Estado vacío y fila de dato.
import { Interruptor } from '@/compartido/componentes/Interruptor'; // Interruptor sí/no.
import { Pantalla } from '@/compartido/componentes/Pantalla'; // Pantalla base.
import { SelectorOpciones } from '@/compartido/componentes/SelectorOpciones'; // Selector del tipo.
import { Tarjeta } from '@/compartido/componentes/Tarjeta'; // Tarjeta.
import { TarjetaDesplegable } from '@/compartido/componentes/TarjetaDesplegable'; // Tarjeta que se abre.
// Fecha de hoy.
import { hoyTexto } from '@/compartido/fechas';
// Tema visual.
import { useTema } from '@/compartido/tema';
// Traducción de los textos al idioma elegido.
import { t } from '@/compartido/idioma/traducir';
// Ids nuevos y confirmación.
import { confirmar, crearId } from '@/compartido/utilidades';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Formato de dinero.
import { useMoneda } from '@/datos/useMoneda';
// Campo para importes (tapado en modo privado).
import { CampoImporte } from '@/features/privacidad/CampoImporte';
// Modo privado (para tapar las participaciones).
import { CIFRA_OCULTA, usePrivado } from '@/features/privacidad/privacidad';
// ¿Hay cuenta con la que consultar precios?
import { SINCRONIZACION_DISPONIBLE } from '@/features/sincronizacion/disponible';

// Buscador de valores.
import { BuscadorValores } from './BuscadorValores';
// Cálculos.
import { clavePrecio, esIsinValido, gananciaPosicion, normalizarIsin, normalizarSimbolo, precioDe } from './calculos';
// Reglas del formulario.
import { camposDePosicion, prepararPosicion, type CamposPosicion } from './formulario';
// Petición de precios.
import { pedirPrecios, type ResultadoBusqueda } from './precios/api';
// Cómo es un símbolo que se puede consultar.
import { esSimbolo } from './precios/contrato';
// Textos comunes.
import { diaCorto, importeConSigno, porcentajeConSigno, textoPrecio } from './textos';
// Tipos.
import { TIPOS_POSICION, type PrecioMercado, type TipoPosicion } from './tipos';

// Precio pedido desde este formulario.
interface Consulta {
  clave: string; // Valor por el que se ha preguntado.
  fase: 'buscando' | 'hecho'; // En marcha o terminada.
  precio: PrecioMercado | null; // Lo que ha llegado (null si no hay).
}

// Clave de precio de lo escrito (null si no cotiza, o el ISIN o el símbolo están mal escritos).
function claveDeCampos(campos: Pick<CamposPosicion, 'tipo' | 'isin' | 'simbolo'>): string | null {
  const isin = normalizarIsin(campos.isin); // ISIN limpio.
  if (isin && !esIsinValido(isin)) return null; // Aún mal escrito: no se pregunta.
  const simbolo = normalizarSimbolo(campos.simbolo); // Símbolo limpio.
  if (simbolo && !esSimbolo(simbolo)) return null; // Imposible: no se pregunta.
  return clavePrecio({ tipo: campos.tipo, isin: isin || undefined, simbolo: simbolo || undefined }); // La misma regla que el resto de la app.
}

// Componente del formulario.
export default function FormularioPosicion() {
  // Colores y textos del modo actual.
  const { colores, texto } = useTema();
  // Importes (tapados en modo privado).
  const dinero = useMoneda();
  // ¿Modo privado?
  const privado = usePrivado();
  // Parámetros de la ruta.
  const { id, cuenta } = useLocalSearchParams<{ id: string; cuenta?: string }>();
  // Datos de la app.
  const cuentas = useAlmacen((estado) => estado.cuentas); // Cuentas.
  const posiciones = useAlmacen((estado) => estado.posiciones); // Inversiones.
  const precios = useAlmacen((estado) => estado.precios); // Precios conocidos.
  const moneda = useAlmacen((estado) => estado.moneda); // Moneda.
  const guardarPosicion = useAlmacen((estado) => estado.guardarPosicion); // Guardar.
  const eliminarPosicion = useAlmacen((estado) => estado.eliminarPosicion); // Eliminar.
  const aplicarPrecios = useAlmacen((estado) => estado.aplicarPrecios); // Guardar precios.
  // La que se edita (undefined al crear).
  const existente = posiciones.find((p) => p.id === id);
  // Cuenta a la que pertenece.
  const cuentaId = existente?.cuentaId ?? cuentas.find((c) => c.id === cuenta)?.id ?? cuentas.find((c) => c.tipo === 'inversion')?.id;
  // Lo escrito.
  const [campos, setCampos] = useState(() => camposDePosicion(existente));
  // ¿Se ha intentado guardar?
  const [intentado, setIntentado] = useState(false);
  // Precio pedido desde aquí.
  const [consulta, setConsulta] = useState<Consulta | null>(null);
  // ¿Lo que se añade ya estaba contado en el saldo de la cuenta? (encendido de entrada).
  const [yaContada, setYaContada] = useState(true);
  // Última clave preguntada (para no repetir).
  const preguntada = useRef<string | null>(null);

  // Cambia algunos campos.
  const cambiar = (cambios: Partial<CamposPosicion>) => setCampos((antes) => ({ ...antes, ...cambios }));

  // Pide el precio de lo escrito, si cotiza y no se ha pedido ya.
  async function consultar(valores: Pick<CamposPosicion, 'tipo' | 'isin' | 'simbolo'>) {
    const clave = claveDeCampos(valores); // Qué se pediría.
    if (!clave || !SINCRONIZACION_DISPONIBLE || preguntada.current === clave) return; // Nada nuevo que preguntar.
    preguntada.current = clave; // Apuntada.
    setConsulta({ clave, fase: 'buscando', precio: null }); // En marcha.
    let precio: PrecioMercado | null = null; // Respuesta.
    try {
      precio = (await pedirPrecios([{ clave, tipo: valores.tipo }], moneda)).precios[0] ?? null; // Se pregunta.
    } catch { // Ha fallado.
      preguntada.current = null; // Sin conexión u otro fallo: se podrá volver a intentar.
    }
    setConsulta((actual) => (actual?.clave === clave ? { clave, fase: 'hecho', precio } : actual)); // Solo si sigue siendo la misma.
  }

  // Al abrir una que ya existe sin precio guardado, se pide.
  useEffect(() => {
    const clave = existente ? clavePrecio(existente) : null; // Su clave.
    if (clave && !precios[clave]) void consultar(camposDePosicion(existente)); // Se pide una vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Solo al abrir.
  }, []);

  // Pantalla sin formulario: la inversión ya no existe o no hay dónde guardarla.
  if ((id !== 'nueva' && !existente) || !cuentaId) {
    return (
      // Pantalla mínima.
      <Pantalla>
        {/* Tarjeta. */}
        <Tarjeta>
          <EstadoVacio // Mensaje.
            icono="help-circle-outline" // Icono.
            titulo={id !== 'nueva' ? t('Esta inversión ya no existe') : t('No tienes cuentas de inversión')} // Qué pasa.
            mensaje={id !== 'nueva' ? t('Puede que la hayas eliminado.') : t('Crea primero una cuenta de tipo «Inversión».')} // Qué hacer.
          >
            {/* Salida. */}
            <Boton titulo={t('Volver al inicio')} icono="home-outline" onPress={() => router.dismissTo('/')} />
          </EstadoVacio>
        </Tarjeta>
      </Pantalla>
    );
  }

  // Efectivo de la cuenta tal como está guardado (sin el valor de su cartera).
  const efectivo = cuentas.find((c) => c.id === cuentaId)?.saldo ?? 0;
  // Solo al crear, y si hay efectivo, se pregunta si la inversión ya estaba contada en él.
  const preguntaContada = !existente && efectivo > 0;
  // Clave de lo escrito.
  const clave = claveDeCampos(campos);
  // Precios conocidos más el recién pedido.
  const conocidos = consulta?.precio ? { ...precios, [consulta.precio.clave]: consulta.precio } : precios;
  // Precio de mercado de lo escrito, en la moneda de la app.
  const precio = clave ? precioDe({ tipo: campos.tipo, isin: normalizarIsin(campos.isin) || undefined, simbolo: normalizarSimbolo(campos.simbolo) || undefined }, conocidos, moneda) : null;
  // Datos que necesita preparar la posición.
  const contexto = { cuentaId, nuevoId: crearId, precios: conocidos, moneda };
  // Posición preparada y sus errores.
  const preparada = prepararPosicion(campos, existente, hoyTexto(), contexto);
  // La misma sin exigir el nombre, para la vista previa.
  const vista = prepararPosicion({ ...campos, nombre: campos.nombre.trim() || '?' }, existente, hoyTexto(), contexto).posicion;
  // Ganancia de la vista previa.
  const ganancia = vista ? gananciaPosicion(vista, conocidos, moneda) : null;
  // Errores a la vista (solo tras intentar guardar).
  const errores = intentado ? preparada.errores : null;
  // ¿Ha escrito ISIN o símbolo?
  const cotiza = campos.isin.trim() !== '' || campos.simbolo.trim() !== '';
  // ¿Se está pidiendo el precio?
  const buscandoPrecio = consulta?.clave === clave && consulta?.fase === 'buscando';
  // Valor de lo que se va a guardar: a precio de mercado si se sabe (0 = aún no se conoce).
  const valorNuevo = vista?.valorReferencia ?? 0;
  // ¿Es una posición que espera su precio?
  const pendiente = !!existente && existente.participaciones === null && clavePrecio(existente) !== null;

  // Al elegir un resultado de la búsqueda.
  function elegir(r: ResultadoBusqueda) {
    const valores = { nombre: r.nombre, tipo: r.tipo, isin: r.isin ?? '', simbolo: r.simbolo ?? '' }; // Lo que rellena.
    cambiar(valores); // Se escribe en los campos.
    void consultar(valores); // Y se pide su precio.
  }

  // Guarda y cierra.
  function guardar() {
    setIntentado(true); // Desde ahora se ven los errores.
    if (!preparada.posicion) return; // Falta algo.
    guardarPosicion(preparada.posicion, preguntaContada && yaContada ? preparada.posicion.valorReferencia : 0); // Primero la posición (y su resta del efectivo)...
    aplicarPrecios(consulta?.precio ? [consulta.precio] : []); // ...y luego su precio (calcula lo que falte).
    router.back(); // Se cierra.
  }

  // Elimina tras confirmar.
  async function eliminar() {
    if (!existente) return; // Solo las que existen.
    const aceptado = await confirmar(t('Eliminar inversión'), t('¿Seguro que quieres eliminar «{0}»?', existente.nombre)); // Confirmación.
    if (!aceptado) return; // No.
    eliminarPosicion(existente.id); // Se borra.
    router.back(); // Se cierra.
  }

  // Formulario.
  return (
    // Pantalla con desplazamiento.
    <Pantalla>
      {/* Título según sea alta o edición. */}
      <Stack.Screen options={{ title: existente ? t('Inversión') : t('Nueva inversión') }} />
      {/* Buscador. */}
      <Tarjeta titulo={t('Buscar el valor')} icono="search-outline">
        {/* Al elegir un resultado se rellenan los campos. */}
        <BuscadorValores onElegir={elegir} />
      </Tarjeta>
      {/* Datos de la inversión. */}
      <Tarjeta titulo={t('Datos')} icono="create-outline">
        {/* Aviso de importada. */}
        {existente?.estimadas ? (
          <Text style={texto.secundario}>{t('Las participaciones son una estimación a partir del porcentaje del PDF. Puedes escribir las exactas que salen en tu app.')}</Text> // Explicación de las estimadas.
        ) : pendiente ? ( // Si no, ¿espera precio?
          <Text style={texto.secundario}>{t('Espera su precio: las participaciones se calcularán solas cuando llegue.')}</Text> // Explicación de la espera.
        ) : null}
        {/* Nombre. */}
        <CampoTexto etiqueta={t('Nombre')} valor={campos.nombre} onCambiar={(nombre) => cambiar({ nombre })} error={errores?.nombre} />
        <SelectorOpciones<TipoPosicion> // Tipo de inversión.
          etiqueta={t('Tipo')} // Etiqueta.
          opciones={TIPOS_POSICION.map((tipo) => ({ valor: tipo.valor, etiqueta: tipo.etiqueta, icono: tipo.icono }))} // Las cinco clases.
          valor={campos.tipo} // La elegida.
          onCambiar={(tipo) => { // Al cambiar de tipo.
            cambiar({ tipo }); // El tipo cambia la clave...
            void consultar({ ...campos, tipo }); // ...y puede haber precio nuevo.
          }}
        />
        <CampoTexto // Campo del ISIN.
          etiqueta={t('ISIN (opcional)')} // Código internacional.
          valor={campos.isin} // Lo escrito.
          onCambiar={(isin) => cambiar({ isin })} // Al escribir.
          onSalir={() => void consultar(campos)} // Al salir, se pide el precio.
          sinCorreccion // Sin autocorrector.
          placeholder="IE00…" // Ejemplo de formato.
          error={errores?.isin} // Error del dígito de control.
          ayuda={t('Con ISIN o símbolo, el valor sigue el precio de mercado.')} // Para qué sirve.
        />
        <CampoTexto // Campo de participaciones.
          etiqueta={t('Participaciones')} // Etiqueta.
          valor={campos.participaciones} // Lo escrito.
          onCambiar={(participaciones) => cambiar({ participaciones: participaciones.replace(/•/g, '') })} // Los puntos que tapan no llegan a los datos.
          onSalir={() => void consultar(campos)} // Al salir, se pide el precio si falta.
          teclado="decimal-pad" // Teclado numérico.
          oculto={privado ? CIFRA_OCULTA : null} // Tapadas en modo privado.
          error={errores?.participaciones} // Error.
          ayuda={pendiente ? t('Déjalo vacío para que se calculen solas.') : t('Las que salen en tu banco o bróker. Admite decimales.')} // Ayuda según espere precio o no.
        />
        <CampoImporte // Precio de compra (dinero).
          etiqueta={t('Precio medio de compra (opcional)')} // Etiqueta.
          valor={campos.precioCompra} // Lo escrito.
          onCambiar={(precioCompra) => cambiar({ precioCompra })} // Al escribir.
          error={errores?.precioCompra} // Error.
          ayuda={t('Por participación. Sirve para calcular cuánto llevas ganado.')} // Ayuda.
        />
        {/* Lo que no cotiza: su valor. */}
        {!cotiza ? (
          <CampoImporte // Valor a mano (dinero).
            etiqueta={t('Valor actual')} // Etiqueta.
            valor={campos.valor} // Lo escrito.
            onCambiar={(valor) => cambiar({ valor })} // Al escribir.
            error={errores?.valor} // Error.
            ayuda={t('Sin ISIN ni símbolo, el valor es el que escribas aquí.')} // Ayuda.
          />
        ) : null}
      </Tarjeta>
      {/* Símbolo de mercado, para quien lo necesite. */}
      <TarjetaDesplegable titulo={t('Avanzado')} icono="options-outline" resumen={campos.simbolo ? t('Símbolo: {0}', campos.simbolo) : t('Símbolo de mercado')} abrir={!!errores?.simbolo}>
        <CampoTexto // Campo del símbolo.
          etiqueta={t('Símbolo (opcional)')} // Etiqueta.
          valor={campos.simbolo} // Lo escrito.
          onCambiar={(simbolo) => cambiar({ simbolo })} // Al escribir.
          onSalir={() => void consultar(campos)} // Al salir, se pide el precio.
          sinCorreccion // Sin autocorrector.
          placeholder={t('Ej.: SAN.MC o BTC-EUR')} // Ejemplos.
          error={errores?.simbolo} // Error de forma.
          ayuda={t('Para acciones, ETF y criptomonedas.')} // Para qué sirve.
        />
      </TarjetaDesplegable>
      {/* Vista previa. */}
      {clave ? (
        // Tarjeta de la vista previa.
        <Tarjeta titulo={t('Vista previa')} icono="eye-outline">
          {precio ? ( // ¿Hay precio?
            // El precio es un dato público: se ve también en modo privado.
            <FilaDato etiqueta={t('Precio de mercado ({0})', diaCorto(precio.fecha))} valor={textoPrecio(precio.precio, moneda)} />
          ) : (
            // Si no, se dice por qué.
            <Text style={texto.secundario} accessibilityLiveRegion="polite">
              {buscandoPrecio // ¿Se está pidiendo?
                ? t('Buscando el precio…') // Sí.
                : !SINCRONIZACION_DISPONIBLE // App sin cuenta.
                  ? t('Los precios solo se consultan en la web app, con tu cuenta.') // Se explica.
                  // Sin respuesta todavía.
                  : t('Precio no disponible todavía: se volverá a consultar al guardar.')}
            </Text>
          )}
          {/* Lo que valdrá. */}
          {vista && vista.participaciones !== null ? <FilaDato etiqueta={t('Valor')} valor={dinero(vista.valorReferencia)} destacado /> : null}
          {/* Ganancia, con signo además del color. */}
          {ganancia && precio ? (
            <FilaDato // Fila de la ganancia.
              etiqueta={t('Ganancia')} // Etiqueta.
              valor={`${importeConSigno(ganancia.ganancia, dinero)} (${porcentajeConSigno(ganancia.porcentaje)})`} // Importe y porcentaje con signo.
              color={ganancia.ganancia < 0 ? colores.gasto : colores.ingreso} // Verde o rojo.
            />
          ) : null}
        </Tarjeta>
      ) : null}
      {/* Para no contar el mismo dinero en el efectivo y en la inversión. */}
      {preguntaContada ? (
        // Tarjeta del interruptor.
        <Tarjeta>
          <Interruptor // Sí o no.
            titulo={t('Ya estaba contada en el saldo')} // Pregunta.
            descripcion={ // Qué pasará al guardar.
              valorNuevo > 0 // ¿Se sabe cuánto vale?
                ? t('Se resta su valor del efectivo de la cuenta ({0}) para no contarla dos veces', dinero(efectivo)) // Se resta.
                : t('Aún no se conoce su valor: si la guardas así, no se resta nada del efectivo de la cuenta ({0}).', dinero(efectivo)) // No se resta nada.
            }
            valor={yaContada} // Encendido o apagado.
            onCambiar={setYaContada} // Al tocar.
          />
        </Tarjeta>
      ) : null}
      {/* Acciones. */}
      <Boton titulo={t('Guardar')} icono="checkmark" onPress={guardar} />
      {/* Eliminar (solo al editar). */}
      {existente ? <Boton titulo={t('Eliminar inversión')} icono="trash-outline" variante="peligro" onPress={eliminar} /> : null}
    </Pantalla>
  );
}
