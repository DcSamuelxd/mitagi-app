// ============================================================================
// MITAGI v3.0 — Intranet Universitaria (UNFV · UNMSM · UCV)
// Docente Principal: Mg. Miguel Ángel Tarazona Giraldo
// ============================================================================
const CONFIG = {
  nombreAcademia: 'MITAGI',
  subtitulo: 'Gestión Académica Universitaria',
  docentePrincipal: 'Mg. Miguel Ángel Tarazona Giraldo',
  whatsappDocente: '51992507489',
  accounts: {
    teacher: {
      email: 'prof.tarazona@mitagi.edu.pe',
      pass: 'TARAZONA2026',
      name: 'Mg. Miguel Ángel Tarazona Giraldo',
      role: 'teacher',
      provider: 'local',
      university: 'TODAS'
    },
    admin: {
      email: 'admin@dccorp.lat',
      pass: 'ADMIN2026',
      name: 'Soporte DC CORP (Admin)',
      role: 'admin',
      provider: 'local',
      university: 'TODAS'
    },
    student: {
      email: 'a.quispe@unmsm.edu.pe',
      pass: 'MITAGI2026',
      name: 'Quispe Huamán, Alejandro',
      role: 'student',
      studentId: 'st-1',
      provider: 'google',
      university: 'UNMSM'
    }
  }
};

const STORAGE_KEY = 'mitagi_uni_intranet_v3';

const UNIVERSITIES = {
  UNMSM: {
    code: 'UNMSM',
    shortName: 'San Marcos',
    fullName: 'Universidad Nacional Mayor de San Marcos',
    founded: '1551 · Decana de América',
    domain: 'unmsm.edu.pe',
    primary: '#7f1d1d',
    secondary: '#d97706',
    badgeClass: 'bg-red-900 text-white',
    pillBg: 'bg-red-50 text-red-900 border-red-200',
    headerBg: 'bg-[#7f1d1d]'
  },
  UNFV: {
    code: 'UNFV',
    shortName: 'Federico Villarreal',
    fullName: 'Universidad Nacional Federico Villarreal',
    founded: '1963 · Educación Superior',
    domain: 'unfv.edu.pe',
    primary: '#c2410c',
    secondary: '#0f172a',
    badgeClass: 'bg-orange-700 text-white',
    pillBg: 'bg-orange-50 text-orange-900 border-orange-200',
    headerBg: 'bg-[#9a3412]'
  },
  UCV: {
    code: 'UCV',
    shortName: 'César Vallejo',
    fullName: 'Universidad César Vallejo',
    founded: '1991 · Innovación Académica',
    domain: 'ucvvirtual.edu.pe',
    primary: '#1d4ed8',
    secondary: '#dc2626',
    badgeClass: 'bg-blue-700 text-white',
    pillBg: 'bg-blue-50 text-blue-900 border-blue-200',
    headerBg: 'bg-[#1e3a8a]'
  }
};

function getUniLogoSvg(code, size = 40) {
  const s = Number(size) || 40;
  const map = {
    UNMSM: { src: './assets/logo-unmsm.svg', alt: 'Logo oficial UNMSM' },
    UNFV: { src: './assets/logo-unfv.png', alt: 'Logo oficial UNFV' },
    UCV: { src: './assets/logo-ucv.png', alt: 'Logo oficial UCV' }
  };
  const info = map[code] || map.UNMSM;
  return `<img src="${info.src}" alt="${info.alt}" width="${s}" height="${s}" style="width:${s}px;height:${s}px"
    class="object-contain bg-white rounded-xl p-1 border border-slate-200/80 shrink-0"
    onerror="this.onerror=null;this.style.display='none';">`;
}

function makeId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function buildWeeksFromTopics(topics, sampleYtId, prefix = 'Semana') {
  return topics.map((item, idx) => {
    const num = idx + 1;
    return {
      id: makeId(`wk${num}`),
      weekNumber: num,
      label: `${prefix} ${num}`,
      title: item[0],
      summary: item[1],
      formula: item[2],
      youtubeUrl: num <= 4 ? `https://www.youtube.com/watch?v=${sampleYtId}` : '',
      resources: [
        { id: makeId('res'), kind: 'Teoría PDF', title: `Teoria_${prefix}_${num}.pdf`, url: '' },
        { id: makeId('res'), kind: 'Práctica', title: `Practica_S${num}.pdf`, url: '' }
      ],
      status: 'published'
    };
  });
}

function defaultPractices() {
  return [
    { id: 'pc1', name: 'PC 1' },
    { id: 'pc2', name: 'PC 2' },
    { id: 'pc3', name: 'PC 3' },
    { id: 'pc4', name: 'PC 4' }
  ];
}

function defaultUcvColumns() {
  return [
    { key: 'pc', label: 'PC' },
    { key: 'ex', label: 'Examen' },
    { key: 't1', label: 'T1' },
    { key: 't2', label: 'T2' },
    { key: 't3', label: 'T3' }
  ];
}

