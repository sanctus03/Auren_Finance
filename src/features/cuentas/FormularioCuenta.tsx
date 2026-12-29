// =============================================================================
// FORMULARIO DE CUENTA
// -----------------------------------------------------------------------------
// Sirve para crear una cuenta nueva o editar una existente. Se abre como
// ventana (modal) desde la página de Inicio o desde la pantalla de la cuenta.
//   - Ruta /editar-cuenta/nueva → crear.
//   - Ruta /editar-cuenta/<id>  → editar la cuenta con ese id.
// Según el tipo de cuenta, también pide la TAE (cuentas remuneradas) o la
// rentabilidad esperada (cuentas de inversión).
// =============================================================================

// Navegación: router para volver atrás, Stack para el título y el hook de parámetros.
import { router, Stack, useLocalSearchParams } from 'expo-router';
// useState guarda lo que el usuario va escribiendo.
import { useState } from 'react';
// Componentes básicos de React Native.
import { Pressable, Text, View } from 'react-native';

// Componentes compartidos.
import { Boton } from '@/compartido/componentes/Boton';
import { CampoTexto } from '@/compartido/componentes/CampoTexto';
import { Icono } from '@/compartido/componentes/Icono';
import { Pantalla } from '@/compartido/componentes/Pantalla';
import { SelectorOpciones } from '@/compartido/componentes/SelectorOpciones';
import { Tarjeta } from '@/compartido/componentes/Tarjeta';
// IBAN: mostrar con espacios.
import { formatearIban } from './iban';
// Funciones de formato de importes.
import { importeATexto } from '@/compartido/formato';
// Tema visual.
import { crearEstilos, espacio, radio, tipografia, useTema } from '@/compartido/tema';
// Utilidades: crear ids y pedir confirmación.
import { confirmar, crearId } from '@/compartido/utilidades';
// Fecha de hoy.
import { hoyTexto } from '@/compartido/fechas';
// Datos de la app.
import { useAlmacen } from '@/datos/almacen';
// Valor de la cartera de inversión de la cuenta.
import { posicionesDeCuenta, valorCartera } from '@/features/cartera/calculos';
// Campos de cuenta remunerada e inversión.
import { CamposRendimiento } from './CamposRendimiento';
// Reglas del formulario: errores y cuenta lista para guardar.
import { prepararCuenta } from './formulario';
// Saber si una cuenta ya era remunerada.
import { esRemunerada } from './intereses';
// Tipos y listas de cuentas.
import { COLORES_CUENTA, TIPOS_CUENTA, TONOS_CUENTA, type FrecuenciaIntereses, type TipoCuenta } from './tipos';
// Campo para importes (se tapa en modo privado mientras no se escribe en él).
import { CampoImporte } from '@/features/privacidad/CampoImporte';
// Traducción de los textos de la pantalla al idioma elegido.
import { t } from '@/compartido/idioma/traducir';

