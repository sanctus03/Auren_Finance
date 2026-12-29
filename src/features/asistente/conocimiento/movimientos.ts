// =============================================================================
// ASISTENTE · GASTOS, INGRESOS, CATEGORÍAS Y EXTRACTOS
// =============================================================================

// Ayuda para añadir el tema.
import { conTema } from './crear';

// Entradas sobre movimientos.
export const MOVIMIENTOS = conTema('movimientos', [
  // Apuntar un gasto.
  {
    id: 'gasto-apuntar',
    preguntas: ['¿Cómo apunto un gasto?', 'Movimientos', 'Añadir un gasto', 'He comprado algo, ¿dónde lo pongo?', 'Registrar una compra', 'Anotar lo que he gastado', 'Meter un gasto', 'Nuevo gasto', 'Apuntar la compra del súper'],
    claves: ['apuntar gasto', 'nuevo gasto', 'compra'],
    respuesta: 'Toca **Gasto** en los accesos rápidos de **Inicio**, o el botón redondo **+** de **Movimientos** o **Plan** y elige **Gasto**. Escribe el **importe**, elige la **categoría**, la **fecha** y con qué **cuenta** pagaste (si eliges una, su saldo baja solo). La nota es opcional, por ejemplo «Cena con amigos».',
    ir: 'nuevoGasto',
    relacionadas: ['ingreso-extra', 'categorias-que-son', 'movimiento-editar'],
  },
  // Ingreso extra.
  {
    id: 'ingreso-extra',
    preguntas: ['¿Cómo apunto un ingreso?', 'Me han hecho un bizum', 'Añadir un ingreso extra', 'He vendido algo', 'Apuntar una paga extra', 'Me han devuelto dinero', 'Registrar un cobro puntual'],
    claves: ['ingreso extra', 'bizum', 'devolucion', 'vendido'],
    respuesta: 'Toca el botón **+** (abajo a la derecha en Movimientos o Plan) y elige **Ingreso**, o usa el acceso **Ingreso** de **Inicio**. Escribe el importe, la categoría (Paga extra, Ventas, Otros ingresos...), la fecha y en qué cuenta lo recibiste. Los ingresos extra **suben tu capacidad de gasto** del mes según tu reparto. El sueldo no se apunta aquí: se marca como cobrado en **Plan**.',
    ir: 'nuevoIngreso',
    relacionadas: ['sueldo-cobrado', 'devolucion'],
  },
  // Devoluciones.
  {
    id: 'devolucion',
    preguntas: ['¿Cómo apunto una devolución?', 'Me han devuelto una compra', 'Reembolso de un pedido', 'Devolución de Amazon', 'Me devolvieron el dinero de un gasto'],
    claves: ['devolucion', 'reembolso', 'devuelto'],
    respuesta: 'Si la devolución es de un gasto que ya apuntaste, lo más limpio es **editar ese gasto** (bajar el importe o eliminarlo) en **Movimientos**: así tus estadísticas de gasto son reales. Si prefieres dejar el gasto, apunta la devolución como **Ingreso** (botón **+** → Ingreso) en «Otros ingresos».',
    relacionadas: ['movimiento-editar', 'ingreso-extra'],
  },
  // Qué hay en el botón "+".
  {
    id: 'boton-mas',
    preguntas: ['¿Qué hace el botón +?', '¿Dónde se añade algo?', 'Añadir cosas a la app', '¿Qué puedo apuntar?', 'El botón redondo verde', 'Crear algo nuevo'],
    claves: ['boton', 'mas', 'anadir', 'crear', 'nuevo'],
    respuesta: 'El botón redondo **+** (abajo a la derecha en **Movimientos** y **Plan**, y «Más» en **Inicio**) abre el menú **¿Qué quieres apuntar?** con todo lo que se puede crear:\n• **Gasto** o **Ingreso** sueltos.\n• **Transferencia** entre tus cuentas.\n• **Gasto fijo** o **Ingreso mensual** (se repiten cada mes, en Plan).\n• **Extracto del banco** (importar un PDF).\n• **Cuenta** nueva.',
    relacionadas: ['gasto-apuntar', 'ingreso-extra', 'extracto-importar'],
  },
  // Editar o borrar un movimiento.
  {
    id: 'movimiento-editar',
    preguntas: ['¿Cómo edito un gasto?', 'Borrar un gasto', 'Me equivoqué al apuntar un gasto', 'Eliminar un movimiento', 'Cambiar la categoría de un gasto', 'Corregir un importe', 'Cambiar la fecha de un gasto'],
    claves: ['editar gasto', 'borrar gasto', 'eliminar movimiento', 'equivoque'],
    respuesta: 'En **Movimientos**, toca el gasto o ingreso en el historial. Puedes cambiar el importe, la categoría, la fecha, la cuenta o la nota y **Guardar**, o tocar **Eliminar movimiento**. Si tenía cuenta, **su saldo se corrige solo**.',
    ir: 'movimientos',
    relacionadas: ['buscar-movimiento', 'saldo-no-cuadra'],
  },
  // Buscar un movimiento.
  {
    id: 'buscar-movimiento',
    preguntas: ['¿Cómo busco un gasto?', 'Encontrar un movimiento antiguo', 'Ver los gastos de un día', 'Ver solo los ingresos', 'Filtrar los movimientos', 'Ver los gastos del mes pasado', 'Buscar una compra', 'Buscar por importe', '¿Cuánto gasté en Mercadona?'],
    claves: ['buscar', 'buscador', 'filtrar', 'filtro', 'encontrar'],
    respuesta: 'En **Movimientos**:\n• Arriba, elige el **mes** (o varios) con las ruedas: se busca dentro de ese periodo.\n• En el **buscador** (debajo del calendario) escribe una palabra de la nota, la categoría o la cuenta, o un importe como «12,50».\n• En el **calendario**, toca un día para ver solo sus movimientos (tócalo otra vez para ver todo).\n• Con los filtros **Todos / Gastos / Ingresos** ves solo lo que te interesa.\nEl historial va agrupado por días, del más reciente al más antiguo.',
    ir: 'movimientos',
    relacionadas: ['calendario', 'periodo-elegir'],
  },
  // Calendario.
  {
    id: 'calendario',
    preguntas: ['¿Qué significa el calendario?', '¿Por qué hay días en rojo?', 'Colores del calendario', 'Calendario de gastos', 'Días con más gasto'],
    claves: ['calendario', 'rojo', 'dias'],
    respuesta: 'El **calendario** de Movimientos pinta cada día según lo que pasó: **cuanto más rojo, más gastaste** ese día; en verde, los días con solo ingresos. Debajo ves el día de más gasto y cuántos días tuvieron algún gasto. Toca un día para ver sus movimientos.',
    ir: 'movimientos',
    relacionadas: ['buscar-movimiento'],
  },
  // Gastos sin cuenta.
  {
    id: 'gasto-sin-cuenta',
    preguntas: ['¿Tengo que elegir una cuenta en cada gasto?', 'Gasto sin cuenta', '¿Qué pasa si no elijo cuenta?', 'Cuenta «Ninguna»'],
    claves: ['ninguna', 'sin cuenta'],
    respuesta: 'No es obligatorio. Si eliges **Ninguna**, el gasto cuenta igual para tu capacidad de gasto y tus gráficos, pero **no cambia el saldo** de ninguna cuenta. Si quieres que los saldos cuadren con el banco, elige siempre la cuenta con la que pagaste.',
    relacionadas: ['gasto-apuntar', 'saldo-no-cuadra'],
  },
  // Categorías en general.
  {
    id: 'categorias-que-son',
    preguntas: ['Categorías', '¿Qué categorías hay?', '¿Para qué sirven las categorías?', 'Lista de categorías', '¿En qué categoría pongo un gasto?'],
    claves: ['categorias'],
    respuesta: 'Las categorías clasifican tus gastos e ingresos para saber **en qué se va tu dinero**. De gasto: Supermercado, Restaurantes, Transporte, Vivienda, Luz agua e internet, Ocio, Salud, Ropa, Educación, Suscripciones, Viajes, Regalos, Mascotas, Deporte y Otros gastos. De ingreso: Nómina, Paga extra, Trabajo por cuenta propia, Alquiler cobrado, Intereses y dividendos, Ventas y Otros ingresos. Además puedes crear las tuyas.',
    relacionadas: ['categoria-crear', 'categoria-top'],
  },
  // Crear categoría.
  {
    id: 'categoria-crear',
    preguntas: ['¿Cómo creo una categoría?', 'Añadir una categoría nueva', 'Categoría personalizada', 'Quiero una categoría para fiestas', 'Crear mis propias categorías', 'Nueva categoría de ingreso'],
    claves: ['crear categoria', 'categoria propia', 'personalizada'],
    respuesta: 'Al final de la pestaña **Movimientos**, en **Tus categorías**, toca **Nueva de gasto** o **Nueva de ingreso**. Ponle un nombre, un **icono** de la galería (solo salen los que no usa otra categoría) y un color. También puedes crearla al apuntar un gasto, con **Nueva categoría**: al volver, quedará elegida.',
    ir: 'nuevaCategoria',
    relacionadas: ['categoria-borrar', 'categorias-que-son'],
  },
  // Borrar o editar categoría.
  {
    id: 'categoria-borrar',
    preguntas: ['¿Cómo borro una categoría?', 'Editar una categoría', 'Cambiar el icono de una categoría', 'Eliminar categoría', '¿Qué pasa con los gastos si borro una categoría?', 'No puedo borrar una categoría'],
    claves: ['borrar categoria', 'editar categoria', 'icono'],
    respuesta: 'En **Movimientos → Tus categorías**, toca la categoría para cambiar su nombre, icono o color, o para **Borrar categoría**. Sus movimientos y gastos fijos pasan a «Otros gastos» u «Otros ingresos», así no se pierde nada. Las categorías que trae la app no se pueden borrar: solo las tuyas.',
    ir: 'movimientos',
    relacionadas: ['categoria-crear'],
  },
  // Gráfico de quesitos.
  {
    id: 'grafico-quesitos',
    preguntas: ['¿Dónde veo en qué gasto más?', 'Gráfico circular', '¿En qué se va mi dinero?', 'Gráfico por categorías', 'Tarta de gastos', '¿Por qué se eleva un sector del gráfico?', 'Gráfico 3D'],
    claves: ['grafico circular', 'sectores', 'quesitos', 'tarta', 'por categoria', '3d'], // Incluye las palabras que la gente usa al preguntar.
    respuesta: 'En **Resumen**, la tarjeta **¿En qué se va tu dinero?** muestra un gráfico circular en 3D con tus gastos por categoría del periodo elegido. **Toca un sector** y se eleva para mostrar su importe y porcentaje. Si quieres que te lo diga yo, pregúntame «¿en qué gasto más?».',
    ir: 'resumen',
    relacionadas: ['categoria-top', 'periodo-elegir'],
  },
  // Importar extracto.
  {
    id: 'extracto-importar',
    preguntas: ['¿Cómo importo el extracto del banco?', 'Subir el PDF del banco', 'Cargar movimientos del banco', 'Importar extracto', 'No quiero apuntar todo a mano', 'Leer el extracto en PDF', 'Importar movimientos automáticamente'],
    claves: ['extracto', 'pdf', 'importar'],
    respuesta: 'Toca el botón **+** → **Extracto del banco** (también está el acceso **Extracto** en **Inicio** y, en la pantalla de una cuenta, **Importar extracto (PDF)**):\n1. Elige la cuenta (si su IBAN coincide, la app la elige sola) y el **PDF** que descargas de tu banco.\n2. La app lee los movimientos, les pone categoría, **no repite** lo que ya tenías, **no cuenta como gasto** los traspasos entre tus cuentas y marca como pagados los gastos fijos que encuentre.\n3. Al final ves lo añadido y el saldo nuevo, con un botón para **deshacer** todo.\nEl PDF se lee en tu móvil: no se envía a ningún sitio.',
    ir: 'extracto',
    relacionadas: ['extracto-problemas', 'extracto-revisar', 'cuenta-iban'],
  },
  // Revisar antes de añadir.
  {
    id: 'extracto-revisar',
    preguntas: ['¿Puedo revisar el extracto antes de importarlo?', 'Elegir qué movimientos importar', 'Quitar un movimiento del extracto', 'Revisar antes de añadir', 'Cambiar la categoría al importar'],
    claves: ['revisar antes', 'elegir'],
    respuesta: 'Sí: activa **Revisar antes de añadir** en la pantalla de importar. Antes de añadir nada verás la lista con una casilla en cada movimiento para quitar los que no quieras o cambiar su tipo y categoría.',
    ir: 'extracto',
    relacionadas: ['extracto-importar', 'extracto-deshacer'],
  },
  // Deshacer importación.
  {
    id: 'extracto-deshacer',
    preguntas: ['¿Cómo deshago una importación?', 'He importado mal el extracto', 'Quitar lo importado', 'Deshacer el extracto', 'Importé el extracto dos veces'],
    claves: ['deshacer', 'importado mal'],
    respuesta: 'Justo después de importar, la pantalla final tiene el botón **Deshacer**, que quita todo lo añadido y deja la cuenta como estaba. Si ya saliste, puedes borrar los movimientos sueltos desde **Movimientos** (los importados no cambian el saldo al borrarlos, porque el banco ya los incluía). Importar el mismo extracto dos veces no duplica nada: la app reconoce lo que ya está.',
    relacionadas: ['extracto-importar', 'movimiento-editar'],
  },
  // Movimiento importado no cambia saldo.
  {
    id: 'importado-saldo',
    preguntas: ['¿Por qué al borrar un movimiento importado no cambia el saldo?', 'Movimiento del extracto y saldo', 'Editar un movimiento importado'],
    claves: ['importado', 'no cambia el saldo'],
    respuesta: 'Los movimientos que vienen de un **extracto** no tocan el saldo al editarlos o borrarlos, porque el saldo de la cuenta ya es el que dice el banco (que los incluye). Si necesitas cuadrarlo, cambia el saldo con **Editar cuenta**.',
    relacionadas: ['cuenta-editar-saldo', 'extracto-importar'],
  },
  // Historial: Ver todos.
  {
    id: 'ver-todo-historial',
    preguntas: ['¿Cómo veo todos mis movimientos?', 'Ver más movimientos', 'No aparecen los movimientos antiguos', 'Mostrar más días', 'Historial completo'],
    claves: ['historial', 'mostrar mas', 'antiguos'],
    respuesta: 'En **Movimientos** el historial muestra el periodo elegido arriba. Para ver meses anteriores, cambia el periodo con las ruedas (o elige varios meses). Si el periodo es largo, al final de la lista toca **Mostrar más** para cargar más días.',
    ir: 'movimientos',
    relacionadas: ['periodo-elegir', 'buscar-movimiento'],
  },
  // Gastos compartidos.
  {
    id: 'gastos-compartidos',
    preguntas: ['¿Cómo apunto un gasto compartido?', 'Pagué la cena de todos', 'Dividir un gasto con amigos', 'Gastos con mi pareja', 'Me van a devolver parte del gasto'],
    claves: ['compartido', 'dividir', 'amigos', 'pareja'],
    respuesta: 'Apunta solo **tu parte** si quieres que tus estadísticas reflejen lo que gastas tú. Si pagaste todo y luego te lo devuelven (por ejemplo, por bizum), puedes apuntar el gasto completo y después el dinero recibido como **Ingreso** (botón **+** → Ingreso), o editar el gasto a tu parte cuando te paguen.',
    relacionadas: ['ingreso-extra', 'devolucion'],
  },
]);