function getInitialSeedData() {
  const courses = [
    {
      id: 'unmsm-calc1',
      university: 'UNMSM',
      code: 'MAT-201',
      section: 'Sec. 01',
      name: 'Cálculo Diferencial (Cálculo I)',
      teacher: CONFIG.docentePrincipal,
      scheduleSlots: [
        { id: 'sl-1', day: 'Lunes', start: '08:00', end: '10:00', room: 'Pabellón Ciencias · Aula 204' },
        { id: 'sl-2', day: 'Miércoles', start: '08:00', end: '10:00', room: 'Pabellón Ciencias · Aula 204' }
      ],
      weekPrefix: 'Tema',
      passingGrade: 11,
      practices: defaultPractices(),
      description: 'Límites, continuidad, derivadas, teoremas del valor medio y optimización aplicada.',
      exams: [{ id: 'ex-1', title: 'Banco Parciales UNMSM', url: '' }],
      weeks: buildWeeksFromTopics([
        ['Límites Algebraicos y Definición ε-δ', 'Existencia del límite, límites laterales y sándwich.', '\\lim_{x\\to a} f(x) = L'],
        ['Continuidad y Teorema del Valor Intermedio', 'Clasificación de discontinuidades y raíces reales.', 'f(a)f(b)<0 \\implies \\exists c: f(c)=0'],
        ['La Derivada y Regla de la Cadena', 'Derivación implícita, logarítmica y de orden superior.', '\\frac{dy}{dx}=\\frac{dy}{du}\\cdot\\frac{du}{dx}'],
        ['Razones de Cambio y Optimización', 'Máximos, mínimos, L’Hôpital y trazado de curvas.', 'f\'(x^*)=0,\\; f\'\'(x^*)>0'],
        ['Repaso Examen Parcial', 'Resolución de exámenes parciales pasados.', 'y-y_0=f\'(x_0)(x-x_0)'],
        ['Integración Inmediata y Cambio de Variable', 'Antiderivadas e introducción al cálculo integral.', '\\int f(g(x))g\'(x)dx']
      ], '9vKqVkMQHKk', 'Tema')
    },
    {
      id: 'unmsm-alg',
      university: 'UNMSM',
      code: 'MAT-104',
      section: 'Sec. 02',
      name: 'Álgebra Lineal',
      teacher: CONFIG.docentePrincipal,
      scheduleSlots: [
        { id: 'sl-3', day: 'Martes', start: '10:00', end: '12:00', room: 'Lab. Cómputo 03' }
      ],
      weekPrefix: 'Tema',
      passingGrade: 11,
      practices: defaultPractices(),
      description: 'Matrices, determinantes, espacios vectoriales, transformaciones lineales y autovalores.',
      exams: [{ id: 'ex-2', title: 'Guía Matrices y Autovalores', url: '' }],
      weeks: buildWeeksFromTopics([
        ['Matrices y Eliminación Gaussiana', 'Sistemas lineales, rango y teorema de Rouché-Frobenius.', 'Ax=b'],
        ['Determinantes y Matriz Inversa', 'Cofactores, Sarrus y propiedades matriciales.', 'A^{-1}=\\frac{1}{\\det A}\\text{adj}(A)'],
        ['Espacios Vectoriales y Bases', 'Independencia lineal, dimensión y subespacios.', '\\dim(V)=\\dim(\\ker T)+\\text{ran}(T)'],
        ['Valores y Vectores Propios', 'Polinomio característico y diagonalización.', '\\det(A-\\lambda I)=0']
      ], 'WUvTyaaNkzM', 'Tema')
    },
    {
      id: 'unfv-calc2',
      university: 'UNFV',
      code: 'FI-202',
      section: 'A-1',
      name: 'Cálculo Integral (Cálculo II)',
      teacher: CONFIG.docentePrincipal,
      scheduleSlots: [
        { id: 'sl-4', day: 'Martes', start: '18:00', end: '20:00', room: 'FIEI · Aula B-301' },
        { id: 'sl-5', day: 'Jueves', start: '18:00', end: '20:00', room: 'FIEI · Aula B-301' }
      ],
      weekPrefix: 'Semana',
      passingGrade: 11,
      practices: [
        ...defaultPractices(),
        { id: 'expo1', name: 'Exposición', kind: 'expo', topic: 'EXPOSICIÓN EN PIZARRA: INTEGRAL INDEFINIDA (3 EJERCICIOS - < 10 MIN)', date: '17/09/2026' }
      ],
      description: 'Técnicas de integración, Teorema Fundamental del Cálculo, volúmenes e integrales impropias.',
      exams: [{ id: 'ex-3', title: 'Prácticas Calificadas UNFV', url: '' }],
      weeks: buildWeeksFromTopics([
        ['Sustitución e Integración por Partes', 'Método ILATE, tabular e integrales cíclicas.', '\\int u\\,dv = uv - \\int v\\,du'],
        ['Sustitución Trigonométrica y Fracciones Parciales', 'Descomposición racional y radicales.', '\\frac{P(x)}{Q(x)}'],
        ['Teorema Fundamental del Cálculo y Áreas', 'Regla de Barrow, áreas entre curvas y Riemann.', '\\int_a^b f(x)dx = F(b)-F(a)'],
        ['Volúmenes de Revolución e Impropias', 'Discos, arandelas, capas y convergencia.', 'V = 2\\pi\\int_a^b r(x)h(x)dx']
      ], 'rfG8ce4nNh0')
    },
    {
      id: 'unfv-edo',
      university: 'UNMSM',
      code: 'MAT-301',
      section: 'B-2',
      name: 'Ecuaciones Diferenciales Ordinarias (EDO)',
      teacher: CONFIG.docentePrincipal,
      scheduleSlots: [
        { id: 'sl-6', day: 'Viernes', start: '19:00', end: '21:00', room: 'Virtual Meet UNMSM' }
      ],
      weekPrefix: 'Tema',
      passingGrade: 11,
      practices: defaultPractices(),
      description: 'EDO de primer y segundo orden, Transformada de Laplace y sistemas diferenciales.',
      exams: [],
      weeks: buildWeeksFromTopics([
        ['EDO Variables Separables y Lineales', 'Factor integrante y aplicaciones de crecimiento.', 'y\'+P(x)y=Q(x)'],
        ['EDO Segundo Orden Coeficientes Constantes', 'Ecuación característica y variación de parámetros.', 'ay\'\'+by\'+cy=g(x)'],
        ['Transformada de Laplace', 'Teoremas de traslación, convolución y PVI.', '\\mathcal{L}\\{f\'(t)\\}=sF(s)-f(0)']
      ], 'kfF40MiS7zA')
    },
    {
      id: 'unfv-matbas',
      university: 'UNFV',
      code: 'FI-101',
      section: 'A-1',
      name: 'Matemática Básica',
      teacher: CONFIG.docentePrincipal,
      scheduleSlots: [],
      weekPrefix: 'Semana',
      passingGrade: 11,
      practices: [
        ...defaultPractices(),
        { id: 'expo1', name: 'Exposición', kind: 'expo', topic: 'EXPOSICIÓN EN PIZARRA: INTEGRAL INDEFINIDA (3 EJERCICIOS - < 10 MIN)', date: '17/09/2026' }
      ],
      description: 'Lógica proposicional, conjuntos, números reales, relaciones, funciones e inducción.',
      exams: [],
      weeks: buildWeeksFromTopics([
        ['Lógica y Teoría de Conjuntos', 'Tablas de verdad, cuantificadores y álgebra de conjuntos.', '(A \\cup B)^c = A^c \\cap B^c'],
        ['Números Reales e Inecuaciones', 'Desigualdades, valor absoluto y puntos críticos.', '|x-a| < \\delta'],
        ['Relaciones, Funciones e Inducción', 'Dominio, rango y principio de inducción matemática.', 'P(1) \\land (P(k)\\implies P(k+1))']
      ], '9vKqVkMQHKk')
    },
    {
      id: 'unfv-matsup',
      university: 'UNFV',
      code: 'FI-205',
      section: 'A-2',
      name: 'Matemática Superior',
      teacher: CONFIG.docentePrincipal,
      scheduleSlots: [],
      weekPrefix: 'Semana',
      passingGrade: 11,
      practices: [
        ...defaultPractices(),
        { id: 'expo1', name: 'Exposición', kind: 'expo', topic: 'EXPOSICIÓN EN PIZARRA: INTEGRAL INDEFINIDA (3 EJERCICIOS - < 10 MIN)', date: '17/09/2026' }
      ],
      description: 'Series de Fourier, variable compleja, funciones analíticas y teorema de residuos.',
      exams: [],
      weeks: buildWeeksFromTopics([
        ['Series de Fourier', 'Coeficientes trigonométricos, convergencia y forma compleja.', 'f(x) \\sim \\frac{a_0}{2}+\\sum (a_n\\cos nx + b_n\\sin nx)'],
        ['Variable Compleja y Cauchy-Riemann', 'Funciones holomorfas, armónicas y mapeos conformes.', '\\frac{\\partial u}{\\partial x}=\\frac{\\partial v}{\\partial y}'],
        ['Integración Compleja y Residuos', 'Teorema de Cauchy, series de Laurent y polos.', '\\oint_C f(z)dz = 2\\pi i \\sum \\text{Res}(f, z_k)']
      ], 'WUvTyaaNkzM')
    },
    {
      id: 'unfv-matav',
      university: 'UNFV',
      code: 'FI-305',
      section: 'B-1',
      name: 'Matemática Avanzada',
      teacher: CONFIG.docentePrincipal,
      scheduleSlots: [],
      weekPrefix: 'Semana',
      passingGrade: 11,
      practices: [
        ...defaultPractices(),
        { id: 'expo1', name: 'Exposición', kind: 'expo', topic: 'EXPOSICIÓN EN PIZARRA: INTEGRAL INDEFINIDA (3 EJERCICIOS - < 10 MIN)', date: '17/09/2026' }
      ],
      description: 'Cálculo vectorial en R3, campos conservativos, teoremas de Green, Stokes y Gauss.',
      exams: [],
      weeks: buildWeeksFromTopics([
        ['Campos Vectoriales y Gradiente', 'Divergencia, rotacional y campos conservativos.', '\\nabla \\times (\\nabla f) = \\vec{0}'],
        ['Integrales de Línea y Teorema de Green', 'Trabajo, circulación y área mediante frontera.', '\\oint_C (P\\,dx + Q\\,dy) = \\iint_D (Q_x - P_y)\\,dA'],
        ['Teoremas de Stokes y Gauss', 'Flujo a través de superficies cerradas y rotacional.', '\\iint_S (\\nabla \\times \\mathbf{F})\\cdot d\\mathbf{S} = \\oint_{\\partial S} \\mathbf{F}\\cdot d\\mathbf{r}']
      ], 'rfG8ce4nNh0')
    },
    {
      id: 'unfv-metnum',
      university: 'UNFV',
      code: 'FI-308',
      section: 'Lab-01',
      name: 'Métodos Numéricos',
      teacher: CONFIG.docentePrincipal,
      scheduleSlots: [],
      weekPrefix: 'Semana',
      passingGrade: 11,
      practices: [
        ...defaultPractices(),
        { id: 'expo1', name: 'Exposición', kind: 'expo', topic: 'EXPOSICIÓN EN PIZARRA: INTEGRAL INDEFINIDA (3 EJERCICIOS - < 10 MIN)', date: '17/09/2026' }
      ],
      description: 'Búsqueda de raíces, interpolación, integración numérica y EDO con Runge-Kutta.',
      exams: [],
      weeks: buildWeeksFromTopics([
        ['Raíces: Bisección y Newton-Raphson', 'Criterios de parada, orden de convergencia y error.', 'x_{n+1} = x_n - \\frac{f(x_n)}{f\'(x_n)}'],
        ['Interpolación de Lagrange y Splines', 'Polinomios interpoladores y ajuste por mínimos cuadrados.', 'P(x)=\\sum_{i=0}^n y_i L_i(x)'],
        ['Integración Numérica y Runge-Kutta (RK4)', 'Regla del trapecio, Simpson 1/3 y solución numérica de EDO.', '\\int_a^b f(x)dx \\approx \\frac{h}{3}(y_0+4y_1+y_2)']
      ], 'kfF40MiS7zA')
    },
    {
      id: 'unfv-edp',
      university: 'UNMSM',
      code: 'MAT-312',
      section: 'B-3',
      name: 'Ecuaciones Diferenciales Parciales (EDP)',
      teacher: CONFIG.docentePrincipal,
      scheduleSlots: [],
      weekPrefix: 'Tema',
      passingGrade: 11,
      practices: defaultPractices(),
      description: 'Clasificación de EDP, ecuación del calor, onda y Laplace por separación de variables.',
      exams: [],
      weeks: buildWeeksFromTopics([
        ['Clasificación de EDP de 2do Orden', 'Ecuaciones elípticas, parabólicas e hiperbólicas.', 'B^2 - 4AC'],
        ['Ecuación del Calor y Separación de Variables', 'Condiciones de frontera Dirichlet y Neumann.', '\\frac{\\partial u}{\\partial t} = \\alpha \\frac{\\partial^2 u}{\\partial x^2}'],
        ['Ecuación de Onda y Laplace', 'Solución de D’Alembert y problemas estacionarios.', '\\frac{\\partial^2 u}{\\partial t^2} = c^2 \\frac{\\partial^2 u}{\\partial x^2}']
      ], '9vKqVkMQHKk')
    },
    {
      id: 'unmsm-aga',
      university: 'UNMSM',
      code: 'MAT-102',
      section: 'Sec. 01',
      name: 'Álgebra y Geometría Analítica',
      teacher: CONFIG.docentePrincipal,
      scheduleSlots: [],
      weekPrefix: 'Tema',
      passingGrade: 11,
      practices: defaultPractices(),
      description: 'Vectores en R2 y R3, rectas, planos, cónicas con rotación de ejes y cuádricas.',
      exams: [],
      weeks: buildWeeksFromTopics([
        ['Vectores en R2 y R3', 'Producto escalar, vectorial, proyección ortogonal y triple producto.', '\\vec{u}\\cdot\\vec{v} = \\|\\vec{u}\\|\\|\\vec{v}\\|\\cos\\theta'],
        ['La Recta y el Plano en el Espacio', 'Ecuaciones paramétricas, distancia y ángulos entre planos.', 'Ax + By + Cz + D = 0'],
        ['Cónicas, Rotación de Ejes y Cuádricas', 'Elipse, hipérbola, parábola y superficies cuádricas.', '\\frac{x^2}{a^2}+\\frac{y^2}{b^2}=1']
      ], 'WUvTyaaNkzM', 'Tema')
    },
    {
      id: 'unmsm-an1',
      university: 'UNMSM',
      code: 'MP-201',
      section: 'Matemática Pura',
      name: 'Análisis I',
      teacher: CONFIG.docentePrincipal,
      scheduleSlots: [],
      weekPrefix: 'Tema',
      passingGrade: 11,
      practices: defaultPractices(),
      description: 'Axioma del supremo, sucesiones de Cauchy, Bolzano-Weierstrass y continuidad uniforme.',
      exams: [],
      weeks: buildWeeksFromTopics([
        ['Construcción de R y Axioma del Supremo', 'Ínfimo, supremo, propiedad arquimediana y densidad de Q.', '\\sup(A)'],
        ['Sucesiones de Cauchy y Bolzano-Weierstrass', 'Completitud de R, subsucesiones y límites superior/inferior.', '\\forall \\varepsilon>0,\\; \\exists N: |x_n-x_m|<\\varepsilon'],
        ['Topología de R y Continuidad Uniforme', 'Conjuntos abiertos, compactos y teorema de Heine-Cantor.', '\\forall \\varepsilon>0,\\; \\exists \\delta>0']
      ], '9vKqVkMQHKk', 'Tema')
    },
    {
      id: 'unmsm-an2',
      university: 'UNMSM',
      code: 'MP-202',
      section: 'Matemática Pura',
      name: 'Análisis II',
      teacher: CONFIG.docentePrincipal,
      scheduleSlots: [],
      weekPrefix: 'Tema',
      passingGrade: 11,
      practices: defaultPractices(),
      description: 'Diferenciabilidad en Rn, teoremas de la función inversa e implícita e integral múltiple.',
      exams: [],
      weeks: buildWeeksFromTopics([
        ['Diferenciabilidad en Rn', 'Diferencial de Fréchet, matriz jacobiana y regla de la cadena.', 'f(x+h)=f(x)+Df(x)h+o(\\|h\\|)'],
        ['Teorema de la Función Inversa e Implícita', 'Inversión local y variedades diferenciables.', '\\det(Df(x_0)) \\neq 0'],
        ['Integral de Riemann Múltiple', 'Medida cero, criterio de Lebesgue y cambio de variable.', '\\int_{g(U)} f = \\int_U (f\\circ g)|\\det Dg|']
      ], 'rfG8ce4nNh0', 'Tema')
    },
    {
      id: 'unmsm-topo',
      university: 'UNMSM',
      code: 'MP-301',
      section: 'Matemática Pura',
      name: 'Topología',
      teacher: CONFIG.docentePrincipal,
      scheduleSlots: [],
      weekPrefix: 'Tema',
      passingGrade: 11,
      practices: defaultPractices(),
      description: 'Espacios topológicos, bases, continuidad, compacidad, conexidad y separación.',
      exams: [],
      weeks: buildWeeksFromTopics([
        ['Espacios Topológicos y Bases', 'Topología generada, subbases, interior, clausura y frontera.', '(X, \\tau)'],
        ['Continuidad, Compacidad y Conexidad', 'Homeomorfismos, teorema de Heine-Borel y Tychonoff.', 'f^{-1}(V) \\in \\tau_X'],
        ['Axiomas de Separación', 'Espacios Hausdorff (T2), regulares, normales y lema de Urysohn.', 'T_0, T_1, T_2, T_3, T_4']
      ], 'WUvTyaaNkzM', 'Tema')
    },
    {
      id: 'unmsm-afunc',
      university: 'UNMSM',
      code: 'MP-305',
      section: 'Matemática Pura',
      name: 'Análisis Funcional',
      teacher: CONFIG.docentePrincipal,
      scheduleSlots: [],
      weekPrefix: 'Tema',
      passingGrade: 11,
      practices: defaultPractices(),
      description: 'Espacios normados, de Banach y Hilbert, Hahn-Banach y operadores lineales acotados.',
      exams: [],
      weeks: buildWeeksFromTopics([
        ['Espacios Normados y de Banach', 'Completitud, espacios Lp y equivalencia de normas.', '\\|Tx\\| \\le C\\|x\\|'],
        ['Espacios de Hilbert y Proyecciones', 'Producto interno, ortogonalidad y teorema de Riesz.', '\\langle x, y \\rangle'],
        ['Teorema de Hahn-Banach y Operadores', 'Extensión de funcionales, Banach-Steinhaus y espectro.', 'f(x) \\le p(x)']
      ], 'kfF40MiS7zA', 'Tema')
    },
    {
      id: 'unmsm-algmod',
      university: 'UNMSM',
      code: 'MP-302',
      section: 'Matemática Pura',
      name: 'Álgebra Moderna',
      teacher: CONFIG.docentePrincipal,
      scheduleSlots: [],
      weekPrefix: 'Tema',
      passingGrade: 11,
      practices: defaultPractices(),
      description: 'Grupos, subgrupos normales, teoremas de isomorfismo, anillos, ideales y cuerpos.',
      exams: [],
      weeks: buildWeeksFromTopics([
        ['Grupos y Teorema de Lagrange', 'Subgrupos cíclicos, clases laterales y orden de elementos.', '|G| = [G:H]|H|'],
        ['Subgrupos Normales e Isomorfismos', 'Grupo cociente, núcleo, imagen y teoremas de isomorfismo.', 'G/\\ker(\\phi) \\cong \\text{Im}(\\phi)'],
        ['Anillos, Ideales y Cuerpos', 'Ideales primos y maximales, dominios de integridad y polinomios.', 'R/I']
      ], 'WUvTyaaNkzM', 'Tema')
    },
    {
      id: 'ucv-mat1',
      university: 'UCV',
      code: 'UCV-101',
      section: 'T-04',
      name: 'Matemática para Ingeniería I',
      teacher: CONFIG.docentePrincipal,
      scheduleSlots: [
        { id: 'sl-7', day: 'Miércoles', start: '19:00', end: '21:00', room: 'Campus Los Olivos · 402' },
        { id: 'sl-8', day: 'Sábado', start: '09:00', end: '11:00', room: 'Campus Los Olivos · 402' }
      ],
      weekPrefix: 'Tema',
      evalSystem: 'ucv',
      ucvColumns: defaultUcvColumns(),
      passingGrade: 11,
      practices: defaultPractices(),
      description: 'Funciones reales, geometría analítica, límites y derivación aplicada a ingeniería.',
      exams: [{ id: 'ex-4', title: 'Evaluaciones T1 y Parcial UCV', url: '' }],
      weeks: buildWeeksFromTopics([
        ['Funciones Reales y Transformaciones', 'Dominio, rango, composición y función inversa.', '(f\\circ g)(x)=f(g(x))'],
        ['La Recta, Circunferencia y Parábola', 'Ecuaciones canónicas y aplicaciones en planta.', '(x-h)^2=4p(y-k)'],
        ['Límites y Derivadas Básicas', 'Reglas de derivación y aplicaciones prácticas.', 'f\'(x)=\\lim_{h\\to 0}\\frac{f(x+h)-f(x)}{h}'],
        ['Optimización en Ingeniería', 'Problemas de costos mínimos y áreas máximas.', 'C\'(q)=0']
      ], 'WUvTyaaNkzM', 'Tema')
    },
    {
      id: 'ucv-est',
      university: 'UCV',
      code: 'UCV-204',
      section: 'M-02',
      name: 'Estadística y Probabilidades',
      teacher: CONFIG.docentePrincipal,
      scheduleSlots: [
        { id: 'sl-9', day: 'Sábado', start: '14:00', end: '16:30', room: 'Virtual Zoom UCV' }
      ],
      weekPrefix: 'Tema',
      evalSystem: 'ucv',
      ucvColumns: defaultUcvColumns(),
      passingGrade: 11,
      practices: defaultPractices(),
      description: 'Estadística descriptiva, variables aleatorias, distribución normal e inferencia.',
      exams: [],
      weeks: buildWeeksFromTopics([
        ['Medidas de Tendencia y Dispersión', 'Media, varianza, desviación estándar y cuartiles.', '\\sigma^2 = \\frac{\\sum (x_i-\\bar{x})^2}{n-1}'],
        ['Probabilidad Condicional y Bayes', 'Eventos independientes y teorema de Bayes.', 'P(A|B)=\\frac{P(B|A)P(A)}{P(B)}'],
        ['Distribución Normal y Pruebas de Hipótesis', 'Tipificación Z, intervalos de confianza y t-Student.', 'Z=\\frac{X-\\mu}{\\sigma}']
      ], '9vKqVkMQHKk', 'Tema')
    }
  ];

  const students = [
    { id: 'st-1', name: 'Quispe Huamán, Alejandro', code: '20251042', uni: 'UNMSM', email: 'a.quispe@unmsm.edu.pe', provider: 'google', courses: ['unmsm-calc1', 'unmsm-alg', 'unmsm-aga', 'unmsm-an1', 'unfv-edo'] },
    { id: 'st-2', name: 'Rojas Mendoza, Valeria', code: '20252118', uni: 'UNMSM', email: 'v.rojas@unmsm.edu.pe', provider: 'google', courses: ['unmsm-calc1', 'unmsm-alg', 'unmsm-an2', 'unmsm-topo', 'unfv-edp'] },
    { id: 'st-3', name: 'Paredes Silva, Mateo', code: '20250891', uni: 'UNMSM', email: 'm.paredes@unmsm.edu.pe', provider: 'local', courses: ['unmsm-calc1', 'unmsm-afunc', 'unmsm-algmod', 'unfv-edo'] },
    { id: 'st-4', name: 'Huamán Castillo, Sofía', code: '20253304', uni: 'UNMSM', email: 's.huaman@unmsm.edu.pe', provider: 'google', courses: ['unmsm-calc1', 'unmsm-alg', 'unmsm-aga', 'unfv-edp'] },

    { id: 'st-5', name: 'Salazar Torres, Sebastián', code: '20241975', uni: 'UNFV', email: '20241975@unfv.edu.pe', provider: 'outlook', courses: ['unfv-calc2', 'unfv-matbas', 'unfv-metnum'] },
    { id: 'st-6', name: 'Delgado Vargas, Camila', code: '20244120', uni: 'UNFV', email: '20244120@unfv.edu.pe', provider: 'outlook', courses: ['unfv-calc2', 'unfv-matsup'] },
    { id: 'st-7', name: 'Cárdenas Ruiz, Diego', code: '20245509', uni: 'UNFV', email: '20245509@unfv.edu.pe', provider: 'outlook', courses: ['unfv-calc2', 'unfv-matav', 'unfv-metnum'] },
    { id: 'st-8', name: 'Flores Gálvez, Luciana', code: '20246012', uni: 'UNFV', email: '20246012@unfv.edu.pe', provider: 'local', courses: ['unfv-calc2', 'unfv-matbas'] },

    { id: 'st-9', name: 'Mendoza Cruz, Fabricio', code: '70024189', uni: 'UCV', email: 'fmendoza@ucvvirtual.edu.pe', provider: 'outlook', courses: ['ucv-mat1', 'ucv-est'] },
    { id: 'st-10', name: 'Vásquez León, Daniela', code: '70024910', uni: 'UCV', email: 'dvasquez@ucvvirtual.edu.pe', provider: 'google', courses: ['ucv-mat1', 'ucv-est'] },
    { id: 'st-11', name: 'Torres Medina, Piero', code: '70025301', uni: 'UCV', email: 'ptorres@ucvvirtual.edu.pe', provider: 'outlook', courses: ['ucv-mat1'] },
    { id: 'st-12', name: 'Chávez Romero, Ariana', code: '70026044', uni: 'UCV', email: 'achavez@ucvvirtual.edu.pe', provider: 'google', courses: ['ucv-mat1', 'ucv-est'] }
  ];

  const attendance = {};
  const grades = {};

  courses.forEach((c) => {
    attendance[c.id] = {};
    grades[c.id] = {};
    const enrolled = students.filter(s => s.courses.includes(c.id));

    c.weeks.slice(0, 3).forEach((w, wIdx) => {
      attendance[c.id][w.id] = {};
      enrolled.forEach((s, idx) => {
        attendance[c.id][w.id][s.id] = (wIdx + idx) % 6 === 0 ? 'T' : ((wIdx + idx) % 9 === 0 ? 'F' : 'P');
      });
    });

    enrolled.forEach((s, idx) => {
      const base = 11 + ((idx * 2) % 7);
      const hasSust = idx === 1 || idx === 2;
      grades[c.id][s.id] = c.evalSystem === 'ucv'
        ? {
            ucvScores: {
              pc: Math.min(20, base + 2),
              ex: Math.min(20, base + 1),
              t1: Math.min(20, base),
              t2: Math.min(20, base + 1),
              t3: Math.min(20, base + 2)
            },
            note: base >= 15 ? 'Excelente desempeño' : ''
          }
        : {
            practices: {
              pc1: Math.min(20, base + 2),
              pc2: Math.min(20, base),
              pc3: Math.min(20, Math.max(8, base - 1)),
              pc4: Math.min(20, base + 1)
            },
            ep: idx === 1 ? 8 : Math.min(20, base + 1),
            ef: idx === 2 ? 9 : Math.min(20, base),
            sust: hasSust ? 15 : null,
            note: hasSust ? 'Aprobó con Sustitutorio' : (base >= 15 ? 'Excelente desempeño' : '')
          };
    });
  });

  const notices = [
    {
      id: 'nt-1',
      university: 'UNMSM',
      title: 'Simulacro Pre-Parcial Cálculo I — San Marcos',
      date: '2026-12-08',
      body: 'Repaso intensivo de límites trigonométricos y derivación implícita en el Aula 204.'
    },
    {
      id: 'nt-2',
      university: 'UNFV',
      title: 'Registro de Examen Sustitutorio habilitado',
      date: '2026-12-06',
      body: 'El sustitutorio reemplaza automáticamente la nota más baja entre Parcial (30%) y Final (30%).'
    },
    {
      id: 'nt-3',
      university: 'UCV',
      title: 'Entrega de Práctica Calificada 4',
      date: '2026-12-07',
      body: 'Subir la resolución en PDF antes del sábado. Promedio de prácticas vale 40%.'
    }
  ];

  const authLogs = [
    { name: 'Mg. Miguel Ángel Tarazona Giraldo', email: 'prof.tarazona@mitagi.edu.pe', role: 'Docente', provider: 'Local', date: '2026-12-06 12:30' },
    { name: 'Quispe Huamán, Alejandro', email: 'a.quispe@unmsm.edu.pe', role: 'Estudiante', provider: 'Google', date: '2026-12-06 11:45' },
    { name: 'Salazar Torres, Sebastián', email: '20241975@unfv.edu.pe', role: 'Estudiante', provider: 'Outlook', date: '2026-12-06 10:20' }
  ];

  const generalLibrary = [
    {
      id: 'glib-1',
      topic: 'Cálculo Diferencial e Integral (Formularios & Libros)',
      description: 'Compendio de tablas de derivadas, integrales inmediatas y solucionarios Stewart / Larson.',
      driveUrl: 'https://drive.google.com',
      megaUrl: 'https://mega.nz'
    },
    {
      id: 'glib-2',
      topic: 'Álgebra Lineal & Matrices',
      description: 'Guías de espacios vectoriales, autovalores y diagonalización con ejercicios resueltos.',
      driveUrl: 'https://drive.google.com',
      megaUrl: 'https://mega.nz'
    },
    {
      id: 'glib-3',
      topic: 'Estadística Aplicada y Probabilidades',
      description: 'Tablas estadísticas Z, t-Student, Chi-cuadrado y guías prácticas en R / SPSS.',
      driveUrl: 'https://drive.google.com',
      megaUrl: 'https://mega.nz'
    }
  ];

  const uniLibrary = {
    UNMSM: [
      { id: 'ulib-sm-1', topic: 'Banco de Exámenes UNMSM (Cálculo I y Álgebra)', description: 'Exámenes parciales y finales de ciclos anteriores San Marcos.', driveUrl: 'https://drive.google.com', megaUrl: 'https://mega.nz' }
    ],
    UNFV: [
      { id: 'ulib-fv-1', topic: 'Guías FIEI — Cálculo II y EDO Villarreal', description: 'Prácticas dirigidas y seminarios oficiales UNFV.', driveUrl: 'https://drive.google.com', megaUrl: 'https://mega.nz' }
    ],
    UCV: [
      { id: 'ulib-cv-1', topic: 'Material T1, T2, T3 & Prácticas — UCV', description: 'Rúbricas, modelos de examen y guías semanales Vallejo.', driveUrl: 'https://drive.google.com', megaUrl: 'https://mega.nz' }
    ]
  };

  const teacherBoxLatex = [
    { id: 'box-1', university: 'UNMSM', title: 'Plantillas LaTeX — Exámenes Parciales & Prácticas (.tex)', fileType: 'Paquete .tex', boxUrl: 'https://app.box.com', notes: 'Repositorio privado de fuentes LaTeX para cátedras San Marcos.' },
    { id: 'box-2', university: 'UNFV', title: 'Guías LaTeX FIEI — Cálculo Integral & Laplace (.tex)', fileType: 'Guía .tex', boxUrl: 'https://app.box.com', notes: 'Archivos fuente Beamer y artículos para Villarreal.' },
    { id: 'box-3', university: 'UCV', title: 'Rúbricas y Evaluaciones T1-T3 en LaTeX (.tex)', fileType: 'Examen .tex', boxUrl: 'https://app.box.com', notes: 'Evaluaciones editables de Ingeniería y Estadística UCV.' }
  ];

  return {
    courses,
    students,
    attendance,
    grades,
    notices,
    authLogs,
    generalLibrary,
    uniLibrary,
    teacherBoxLatex,
    sessionDates: {},
    completedWeeks: {},
    studentNotes: {},
    reportConfig: {
      weights: { P: 100, T: 75, J: 100, F: 0 },
      minPercent: 70,
      title: 'Reporte Oficial de Asistencia Universitaria',
      cycle: 'Ciclo Académico 2026-II',
      signer: CONFIG.docentePrincipal,
      footerNote: 'Generado desde Intranet MITAGI — Soporte DC CORP.',
      cols: { code: true, uni: true, weekly: true, totals: true, percent: true, status: true }
    }
  };
}