// Componente del formulario.
export default function FormularioCuenta() {
  // Colores y textos del modo actual (claro u oscuro).
  const { colores, texto } = useTema();
  // Estilos del modo actual.
  const estilos = useEstilos();
  // Leemos el parámetro "id" de la ruta ('nueva' o el id de la cuenta).
  const { id, tipo: tipoPedido } = useLocalSearchParams<{ id: string; tipo?: TipoCuenta }>();
  // Lista de cuentas.
  const cuentas = useAlmacen((estado) => estado.cuentas);
  // Acción para guardar una cuenta.
  const guardarCuenta = useAlmacen((estado) => estado.guardarCuenta);
  // Acción para eliminar una cuenta.
  const eliminarCuenta = useAlmacen((estado) => estado.eliminarCuenta);
  // Inversiones, precios y moneda (para las cuentas con cartera).
  const posiciones = useAlmacen((estado) => estado.posiciones);
  const precios = useAlmacen((estado) => estado.precios); // Precios de mercado.
  const moneda = useAlmacen((estado) => estado.moneda); // Moneda de la app.
  // Si estamos editando, esta es la cuenta original (si no, undefined).
  const existente = cuentas.find((cuenta) => cuenta.id === id);

  // Inversiones de esta cuenta.
  const suyas = existente ? posicionesDeCuenta(posiciones, existente.id) : [];
  // ¿Tiene cartera? Entonces el saldo es solo el efectivo y el tipo no se puede cambiar.
  const conCartera = suyas.length > 0;

  // Estado de cada campo, con su valor inicial (el de la cuenta o uno vacío).
  const [nombre, setNombre] = useState(existente?.nombre ?? ''); // Nombre.
  const [banco, setBanco] = useState(existente?.banco ?? ''); // Banco.
  const [iban, setIban] = useState(existente?.iban ? formatearIban(existente.iban) : ''); // IBAN (opcional).
  const [tipo, setTipo] = useState<TipoCuenta>(existente?.tipo ?? (tipoPedido === 'inversion' ? 'inversion' : 'corriente')); // Tipo (o el que pida la ruta).
  const [saldo, setSaldo] = useState(existente ? importeATexto(existente.saldo) : ''); // Saldo como texto.
  // Color: el de la cuenta, o uno distinto para cada cuenta nueva.
  const [color, setColor] = useState(existente?.color ?? COLORES_CUENTA[cuentas.length % COLORES_CUENTA.length]);
  // Cuenta remunerada: interruptor y TAE (como texto).
  const [remunerada, setRemunerada] = useState(existente ? esRemunerada(existente) : false); // Interruptor.
  const [tae, setTae] = useState(existente?.tae ? importeATexto(existente.tae) : ''); // TAE.
  // Cada cuánto paga el banco los intereses (cada día si no se había indicado).
  const [frecuencia, setFrecuencia] = useState<FrecuenciaIntereses>(existente?.abonoIntereses ?? 'diaria');
  // Inversión: rentabilidad anual esperada (como texto).
  const [rentabilidad, setRentabilidad] = useState(
    existente?.rentabilidadEsperada != null ? importeATexto(existente.rentabilidadEsperada) : '', // Valor guardado o vacío.
  );
  // Aportación mensual para la previsión (como texto).
  const [aportacion, setAportacion] = useState(existente?.aportacionMensual ? importeATexto(existente.aportacionMensual) : '');
  // ¿Se descuenta el IRPF en la previsión?
  const [irpf, setIrpf] = useState(existente?.irpf === true);
  // Indica si el usuario ya intentó guardar (para mostrar errores solo a partir de entonces).
  const [intentado, setIntentado] = useState(false);

  // Cuenta preparada con lo escrito: errores de cada campo y la cuenta lista para guardar (ver formulario.ts).
  const preparada = prepararCuenta(
    { nombre, banco, iban, tipo, saldo, color, remunerada, tae, frecuencia, rentabilidad, aportacion, irpf }, // Lo escrito.
    existente, // Cuenta que se edita (o undefined al crear).
    hoyTexto(), // Hoy.
    crearId, // Id para una cuenta nueva.
  );
  // Errores de cada campo (se muestran solo tras intentar guardar).
  const errores = preparada.errores;

  // Se ejecuta al pulsar "Guardar".
  function guardar() {
    // Marcamos que se ha intentado guardar, para mostrar errores.
    setIntentado(true);
    // Si hay algún error, no hay cuenta y no guardamos.
    if (!preparada.cuenta) return;
    // Guardamos la cuenta.
    guardarCuenta(preparada.cuenta);
    // Cerramos el formulario y volvemos a la pantalla anterior.
    router.back();
  }

  // Se ejecuta al pulsar "Eliminar cuenta".
  async function eliminar() {
    // Solo se puede eliminar una cuenta que exista.
    if (!existente) return;
    // Pedimos confirmación al usuario.
    const aceptado = await confirmar(
      t('Eliminar cuenta'), // Título.
      [
        t('¿Seguro que quieres eliminar «{0}»? Los movimientos que la usaban se conservan, pero sin cuenta asociada.', existente.nombre), // Mensaje.
        conCartera ? t('Su cartera de inversión también se borrará.') : '', // Aviso de la cartera.
      ].filter(Boolean).join(' '), // Las dos frases juntas.
    );
    // Si no acepta, no hacemos nada.
    if (!aceptado) return;
    // Eliminamos la cuenta.
    eliminarCuenta(existente.id);
    // Volvemos a la página de Inicio (la pantalla de la cuenta ya no tiene sentido).
    router.dismissTo('/');
  }

  // Dibujamos el formulario.
  return (
    // Pantalla con scroll.
    <Pantalla>
      {/* Título de la ventana según si creamos o editamos. */}
      <Stack.Screen options={{ title: existente ? t('Editar cuenta') : t('Nueva cuenta') }} />
      {/* Tarjeta con los campos. */}
      <Tarjeta>
        {/* Campo del nombre. */}
        <CampoTexto
          etiqueta={t('Nombre')}
          valor={nombre}
          onCambiar={setNombre}
          placeholder={t('Ej.: Cuenta nómina')}
          error={intentado ? errores.nombre : null}
        />
        {/* Campo del banco. */}
        <CampoTexto etiqueta={t('Banco (opcional)')} valor={banco} onCambiar={setBanco} placeholder={t('Ej.: BBVA, Santander, ING...')} />
        {/* Campo del IBAN (opcional). */}
        <CampoTexto
          etiqueta={t('IBAN (opcional)')}
          valor={iban}
          onCambiar={setIban}
          placeholder="ES12 3456 7890 1234 5678 9012"
          error={intentado ? errores.iban : null}
          ayuda={t('Al importar extractos, sirve para reconocer esta cuenta y saber qué transferencias son entre tus cuentas (no cuentan como gasto).')}
        />
        {/* Selector del tipo de cuenta. */}
        <SelectorOpciones
          etiqueta={t('Tipo de cuenta')}
          opciones={TIPOS_CUENTA.map((t) => ({ valor: t.valor, etiqueta: t.etiqueta, icono: t.icono, color: t.color }))}
          valor={tipo}
          onCambiar={(nuevo) => { // Al elegir un tipo.
            // Con cartera, la cuenta tiene que seguir siendo de inversión.
            if (!conCartera || nuevo === 'inversion') setTipo(nuevo);
          }}
        />
        {/* Por qué no se puede cambiar el tipo. */}
        {conCartera ? <Text style={texto.secundario}>{t('Para cambiar el tipo de cuenta, antes hay que quitar la cartera.')}</Text> : null}
        {/* Campo del saldo actual. */}
        <CampoImporte
          etiqueta={conCartera ? t('Efectivo sin invertir') : t('Saldo actual')} // Nombre del campo según haya cartera.
          valor={saldo}
          onCambiar={setSaldo}
          placeholder="0,00"
          error={intentado ? errores.saldo : null}
          ayuda={ // Ayuda según el caso.
            conCartera // ¿Con cartera?
              ? t('El valor de tu cartera se suma aparte.') // El valor se suma aparte.
              : !existente && tipo === 'inversion' // ¿Cuenta de inversión nueva?
                ? t('Pon lo que vale hoy. Luego podrás añadir la cartera.') // Qué escribir.
                : t('El dinero que hay ahora mismo en la cuenta. Puedes corregirlo cuando quieras.') // La ayuda de siempre.
          }
        />
        {/* Selector de color: doce colores en tres tonos (claros, medios y oscuros). */}
        <Text style={estilos.etiqueta}>{t('Color')}</Text>
        {TONOS_CUENTA.map((grupo) => (
          // Un grupo por tono.
          <View key={grupo.tono} style={estilos.grupoColores}>
            {/* Nombre del tono. */}
            <Text style={texto.secundario}>{grupo.tono}</Text>
            {/* Círculos del tono. */}
            <View style={estilos.colores}>
              {grupo.colores.map((opcion) => (
                // Círculo de color; si está elegido, muestra una marca.
                <Pressable
                  key={opcion.color} // Clave única.
                  onPress={() => setColor(opcion.color)} // Al tocar, elegimos ese color.
                  accessibilityRole="radio" // Es una opción de una lista.
                  aria-checked={opcion.color === color} // Si está elegido.
                  accessibilityLabel={opcion.nombre} // Nombre del color para lectores de pantalla.
                  style={[estilos.circulo, { backgroundColor: opcion.color }, opcion.color === color && estilos.circuloElegido]} // Círculo.
                >
                  {/* Marca de "elegido". */}
                  {opcion.color === color ? <Icono nombre="checkmark" color={grupo.marca} /> : null}
                </Pressable>
              ))}
            </View>
          </View>
        ))}
      </Tarjeta>
      {/* Campos de cuenta remunerada o de inversión (según el tipo). */}
      <CamposRendimiento
        tipo={tipo}
        saldo={(preparada.saldo ?? 0) + valorCartera(suyas, precios, moneda)} // Saldo para la previsión: efectivo más cartera.
        remunerada={remunerada}
        onRemunerada={setRemunerada}
        tae={tae}
        onTae={setTae}
        frecuencia={frecuencia}
        onFrecuencia={setFrecuencia}
        errorTae={intentado ? errores.tae : null}
        rentabilidad={rentabilidad}
        onRentabilidad={setRentabilidad}
        errorRentabilidad={intentado ? errores.rentabilidad : null}
        aportacion={aportacion}
        onAportacion={setAportacion}
        errorAportacion={intentado ? errores.aportacion : null}
        irpf={irpf}
        onIrpf={setIrpf}
      />
      {/* Botón de guardar. */}
      <Boton titulo={t('Guardar')} icono="checkmark" onPress={guardar} />
      {/* Botón de eliminar, solo si estamos editando. */}
      {existente ? <Boton titulo={t('Eliminar cuenta')} icono="trash-outline" variante="peligro" onPress={eliminar} /> : null}
      {/* Nota aclaratoria sobre la privacidad. */}
      <View style={estilos.nota}>
        {/* Icono de candado. */}
        <Icono nombre="lock-closed-outline" tamano={16} color={colores.textoSecundario} />
        {/* Texto de la nota. */}
        <Text style={[texto.secundario, estilos.flexible]}>
          {t('Tus datos se guardan cifrados. La app nunca te pedirá las claves de tu banco.')}</Text>
      </View>
    </Pantalla>
  );
}

// Estilos del formulario (cambian con el modo claro u oscuro).
const useEstilos = crearEstilos((c) => ({
  // Etiqueta "Color" (como la de los campos).
  etiqueta: { fontSize: tipografia.pequeno, fontWeight: '600', color: c.textoSecundario },
  // Grupo de un tono (nombre y círculos).
  grupoColores: { gap: espacio.xs },
  // Círculos de color: siempre 6 por fila (6 · 36 + 5 · 10 = 266 px), dos filas por tono.
  colores: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, maxWidth: 266 },
  // Círculo de color liso con una sombra pequeña.
  circulo: { boxShadow: `0 1px 2px ${c.sombraContacto}`, width: 36, height: 36, borderRadius: radio.total, alignItems: 'center', justifyContent: 'center' },
  // Círculo elegido: borde del color del texto para que se note en cualquier tono.
  circuloElegido: { borderWidth: 2, borderColor: c.texto },
  // Fila de la nota.
  nota: { flexDirection: 'row', gap: espacio.s, alignItems: 'flex-start' },
  // Elemento que ocupa el espacio sobrante.
  flexible: { flex: 1 },
}));
