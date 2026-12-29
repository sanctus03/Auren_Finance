// =============================================================================
// ASISTENTE · PROBLEMAS Y SOLUCIONES
// -----------------------------------------------------------------------------
// Qué hacer cuando algo no funciona o no cuadra.
// =============================================================================

// Ayuda para añadir el tema.
import { conTema } from './crear';

// Entradas de problemas.
export const PROBLEMAS = conTema('problemas', [
  // El saldo no cuadra.
  {
    id: 'saldo-no-cuadra',
    preguntas: ['El saldo no cuadra con el banco', 'Mi saldo está mal', 'El saldo de la app no coincide', '¿Por qué el saldo es distinto al del banco?', 'Me sale más dinero del que tengo', 'Me sale menos dinero del que tengo'],
    claves: ['no cuadra', 'no coincide', 'saldo mal', 'distinto'],
    respuesta: 'Suele ser por una de estas razones:\n• Un gasto apuntado **sin cuenta** o en la cuenta equivocada.\n• Un **traspaso** entre tus cuentas apuntado como gasto o ingreso (apúntalo como **Transferencia**, con el botón **+**).\n• Un gasto fijo marcado como pagado y además apuntado a mano.\n• Comisiones o cargos del banco que no apuntaste.\nLo más rápido: abre la cuenta → **Editar cuenta** y pon el saldo que te marca el banco. Eso no crea gastos ni ingresos.',
    relacionadas: ['cuenta-editar-saldo', 'transferencia-entre-cuentas', 'gasto-sin-cuenta'],
  },
  // Un gasto no aparece.
  {
    id: 'gasto-no-aparece',
    preguntas: ['No me aparece un gasto', 'He apuntado un gasto y no sale', '¿Dónde está el gasto que apunté?', 'El gasto no cuenta en el resumen', 'Falta un movimiento'],
    claves: ['no aparece', 'no sale', 'falta'],
    respuesta: 'Mira el **periodo** de arriba: si apuntaste el gasto con otra fecha (por ejemplo, del mes pasado), aparece en ese mes. Revisa también que no tengas un **día del calendario** seleccionado (tócalo otra vez para ver todo) ni el filtro **Ingresos** activado.',
    ir: 'movimientos',
    relacionadas: ['periodo-elegir', 'buscar-movimiento'],
  },
  // He perdido mis datos.
  {
    id: 'datos-perdidos',
    preguntas: ['He perdido mis datos', 'Se han borrado mis cuentas', 'La app está vacía', 'Mis datos han desaparecido', 'Al abrir la app no hay nada', 'Ha desaparecido todo'],
    claves: ['perdido', 'borrado', 'desaparecido', 'vacia'],
    respuesta: 'Primero mira en **Ajustes → Sincronización** con qué cuenta has entrado: tus datos bajan al entrar con la **misma cuenta** de siempre. Si no usabas cuenta, los datos viven en el navegador: se pueden perder si se borra el icono o los datos de Safari, o si abres la app desde otra dirección u otro navegador. Si no aparecen, **recupera tu última copia de seguridad** en Ajustes → Datos.',
    ir: 'ajustes',
    relacionadas: ['copia-recuperar', 'icono-antiguo', 'borrar-historial-safari'],
  },
  // Icono antiguo.
  {
    id: 'icono-antiguo',
    preguntas: ['Tengo el icono antiguo de la app', 'La app antigua se llamaba Auric finance', 'Mis datos están en la app vieja', 'Cambió la dirección de la app', 'APP_GASTOS', 'Cuentas Claras'],
    claves: ['antiguo', 'auric', 'app_gastos', 'cuentas claras', 'vieja', 'direccion'],
    respuesta: 'La app se ha mudado a **sanctus03.github.io/Auren_Finance**. Si aún usas el icono antiguo (*Auric finance*, de la dirección …/APP_GASTOS/): abre el antiguo, guarda una **copia de seguridad** (Ajustes → Datos), añade la dirección nueva a la pantalla de inicio, **recupera la copia** ahí y luego borra el icono antiguo.',
    relacionadas: ['copia-guardar', 'instalar-iphone'],
  },
  // No se actualiza.
  {
    id: 'no-actualiza',
    preguntas: ['No me llegan las novedades', 'La app no se actualiza', 'No veo los cambios nuevos', 'Sigo teniendo la versión antigua', 'No me sale el asistente'],
    claves: ['no actualiza', 'novedades', 'version antigua'],
    respuesta: 'Abre la app **con conexión**, ciérrala del todo (desliza hacia arriba en el selector de apps) y ábrela otra vez; a veces hacen falta dos intentos. Comprueba la versión al final de **Ajustes**. Si sigue igual, abre la dirección en Safari y recarga la página.',
    relacionadas: ['actualizar-app'],
  },
  // La app va lenta.
  {
    id: 'app-lenta',
    preguntas: ['La app va lenta', 'Tarda mucho en abrir', 'Va a tirones', 'Se queda pensando', 'La app se congela', 'Va muy pesada'],
    claves: ['lenta', 'tarda', 'tirones', 'congela', 'pesada'],
    respuesta: 'Prueba esto:\n• Cierra la app del todo y vuelve a abrirla.\n• Con código, el desbloqueo tarda medio segundo a propósito (es lo que hace difícil adivinarlo).\n• En **Movimientos**, elige un periodo más corto si tienes muchísimos movimientos.\n• En un móvil antiguo, pon **Ajustes → Apariencia → Efectos** en «Mínimas» y «Sólidas».\n• Libera espacio en el móvil si está casi lleno.\nSi sigue lenta, avísalo como fallo en GitHub.',
    relacionadas: ['efectos', 'sugerir-mejora'],
  },
  // Pantalla en blanco o error.
  {
    id: 'pantalla-error',
    preguntas: ['La app se queda en blanco', 'Me sale un error', 'No carga la app', 'Pantalla de error', 'No se pueden leer los datos', 'La app se ha roto', 'Reintentar'],
    claves: ['en blanco', 'no carga', 'pantalla de error', 'reintentar'],
    respuesta: 'Si aparece una pantalla de error con **Reintentar**, tócalo primero. Si no funciona, cierra la app del todo y ábrela de nuevo. La opción **Borrar y empezar de cero** solo como último recurso: borra los datos de este dispositivo (después podrás recuperar una copia de seguridad).',
    relacionadas: ['datos-perdidos', 'copia-recuperar'],
  },
  // Extracto: problemas.
  {
    id: 'extracto-problemas',
    preguntas: ['No me lee el extracto', 'El PDF no funciona', 'No encuentra movimientos en el extracto', 'Error al importar el PDF', 'El extracto sale vacío', 'Mi banco no es compatible'],
    claves: ['no lee', 'pdf no', 'no encuentra', 'compatible'],
    respuesta: 'Para que funcione:\n• El PDF debe tener **texto** (el que descargas de la web o app del banco). Un PDF escaneado o una foto no se puede leer.\n• Cada movimiento debe tener **fecha e importe** en la misma línea o muy cerca.\n• Importar extractos solo funciona en la **web app** (la del icono), no en la app nativa.\nSi tu banco sigue sin leerse, avísalo en GitHub con unas líneas de ejemplo (sin tus datos reales).',
    relacionadas: ['extracto-importar', 'sugerir-mejora'],
  },
  // Extracto: categoría equivocada.
  {
    id: 'extracto-categoria',
    preguntas: ['El extracto puso mal las categorías', 'Categoría equivocada al importar', 'Me ha puesto un gasto como ingreso', 'Cambiar las categorías de lo importado'],
    claves: ['mal las categorias', 'equivocada', 'como ingreso'],
    respuesta: 'La app elige la categoría por las palabras del concepto (MERCADONA → Supermercado, NETFLIX → Suscripciones...), y a veces falla. Cámbiala tocando el movimiento en **Movimientos**. La próxima vez puedes activar **Revisar antes de añadir** para corregirlo todo antes de importar.',
    relacionadas: ['extracto-revisar', 'movimiento-editar'],
  },
  // Mercados no cargan.
  {
    id: 'mercados-no-cargan',
    preguntas: ['Los mercados no cargan', 'No se ven las cotizaciones', 'La pantalla de inversión está en blanco', 'No salen los precios de la bolsa', 'TradingView no carga'],
    claves: ['no cargan', 'cotizaciones', 'precios'],
    respuesta: 'La pantalla de mercados necesita **conexión a internet** (apuntar y consultar tus datos, no). Comprueba tu conexión y vuelve a entrar. Algunos bloqueadores de contenido o redes de empresa pueden impedir que cargue el recuadro de TradingView.',
    ir: 'inversion',
    relacionadas: ['mercados-pantalla', 'sin-internet'],
  },
  // Los intereses no aparecen.
  {
    id: 'intereses-no-aparecen',
    preguntas: ['No se suman los intereses', 'La cuenta remunerada no gana nada', 'Los intereses no se actualizan', 'Intereses a cero'],
    claves: ['intereses no', 'cero'],
    respuesta: 'Comprueba que la cuenta tiene activada **Cuenta remunerada** con su **TAE** y la frecuencia de abono correcta. Si tu banco paga **cada mes** (o cada 3, 6 o 12 meses), los intereses se van acumulando y se suman el día de abono, no cada día. Con saldos pequeños, los intereses diarios son de céntimos.',
    relacionadas: ['intereses-como', 'cuenta-remunerada'],
  },
  // Capacidad negativa.
  {
    id: 'capacidad-negativa',
    preguntas: ['¿Por qué me sale la capacidad en negativo?', 'Me queda dinero negativo', 'Disponible negativo', 'Me dice que me he pasado y no he gastado nada'],
    claves: ['negativo', 'no he gastado'],
    respuesta: 'Si aún no has gastado nada y ya sale en negativo, es que tus **gastos fijos superan la parte de gasto** de tu reparto. Sube el % de gasto (Ajustes → Tu dinero → Plantillas del reparto), cambia la base del reparto a **Lo que queda tras los gastos fijos** o revisa tus fijos en Plan. Si ya gastaste, significa que has superado lo previsto para el día a día este mes.',
    relacionadas: ['fijos-superan', 'me-he-pasado'],
  },
  // Gasto contado dos veces.
  {
    id: 'gasto-duplicado',
    preguntas: ['Un gasto sale dos veces', 'Gasto duplicado', 'El alquiler me cuenta doble', 'Movimiento repetido', 'El sueldo sale dos veces'],
    claves: ['duplicado', 'dos veces', 'doble', 'repetido'],
    respuesta: 'Suele pasar cuando un gasto fijo se marca como **pagado** en Plan y además se apunta a mano en Movimientos (o el sueldo se marca como cobrado y también se apunta como ingreso extra). Borra el que sobre en **Movimientos** (el apuntado a mano) y deja el marcado en Plan.',
    relacionadas: ['fijo-marcar', 'movimiento-editar'],
  },
  // La app se bloquea sola.
  {
    id: 'se-bloquea-sola',
    preguntas: ['La app me pide el código todo el rato', 'Se bloquea cada vez que cambio de app', 'Es muy pesado poner el PIN siempre'],
    claves: ['todo el rato', 'cada vez'],
    respuesta: 'Puedes darle más margen en **Ajustes → Seguridad y privacidad → Bloqueo automático**: en vez de «al momento», elige 1, 5 o 15 minutos. Y si activas **Face ID**, se pedirá solo al abrir la app y no tendrás que escribir el código.',
    ir: 'ajustes',
    relacionadas: ['bloqueo-automatico', 'faceid-activar'],
  },
  // Copia: error al recuperar.
  {
    id: 'copia-error',
    preguntas: ['Error al recuperar la copia', 'No me deja cargar la copia de seguridad', 'El archivo no es una copia válida', 'Copia de seguridad dañada'],
    claves: ['no es una copia', 'danada', 'no valida'],
    respuesta: 'Comprueba que eliges el archivo **.json** que creó la app (se llama *auren-finance-copia-…* y la fecha, o un nombre parecido si es de una versión antigua) y que la contraseña es la de esa copia. Si el archivo se modificó o se cortó al enviarlo, la app lo rechaza para no dañar tus datos: prueba con otra copia.',
    relacionadas: ['copia-recuperar', 'copia-contrasena-olvidada'],
  },
  // Teclado tapa campos.
  {
    id: 'teclado-tapa',
    preguntas: ['El teclado tapa el botón de guardar', 'No veo lo que escribo', 'No puedo pulsar guardar'],
    claves: ['teclado', 'tapa'],
    respuesta: 'Desliza la pantalla hacia arriba con el teclado abierto: el formulario se puede desplazar y el botón **Guardar** queda al final. También puedes tocar fuera del campo para cerrar el teclado.',
  },
]);