// ============================================================================
// CÁLCULO OFICIAL DE NOTAS (40% PP + 30% EP + 30% EF + SUSTITUTORIO)
// ============================================================================
function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderLatexInto(el, latexStr) {
  if (!el) return;
  const clean = String(latexStr || '').trim();
  if (!clean) { el.textContent = '—'; return; }
  if (window.katex) {
    try { window.katex.render(clean, el, { throwOnError: false, displayMode: false }); return; } catch {}
  }
  el.textContent = clean;
}

function extractYoutubeEmbedId(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  const patterns = [
    /[?&]v=([A-Za-z0-9_-]{11})/,
    /youtu\.be\/([A-Za-z0-9_-]{11})/,
    /youtube\.com\/embed\/([A-Za-z0-9_-]{11})/,
    /youtube\.com\/shorts\/([A-Za-z0-9_-]{11})/
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m && m[1]) return m[1];
  }
  return /^[A-Za-z0-9_-]{11}$/.test(s) ? s : '';
}

function getCourseRosterStudents(courseId) {
  return (db.students || []).filter(s => Array.isArray(s.courses) && s.courses.includes(courseId));
}

const DEFAULT_FACULTIES = {
  UNFV: { facultad: 'Ingeniería Electrónica e Informática', escuela: 'Ingeniería de Telecomunicaciones' },
  UNMSM: { facultad: 'Ciencias Matemáticas', escuela: 'Matemática' },
  UCV: { facultad: 'Ingeniería y Arquitectura', escuela: 'Ingeniería Industrial' }
};

