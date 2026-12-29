// =============================================================================
// ASISTENTE · CUENTAS, SALDOS, INTERESES Y PREVISIÓN
// =============================================================================

// Ayuda para añadir el tema.
import { conTema } from './crear';

// Entradas sobre cuentas.
export const CUENTAS = conTema('cuentas', [
  // Las cuentas en general.
  {
    id: 'cuentas-que-son',
    preguntas: ['Cuentas', '¿Para qué sirven las cuentas?', '¿Qué es una cuenta en la app?', 'Mis cuentas bancarias', 'Gestionar cuentas'],
    claves: ['cuentas'],
    respuesta: 'Cada **cuenta** es un sitio donde tienes dinero: tu cuenta nómina, una de ahorro, el bróker, el efectivo de la cartera... La app suma todas en **Inicio** y te enseña cómo se reparte tu dinero. Cada gasto o ingreso que apuntas en una cuenta cambia su saldo. Se gestionan desde **Inicio** o desde **Ajustes → Tu dinero → Configuración de cuentas**.',
    ir: 'inicio',
    relacionadas: ['cuenta-anadir', 'cuenta-tipos', 'cuenta-editar-saldo'],
  },
  // Añadir una cuenta.
  {
    id: 'cuenta-anadir',
    preguntas: ['¿Cómo añado una cuenta?', 'Crear una cuenta nueva', 'Añadir mi banco', 'Meter otra cuenta', 'Agregar cuenta bancaria', 'Nueva cuenta', 'Añadir la cuenta de ahorro'],
    claves: ['anadir cuenta', 'nueva cuenta'],
    respuesta: 'En **Inicio**, desliza la fila de tus cuentas hasta el final y toca la ficha **Añadir cuenta** (o **Añadir mi primera cuenta** si aún no tienes ninguna). También desde **Ajustes → Tu dinero → Configuración de cuentas → Añadir cuenta**. Escribe un nombre, el tipo (corriente, ahorro, inversión, efectivo u otra), el **saldo actual** y, si quieres, el banco, el IBAN y un color.',
    ir: 'nuevaCuenta',
    relacionadas: ['cuenta-tipos', 'cuenta-iban', 'cuenta-remunerada'],
  },
  // Tipos de cuenta.
  {
    id: 'cuenta-tipos',
    preguntas: ['¿Qué tipos de cuenta hay?', '¿Qué tipo de cuenta elijo?', 'Diferencia entre cuenta corriente y de ahorro', '¿Qué es una cuenta corriente?', 'Tipo de cuenta'],
    claves: ['tipo', 'corriente', 'tipos'],
    respuesta: 'Hay 5 tipos:\n• **Corriente**: la del día a día, donde cobras y pagas.\n• **Ahorro**: tu colchón; si da intereses, activa «Cuenta remunerada» y pon su TAE.\n• **Inversión**: bróker, fondos, acciones; puedes detallar tu cartera para verla a precio de mercado.\n• **Efectivo**: el dinero de la cartera.\n• **Otra**: cualquier cosa que no encaje.\nEl tipo sirve para agrupar tu dinero en Inicio y para la previsión.', // Respuesta.
    relacionadas: ['cuenta-anadir', 'cuenta-remunerada', 'cuenta-inversion'],
  },
  // Editar el saldo.
  {
    id: 'cuenta-editar-saldo',
    preguntas: ['¿Cómo cambio el saldo de una cuenta?', 'Corregir el saldo', 'El saldo no es el del banco', 'Actualizar el saldo', 'Ajustar el dinero de una cuenta', 'Poner el saldo real', 'Editar una cuenta'],
    claves: ['saldo', 'editar cuenta', 'corregir'],
    respuesta: 'Toca la cuenta (en **Inicio**) y luego **Editar cuenta**. Cambia el **Saldo actual** por el que te marca el banco y guarda. Cambiar el saldo a mano **no crea ningún gasto ni ingreso**: es la forma de cuadrarlo cuando quieras. En una cuenta de inversión con cartera, el saldo es solo el **efectivo**: las inversiones se suman aparte.', // Respuesta.
    ir: 'inicio',
    relacionadas: ['saldo-no-cuadra', 'conectar-banco'],
  },
  // Borrar una cuenta.
  {
    id: 'cuenta-borrar',
    preguntas: ['¿Cómo borro una cuenta?', 'Eliminar una cuenta', 'Quitar una cuenta que ya no uso', 'He cerrado una cuenta en el banco', 'Borrar cuenta'],
    claves: ['borrar cuenta', 'eliminar cuenta'],
    respuesta: 'Abre la cuenta (en **Inicio** o en **Ajustes → Tu dinero → Configuración de cuentas**), toca **Editar cuenta** y, abajo del todo, **Eliminar cuenta**. Te pedirá confirmación. Sus movimientos se quedan en tu historial (sin cuenta), así no se descuadran tus resúmenes de meses pasados.',
    relacionadas: ['cuenta-editar-saldo', 'cuenta-anadir'],
  },
  // Cambiar el color.
  {
    id: 'cuenta-color',
    preguntas: ['¿Cómo cambio el color de una cuenta?', 'Color de la cuenta', 'Personalizar una cuenta', 'Cambiar el nombre de una cuenta'],
    claves: ['color', 'nombre', 'personalizar'],
    respuesta: 'Abre la cuenta → **Editar cuenta**. Ahí puedes cambiar el nombre, el banco, el tipo y elegir entre **36 colores**. El color se usa en el gráfico de anillo de Inicio y en las listas.',
    relacionadas: ['cuenta-editar-saldo'],
  },
  // IBAN.
  {
    id: 'cuenta-iban',
    preguntas: ['¿Para qué sirve el IBAN?', '¿Es seguro poner el IBAN?', 'Ver el IBAN completo', 'El IBAN no es válido', '¿Dónde pongo el número de cuenta?'],
    claves: ['iban', 'numero de cuenta'],
    respuesta: 'El **IBAN es opcional**. Sirve para que, al importar un extracto, la app reconozca la cuenta sola y sepa qué transferencias son entre tus propias cuentas (que no cuentan como gasto). Se guarda cifrado en tu móvil. La app comprueba sus dígitos de control: si dice que no es válido, revisa que no falte ni sobre ningún número. En la pantalla de la cuenta, toca el IBAN para verlo completo.',
    relacionadas: ['extracto-importar', 'datos-donde'],
  },
  // Cuenta remunerada.
  {
    id: 'cuenta-remunerada',
    preguntas: ['¿Cómo pongo una cuenta remunerada?', 'Mi cuenta da intereses', 'Poner la TAE de mi cuenta', 'Cuenta con intereses', 'Configurar los intereses de la cuenta de ahorro', 'Cuenta de Trade Republic o Revolut'],
    claves: ['remunerada', 'tae', 'intereses'],
    respuesta: 'Abre la cuenta → **Editar cuenta** → activa **Cuenta remunerada**. Escribe la **TAE** que indica tu banco (por ejemplo 2,27) y **cada cuánto te paga los intereses** (cada día, cada mes, cada 3 o 6 meses o una vez al año). La app suma sola los intereses al saldo el día que los paga el banco y los apunta como ingreso en «Intereses y dividendos».',
    relacionadas: ['intereses-como', 'tae', 'prevision-cuenta'],
  },
  // Cómo calcula los intereses.
  {
    id: 'intereses-como',
    preguntas: ['¿Cómo calcula la app los intereses?', 'Los intereses no se suman', '¿Cuándo se suman los intereses?', 'Intereses diarios', '¿Por qué los intereses son tan pocos?', 'No me aparecen los intereses'],
    claves: ['intereses', 'abono', 'diarios'],
    respuesta: 'Con la **TAE** y el saldo de cada día, la app calcula lo que gana la cuenta y lo **suma al saldo el día en que paga tu banco**: si es cada día, al día siguiente; si es cada mes, el último día del mes; trimestral, en marzo, junio, septiembre y diciembre... Todos los intereses de un mes van en un único ingreso en la categoría **Intereses y dividendos**. Si no ves nada, revisa que la cuenta tenga activada «Cuenta remunerada» con su TAE y que ya haya llegado el día de abono.',
    relacionadas: ['cuenta-remunerada', 'intereses', 'tae'],
  },
  // Cuenta de inversión.
  {
    id: 'cuenta-inversion',
    preguntas: ['¿Cómo añado mi cuenta de inversión?', 'Poner mi bróker', 'Añadir mis fondos', 'Cuenta de inversión', 'Rentabilidad esperada', '¿Qué rentabilidad pongo?', 'Meter mi cartera de acciones'],
    claves: ['broker', 'rentabilidad esperada', 'inversion'],
    respuesta: 'Crea una cuenta de tipo **Inversión**. Su **saldo** es el efectivo que tienes sin invertir. Dentro puedes **importar el PDF de MyInvestor** o **añadir a mano** tus fondos, ETF, acciones o cripto, y su valor se actualiza solo con los precios de mercado (en la web app). Si prefieres no detallarlos, pon el valor total como saldo y cámbialo tú desde **Editar cuenta**. La **Rentabilidad anual esperada** (por ejemplo, un 5–7 %, **no garantizada**) y la **Aportación mensual** sirven para la previsión a 3, 6 y 12 meses.', // Respuesta.
    ir: 'nuevaCuenta',
    relacionadas: ['cartera-importar', 'cartera-anadir-mano', 'prevision-cuenta'], // Para seguir.
  },
  // Aportación mensual.
  {
    id: 'aportacion-mensual',
    preguntas: ['¿Qué es la aportación mensual?', 'Aportar cada mes a una cuenta', '¿La aportación mensual mueve dinero?', 'Aportación periódica en la app'],
    claves: ['aportacion', 'aportar'],
    respuesta: 'Es el dinero que **piensas añadir cada mes** a una cuenta de ahorro o inversión. **Solo se usa para la previsión** (para estimar cuánto tendrás dentro de 3, 6 o 12 meses): no mueve dinero ni cambia el saldo. Cuando hagas la aportación de verdad desde otra cuenta tuya, apúntala como **Transferencia** (botón **+** → Transferencia).',
    relacionadas: ['prevision-cuenta', 'aportaciones-periodicas'],
  },
  // Previsión de una cuenta.
  {
    id: 'prevision-cuenta',
    preguntas: ['¿Qué es la previsión de una cuenta?', '¿Cuánto tendré dentro de un año?', 'Previsión a 12 meses', '¿Cómo se calcula la previsión?', 'No me sale la previsión', 'Gráfico de previsión'],
    claves: ['prevision', 'dentro de', 'futuro'],
    respuesta: 'En las cuentas **remuneradas** (con TAE) y de **inversión** (con rentabilidad esperada), la pantalla de la cuenta muestra la tarjeta **Previsión**: cuánto tendrías dentro de **3, 6 y 12 meses** con interés compuesto, sumando la aportación mensual y, si lo activas, restando el IRPF. Toca o arrastra el dedo por el gráfico para ver cada mes. Si no aparece, edita la cuenta y añade la TAE o la rentabilidad.',
    relacionadas: ['interes-compuesto', 'cuenta-irpf', 'evolucion-dinero'],
  },
  // Descontar IRPF en una cuenta.
  {
    id: 'cuenta-irpf',
    preguntas: ['¿Qué hace «Descontar IRPF»?', 'Activar el IRPF en una cuenta', 'Previsión después de impuestos', 'Impuestos a pagar en la cuenta', '¿Por qué baja la previsión con el IRPF?'],
    claves: ['descontar irpf', 'con irpf'],
    respuesta: 'En las cuentas remuneradas o de inversión puedes activar **Descontar IRPF**. Así la previsión y el gráfico muestran el saldo **después de impuestos**, y aparece la tarjeta **Impuestos a pagar (IRPF)** con el desglose por tramos (19 % hasta 6.000 € de ganancia, 21 % hasta 50.000 €...). Es una estimación: **no cambia el saldo real**.',
    relacionadas: ['irpf-ahorro', 'calc-irpf', 'prevision-cuenta'],
  },
  // Evolución del dinero total.
  {
    id: 'evolucion-dinero',
    preguntas: ['¿Cuánto dinero tendré en 5 años?', 'Evolución de mi dinero', 'Gráfico de evolución', '¿Cómo veo la evolución de mi patrimonio?', 'Proyección de mi dinero total'],
    claves: ['evolucion', 'patrimonio', 'anos'],
    respuesta: 'En **Inicio**, **toca el bloque del dinero total** y se abre debajo la **evolución de tu dinero**: cuánto tendrías dentro de 6 meses, 1, 3 o 5 años con la TAE de tus cuentas remuneradas y la rentabilidad de tus inversiones (con sus aportaciones y el IRPF si lo activaste), comparado con lo que tendrías sin intereses. Vuelve a tocarlo para cerrarlo.',
    ir: 'inicio',
    relacionadas: ['prevision-cuenta', 'interes-compuesto'],
  },
  // Saldo negativo y tarjeta de crédito.
  {
    id: 'tarjeta-credito-app',
    preguntas: ['¿Cómo apunto una tarjeta de crédito?', 'Saldo negativo', 'Cuenta en números rojos', 'Mi cuenta está en negativo', 'Tarjeta de crédito en la app', 'Deuda de la tarjeta'],
    claves: ['tarjeta', 'credito', 'negativo', 'numeros rojos'],
    respuesta: 'Puedes crear una cuenta de tipo **Otra** para la tarjeta de crédito y apuntar en ella los gastos que pagas con tarjeta: su saldo irá en **negativo** (lo que debes). Inicio te avisa cuando alguna cuenta está en negativo. Cuando pagues la tarjeta, apunta una **Transferencia** desde tu cuenta corriente a la cuenta de la tarjeta (así no cuenta como gasto dos veces).',
    ir: 'nuevaTransferencia',
    relacionadas: ['transferencia-entre-cuentas', 'tarjeta-credito'],
  },
  // Transferencias entre mis cuentas.
  {
    id: 'transferencia-entre-cuentas',
    preguntas: ['¿Cómo paso dinero de una cuenta a otra?', 'Transferencia entre mis cuentas', 'Mover dinero a la cuenta de ahorro', 'Traspaso entre cuentas', 'He pasado dinero al bróker', '¿Una transferencia a mi ahorro es un gasto?'],
    claves: ['transferencia', 'traspaso', 'mover'],
    respuesta: 'Pasar dinero entre **tus propias cuentas no es un gasto ni un ingreso**, así que no lo apuntes como gasto (si no, la app pensaría que has gastado). Toca el botón **+** → **Transferencia** (o, dentro de una cuenta, **Transferir a otra cuenta**), escribe el importe y elige **Desde** y **Hacia**: se resta de una y se suma a la otra. Al importar un extracto, la app ya detecta estos traspasos y no los cuenta como gasto.',
    ir: 'nuevaTransferencia',
    relacionadas: ['cuenta-editar-saldo', 'extracto-importar'],
  },
  // Efectivo.
  {
    id: 'efectivo',
    preguntas: ['¿Cómo controlo el efectivo?', 'He sacado dinero del cajero', 'Gastos en efectivo', 'Apuntar el dinero de la cartera', 'Retirar dinero del cajero'],
    claves: ['efectivo', 'cajero', 'metalico'],
    respuesta: 'Crea una cuenta de tipo **Efectivo**. Cuando saques dinero del cajero, apunta una **Transferencia** (botón **+**) desde tu cuenta corriente a la de efectivo: no es un gasto. Luego, cada gasto que pagues en efectivo apúntalo en Movimientos eligiendo esa cuenta, y su saldo bajará solo.',
    ir: 'nuevaTransferencia',
    relacionadas: ['transferencia-entre-cuentas', 'gasto-apuntar'],
  },
  // Gráfico de anillo.
  {
    id: 'grafico-anillo',
    preguntas: ['¿Qué es el gráfico de anillo de Inicio?', 'Cómo se reparte tu dinero', 'Gráfico redondo de las cuentas', 'Porcentaje de cada cuenta'],
    claves: ['anillo', 'reparte tu dinero'],
    respuesta: 'En **Inicio**, el gráfico de anillo muestra **qué parte de tu dinero está en cada cuenta**, con su color. Debajo, la leyenda da el saldo y el porcentaje de cada una, y la fila deslizable de fichas ordena tus cuentas de más a menos dinero. Toca una ficha para abrir la cuenta.',
    ir: 'inicio',
    relacionadas: ['cuentas-lista'],
  },
  // Detalle de una cuenta.
  {
    id: 'pantalla-cuenta',
    preguntas: ['¿Qué hay dentro de una cuenta?', 'Ver los movimientos de una cuenta', 'Pantalla de la cuenta', 'Abrir una cuenta', 'Últimos movimientos de la cuenta'],
    claves: ['dentro', 'detalle'],
    respuesta: 'Al tocar una cuenta ves su **saldo**, el IBAN, la TAE y cada cuánto paga intereses y, justo debajo, el botón **Transferir a otra cuenta** (si tienes al menos dos). Después, la **previsión** (si es remunerada o de inversión), sus **ingresos y gastos fijos** y sus **últimos movimientos**. Abajo están **Importar extracto (PDF)** y **Editar cuenta**.',
    relacionadas: ['prevision-cuenta', 'extracto-importar', 'cuenta-editar-saldo'],
  },
]);
