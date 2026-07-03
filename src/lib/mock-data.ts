export type Level = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export type ClassStatus = "Agendada" | "Concluída" | "Cancelada" | "Reposição" | "Falta";
export type PaymentStatus = "Pago" | "Pendente" | "Atrasado";

export interface Student {
  id: string;
  name: string;
  email: string;
  phone: string;
  photo: string;
  birthDate: string;
  language: string;
  level: Level;
  objective: string;
  lessonPrice: number;
  weeklyFrequency: number;
  paymentMethod: string;
  dueDay: number;
  notes: string;
  active: boolean;
  joinedAt: string;
}

export interface Lesson {
  id: string;
  studentId: string;
  date: string; // ISO
  duration: number; // minutes
  status: ClassStatus;
  notes?: string;
}

export interface Payment {
  id: string;
  studentId: string;
  amount: number;
  date: string;
  method: string;
  status: PaymentStatus;
  reference: string;
}

export interface Material {
  id: string;
  title: string;
  description: string;
  category: string;
  type: "PDF" | "DOCX" | "Slides" | "Vídeo" | "Link";
  tags: string[];
  size: string;
  updatedAt: string;
}

export interface MakeupLesson {
  id: string;
  studentId: string;
  originalDate: string;
  scheduledDate?: string;
  status: "Pendente" | "Realizada";
  reason: string;
}

export interface Receipt {
  id: string;
  studentId: string;
  amount: number;
  date: string;
  description: string;
  number: string;
}

const firstNames = [
  "Ana", "Bruno", "Carla", "Diego", "Eduarda", "Felipe", "Gabriela", "Henrique",
  "Isabela", "João", "Karina", "Lucas", "Mariana", "Nicolas", "Olívia", "Pedro",
  "Quésia", "Rafael", "Sofia", "Thiago", "Ursula", "Vitor", "Wesley", "Ximena",
  "Yasmin", "Zeca", "Amanda", "Bernardo", "Camila", "Daniel",
];
const lastNames = [
  "Silva", "Oliveira", "Souza", "Costa", "Pereira", "Almeida", "Nunes", "Ribeiro",
  "Carvalho", "Gomes", "Martins", "Araújo", "Rocha", "Barbosa", "Cardoso",
];
const levels: Level[] = ["A1", "A2", "B1", "B2", "C1", "C2"];
const objectives = [
  "Fluência para viagens",
  "Business English",
  "Preparação IELTS",
  "Preparação TOEFL",
  "Conversação",
  "Reforço escolar",
  "Entrevista de emprego",
];
const paymentMethods = ["Pix", "Cartão", "Boleto", "Transferência"];

function seededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

const rand = seededRandom(42);
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)]!;
const range = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;

export const students: Student[] = Array.from({ length: 30 }, (_, i) => {
  const first = firstNames[i % firstNames.length]!;
  const last = pick(lastNames);
  const name = `${first} ${last}`;
  return {
    id: `s${i + 1}`,
    name,
    email: `${first.toLowerCase()}.${last.toLowerCase()}@email.com`,
    phone: `(11) 9${range(1000, 9999)}-${range(1000, 9999)}`,
    photo: `https://i.pravatar.cc/150?img=${i + 1}`,
    birthDate: `19${range(80, 99)}-0${range(1, 9)}-1${range(0, 9)}`,
    language: "Inglês",
    level: pick(levels),
    objective: pick(objectives),
    lessonPrice: [80, 90, 100, 110, 120, 130, 150][range(0, 6)]!,
    weeklyFrequency: range(1, 3),
    paymentMethod: pick(paymentMethods),
    dueDay: range(1, 28),
    notes: "Aluno dedicado, prefere aulas pela manhã.",
    active: rand() > 0.15,
    joinedAt: `2024-0${range(1, 9)}-1${range(0, 9)}`,
  };
});

const today = new Date();
today.setHours(0, 0, 0, 0);

export const lessons: Lesson[] = Array.from({ length: 100 }, (_, i) => {
  const student = pick(students);
  const dayOffset = range(-30, 21);
  const d = new Date(today);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(range(8, 20), [0, 30][range(0, 1)]!, 0, 0);
  let status: ClassStatus = "Agendada";
  if (dayOffset < 0) {
    const r = rand();
    status = r < 0.7 ? "Concluída" : r < 0.85 ? "Falta" : r < 0.95 ? "Cancelada" : "Reposição";
  }
  return {
    id: `l${i + 1}`,
    studentId: student.id,
    date: d.toISOString(),
    duration: [45, 60, 90][range(0, 2)]!,
    status,
    notes: "",
  };
}).sort((a, b) => a.date.localeCompare(b.date));

// Ensure some lessons today
for (let i = 0; i < 4; i++) {
  const d = new Date(today);
  d.setHours(9 + i * 2, 0, 0, 0);
  lessons.push({
    id: `lt${i}`,
    studentId: students[i]!.id,
    date: d.toISOString(),
    duration: 60,
    status: "Agendada",
  });
}