function normalizeCourseMetadata(course) {
  if (!course || typeof course !== 'object') return course;
  const uni = course.university || 'UNFV';
  const def = DEFAULT_FACULTIES[uni] || DEFAULT_FACULTIES.UNFV;
  course.facultad = course.facultad || def.facultad;
  course.escuela = course.escuela || def.escuela;
  course.semestre = course.semestre || '2026-2';
  course.ciclo = course.ciclo || 'II';
  course.creditos = Number(course.creditos || 4);
  course.horario = course.horario || (Array.isArray(course.scheduleSlots) && course.scheduleSlots.length
    ? course.scheduleSlots.map(s => `${s.day} (${s.start} - ${s.end})`).join(' ')
    : 'Por definir');
  course.aulaModalidad = course.aulaModalidad || (course.scheduleSlots?.[0]?.room || 'Presencial');
  course.frecuenciaSemanal = Number(course.frecuenciaSemanal) === 2 ? 2 : 1;
  course.tardanzasPorFalta = Number(course.tardanzasPorFalta || 3);
  course.maxInasistencia = Number(course.maxInasistencia ?? 0.3);
  course.notaMinAprob = Number(course.notaMinAprob ?? (uni === 'UNFV' ? 10.5 : 10.5));
  course.minAplazados = Number(course.minAplazados ?? 7);
  course.eliminarPracticaBaja = course.eliminarPracticaBaja === 'SI' ? 'SI' : 'NO';
  course.pesos = course.pesos && typeof course.pesos === 'object'
    ? {
        ep: Number(course.pesos.ep ?? 0.3),
        ef: Number(course.pesos.ef ?? 0.3),
        pp: Number(course.pesos.pp ?? 0.3),
        pa: Number(course.pesos.pa ?? 0.1)
      }
    : { ep: 0.3, ef: 0.3, pp: 0.3, pa: 0.1 };
  if (course.customTemplateB64 === undefined) course.customTemplateB64 = null;
  if (course.customTemplateName === undefined) course.customTemplateName = '';
  return course;
}

