import type { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/config/prisma';
import type { BugPriority, BugStatus } from '../src/constants';

const demoUsers = {
  admin: { name: 'Camila Rojas', email: 'admin@bugpilot.dev', role: 'ADMIN', active: true, isAgent: false },
  ana: { name: 'Ana García', email: 'ana@bugpilot.dev', role: 'DEVELOPER', active: true, isAgent: false },
  luis: { name: 'Luis Mendoza', email: 'luis@bugpilot.dev', role: 'DEVELOPER', active: true, isAgent: false },
  // RN-02: conserva una cuenta inactiva para la demo de permisos.
  sofia: { name: 'Sofía Torres', email: 'sofia@bugpilot.dev', role: 'DEVELOPER', active: false, isAgent: false },
  triage: { name: 'Triage Bot', email: 'triage-bot@bugpilot.dev', role: 'DEVELOPER', active: true, isAgent: false },
  agent: { name: 'Agente IA', email: 'agente-ia@bugpilot.dev', role: 'DEVELOPER', active: true, isAgent: true },
  // Cuenta de servicio que usa la tienda de demostración para reportar bugs.
  tienda: { name: 'Tienda RapiEntrega (reportes)', email: 'tienda@bugpilot.dev', role: 'DEVELOPER', active: true, isAgent: false },
} as const;

type TeamMember = 'admin' | 'ana' | 'luis' | 'sofia';
type Assignee = 'ana' | 'luis';
type UserIds = Record<TeamMember, number>;

type DemoBug = {
  title: string;
  description: string;
  priority: BugPriority;
  steps: string[];
  reporter: TeamMember;
  hoursAgo?: number;
  notes?: [TeamMember, string][];
} & (
  | { status: 'ABIERTO'; assignee?: Assignee }
  | { status: 'EN_PROGRESO'; assignee: Assignee }
  | { status: 'RESUELTO'; assignee: Assignee; resolution: string }
  | { status: 'CERRADO'; assignee: Assignee; resolution: string; verification: string }
);

const fixtures: DemoBug[] = [
  {
    title: 'El carrito web recupera una cantidad anterior al cambiar de pestaña',
    description: 'Al editar un carrito de RapiEntrega en una segunda pestaña, la primera restaura una cantidad anterior y el subtotal cambia al abrir el checkout.',
    priority: 'MEDIA', status: 'CERRADO', reporter: 'sofia', assignee: 'ana',
    steps: ['Abre la misma cuenta y el mismo restaurante en dos pestañas de Chrome.', 'Sube de uno a tres los jugos en la segunda pestaña.', 'Vuelve a la primera pestaña y abre el checkout.'],
    notes: [['sofia', 'El pedido previo seguía abierto solo en la primera pestaña. ¿Puedes probar con mi carrito de QA?']],
    resolution: 'Al recuperar el foco, la pestaña vuelve a consultar la versión del carrito antes de mostrar el subtotal.',
    verification: 'Probé cambios en ambas pestañas con Chrome y Firefox. El checkout conserva la última cantidad.',
  },
  {
    title: 'El mapa salta al primer punto guardado al salir de un túnel',
    description: 'El mapa de seguimiento muestra la posición de hace varios minutos al reconectar el teléfono del repartidor. Los puntos antiguos llegan después del punto actual.',
    priority: 'ALTA', status: 'CERRADO', reporter: 'admin', assignee: 'luis',
    steps: ['Inicia una entrega de prueba en el móvil del repartidor.', 'Simula tres posiciones con los datos desactivados.', 'Reactiva los datos y compara el mapa del cliente con el último punto simulado.'],
    notes: [['luis', 'Vi el salto al recuperar la red. Los puntos almacenados se enviaron en orden inverso.']],
    resolution: 'El mapa conserva el punto con la fecha de captura más reciente al reconectar.',
    verification: 'Validado con la ruta de prueba y dos cortes de red. El marcador se mantuvo en el último punto recibido.',
  },
  {
    title: 'Continuar con Google en iOS vuelve a la pantalla de acceso',
    description: 'Al terminar la autorización de Google en iOS, RapiEntrega se abre en el formulario de inicio de sesión y pierde la cuenta seleccionada.',
    priority: 'ALTA', status: 'CERRADO', reporter: 'luis', assignee: 'ana',
    steps: ['Instala una compilación de pruebas limpia en iOS.', 'Pulsa Continuar con Google y elige la cuenta de QA en Safari.', 'Acepta el permiso y observa la pantalla a la que regresa la app.'],
    notes: [['luis', 'Pasa después de una instalación limpia. Si la app ya tiene sesión, no veo la pantalla de acceso.']],
    resolution: 'La app consume el enlace de retorno aunque el proceso se abra desde cero.',
    verification: 'Inicio de sesión verificado en iOS 17 y 18 desde una instalación limpia.',
  },
  {
    title: 'La vista del repartidor omite el número de apartamento',
    description: 'Las instrucciones del pedido muestran la calle, pero omiten el apartamento cuando el cliente lo escribe en el campo de referencia.',
    priority: 'MEDIA', status: 'CERRADO', reporter: 'ana', assignee: 'luis',
    steps: ['Guarda la dirección Edificio Bahía con Apartamento 6B como referencia.', 'Confirma un pedido y acéptalo con una cuenta de repartidor.', 'Abre el detalle de entrega y compara la dirección con la confirmación web.'],
    notes: [['ana', 'En el recibo web sí aparece 6B. El recorte parece exclusivo de la vista del repartidor.']],
    resolution: 'El detalle de entrega muestra la referencia en la misma sección que la dirección.',
    verification: 'Comprobé el campo con una referencia válida y con el campo vacío.',
  },
  {
    title: 'El indicador de tienda cerrada cuesta leer en modo oscuro',
    description: 'El texto gris del indicador Cerrado tiene poco contraste con el fondo de la tarjeta en el catálogo móvil.',
    priority: 'BAJA', status: 'CERRADO', reporter: 'sofia', assignee: 'ana',
    steps: ['Activa el modo oscuro en iOS.', 'Abre el catálogo fuera del horario del restaurante de QA.', 'Compara la legibilidad de Cerrado con el resto de la tarjeta.'],
    notes: [['sofia', 'El identificador sigue siendo legible con zoom, pero cuesta verlo con el brillo bajo.']],
    resolution: 'Ajusté el color del texto en la variante oscura de la tarjeta.',
    verification: 'Revisado con brillo bajo. Cerrado se distingue también en las tarjetas con fotos oscuras.',
  },
  {
    title: 'Se muestran dos notificaciones al aceptar el restaurante el pedido',
    description: 'En Android aparecen dos avisos idénticos de Pedido aceptado, uno generado por el sistema y otro por la app.',
    priority: 'MEDIA', status: 'RESUELTO', reporter: 'ana', assignee: 'luis',
    steps: ['Permite las notificaciones en Android y coloca un pedido de QA.', 'Envía RapiEntrega al fondo.', 'Acepta el pedido desde el panel del restaurante y revisa la bandeja de avisos.'],
    notes: [['ana', 'Los dos avisos abren el mismo pedido. Te pasé la hora del evento de pruebas.']],
    resolution: 'En segundo plano el sistema se encarga del aviso. Falta validar la transición con la app abierta.',
  },
  {
    title: 'Cupón de medianoche vence antes en el checkout móvil',
    description: 'Un cupón válido hasta las 23:59 de Panamá aparece expirado en el móvil desde las 19:00; el checkout web todavía lo acepta.',
    priority: 'ALTA', status: 'RESUELTO', reporter: 'admin', assignee: 'ana',
    steps: ['Usa el cupón de QA NOCHE10 con vigencia hasta las 23:59 hora de Panamá.', 'Abre el checkout móvil a las 20:15 hora local.', 'Aplica el cupón y repite el intento en la web con el mismo carrito.'],
    notes: [['admin', 'El equipo comercial confirmó que la hora publicada es local. Dejé el cupón activo para repetir la prueba.']],
    resolution: 'El móvil toma la vigencia de la API, que incluye el desplazamiento de la zona horaria.',
  },
  {
    title: 'El catálogo Android vuelve al inicio al regresar del menú',
    description: 'Al volver desde el menú de un restaurante, el catálogo pierde la posición de desplazamiento y el usuario tiene que buscar de nuevo.',
    priority: 'BAJA', status: 'RESUELTO', reporter: 'sofia', assignee: 'luis',
    steps: ['Abre un barrio con más de veinte restaurantes en Android.', 'Desplázate hasta la tercera pantalla y abre un menú.', 'Pulsa Atrás y observa qué restaurantes aparecen primero.'],
    notes: [['luis', 'La lista estaba recuperando el filtro de barrio, pero no el índice visible.']],
    resolution: 'Al volver del menú, el catálogo restaura el primer restaurante visible y su desplazamiento.',
  },
  {
    title: 'La portada web tarda en responder con catálogos de muchas fotos',
    description: 'En una conexión limitada, el catálogo descarga fotos de restaurantes que aún no están en pantalla y tarda en responder al primer clic.',
    priority: 'MEDIA', status: 'RESUELTO', reporter: 'luis', assignee: 'ana',
    steps: ['Abre Chrome DevTools y selecciona una red 4G lenta con caché desactivada.', 'Carga un barrio con más de cincuenta restaurantes.', 'Intenta abrir el primer menú mientras se descargan las fotos del resto.'],
    notes: [['luis', 'La traza muestra peticiones de la última fila antes de que aparezca la primera.']],
    resolution: 'Limitamos la descarga inicial a las fotos visibles. Queda medir de nuevo en el barrio de mayor tráfico.',
  },
  {
    title: 'Reintentar un pago con tarjeta tras una espera genera dos cargos',
    description: 'Si el primer pago con tarjeta supera la espera del checkout, pulsar Reintentar crea un segundo cargo confirmado. Hay un solo pedido en RapiEntrega y dos cargos en la pasarela de pruebas.',
    priority: 'CRITICA', status: 'EN_PROGRESO', reporter: 'admin', assignee: 'ana',
    steps: ['Agrega una hamburguesa al carrito web y selecciona tarjeta de pruebas.', 'Configura la pasarela de QA para confirmar el pago con un retraso de 15 segundos.', 'Cuando el checkout indique que se agotó la espera, pulsa Reintentar una vez.', 'Comprueba el resumen del pedido y los dos cobros confirmados en el panel de la pasarela.'],
    notes: [
      ['admin', 'Confirmé dos cargos de B/. 8.50 para el mismo pedido. Dejé las referencias en el panel de pruebas.'],
      ['ana', 'Puedo reproducirlo. El segundo intento cambia de referencia mientras la primera autorización sigue pendiente.'],
    ],
  },
  {
    title: 'La ubicación del repartidor se congela con la pantalla bloqueada',
    description: 'El seguimiento del cliente queda inmóvil durante toda la entrega cuando el repartidor bloquea un Android 14, aunque el pedido sigue en ruta.',
    priority: 'ALTA', status: 'EN_PROGRESO', reporter: 'admin', assignee: 'luis',
    steps: ['Activa el permiso de ubicación en Android 14 con la configuración de batería por defecto.', 'Acepta el pedido, márcalo En camino y bloquea el teléfono.', 'Simula dos minutos de movimiento y observa el mapa del cliente.'],
    notes: [['luis', 'Con la pantalla encendida sí salen puntos nuevos. Estoy probando qué pasa al entrar en ahorro de batería.']],
  },
  {
    title: 'El carrito permite combinar artículos de dos restaurantes',
    description: 'En la web, después de iniciar sesión desde un enlace compartido, se agrega un artículo de otro restaurante al carrito anterior y el checkout rechaza el pedido.',
    priority: 'ALTA', status: 'EN_PROGRESO', reporter: 'luis', assignee: 'ana',
    steps: ['Agrega tacos de un restaurante al carrito y cierra la sesión.', 'Abre un enlace compartido al menú de una pizzería y vuelve a iniciar sesión.', 'Agrega una pizza y abre el checkout.'],
    notes: [['ana', 'El aviso para reemplazar el carrito aparece en navegación normal. Investigo por qué se salta al volver del login.']],
  },
  {
    title: 'El aviso de pedido entregado abre un pedido anterior',
    description: 'Al tocar la notificación de entrega, Android muestra el detalle del último pedido consultado en vez del que acaba de llegar.',
    priority: 'MEDIA', status: 'EN_PROGRESO', reporter: 'ana', assignee: 'luis',
    steps: ['Abre el historial de un pedido finalizado y vuelve al menú principal.', 'Haz un pedido nuevo y deja la app en segundo plano.', 'Marca el nuevo pedido como entregado en QA y toca su aviso.'],
    notes: [['ana', 'Pasó tras volver de historial. Si reinstalo y solo tengo un pedido, no se ve.']],
  },
  {
    title: 'El lector de pantalla anuncia todos los botones del carrito como Quitar',
    description: 'VoiceOver no incluye el nombre del producto en el botón para quitarlo, lo que dificulta editar un pedido con varios artículos.',
    priority: 'ALTA', status: 'EN_PROGRESO', reporter: 'admin', assignee: 'ana',
    steps: ['Activa VoiceOver en iOS.', 'Agrega una pizza y dos bebidas diferentes.', 'Navega entre los botones de eliminar y escucha los nombres anunciados.'],
    notes: [['ana', 'Confirmado con VoiceOver. Voy a incluir el nombre de cada artículo en la etiqueta accesible.']],
  },
  {
    title: 'El mapa de reparto se ralentiza con muchas paradas guardadas',
    description: 'Al abrir un turno con más de cuarenta entregas en Android, arrastrar el mapa tarda varios segundos; la lista de pedidos sigue disponible.',
    priority: 'MEDIA', status: 'EN_PROGRESO', reporter: 'ana', assignee: 'luis',
    steps: ['Carga el turno de QA con cuarenta y cinco paradas.', 'Abre el mapa con la capa de paradas visitadas activa.', 'Aleja y arrastra el mapa durante diez segundos.'],
    notes: [['luis', 'La lista funciona como alternativa. Estoy midiendo cuánto cuesta repintar los puntos al mover el mapa.']],
  },
  {
    title: 'El cupón muestra un mínimo de compra que incluye el envío',
    description: 'El checkout dice que se alcanzaron B/. 15.00 para ENVIO0 al sumar el envío, pero la promoción exige B/. 15.00 solo en productos.',
    priority: 'MEDIA', status: 'ABIERTO', reporter: 'admin', assignee: 'ana',
    steps: ['Agrega B/. 14.00 en productos con B/. 2.00 de envío.', 'Aplica ENVIO0 en el checkout web.', 'Compara el mensaje de compra mínima con el rechazo del cupón.'],
    notes: [['admin', 'La pasarela cobra el total correcto. El texto de la barra de progreso es el que anticipa el descuento.']],
  },
  {
    title: 'El acceso con Apple oculta el correo y duplica el perfil existente',
    description: 'Un cliente que ya tiene una cuenta de correo crea otro perfil al elegir Ocultar mi correo en Sign in with Apple y no ve sus pedidos previos.',
    priority: 'ALTA', status: 'ABIERTO', reporter: 'luis', assignee: 'ana',
    steps: ['Crea un pedido con una cuenta que usa correo y contraseña.', 'Cierra la sesión en iOS e inicia sesión con Apple usando esa misma cuenta de Apple.', 'Selecciona Ocultar mi correo y consulta el historial de pedidos.'],
    notes: [['luis', 'Con Correo compartido puedo ver el perfil original. Guardé ambos IDs de usuario en los datos de QA.']],
  },
  {
    title: 'Dos cargos de tarjeta al volver a intentar el pago',
    description: 'El checkout web indica tiempo agotado cuando la pasarela responde tarde. Al pulsar Reintentar se registran dos cargos confirmados para un solo pedido.',
    priority: 'ALTA', status: 'ABIERTO', reporter: 'luis', hoursAgo: 10,
    steps: ['Agrega una hamburguesa al carrito web con la tarjeta de QA.', 'Aplica una demora de 15 segundos a la respuesta de la pasarela.', 'Pulsa Reintentar al ver el aviso de tiempo agotado y revisa los cargos en la pasarela.'],
  },
  {
    title: 'El aviso de llegada solo aparece al abrir RapiEntrega en iOS',
    description: 'Con las notificaciones permitidas y la app en segundo plano, el cliente no recibe el aviso de que el repartidor llegó. El estado sí se actualiza al abrir la app.',
    priority: 'BAJA', status: 'ABIERTO', reporter: 'admin', hoursAgo: 8,
    steps: ['Coloca un pedido con notificaciones permitidas en iOS 18.', 'Envía la app al fondo y marca Estoy aquí desde la cuenta de repartidor.', 'Espera un minuto y compara los avisos del sistema con el estado visible al abrir la app.'],
  },
  {
    title: 'La tecla Tab no sale del selector de propina en el checkout web',
    description: 'Al navegar con teclado, el foco rota entre los importes de propina y nunca llega a Pagar. El ratón permite completar el mismo flujo.',
    priority: 'MEDIA', status: 'ABIERTO', reporter: 'ana', hoursAgo: 6,
    steps: ['Abre el checkout web con un carrito y dirección válidos.', 'Usa Tab hasta llegar a la primera opción de propina.', 'Sigue pulsando Tab e intenta llegar a Pagar sin usar el ratón.'],
  },
  {
    title: 'Al editar una dirección, la confirmación conserva el barrio anterior',
    description: 'Si se cambia el barrio de una dirección guardada antes de pagar, el checkout confirma el nuevo barrio pero el detalle del repartidor conserva el anterior.',
    priority: 'MEDIA', status: 'ABIERTO', reporter: 'admin', hoursAgo: 4,
    steps: ['Guarda una dirección de QA en San Francisco y agrega un plato al carrito web.', 'Edita la dirección desde el checkout y cambia el barrio a Río Abajo.', 'Confirma el pedido y compara la dirección del recibo con la que ve el repartidor.'],
  },
  {
    title: 'El catálogo en Android no responde al ordenar por Tiempo de entrega',
    description: 'Ordenar por Tiempo de entrega congela el catálogo durante varios segundos cuando hay más de sesenta restaurantes. Volver a abrir el catálogo restablece el orden anterior.',
    priority: 'ALTA', status: 'ABIERTO', reporter: 'luis', hoursAgo: 2,
    steps: ['Usa un Android con 3 GB de RAM y selecciona un barrio con más de sesenta restaurantes de QA.', 'Abre Ordenar y elige Tiempo de entrega.', 'Intenta abrir el primer menú durante los diez segundos siguientes.'],
  },
];

const demoPrefix = 'Demo: ';
const hour = 60 * 60 * 1000;
const minute = 60 * 1000;
const plantedBugs = [
  {
    title: 'El cupón de bienvenida se aplica dos veces al total del carrito',
    description:
      'Al consultar el total con el cupón BIENVENIDA10, el descuento del 10% se aplica dos veces y el redondeo no coincide con una sola aplicación monetaria a dos decimales. Para un subtotal de USD 5.83, el total esperado es USD 5.25, pero la API devuelve un monto menor.',
    stepsToReproduce:
      '1. Agregar Café molido (USD 3.33) al carrito.\n2. Agregar Pan artesanal (USD 2.50) al carrito.\n3. Consultar GET /api/cart/total?coupon=BIENVENIDA10.\n4. Comparar el resultado con un descuento único del 10% y redondeo final a dos decimales.',
    priority: 'ALTA',
  },
  {
    title: 'La búsqueda refleja HTML del término sin escapar',
    description:
      'La página de búsqueda inserta directamente en su respuesta HTML el término enviado en q. Un término que contiene etiquetas script se devuelve como marcado ejecutable en lugar de texto escapado.',
    stepsToReproduce:
      '1. Solicitar GET /search?q=%3Cscript%3Ealert(1)%3C%2Fscript%3E.\n2. Revisar el HTML de la respuesta.\n3. Confirmar que el elemento script se devuelve sin escapar.',
    priority: 'CRITICA',
  },
  {
    title: 'El endpoint de clientes devuelve datos personales sin autenticación',
    description:
      'GET /api/admin/customers expone nombres, correos y direcciones de clientes sin verificar una sesión administrativa. Cualquier cliente puede consultar esos datos aunque no haya iniciado sesión.',
    stepsToReproduce:
      '1. Omitir la cabecera Authorization.\n2. Solicitar GET /api/admin/customers.\n3. Confirmar que la respuesta contiene nombres, correos y direcciones de clientes.',
    priority: 'CRITICA',
  },
] as const;

function buildBug(fixture: DemoBug, users: UserIds, createdAt: Date): Prisma.BugUncheckedCreateInput {
  let status: BugStatus = 'ABIERTO';
  let updatedAt = createdAt;
  let closedAt: Date | null = null;
  const history: Prisma.BugHistoryUncheckedCreateWithoutBugInput[] = [];
  const comments: Prisma.CommentUncheckedCreateWithoutBugInput[] = [];
  const assigneeId = fixture.assignee ? users[fixture.assignee] : null;

  // RN-07 y RN-10: la asignación inicial queda registrada antes de empezar el trabajo.
  if (assigneeId !== null) {
    updatedAt = new Date(createdAt.getTime() + 15 * minute);
    history.push({ userId: users.admin, field: 'assigneeId', oldValue: null, newValue: String(assigneeId), createdAt: updatedAt });
  }

  function changeStatus(next: BugStatus, actor: TeamMember, at: Date, comment?: string) {
    history.push({ userId: users[actor], field: 'status', oldValue: status, newValue: next, createdAt: at });
    if (comment) comments.push({ authorId: users[actor], body: comment, createdAt: at });
    status = next;
    updatedAt = at;
  }

  // RN-06: la historia sigue el flujo real de BugPilot.
  if (fixture.status !== 'ABIERTO') {
    changeStatus('EN_PROGRESO', fixture.assignee, new Date(createdAt.getTime() + hour));
  }

  for (const [index, [author, body]] of (fixture.notes ?? []).entries()) {
    comments.push({ authorId: users[author], body, createdAt: new Date(createdAt.getTime() + hour + (index + 1) * 10 * minute) });
  }

  if (fixture.status === 'RESUELTO' || fixture.status === 'CERRADO') {
    changeStatus('RESUELTO', fixture.assignee, new Date(createdAt.getTime() + 4 * hour), fixture.resolution);
  }
  if (fixture.status === 'CERRADO') {
    closedAt = new Date(createdAt.getTime() + 8 * hour); // RN-12
    changeStatus('CERRADO', 'admin', closedAt, fixture.verification);
  }

  return {
    title: demoPrefix + fixture.title,
    description: fixture.description,
    stepsToReproduce: fixture.steps.map((step, index) => `${index + 1}. ${step}`).join('\n'),
    priority: fixture.priority,
    status,
    reporterId: users[fixture.reporter],
    assigneeId,
    createdAt,
    updatedAt,
    closedAt,
    comments: { create: comments },
    history: { create: history },
  };
}

export async function seedDemoData() {
  const [adminHash, devHash, triageHash, agentHash, storeHash] = await Promise.all([
    bcrypt.hash('Admin123!', 10),
    bcrypt.hash('Dev12345!', 10),
    bcrypt.hash('Triage123!', 10),
    bcrypt.hash('Agent123!', 10),
    bcrypt.hash('Tienda123!', 10),
  ]);
  const now = Date.now();

  const result = await prisma.$transaction(async (tx) => {
    async function upsertUser(key: keyof typeof demoUsers, passwordHash: string) {
      const data = { ...demoUsers[key], passwordHash };
      return tx.user.upsert({ where: { email: data.email }, update: data, create: data });
    }

    const admin = await upsertUser('admin', adminHash);
    const ana = await upsertUser('ana', devHash);
    const luis = await upsertUser('luis', devHash);
    const sofia = await upsertUser('sofia', devHash);
    await upsertUser('triage', triageHash);
    const agent = await upsertUser('agent', agentHash);
    await upsertUser('tienda', storeHash);
    const users = { admin: admin.id, ana: ana.id, luis: luis.id, sofia: sofia.id };

    // Reemplaza los 22 bugs de RapiEntrega y los tres casos plantados al repetir la seed.
    const demoBugs: Prisma.BugWhereInput = {
      OR: [
        { title: { startsWith: demoPrefix } },
        { title: { in: plantedBugs.map(({ title }) => title) } },
      ],
    };
    await tx.comment.deleteMany({ where: { bug: demoBugs } });
    await tx.bugHistory.deleteMany({ where: { bug: demoBugs } });
    await tx.bug.deleteMany({ where: demoBugs });

    for (const [index, fixture] of fixtures.entries()) {
      const hoursAgo = fixture.hoursAgo ?? (fixtures.length - index) * 24;
      const createdAt = new Date(now - hoursAgo * hour);
      await tx.bug.create({ data: buildBug(fixture, users, createdAt) });
    }

    for (const plantedBug of plantedBugs) {
      await tx.bug.create({
        data: {
          title: plantedBug.title,
          description: plantedBug.description,
          stepsToReproduce: plantedBug.stepsToReproduce,
          priority: plantedBug.priority,
          status: 'ABIERTO',
          reporterId: admin.id,
          assigneeId: null,
          createdAt: new Date(now),
        },
      });
    }

    return { agent, plantedBugTitles: plantedBugs.map(({ title }) => title) };
  });

  return { ...result, bugCount: fixtures.length + plantedBugs.length };
}

export async function main() {
  const { bugCount } = await seedDemoData();
  process.stdout.write(`Seed de RapiEntrega listo: 1 ADMIN, 5 DEVELOPER humanos, 1 Agente IA y ${bugCount} bugs de demostración.\n`);
}

if (require.main === module) {
  main()
    .catch((error: unknown) => {
      process.stderr.write(`${String(error)}\n`);
      process.exitCode = 1;
    })
    .finally(async () => prisma.$disconnect());
}