export const payments: Payment[] = Array.from({ length: 80 }, (_, i) => {
  const student = pick(students);
  const d = new Date(today);
  d.setDate(d.getDate() - range(0, 120));
  const r = rand();
  const status: PaymentStatus = r < 0.75 ? "Pago" : r < 0.9 ? "Pendente" : "Atrasado";
  return {
    id: `p${i + 1}`,
    studentId: student.id,
    amount: student.lessonPrice * range(4, 8),
    date: d.toISOString(),
    method: student.paymentMethod,
    status,
    reference: `Mensalidade ${d.toLocaleDateString("pt-BR", { month: "long" })}`,
  };
}).sort((a, b) => b.date.localeCompare(a.date));

const categories = [
  "Grammar", "Vocabulary", "Reading", "Writing", "Listening",
  "Speaking", "Business English", "IELTS", "TOEFL", "Kids",
];
const materialTypes: Material["type"][] = ["PDF", "DOCX", "Slides", "Vídeo", "Link"];

export const materials: Material[] = Array.from({ length: 20 }, (_, i) => ({
  id: `m${i + 1}`,
  title: [
    "Present Perfect Guide", "Business Email Templates", "IELTS Speaking Part 2",
    "Common Idioms Pack", "Advanced Reading Comprehension", "Pronunciation Drills",
    "TOEFL Writing Samples", "Kids Vocabulary Flashcards", "Phrasal Verbs Master",
    "Job Interview Simulator", "Grammar in Use — Unit 12", "Storytelling Practice",
    "News Article Analysis", "Podcast Listening Set", "Debate Topics Collection",
    "Travel English Essentials", "Academic Writing Skills", "Small Talk Framework",
    "Modal Verbs Deep Dive", "Cultural Notes: UK vs US",
  ][i]!,
  description: "Material didático com exercícios práticos e exemplos contextualizados.",
  category: categories[i % categories.length]!,
  type: materialTypes[i % materialTypes.length]!,
  tags: ["B1", "conversação", "prática"].slice(0, range(1, 3)),
  size: `${range(1, 12)}.${range(1, 9)} MB`,
  updatedAt: new Date(today.getTime() - range(1, 90) * 86400000).toISOString(),
}));

export const makeupLessons: MakeupLesson[] = Array.from({ length: 15 }, (_, i) => {
  const student = pick(students);
  const original = new Date(today);
  original.setDate(original.getDate() - range(1, 30));
  const isPending = rand() > 0.4;
  const scheduled = new Date(today);
  scheduled.setDate(scheduled.getDate() + range(1, 20));
  return {
    id: `mk${i + 1}`,
    studentId: student.id,
    originalDate: original.toISOString(),
    scheduledDate: isPending ? undefined : scheduled.toISOString(),
    status: isPending ? "Pendente" : "Realizada",
    reason: pick(["Doença", "Viagem", "Trabalho", "Compromisso familiar"]),
  };
});

export const receipts: Receipt[] = Array.from({ length: 10 }, (_, i) => {
  const student = pick(students);
  const d = new Date(today);
  d.setDate(d.getDate() - range(0, 60));
  return {
    id: `r${i + 1}`,
    studentId: student.id,
    amount: student.lessonPrice * 4,
    date: d.toISOString(),
    description: `Aulas particulares de inglês — ${d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}`,
    number: `#${String(1000 + i).padStart(4, "0")}`,
  };
});

// Helpers
export const getStudent = (id: string) => students.find((s) => s.id === id);

export const getRevenueByMonth = () => {
  const now = new Date();
  const months: { month: string; receita: number; previsto: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const label = d.toLocaleDateString("pt-BR", { month: "short" });
    const monthPayments = payments.filter((p) => {
      const pd = new Date(p.date);
      return pd.getMonth() === d.getMonth() && pd.getFullYear() === d.getFullYear() && p.status === "Pago";
    });
    const receita = monthPayments.reduce((sum, p) => sum + p.amount, 0);
    months.push({
      month: label,
      receita,
      previsto: receita * 1.15,
    });
  }
  return months;
};

export const dashboardStats = () => {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const activeStudents = students.filter((s) => s.active).length;
  const monthRevenue = payments
    .filter((p) => new Date(p.date) >= monthStart && p.status === "Pago")
    .reduce((s, p) => s + p.amount, 0);
  const forecastRevenue = students
    .filter((s) => s.active)
    .reduce((s, st) => s + st.lessonPrice * st.weeklyFrequency * 4, 0);
  const pendingPayments = payments.filter((p) => p.status !== "Pago").length;
  const pendingMakeups = makeupLessons.filter((m) => m.status === "Pendente").length;
  return { activeStudents, monthRevenue, forecastRevenue, pendingPayments, pendingMakeups };
};