function getCourseSessionSlots(course) {
  const freq = Number(course?.frecuenciaSemanal) === 2 ? 2 : 1;
  const weeks = Array.isArray(course?.weeks) ? course.weeks : [];
  const slots = [];
  if (freq === 1) {
    for (let i = 0; i < 16; i++) {
      const w = weeks[i];
      slots.push({
        idx: i,
        key: w ? w.id : `ses-${i + 1}`,
        legacyKey: w ? w.id : null,
        label: `S${i + 1}`,
        title: w?.title || `Semana ${i + 1}`
      });
    }
  } else {
    for (let wIdx = 0; wIdx < 16; wIdx++) {
      const w = weeks[wIdx];
      for (let s = 1; s <= 2; s++) {
        const idx = wIdx * 2 + (s - 1);
        slots.push({
          idx,
          key: s === 1 && w ? w.id : `sem${wIdx + 1}-s${s}`,
          legacyKey: s === 1 && w ? w.id : null,
          label: `Sem ${wIdx + 1} · S${s}`,
          title: w?.title || `Semana ${wIdx + 1}`
        });
      }
    }
  }
  return slots;
}

function getAttendanceSlotValue(course, slot, studentId) {
  const att = db.attendance?.[course.id] || {};
  return att[slot.key]?.[studentId] || (slot.legacyKey ? att[slot.legacyKey]?.[studentId] : '') || '';
}

