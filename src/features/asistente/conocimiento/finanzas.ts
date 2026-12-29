// =============================================================================
// ASISTENTE · FINANZAS PERSONALES
// -----------------------------------------------------------------------------
// Presupuesto, ahorro, deudas, vivienda y conceptos básicos. Son explicaciones
// generales: no sustituyen el consejo de un profesional.
// =============================================================================

// Ayuda para añadir el tema.
import { conTema } from './crear';

// Entradas de finanzas personales.
export const FINANZAS = conTema('finanzas', [
  // Presupuesto.
  {
    id: 'presupuesto',
    preguntas: ['¿Cómo hago un presupuesto?', '¿Qué es un presupuesto personal?', 'Organizar mis finanzas', 'Controlar mis gastos', '¿Cómo empiezo a controlar mi dinero?', 'Planificar mi dinero'],
    claves: ['presupuesto', 'organizar', 'controlar', 'planificar'],
    respuesta: 'Un presupuesto es decidir **antes** a qué va cada euro. Con la app:\n1. Apunta lo que **ingresas** cada mes y tus **gastos fijos** (Plan).\n2. Elige un **reparto** de gasto, ahorro e inversión (Ajustes → Tu dinero → Plantillas del reparto).\n3. **Apunta cada gasto** (o importa el extracto) para ver cuánto te queda.\n4. A fin de mes, mira en qué se fue el dinero y ajusta.\nLa clave no es que sea perfecto, sino **revisarlo cada mes**.',
    relacionadas: ['regla-50-30-20', 'primeros-pasos', 'consejos-ahorrar'],
  },
  // Regla 50/30/20.
  {
    id: 'regla-50-30-20',
    preguntas: ['¿Qué es la regla 50/30/20?', 'Regla del 50 30 20', 'Método 50-30-20', '¿Cómo funciona el 50/30/20?'],
    claves: ['50/30/20', '50 30 20', 'regla'],
    respuesta: 'Reparte tus ingresos netos en:\n• **50 % necesidades**: vivienda, comida, transporte, facturas.\n• **30 % deseos**: ocio, restaurantes, viajes, caprichos.\n• **20 % ahorro**: colchón, inversión, pagar deudas.\nEn la app está como plantilla **Regla 50/30/20** (80 % gasto, porque necesidades y deseos salen de la parte de gasto, y 20 % ahorro).',
    ir: 'ajustes',
    relacionadas: ['reparto-que-es', 'reparto-plantilla-cual'],
  },
  // Fondo de emergencia.
  {
    id: 'fondo-emergencia',
    preguntas: ['¿Qué es un fondo de emergencia?', '¿Cuánto debería tener ahorrado?', '¿Cuánto debería tener de colchón?', 'Fondo de emergencia', '¿Cuánto dinero tener ahorrado por si acaso?', 'Colchón financiero', 'Dinero para imprevistos', '¿Dónde guardo el fondo de emergencia?'],
    claves: ['emergencia', 'colchon', 'imprevistos'],
    respuesta: 'Es dinero apartado **solo para imprevistos**: una avería, perder el trabajo, un gasto médico. Lo habitual es tener entre **3 y 6 meses de tus gastos** (más si eres autónomo o tienes ingresos irregulares). Guárdalo en una **cuenta remunerada o de ahorro** de fácil acceso, no invertido en bolsa. Es lo primero que conviene construir antes de invertir.',
    relacionadas: ['cuenta-remunerada', 'cuanto-ahorrar', 'calc-objetivo'],
  },
  // Qué hacer con el dinero ahorrado.
  {
    id: 'orden-prioridades',
    preguntas: ['¿Qué hago con mis ahorros?', 'Tengo dinero ahorrado, ¿qué hago con él?', '¿Qué hago con mi dinero?', 'Tengo dinero parado en el banco', 'Me ha sobrado dinero, ¿qué hago?', '¿Dónde meto mis ahorros?', 'Tengo 10.000 € y no sé qué hacer', 'Tengo 5.000 euros, ¿qué hago?'],
    claves: ['parado', 'que hago', 'ahorros'],
    respuesta: 'Un orden que funciona para casi todo el mundo:\n1. **Paga las deudas caras** (tarjetas revolving, préstamos al consumo).\n2. **Fondo de emergencia**: 3–6 meses de gastos en una cuenta remunerada.\n3. **Objetivos a menos de 3–5 años** (coche, viaje, entrada de un piso): cuenta remunerada, depósitos o Letras del Tesoro.\n4. **Largo plazo** (más de 5 años): **invierte**, por ejemplo en fondos indexados diversificados, con aportaciones cada mes.\nNo es una recomendación personal: depende de tu situación.',
    relacionadas: ['fondo-emergencia', 'invertir-que-es', 'deudas-pagar'],
  },
  // Cuánto ahorrar.
  {
    id: 'cuanto-ahorrar',
    preguntas: ['¿Cuánto debería ahorrar al mes?', '¿Qué porcentaje de mi sueldo ahorro?', '¿Es suficiente lo que ahorro?', '¿Cuánto se recomienda ahorrar?', '¿Cuánto debería ahorrar?', '¿Cuánto debo ahorrar?', '¿Cuánto hay que ahorrar?'],
    claves: ['cuanto ahorrar', 'porcentaje sueldo', 'suficiente'],
    respuesta: 'Una referencia habitual es ahorrar **al menos un 20 %** de lo que ingresas (sumando ahorro e inversión). Si ahora no llegas, empieza por un 5–10 % y súbelo cada vez que cobres más. Lo importante es la constancia: mejor 50 € todos los meses que 600 € un mes y nada el resto. Pregúntame «¿cuánto debería ahorrar este mes?» y te lo calculo con tu reparto.',
    relacionadas: ['objetivo-ahorro', 'pagarte-primero', 'reparto-plantilla-cual'],
  },
  // Consejos para ahorrar.
  {
    id: 'consejos-ahorrar',
    preguntas: ['¿Cómo puedo ahorrar más?', 'Consejos para ahorrar', 'Trucos para gastar menos', 'Quiero ahorrar dinero', 'No consigo ahorrar', 'Gastar menos dinero', '¿Cómo reduzco mis gastos?'],
    claves: ['ahorrar mas', 'consejos', 'trucos', 'gastar menos', 'reducir gastos'],
    respuesta: 'Lo que más funciona:\n• **Págate primero**: aparta el ahorro el día que cobras, no lo que sobre.\n• **Revisa los gastos fijos** una vez al año: luz, móvil, seguros, suscripciones.\n• Cuidado con los **gastos hormiga** (cafés, envíos, apps).\n• Haz la compra con lista y sin hambre.\n• Antes de un capricho grande, espera **48 horas**.\n• Mira cada mes en qué categoría se te va más el dinero.',
    relacionadas: ['categoria-top', 'gastos-hormiga', 'reducir-gastos-fijos'],
  },
  // Pagarte primero.
  {
    id: 'pagarte-primero',
    preguntas: ['¿Qué es págate primero?', 'Ahorro automático', 'Apartar el ahorro al cobrar', 'Transferencia automática al ahorro'],
    claves: ['pagate primero', 'automatico'],
    respuesta: '**Págate primero** significa apartar el ahorro **nada más cobrar**, antes de gastar nada, en vez de ahorrar «lo que sobre» (que suele ser nada). Lo más cómodo es programar en tu banco una **transferencia automática** el día de la nómina a tu cuenta de ahorro o inversión, por el importe de tu reparto.',
    relacionadas: ['cuanto-ahorrar', 'objetivo-ahorro'],
  },
  // Gastos hormiga.
  {
    id: 'gastos-hormiga',
    preguntas: ['¿Qué son los gastos hormiga?', 'Pequeños gastos que suman mucho', 'Cafés y caprichos diarios', 'Gastos pequeños'],
    claves: ['hormiga', 'pequenos', 'cafe'],
    respuesta: 'Son gastos pequeños y frecuentes que casi no notas: el café de cada día, snacks, envíos, apps, comisiones. Uno solo no importa, pero **3 € al día son unos 1.100 € al año**. Apúntalos durante un mes y mira la categoría en Resumen: es la forma más rápida de detectarlos.',
    relacionadas: ['consejos-ahorrar', 'categoria-top'],
  },
  // Reducir gastos fijos.
  {
    id: 'reducir-gastos-fijos',
    preguntas: ['¿Cómo reduzco mis gastos fijos?', 'Bajar la factura de la luz', 'Ahorrar en suscripciones', 'Gastos fijos muy altos', 'Revisar mis recibos'],
    claves: ['reducir fijos', 'factura', 'suscripciones', 'tarifa'],
    respuesta: 'Revisa una vez al año:\n• **Luz y gas**: compara tarifas y la potencia contratada.\n• **Móvil e internet**: suele haber ofertas mejores que la tuya.\n• **Seguros**: pide presupuesto a otras aseguradoras antes de renovar.\n• **Suscripciones**: cancela las que no usaste el último mes.\n• **Banco**: evita cuentas con comisiones.\nEn **Plan** ves todos tus fijos juntos con su total.',
    ir: 'plan',
    relacionadas: ['fijos-superan', 'gastos-fijos'],
  },
  // Deudas: cómo pagarlas.
  {
    id: 'deudas-pagar',
    preguntas: ['¿Cómo salgo de deudas?', 'Deudas', 'Tengo muchas deudas', '¿Qué deuda pago primero?', 'Método bola de nieve', 'Método avalancha', 'Pagar préstamos más rápido'],
    claves: ['deuda', 'deudas', 'bola de nieve', 'avalancha', 'prestamo'],
    respuesta: 'Dos métodos conocidos (pagando siempre el mínimo de todas):\n• **Avalancha**: el dinero extra va a la deuda con **más interés**. Es la que menos intereses te hace pagar.\n• **Bola de nieve**: el dinero extra va a la deuda **más pequeña**. Ver cómo desaparecen motiva.\nAntes de nada, deja de generar deuda nueva (sobre todo de tarjetas revolving) y ten un pequeño colchón para no volver a endeudarte ante un imprevisto.',
    relacionadas: ['tarjeta-credito', 'fondo-emergencia', 'tae-tin'],
  },
  // Tarjeta de crédito y revolving.
  {
    id: 'tarjeta-credito',
    preguntas: ['¿Es mala la tarjeta de crédito?', '¿Qué es una tarjeta revolving?', 'Pago aplazado con la tarjeta', 'Tarjeta de crédito vs débito', 'Intereses de la tarjeta'],
    claves: ['revolving', 'tarjeta', 'credito', 'debito', 'aplazado'],
    respuesta: 'La tarjeta de crédito no es mala si **pagas todo a fin de mes** (modo «fin de mes», sin intereses). El problema son las **revolving** o el pago aplazado: cobran intereses muy altos (a menudo más del 20 % TAE) y la deuda casi no baja aunque pagues cada mes. Si tienes una, pásala a pago total en cuanto puedas.',
    relacionadas: ['deudas-pagar', 'tarjeta-credito-app'],
  },
  // TAE y TIN.
  {
    id: 'tae-tin',
    preguntas: ['¿Qué diferencia hay entre TAE y TIN?', '¿Qué es el TIN?', 'TIN vs TAE', '¿Por qué la TAE es distinta del TIN?'],
    claves: ['tin', 'tae', 'diferencia'],
    respuesta: 'El **TIN** (tipo de interés nominal) es el interés «puro» que pacta el banco. La **TAE** (tasa anual equivalente) incluye además **cada cuánto se pagan los intereses** y, en préstamos, las **comisiones**. Por eso la TAE es la que sirve para **comparar** productos: en un préstamo, cuanto más baja mejor; en una cuenta, cuanto más alta mejor.',
    relacionadas: ['tae', 'interes-compuesto'],
  },
  // TAE.
  {
    id: 'tae',
    preguntas: ['¿Qué es la TAE?', 'TAE', 'Significado de TAE', '¿Qué quiere decir la TAE de una cuenta?'],
    claves: ['tae'],
    respuesta: 'La **TAE** (Tasa Anual Equivalente) es lo que gana (o cuesta) tu dinero **en un año**, contando cada cuánto se pagan los intereses. Una cuenta al **2 % TAE** con 10.000 € te da unos **200 € al año** antes de impuestos (unos 162 € tras el 19 % de IRPF). En la app, pon la TAE de tus cuentas remuneradas y la app suma sola los intereses.',
    relacionadas: ['cuenta-remunerada', 'tae-tin', 'calc-interes'],
  },
  // Interés compuesto.
  {
    id: 'interes-compuesto',
    preguntas: ['¿Qué es el interés compuesto?', 'Interés compuesto', '¿Por qué es importante empezar pronto a invertir?', 'Interés sobre interés', 'Efecto bola de nieve del dinero'],
    claves: ['compuesto', 'interes sobre interes'],
    respuesta: 'Es ganar intereses **también sobre los intereses** que ya ganaste. Al principio se nota poco, pero con los años se acelera: 10.000 € al 7 % anual se convierten en unos **19.700 € en 10 años** y **76.000 € en 30 años**, sin añadir nada. Por eso **el tiempo** es el mejor aliado: empezar pronto importa más que empezar con mucho. Pídeme un cálculo, por ejemplo «interés compuesto de 5.000 € al 6 % durante 20 años».',
    relacionadas: ['calc-interes', 'regla-72', 'aportaciones-periodicas'],
  },
  // Regla del 72.
  {
    id: 'regla-72',
    preguntas: ['¿Qué es la regla del 72?', '¿En cuánto tiempo se duplica mi dinero?', 'Regla 72', 'Duplicar el dinero'],
    claves: ['72', 'duplica', 'duplicar'],
    respuesta: 'Divide **72 entre la rentabilidad anual** y te da, más o menos, los **años para duplicar** tu dinero. Al 6 % → 12 años; al 3 % → 24 años; al 9 % → 8 años. También sirve al revés: con una inflación del 3 %, tu dinero parado pierde la mitad de su valor en unos 24 años.',
    calculo: 'calc-72',
    relacionadas: ['interes-compuesto', 'inflacion'],
  },
  // Inflación.
  {
    id: 'inflacion',
    preguntas: ['¿Qué es la inflación?', '¿Cómo me afecta la inflación?', 'IPC', 'Mi dinero pierde valor', '¿Por qué no basta con ahorrar en la cuenta?'],
    claves: ['inflacion', 'ipc', 'pierde valor'],
    respuesta: 'La **inflación** es la subida general de los precios: con un 3 % de inflación, lo que hoy cuesta 100 € costará 103 € dentro de un año. El dinero **parado en una cuenta sin intereses pierde poder de compra** cada año. Por eso conviene que el colchón esté en una cuenta remunerada y que el dinero a largo plazo esté **invertido**, buscando una rentabilidad por encima de la inflación.',
    relacionadas: ['cuenta-remunerada', 'invertir-que-es', 'regla-72'],
  },
  // Cuenta remunerada vs depósito.
  {
    id: 'deposito',
    preguntas: ['¿Qué es un depósito a plazo fijo?', 'Diferencia entre depósito y cuenta remunerada', '¿Me conviene un depósito?', 'Plazo fijo'],
    claves: ['deposito', 'plazo fijo'],
    respuesta: 'En un **depósito a plazo fijo** dejas el dinero **bloqueado** un tiempo (6 meses, 1 año...) a cambio de un interés fijo. Una **cuenta remunerada** da intereses pero puedes sacar el dinero cuando quieras (y el banco puede cambiar el tipo). Para el fondo de emergencia, mejor la cuenta remunerada; para dinero que seguro no necesitarás en un plazo concreto, un depósito puede dar algo más.',
    relacionadas: ['cuenta-remunerada', 'fgd', 'letras-tesoro'],
  },
  // Fondo de Garantía de Depósitos.
  {
    id: 'fgd',
    preguntas: ['¿Qué pasa si quiebra mi banco?', '¿Qué es el Fondo de Garantía de Depósitos?', '¿Está protegido mi dinero en el banco?', 'Garantía de 100.000 euros', 'FGD'],
    claves: ['quiebra', 'garantia', 'fgd', '100000'],
    respuesta: 'En la Unión Europea, el dinero en cuentas y depósitos está protegido hasta **100.000 € por titular y por entidad** (en España, por el Fondo de Garantía de Depósitos). Si tienes más, repartirlo entre varios bancos te mantiene cubierto. Las inversiones (fondos, acciones) no están cubiertas por esa garantía, pero suelen estar **a tu nombre y separadas** del patrimonio del bróker.',
    relacionadas: ['deposito', 'broker-elegir'],
  },
  // Hipoteca fija o variable.
  {
    id: 'hipoteca',
    preguntas: ['¿Hipoteca fija o variable?', 'Hipoteca', '¿Qué es el Euríbor?', '¿Cómo funciona una hipoteca?', '¿Qué hipoteca me conviene?', 'Hipoteca mixta'],
    claves: ['hipoteca', 'euribor', 'fija', 'variable', 'mixta'],
    respuesta: '• **Fija**: pagas siempre la misma cuota, pase lo que pase con los tipos. Tranquilidad.\n• **Variable**: la cuota sigue al **Euríbor** (el tipo al que se prestan los bancos) más un diferencial; puede bajar o subir.\n• **Mixta**: fija unos años y luego variable.\nSi tu presupuesto no aguantaría una subida de cuota, la fija suele ser más prudente. Compara siempre la **TAE** y los productos vinculados (seguros, nómina).',
    relacionadas: ['vivienda-cuanto', 'tae-tin', 'amortizar'],
  },
  // Cuánto destinar a vivienda.
  {
    id: 'vivienda-cuanto',
    preguntas: ['¿Cuánto debería gastar en vivienda?', '¿Cuánto alquiler me puedo permitir?', '¿Qué hipoteca puedo pagar?', 'Porcentaje del sueldo para el alquiler'],
    claves: ['vivienda', 'alquiler', 'permitir'],
    respuesta: 'Como referencia, la vivienda (alquiler o hipoteca) **no debería superar el 30–35 % de tus ingresos netos**. Por encima, cuesta mucho ahorrar y cualquier imprevisto aprieta. Para comprar, además de la cuota, necesitarás ahorrado normalmente un **20 % del precio** más un **10–12 % de gastos e impuestos**.',
    relacionadas: ['hipoteca', 'alquilar-comprar'],
  },
  // Alquilar o comprar.
  {
    id: 'alquilar-comprar',
    preguntas: ['¿Es mejor alquilar o comprar?', '¿Me compro un piso?', 'Comprar casa o seguir de alquiler', '¿Alquilar es tirar el dinero?'],
    claves: ['alquilar o comprar', 'comprar piso', 'comprar casa'],
    respuesta: 'Depende. **Comprar** compensa si piensas quedarte muchos años (más de 7–10) en la misma ciudad, tienes la entrada ahorrada y la cuota es parecida al alquiler. **Alquilar** da flexibilidad y no inmoviliza tus ahorros, que puedes invertir. Alquilar no es tirar el dinero: pagas por un servicio, igual que en una hipoteca pagas intereses, IBI, comunidad y reparaciones.',
    relacionadas: ['vivienda-cuanto', 'hipoteca'],
  },
  // Amortizar hipoteca o invertir.
  {
    id: 'amortizar',
    preguntas: ['¿Amortizo la hipoteca o invierto?', '¿Me conviene amortizar anticipadamente?', 'Reducir cuota o plazo', 'Amortizar préstamo'],
    claves: ['amortizar', 'cuota o plazo', 'anticipadamente'],
    respuesta: 'Compara el **interés de tu deuda** con lo que esperas ganar invirtiendo (tras impuestos). Si tu hipoteca está a un 1–2 %, invertir a largo plazo suele salir mejor; si está al 4 % o más, o si es un préstamo personal caro, amortizar es una ganancia segura. Si amortizas, **reducir plazo** ahorra más intereses; **reducir cuota** da más margen cada mes. Ten antes tu colchón.',
    relacionadas: ['hipoteca', 'deudas-pagar', 'fondo-emergencia'],
  },
  // Sueldo bruto y neto.
  {
    id: 'bruto-neto',
    preguntas: ['¿Qué diferencia hay entre bruto y neto?', 'Sueldo bruto y neto', '¿Qué pongo en la app, bruto o neto?', 'Salario neto'],
    claves: ['bruto', 'neto'],
    respuesta: 'El **bruto** es tu sueldo antes de descuentos. El **neto** es lo que llega a tu cuenta, tras restar la **retención de IRPF** y la **Seguridad Social** (en torno a un 6,5 % para el trabajador). En la app, pon siempre el **neto**: es el dinero que de verdad puedes repartir.',
    relacionadas: ['sueldo-anadir', 'retencion-irpf'],
  },
  // Patrimonio neto.
  {
    id: 'patrimonio-neto',
    preguntas: ['¿Qué es el patrimonio neto?', '¿Cómo calculo mi patrimonio?', 'Mi riqueza total', 'Activos y pasivos'],
    claves: ['patrimonio', 'activos', 'pasivos'],
    respuesta: 'Tu **patrimonio neto** es todo lo que tienes (cuentas, inversiones, casa...) **menos** todo lo que debes (hipoteca, préstamos, tarjetas). En la app, el dinero total de Inicio ya resta las cuentas en negativo. Si quieres incluir una deuda, puedes crear una cuenta de tipo «Otra» con saldo negativo.',
    relacionadas: ['dinero-total', 'tarjeta-credito-app'],
  },
  // Objetivos financieros.
  {
    id: 'objetivos-financieros',
    preguntas: ['¿Cómo me pongo objetivos de ahorro?', 'Ahorrar para un viaje', 'Ahorrar para un coche', 'Ahorrar para la entrada de un piso', 'Objetivo de ahorro a largo plazo'],
    claves: ['objetivo', 'viaje', 'coche', 'entrada'],
    respuesta: 'Pon una cifra y una fecha: «3.000 € para un viaje en 12 meses» → **250 € al mes**. En la app puedes crear una **sección propia** en el reparto (Ajustes → Tu dinero → Plantillas del reparto → Personalizada) para ese objetivo. Pregúntame «¿cuánto tengo que ahorrar al mes para 3000 € en 12 meses?» y te lo calculo.',
    relacionadas: ['calc-objetivo', 'reparto-seccion-propia'],
  },
  // Gastos fijos vs variables.
  {
    id: 'fijos-vs-variables',
    preguntas: ['¿Qué diferencia hay entre gastos fijos y variables?', '¿Qué es un gasto variable?', '¿El supermercado es gasto fijo?', 'Gastos fijos o del día a día'],
    claves: ['variables', 'variable', 'diferencia fijos'],
    respuesta: 'Los **gastos fijos** se repiten cada mes con un importe parecido (alquiler, luz, internet, seguros, suscripciones): van en **Plan**. Los **variables** cambian cada mes (supermercado, restaurantes, ocio, ropa): se apuntan en **Movimientos** según los haces. El supermercado es variable aunque compres todas las semanas.',
    relacionadas: ['fijo-anadir', 'gasto-apuntar'],
  },
  // Ingresos irregulares (autónomos).
  {
    id: 'ingresos-irregulares',
    preguntas: ['Soy autónomo, ¿cómo uso la app?', 'Tengo ingresos irregulares', 'Mis ingresos cambian cada mes', 'Cobro distinto cada mes', 'Freelance'],
    claves: ['autonomo', 'irregulares', 'freelance', 'cambian'],
    respuesta: 'Si tus ingresos varían, pon como ingreso mensual una **cifra prudente** (por ejemplo, lo que ganas en un mes flojo) y apunta lo que cobres de más como **Ingreso** (botón **+** → Ingreso). Ten un colchón más grande (6–12 meses de gastos) y **aparta el IVA y el IRPF** de cada factura en una cuenta aparte, porque no es tu dinero.',
    relacionadas: ['ingreso-extra', 'fondo-emergencia', 'iva'],
  },
  // Préstamo personal.
  {
    id: 'prestamo-personal',
    preguntas: ['¿Pido un préstamo?', '¿Es buena idea un préstamo personal?', 'Financiar una compra', 'Comprar a plazos', 'Minicréditos', 'Préstamo rápido'],
    claves: ['prestamo', 'plazos', 'minicredito', 'financiar'],
    respuesta: 'Un préstamo tiene sentido para algo **necesario** que no puedes pagar de golpe y que te dura más que el préstamo. Compara siempre la **TAE** y el **coste total** (lo que acabarás pagando). Evita los **minicréditos** y préstamos rápidos: sus TAE pueden superar el 1.000 %. Para caprichos, mejor ahorrar antes con una sección propia del reparto.',
    relacionadas: ['tae-tin', 'deudas-pagar', 'objetivos-financieros'],
  },
  // Pareja y finanzas.
  {
    id: 'finanzas-pareja',
    preguntas: ['¿Cómo organizamos el dinero en pareja?', 'Cuenta común con mi pareja', 'Gastos compartidos en pareja', 'Finanzas en pareja'],
    claves: ['pareja', 'comun', 'conjunta'],
    respuesta: 'Una forma habitual: una **cuenta común** para los gastos de casa, a la que cada uno aporta una parte (a partes iguales o **proporcional a lo que gana**), y cada uno con su cuenta para lo personal. En la app, puedes añadir la cuenta común y apuntar en ella esos gastos; tus aportaciones apúntalas como **Transferencia** (no son gastos).',
    relacionadas: ['transferencia-entre-cuentas', 'gastos-compartidos'],
  },
  // Ahorrar para hijos.
  {
    id: 'ahorro-hijos',
    preguntas: ['¿Cómo ahorro para mis hijos?', 'Ahorro para la universidad', 'Cuenta para un bebé', 'Gastos de un hijo'],
    claves: ['hijos', 'hijo', 'bebe', 'universidad'],
    respuesta: 'Si el objetivo es a muchos años vista (estudios, por ejemplo), una aportación mensual a un **fondo indexado** suele rendir más que una cuenta. Crea una sección propia «Hijos» en tu reparto y una cuenta de inversión para verlo crecer con la previsión. Para gastos del día a día, una categoría propia te dice cuánto cuestan de verdad.',
    relacionadas: ['reparto-seccion-propia', 'fondo-indexado', 'categoria-crear'],
  },
  // Jubilación.
  {
    id: 'jubilacion',
    preguntas: ['¿Cómo ahorro para la jubilación?', '¿Tendré pensión?', 'Prepararme para la jubilación', '¿Cuánto necesito para jubilarme?', 'Independencia financiera', 'FIRE'],
    claves: ['jubilacion', 'pension', 'fire', 'independencia'],
    respuesta: 'Cuanto antes empieces, menos esfuerzo: el interés compuesto hace casi todo el trabajo. Opciones habituales: **fondos indexados** a largo plazo, **planes de pensiones** (desgravan, pero el dinero queda bloqueado) y tu propia vivienda. Una regla popular (la del 4 %) dice que para vivir de tus inversiones necesitas unas **25 veces tus gastos anuales**.',
    relacionadas: ['plan-pensiones', 'fondo-indexado', 'interes-compuesto'],
  },
  // Salud financiera.
  {
    id: 'salud-financiera',
    preguntas: ['¿Tengo buena salud financiera?', '¿Cómo sé si voy bien con mis finanzas?', '¿Estoy bien de dinero?', 'Revisión de mis finanzas'],
    claves: ['salud financiera', 'voy bien finanzas'],
    respuesta: 'Señales de buena salud financiera:\n• Gastas **menos de lo que ingresas** todos los meses.\n• Tienes un **colchón** de 3–6 meses de gastos.\n• Tu vivienda no pasa del **30–35 %** de tus ingresos.\n• No tienes deudas caras (tarjetas revolving, minicréditos).\n• Ahorras o inviertes **un 10–20 %** o más.\nPregúntame «resumen de mis finanzas» y te digo cómo vas con tus datos.',
    relacionadas: ['resumen-general', 'fondo-emergencia', 'cuanto-ahorrar'],
  },
]);
