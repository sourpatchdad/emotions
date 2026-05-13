import type { CoreEmotion } from '../types';

export const EMOTIONS: CoreEmotion[] = [
  {
    id: 'alegria',
    label: 'Alegría',
    color: '#F7D154',
    children: [
      {
        id: 'felicidad',
        label: 'Felicidad',
        description: 'Sensación cálida de bienestar y satisfacción.',
        children: [
          { id: 'sonrisa-espontanea', label: 'Sonrisa espontánea', description: 'Los músculos de la cara se relajan en una sonrisa sin esfuerzo.' },
          { id: 'pecho-ligero', label: 'Pecho ligero', description: 'Sensación de ligereza y apertura en el pecho.' },
        ],
      },
      {
        id: 'entusiasmo',
        label: 'Entusiasmo',
        description: 'Energía vibrante hacia algo que esperas.',
        children: [
          { id: 'corazon-acelerado', label: 'Corazón acelerado', description: 'El pulso se acelera por la emoción.' },
          { id: 'cosquilleo-manos', label: 'Cosquilleo en las manos', description: 'Hormigueo o ganas de moverse.' },
        ],
      },
      {
        id: 'gratitud',
        label: 'Gratitud',
        description: 'Reconocimiento cálido por lo que has recibido.',
        children: [
          { id: 'ojos-humedos', label: 'Ojos húmedos', description: 'Lágrimas suaves de agradecimiento.' },
          { id: 'calor-pecho', label: 'Calor en el pecho', description: 'Sensación cálida y suave en el corazón.' },
        ],
      },
    ],
  },
  {
    id: 'tristeza',
    label: 'Tristeza',
    color: '#5B7FB5',
    children: [
      {
        id: 'melancolia',
        label: 'Melancolía',
        description: 'Nostalgia suave por algo que ya no está.',
        children: [
          { id: 'pesadez-pecho', label: 'Pesadez en el pecho', description: 'El pecho se siente cargado y denso.' },
          { id: 'ojos-cansados', label: 'Ojos cansados', description: 'Mirada baja, párpados pesados.' },
        ],
      },
      {
        id: 'desconsuelo',
        label: 'Desconsuelo',
        description: 'Dolor profundo difícil de calmar.',
        children: [
          { id: 'llanto', label: 'Llanto', description: 'Lágrimas que brotan sin control.' },
          { id: 'nudo-garganta', label: 'Nudo en la garganta', description: 'Sensación de presión al tragar.' },
        ],
      },
      {
        id: 'soledad',
        label: 'Soledad',
        description: 'Sensación de aislamiento o desconexión.',
        children: [
          { id: 'vacio-estomago', label: 'Vacío en el estómago', description: 'Sensación de hueco interno.' },
          { id: 'hombros-caidos', label: 'Hombros caídos', description: 'La postura se encorva hacia adelante.' },
        ],
      },
    ],
  },
  {
    id: 'enojo',
    label: 'Enojo',
    color: '#D9534F',
    children: [
      {
        id: 'frustracion',
        label: 'Frustración',
        description: 'Tensión por no poder lograr algo.',
        children: [
          { id: 'mandibula-apretada', label: 'Mandíbula apretada', description: 'Los dientes se aprietan involuntariamente.' },
          { id: 'puños-cerrados', label: 'Puños cerrados', description: 'Las manos se tensan en puños.' },
        ],
      },
      {
        id: 'irritacion',
        label: 'Irritación',
        description: 'Molestia constante que no se va.',
        children: [
          { id: 'calor-cara', label: 'Calor en la cara', description: 'Las mejillas se enrojecen.' },
          { id: 'respiracion-corta', label: 'Respiración corta', description: 'Inhalaciones rápidas y superficiales.' },
        ],
      },
      {
        id: 'rabia',
        label: 'Rabia',
        description: 'Estallido intenso de furia.',
        children: [
          { id: 'temblor', label: 'Temblor', description: 'El cuerpo tiembla por la intensidad.' },
          { id: 'presion-cabeza', label: 'Presión en la cabeza', description: 'Sensación pulsante en las sienes.' },
        ],
      },
    ],
  },
  {
    id: 'miedo',
    label: 'Miedo',
    color: '#8E6BBF',
    children: [
      {
        id: 'ansiedad',
        label: 'Ansiedad',
        description: 'Preocupación constante por lo que podría pasar.',
        children: [
          { id: 'estomago-revuelto', label: 'Estómago revuelto', description: 'Mariposas o náuseas en el vientre.' },
          { id: 'manos-frias', label: 'Manos frías', description: 'Las manos pierden calor.' },
        ],
      },
      {
        id: 'panico',
        label: 'Pánico',
        description: 'Miedo agudo que paraliza o desborda.',
        children: [
          { id: 'corazon-fuerte', label: 'Corazón fuerte', description: 'Latidos intensos y rápidos.' },
          { id: 'falta-aire', label: 'Falta de aire', description: 'Dificultad para respirar profundo.' },
        ],
      },
      {
        id: 'inseguridad',
        label: 'Inseguridad',
        description: 'Duda sobre uno mismo o sobre el entorno.',
        children: [
          { id: 'tension-cuello', label: 'Tensión en el cuello', description: 'Rigidez en los hombros y cuello.' },
          { id: 'mirada-baja', label: 'Mirada baja', description: 'Dificultad para sostener la mirada.' },
        ],
      },
    ],
  },
  {
    id: 'asco',
    label: 'Asco',
    color: '#6FA86B',
    children: [
      {
        id: 'rechazo',
        label: 'Rechazo',
        description: 'Necesidad de alejarse de algo desagradable.',
        children: [
          { id: 'nausea', label: 'Náusea', description: 'Sensación de revoltura en el estómago.' },
          { id: 'arruga-nariz', label: 'Arruga en la nariz', description: 'Los músculos faciales se contraen.' },
        ],
      },
      {
        id: 'desprecio',
        label: 'Desprecio',
        description: 'Sensación de superioridad incómoda hacia algo.',
        children: [
          { id: 'labio-tenso', label: 'Labio tenso', description: 'El labio superior se levanta ligeramente.' },
          { id: 'cuerpo-alejado', label: 'Cuerpo alejado', description: 'Inclinación involuntaria hacia atrás.' },
        ],
      },
      {
        id: 'repulsion',
        label: 'Repulsión',
        description: 'Aversión fuerte e inmediata.',
        children: [
          { id: 'escalofrio', label: 'Escalofrío', description: 'Erizamiento de la piel.' },
          { id: 'apretar-ojos', label: 'Apretar los ojos', description: 'Cierre involuntario de los ojos.' },
        ],
      },
    ],
  },
  {
    id: 'sorpresa',
    label: 'Sorpresa',
    color: '#E89BB1',
    children: [
      {
        id: 'asombro',
        label: 'Asombro',
        description: 'Maravilla ante algo inesperado.',
        children: [
          { id: 'ojos-abiertos', label: 'Ojos muy abiertos', description: 'Las pupilas se dilatan.' },
          { id: 'boca-abierta', label: 'Boca entreabierta', description: 'La mandíbula se afloja.' },
        ],
      },
      {
        id: 'sobresalto',
        label: 'Sobresalto',
        description: 'Reacción rápida a un estímulo súbito.',
        children: [
          { id: 'salto-cuerpo', label: 'Salto del cuerpo', description: 'El cuerpo se tensa de golpe.' },
          { id: 'inhalacion-brusca', label: 'Inhalación brusca', description: 'Inspiración profunda y repentina.' },
        ],
      },
      {
        id: 'curiosidad',
        label: 'Curiosidad',
        description: 'Atracción suave por descubrir algo nuevo.',
        children: [
          { id: 'cabeza-inclinada', label: 'Cabeza inclinada', description: 'Ladear la cabeza para observar mejor.' },
          { id: 'cejas-arriba', label: 'Cejas arriba', description: 'Las cejas se levantan en interés.' },
        ],
      },
    ],
  },
];