function setAttendanceSlotValue(course, slot, studentId, status) {
  if (!db.attendance[course.id]) db.attendance[course.id] = {};
  if (!db.attendance[course.id][slot.key]) db.attendance[course.id][slot.key] = {};
  if (status) db.attendance[course.id][slot.key][studentId] = status;
  else delete db.attendance[course.id][slot.key][studentId];
}

function computeUnfvAttendanceMetrics(course, studentId) {
  const slots = getCourseSessionSlots(course);
  const totalSes = slots.length;
  const tardanzasPorFalta = Math.max(1, Number(course?.tardanzasPorFalta || 3));
  const maxInasist = Number(course?.maxInasistencia ?? 0.3);
  let P = 0, T = 0, F = 0, J = 0, recorded = 0;
  slots.forEach(sl => {
    const v = getAttendanceSlotValue(course, sl, studentId);
    if (v === 'P') { P++; recorded++; }
    else if (v === 'T') { T++; recorded++; }
    else if (v === 'F') { F++; recorded++; }
    else if (v === 'J') { J++; recorded++; }
  });
  const faltasEquiv = F + Math.floor(T / tardanzasPorFalta);
  const pctInasist = totalSes > 0 ? (faltasEquiv / totalSes) : 0;
  const pctAsist = totalSes > 0 ? Math.max(0, Math.round((1 - pctInasist) * 100)) : 100;
  const inhabilitado = pctInasist > maxInasist;
  return { P, T, F, J, recorded, totalSes, faltasEquiv, pctAsist, inhabilitado };
}

function gradeNumberToSpanishWords(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '—';
  const words = [
    'CERO', 'UNO', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCH0'.replace('0', 'O'), 'NUEVE', 'DIEZ',
    'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE', 'VEINTE'
  ];
  const rounded = Math.max(0, Math.min(20, Math.round(Number(n))));
  return words[rounded] || String(rounded);
}

function computeUniversityGrade(course, studentId) {
  if (course?.evalSystem === 'ucv' || course?.university === 'UCV') {
    const cols = Array.isArray(course?.ucvColumns) && course.ucvColumns.length ? course.ucvColumns : defaultUcvColumns();
    const entry = ((db.grades || {})[course?.id] || {})[studentId] || { ucvScores: {}, note: '' };
    const scores = entry.ucvScores || {};
    const valid = [];
    cols.forEach(col => {
      const v = scores[col.key];
      if (v !== undefined && v !== null && v !== '' && !Number.isNaN(Number(v))) {
        valid.push(Number(v));
      }
    });
    if (!valid.length) {
      return { evalSystem: 'ucv', ucvScores: scores, average: null, notaFinal: null, enLetras: '—', status: 'Sin notas', note: entry.note || '' };
    }
    const average = Number((valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(2));
    const notaFinal = Math.round(average);
    const passing = Number(course?.notaMinAprob ?? course?.passingGrade ?? 10.5);
    let status = 'Desaprobado';
    if (average >= passing) status = 'Aprobado';
    else if (average >= passing - 1.5) status = 'En riesgo';
    return { evalSystem: 'ucv', ucvScores: scores, average, notaFinal, enLetras: gradeNumberToSpanishWords(notaFinal), status, note: entry.note || '' };
  }

  const practicesList = Array.isArray(course?.practices) ? course.practices : defaultPractices();
  const entry = ((db.grades || {})[course?.id] || {})[studentId] || { practices: {}, pa: null, ep: null, ef: null, sust: null, aplazados: null, note: '' };
  const pScores = entry.practices || {};

  const validP = [];
  practicesList.forEach(p => {
    const v = pScores[p.id];
    if (v !== undefined && v !== null && v !== '' && !Number.isNaN(Number(v))) {
      validP.push(Number(v));
    }
  });
  let pp = null;
  if (validP.length) {
    const arr = [...validP];
    if (course?.eliminarPracticaBaja === 'SI' && arr.length > 1) {
      const minVal = Math.min(...arr);
      arr.splice(arr.indexOf(minVal), 1);
    }
    pp = Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2));
  }

  const pa = entry.pa !== undefined && entry.pa !== null && entry.pa !== '' ? Number(entry.pa) : null;
  const ep = entry.ep !== undefined && entry.ep !== null && entry.ep !== '' ? Number(entry.ep) : null;
  const ef = entry.ef !== undefined && entry.ef !== null && entry.ef !== '' ? Number(entry.ef) : null;
  const sust = entry.sust !== undefined && entry.sust !== null && entry.sust !== '' ? Number(entry.sust) : null;
  const aplazados = entry.aplazados !== undefined && entry.aplazados !== null && entry.aplazados !== '' ? Number(entry.aplazados) : null;

  let epEff = ep;
  let efEff = ef;
  let sustReplaced = null;

  if (sust !== null && (ep !== null || ef !== null)) {
    const epVal = ep ?? 0;
    const efVal = ef ?? 0;
    if (epVal <= efVal && sust > epVal) {
      epEff = sust;
      sustReplaced = 'ep';
    } else if (efVal < epVal && sust > efVal) {
      efEff = sust;
      sustReplaced = 'ef';
    }
  }

  if (pp === null && epEff === null && efEff === null && pa === null) {
    return { pp: null, pa, ep, ef, sust, aplazados, epEff: null, efEff: null, sustReplaced: null, average: null, notaFinal: null, enLetras: '—', status: 'Sin notas', note: entry.note || '' };
  }

  const pesos = course?.pesos || { ep: 0.3, ef: 0.3, pp: 0.3, pa: 0.1 };
  const rawAvg = Number(pesos.pp ?? 0.3) * (pp ?? 0) + Number(pesos.ep ?? 0.3) * (epEff ?? 0) + Number(pesos.ef ?? 0.3) * (efEff ?? 0) + Number(pesos.pa ?? 0.1) * (pa ?? 0);
  const average = Number(rawAvg.toFixed(2));
  const minAplaz = Number(course?.minAplazados ?? 7);
  const passing = Number(course?.notaMinAprob ?? course?.passingGrade ?? 10.5);

  let notaFinal = Math.round(average);
  if (aplazados !== null && average >= minAplaz && average < passing) {
    notaFinal = Math.round(aplazados);
  }

  const attMetrics = computeUnfvAttendanceMetrics(course, studentId);
  let status = 'DESAPROBADO';
  if (attMetrics.inhabilitado) status = 'INHABILITADO';
  else if (notaFinal >= Math.ceil(passing) || average >= passing) status = 'APROBADO';

  return { pp, pa, ep, ef, sust, aplazados, epEff, efEff, sustReplaced, average, notaFinal, enLetras: gradeNumberToSpanishWords(notaFinal), status, note: entry.note || '' };
}

function computeStudentAttendanceSummary(course, studentId, fromIdx = 0, toIdx = null) {
  const weeks = Array.isArray(course?.weeks) ? course.weeks : [];
  const end = toIdx === null ? weeks.length - 1 : Math.min(weeks.length - 1, Math.max(0, toIdx));
  const start = Math.max(0, Math.min(fromIdx, end));
  const slice = weeks.slice(start, end + 1);
  const cfg = db.reportConfig || { weights: { P: 100, T: 75, J: 100, F: 0 }, minPercent: 70 };
  const wMap = cfg.weights || { P: 100, T: 75, J: 100, F: 0 };

  let P = 0, T = 0, J = 0, F = 0, scoreSum = 0, recorded = 0;
  slice.forEach(w => {
    const val = ((db.attendance[course.id] || {})[w.id] || {})[studentId];
    if (val === 'P') { P++; recorded++; scoreSum += Number(wMap.P ?? 100); }
    else if (val === 'T') { T++; recorded++; scoreSum += Number(wMap.T ?? 75); }
    else if (val === 'J') { J++; recorded++; scoreSum += Number(wMap.J ?? 100); }
    else if (val === 'F') { F++; recorded++; scoreSum += Number(wMap.F ?? 0); }
  });

  if (recorded === 0) return { P, T, J, F, recorded: 0, pct: null, status: 'Sin registro' };
  const pct = Math.round(scoreSum / recorded);
  const status = pct >= Number(cfg.minPercent ?? 70) ? 'Habilitado' : 'En riesgo';
  return { P, T, J, F, recorded, pct, status };
}
