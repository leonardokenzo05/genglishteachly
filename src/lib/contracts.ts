import { supabase } from "@/lib/supabase";
import { formatBRL } from "@/lib/format";
import { paymentMethodLabels, type Student } from "@/lib/students";
import type { TeacherProfile } from "@/lib/teachers";

export type ContractStatus = "draft" | "sent" | "signed" | "ended" | "canceled";

export type ContractTemplate = {
  id: string;
  teacher_id: string;
  name: string;
  title: string;
  body: string;
  is_default: boolean;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export type ContractTemplateInput = {
  name: string;
  title: string;
  body: string;
};

export type ContractFieldKey =
  | "professor_nome"
  | "professor_cpf"
  | "professor_telefone"
  | "professor_email"
  | "aluno_nome"
  | "aluno_cpf"
  | "aluno_telefone"
  | "aluno_email"
  | "responsavel_nome"
  | "responsavel_cpf"
  | "responsavel_telefone"
  | "responsavel_email"
  | "frequencia_semanal"
  | "duracao_aula"
  | "dias_horarios"
  | "valor_aula"
  | "mensalidade"
  | "dia_pagamento"
  | "forma_pagamento"
  | "data_inicio"
  | "data_contrato";

export type ContractFields = Record<ContractFieldKey, string>;

export type Contract = {
  id: string;
  teacher_id: string;
  student_id: string;
  template_id: string | null;
  template_name: string;
  status: ContractStatus;
  title: string;
  body: string;
  fields: ContractFields;
  start_date: string | null;
  contract_date: string;
  sent_at: string | null;
  signed_at: string | null;
  ended_at: string | null;
  canceled_at: string | null;
  created_at: string;
  updated_at: string;
  students: { id: string; name: string } | null;
};

export type ContractInput = {
  teacher_id: string;
  student_id: string;
  template_id: string | null;
  template_name: string;
  status: ContractStatus;
  title: string;
  body: string;
  fields: ContractFields;
  start_date: string | null;
  contract_date: string;
};

// Raw values typed in the generator form. Money fields hold numbers as text and date
// fields hold yyyy-mm-dd; buildContractFields turns them into the printed values.
export type ContractFormValues = ContractFields;

export const contractStatusOptions: { value: ContractStatus; label: string }[] = [
  { value: "draft", label: "Rascunho" },
  { value: "sent", label: "Enviado" },
  { value: "signed", label: "Assinado" },
  { value: "ended", label: "Encerrado" },
  { value: "canceled", label: "Cancelado" },
];

export const contractStatusLabels = Object.fromEntries(
  contractStatusOptions.map((option) => [option.value, option.label]),
) as Record<ContractStatus, string>;

export const PARTIES_BLOCK = "{{bloco_partes}}";
export const SIGNATURES_BLOCK = "{{bloco_assinaturas}}";

export const contractPlaceholderGroups: {
  group: string;
  items: { key: ContractFieldKey; label: string }[];
}[] = [
  {
    group: "Professor(a)",
    items: [
      { key: "professor_nome", label: "Nome" },
      { key: "professor_cpf", label: "CPF/CNPJ" },
      { key: "professor_telefone", label: "Telefone" },
      { key: "professor_email", label: "Email" },
    ],
  },
  {
    group: "Aluno(a)",
    items: [
      { key: "aluno_nome", label: "Nome" },
      { key: "aluno_cpf", label: "CPF" },
      { key: "aluno_telefone", label: "Telefone" },
      { key: "aluno_email", label: "Email" },
    ],
  },
  {
    group: "Responsavel legal",
    items: [
      { key: "responsavel_nome", label: "Nome" },
      { key: "responsavel_cpf", label: "CPF" },
      { key: "responsavel_telefone", label: "Telefone" },
      { key: "responsavel_email", label: "Email" },
    ],
  },
  {
    group: "Condicoes",
    items: [
      { key: "frequencia_semanal", label: "Frequencia semanal" },
      { key: "duracao_aula", label: "Duracao da aula" },
      { key: "dias_horarios", label: "Dias e horarios" },
      { key: "valor_aula", label: "Valor por aula" },
      { key: "mensalidade", label: "Mensalidade" },
      { key: "dia_pagamento", label: "Data de pagamento" },
      { key: "forma_pagamento", label: "Forma de pagamento" },
      { key: "data_inicio", label: "Data de inicio" },
      { key: "data_contrato", label: "Data do contrato" },
    ],
  },
];

const MONEY_FIELDS: ContractFieldKey[] = ["valor_aula", "mensalidade"];
const DATE_FIELDS: ContractFieldKey[] = ["data_inicio"];
const LONG_DATE_FIELDS: ContractFieldKey[] = ["data_contrato"];

export const DEFAULT_CONTRACT_TEMPLATE: ContractTemplateInput = {
  name: "Aulas particulares de ingles (on-line)",
  title: "CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE AULAS PARTICULARES DE INGLÊS",
  body: `Pelo presente instrumento, as partes identificadas abaixo concordam com as condições para a prestação de serviços de aulas particulares de inglês on-line.

{{bloco_partes}}

# 1. DAS AULAS E DAS CONDIÇÕES CONTRATADAS
1.1. As aulas serão ministradas on-line, por meio do Google Meet, conforme os horários e a frequência previamente combinados entre as partes.

1.2. As condições específicas da contratação serão preenchidas abaixo:
* Frequência semanal: {{frequencia_semanal}} aulas.
* Duração de cada aula: {{duracao_aula}}.
* Dias e horários: {{dias_horarios}}.
* Mensalidade: {{mensalidade}}.
* Data de pagamento: {{dia_pagamento}}.
* Data de início das aulas: {{data_inicio}}.

1.3. A mensalidade corresponde ao pacote mensal contratado, conforme a frequência e a quantidade de aulas acordadas, e não será calculada individualmente pelo número de dias úteis de cada mês.

# 2. DOS PAGAMENTOS
2.1. O pagamento será realizado mensalmente, via PIX, na data previamente combinada entre as partes, conforme a chave ou os dados de recebimento informados pela professora.

2.2. O comprovante deverá ser enviado à professora na data do pagamento, para fins de organização e confirmação.

2.3. Eventuais alterações de valores ou das condições de pagamento serão comunicadas previamente e acordadas entre as partes.

2.4. Caso o pagamento seja realizado após o início das aulas, por acordo entre as partes, as aulas ministradas até a data do encerramento permanecerão devidas, ainda que o aluno solicite o cancelamento antes da data combinada para pagamento. O encerramento do contrato não elimina os valores pendentes relativos aos serviços já prestados, sem prejuízo do acerto de outras obrigações que sejam efetivamente devidas conforme este contrato e a legislação aplicável.

# 3. DOS CANCELAMENTOS, DAS FALTAS E DOS ATRASOS
3.1. O aluno poderá solicitar a reposição de uma aula cancelada, desde que comunique a professora com, no mínimo, 24 (vinte e quatro) horas de antecedência. A reposição será combinada conforme a disponibilidade de horários.

3.2. Cancelamentos comunicados com menos de 24 (vinte e quatro) horas de antecedência não darão direito à reposição, salvo em situações justificadas de saúde ou caso fortuito, que serão avaliadas pela professora.

3.3. A ausência do aluno sem aviso prévio será considerada aula realizada para fins de cobrança, sem direito à reposição, ressalvadas as situações excepcionais justificadas e acordadas entre as partes.

3.4. Em caso de atraso do aluno, a aula terminará no horário originalmente previsto, sem prolongamento automático. Após 10 (dez) minutos de atraso, a professora poderá cancelar a aula, considerando sua disponibilidade e seu planejamento. Caso o aluno comunique que irá ingressar após esse período, as partes poderão verificar a possibilidade de realizar a aula, sempre respeitando o horário de encerramento previsto.

# 4. DOS CANCELAMENTOS PELA PROFESSORA E DAS REPOSIÇÕES
4.1. Caso a professora precise cancelar uma aula, oferecerá uma opção de reposição em horário viável, a ser combinado entre as partes.

4.2. Se o aluno optar por não realizar a reposição efetivamente disponibilizada em condições razoáveis, não haverá abatimento automático da mensalidade, desde que tenha sido oferecida uma oportunidade real de reposição.

4.3. Em feriados, a realização das aulas será previamente alinhada entre as partes. O aluno poderá optar pela reposição, conforme a disponibilidade de horários. As condições de cobrança e eventual compensação serão esclarecidas no momento da organização do calendário.

# 5. DAS FÉRIAS E DAS PAUSAS
5.1. A professora poderá realizar períodos de férias ou pausas, especialmente ao final do ano, mediante aviso prévio ao aluno.

5.2. A mensalidade continuará sendo devida normalmente durante o período de férias previamente comunicado pela professora, pois corresponde ao pacote mensal contratado e à manutenção das condições acordadas entre as partes, não sendo calculada exclusivamente pelo número de aulas efetivamente ministradas em cada mês.

5.3. As aulas que coincidirem especificamente com os dias de Natal e Ano-Novo não serão repostas. As demais aulas eventualmente afetadas pelo período de férias serão reorganizadas para reposição, conforme disponibilidade e combinação entre as partes.

5.4. Se o aluno optar por não realizar a reposição efetivamente disponibilizada em condições razoáveis, não haverá abatimento automático da mensalidade, desde que a reposição tenha sido efetivamente viabilizada.

5.5. Outras pausas ou alterações na programação deverão ser comunicadas e combinadas antecipadamente.

# 6. DA REALIZAÇÃO DAS AULAS ON-LINE
6.1. Recomenda-se que o aluno mantenha a câmera e o microfone ligados sempre que possível, pois esses recursos favorecem a comunicação e permitem à professora adaptar a aula às necessidades e às reações do aluno. Seu uso não é obrigatório, devendo eventuais limitações ser comunicadas quando possível.

6.2. Em caso de problemas técnicos que impeçam a realização adequada da aula, as partes buscarão uma solução razoável, podendo combinar a reposição quando necessário.

# 7. DA VIGÊNCIA E DO ENCERRAMENTO
7.1. O presente contrato terá prazo indeterminado, com início na data indicada na seção 1.2.

7.2. Qualquer das partes poderá solicitar o encerramento do contrato mediante aviso prévio de 15 (quinze) dias, preferencialmente por escrito, para permitir a organização dos horários e dos pagamentos pendentes.

7.3. No encerramento, serão ajustados os valores devidos e as aulas pendentes, observados os serviços efetivamente contratados, as regras de reposição, o aviso prévio aplicável e a legislação vigente.

# 8. DAS DISPOSIÇÕES FINAIS
8.1. As partes declaram estar cientes das condições estabelecidas neste contrato e comprometem-se a manter uma comunicação respeitosa e transparente para a boa organização das aulas.

8.2. Alterações nas condições específicas da contratação deverão ser acordadas entre as partes, preferencialmente por escrito, inclusive por meio eletrônico.

8.3. O presente instrumento poderá ser assinado física ou eletronicamente, sendo admitidos os meios legalmente válidos de manifestação de vontade.

E, por estarem de acordo, as partes assinam o presente instrumento.

{{bloco_assinaturas}}`,
};

// ----------------------------------------------------------------------------
// Data access
// ----------------------------------------------------------------------------

const CONTRACT_COLUMNS =
  "id, teacher_id, student_id, template_id, template_name, status, title, body, fields, start_date, contract_date, sent_at, signed_at, ended_at, canceled_at, created_at, updated_at, students(id, name)";

export async function listContractTemplates() {
  const { data, error } = await supabase
    .from("contract_templates")
    .select("*")
    .order("is_default", { ascending: false })
    .order("name", { ascending: true });

  if (error) throw error;

  return (data ?? []) as ContractTemplate[];
}

export async function createContractTemplate(
  teacherId: string,
  input: ContractTemplateInput,
  isDefault = false,
) {
  const { data, error } = await supabase
    .from("contract_templates")
    .insert({ ...input, teacher_id: teacherId, is_default: isDefault })
    .select("id")
    .single();

  if (error) throw error;

  return data.id as string;
}

export async function updateContractTemplate(id: string, input: ContractTemplateInput) {
  const { error } = await supabase.from("contract_templates").update(input).eq("id", id);

  if (error) throw error;
}

export async function setContractTemplateActive(id: string, active: boolean) {
  const update = active ? { active } : { active, is_default: false };
  const { error } = await supabase.from("contract_templates").update(update).eq("id", id);

  if (error) throw error;
}

export async function setDefaultContractTemplate(id: string) {
  // The unique index allows one default per teacher, so the current one is cleared first.
  const { error: clearError } = await supabase
    .from("contract_templates")
    .update({ is_default: false })
    .eq("is_default", true)
    .neq("id", id);

  if (clearError) throw clearError;

  const { error } = await supabase
    .from("contract_templates")
    .update({ is_default: true, active: true })
    .eq("id", id);

  if (error) throw error;
}

export async function deleteContractTemplate(id: string) {
  const { error } = await supabase.from("contract_templates").delete().eq("id", id);

  if (error) throw error;
}

export async function listContracts(studentId?: string) {
  let query = supabase
    .from("contracts")
    .select(CONTRACT_COLUMNS)
    .order("created_at", { ascending: false });

  if (studentId) query = query.eq("student_id", studentId);

  const { data, error } = await query;

  if (error) throw error;

  return (data ?? []) as unknown as Contract[];
}

export async function createContract(input: ContractInput) {
  const { data, error } = await supabase
    .from("contracts")
    .insert(input)
    .select(CONTRACT_COLUMNS)
    .single();

  if (error) throw error;

  return data as unknown as Contract;
}

const statusTimestampColumn: Partial<Record<ContractStatus, keyof Contract>> = {
  sent: "sent_at",
  signed: "signed_at",
  ended: "ended_at",
  canceled: "canceled_at",
};

export async function updateContractStatus(id: string, status: ContractStatus) {
  const timestampColumn = statusTimestampColumn[status];
  const update = timestampColumn
    ? { status, [timestampColumn]: new Date().toISOString() }
    : { status };

  const { error } = await supabase.from("contracts").update(update).eq("id", id);

  if (error) throw error;
}

export async function deleteContract(id: string) {
  const { error } = await supabase.from("contracts").delete().eq("id", id);

  if (error) throw error;
}

export async function getLatestLessonDuration(studentId: string) {
  const { data, error } = await supabase
    .from("student_plan_history")
    .select("lesson_duration_minutes")
    .eq("student_id", studentId)
    .order("start_date", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;

  return (data?.lesson_duration_minutes as number | undefined) ?? 60;
}

// ----------------------------------------------------------------------------
// Filling and rendering
// ----------------------------------------------------------------------------

export function buildInitialContractValues(
  teacher: TeacherProfile | null,
  student: Student,
  lessonDurationMinutes: number,
  today = new Date(),
): ContractFormValues {
  const todayInput = toInputDate(today);

  return {
    professor_nome: teacher?.name ?? "",
    professor_cpf: teacher?.cpf_cnpj ?? "",
    professor_telefone: teacher?.phone ?? "",
    professor_email: teacher?.email ?? "",
    aluno_nome: student.name,
    aluno_cpf: student.cpf_cnpj ?? "",
    aluno_telefone: student.phone,
    aluno_email: student.email ?? "",
    responsavel_nome: student.guardian_name ?? "",
    responsavel_cpf: student.guardian_cpf ?? "",
    responsavel_telefone: student.guardian_phone ?? "",
    responsavel_email: student.guardian_email ?? "",
    frequencia_semanal: String(student.weekly_frequency),
    duracao_aula: `${lessonDurationMinutes} minutos`,
    dias_horarios: "",
    valor_aula: String(student.lesson_price),
    // Same rule the recurring invoices use: price per lesson x weekly frequency x 4 weeks.
    mensalidade: String(student.lesson_price * student.weekly_frequency * 4),
    dia_pagamento: `Todo dia ${student.due_day} de cada mês`,
    forma_pagamento: paymentMethodLabels[student.payment_method],
    data_inicio: todayInput,
    data_contrato: todayInput,
  };
}

export function buildContractFields(values: ContractFormValues): ContractFields {
  const fields = { ...values };

  for (const key of MONEY_FIELDS) {
    const amount = Number(values[key]);
    fields[key] = values[key].trim() && Number.isFinite(amount) ? formatBRL(amount) : "";
  }

  for (const key of DATE_FIELDS) {
    fields[key] = values[key] ? formatShortDate(values[key]) : "";
  }

  for (const key of LONG_DATE_FIELDS) {
    fields[key] = values[key] ? formatLongDate(values[key]) : "";
  }

  for (const key of Object.keys(fields) as ContractFieldKey[]) {
    fields[key] = fields[key].trim();
  }

  return fields;
}

const PLACEHOLDER_PATTERN = /\{\{\s*([a-z_]+)\s*\}\}/g;
const EMPTY_FIELD = "________";

export function renderContractBody(body: string, fields: ContractFields) {
  return body.replace(PLACEHOLDER_PATTERN, (match, key: string) => {
    // Unknown keys, including the layout block markers, are kept as written.
    if (!(key in fields)) return match;

    return fields[key as ContractFieldKey] || EMPTY_FIELD;
  });
}

export function hasGuardian(fields: ContractFields) {
  return fields.responsavel_nome.trim().length > 0;
}

export type ContractBlock =
  | { type: "heading"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "bullet"; text: string }
  | { type: "spacer" }
  | { type: "parties" }
  | { type: "signatures" };

// Template syntax: "# " starts a section heading, "* " a bullet item, a blank line adds
// space, and {{bloco_partes}} / {{bloco_assinaturas}} place the fixed layout blocks.
export function parseContractBody(body: string): ContractBlock[] {
  const blocks: ContractBlock[] = [];

  for (const rawLine of body.replace(/\r\n/g, "\n").split("\n")) {
    const line = rawLine.trim();

    if (line === PARTIES_BLOCK) blocks.push({ type: "parties" });
    else if (line === SIGNATURES_BLOCK) blocks.push({ type: "signatures" });
    else if (!line) {
      if (blocks.length > 0 && blocks[blocks.length - 1]!.type !== "spacer") {
        blocks.push({ type: "spacer" });
      }
    } else if (line.startsWith("# ")) blocks.push({ type: "heading", text: line.slice(2).trim() });
    else if (line.startsWith("* ") || line.startsWith("- ")) {
      blocks.push({ type: "bullet", text: line.slice(2).trim() });
    } else blocks.push({ type: "paragraph", text: line });
  }

  if (!blocks.some((block) => block.type === "parties")) {
    blocks.unshift({ type: "parties" }, { type: "spacer" });
  }
  if (!blocks.some((block) => block.type === "signatures")) {
    blocks.push({ type: "spacer" }, { type: "signatures" });
  }

  return blocks;
}

export type ContractParty = { rows: [string, string][] };

export function getContractParties(fields: ContractFields): ContractParty[] {
  const parties: ContractParty[] = [
    {
      rows: [
        ["PROFESSOR(A)", fields.professor_nome],
        ["INSCRITO(A) NO CPF Nº", fields.professor_cpf],
        ["TELEFONE/WHATSAPP", fields.professor_telefone],
        ["E-MAIL", fields.professor_email],
      ],
    },
    {
      rows: [
        ["ALUNO(A)", fields.aluno_nome],
        ["INSCRITO(A) NO CPF Nº", fields.aluno_cpf],
        ["TELEFONE/WHATSAPP", fields.aluno_telefone],
        ["E-MAIL", fields.aluno_email],
      ],
    },
  ];

  if (hasGuardian(fields)) {
    parties.push({
      rows: [
        ["RESPONSÁVEL LEGAL", fields.responsavel_nome],
        ["INSCRITO(A) NO CPF Nº", fields.responsavel_cpf],
        ["TELEFONE/WHATSAPP", fields.responsavel_telefone],
        ["E-MAIL", fields.responsavel_email],
      ],
    });
  }

  return parties;
}

export function getContractSigners(fields: ContractFields) {
  const signers = [
    { role: "PROFESSOR(A)", name: fields.professor_nome },
    { role: "ALUNO(A)", name: fields.aluno_nome },
  ];

  if (hasGuardian(fields)) {
    signers.push({ role: "RESPONSÁVEL LEGAL", name: fields.responsavel_nome });
  }

  return signers;
}

export function getContractNumber(contract: Pick<Contract, "id" | "created_at">) {
  const year = new Date(contract.created_at).getFullYear();
  return `CTR-${year}-${contract.id.slice(0, 6).toUpperCase()}`;
}

// ----------------------------------------------------------------------------
// PDF
// ----------------------------------------------------------------------------

const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const MARGIN_X = 18;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const HEADER_HEIGHT = 40;
const FOOTER_HEIGHT = 12;
const CONTENT_TOP = HEADER_HEIGHT + 12;
const CONTENT_BOTTOM = PAGE_HEIGHT - FOOTER_HEIGHT - 10;

const COLOR_NAVY: [number, number, number] = [27, 34, 89];
const COLOR_WINE: [number, number, number] = [90, 26, 26];
const COLOR_TEXT: [number, number, number] = [30, 91, 79];
const COLOR_PARTIES_BG: [number, number, number] = [238, 243, 253];

export async function generateContractPdf(
  contract: Pick<Contract, "id" | "created_at" | "title" | "body" | "fields">,
  studentName: string,
) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const fields = contract.fields;
  const title = toPdfText(contract.title);
  const number = getContractNumber(contract);
  let y = CONTENT_TOP;

  doc.setProperties({ title: `${number} - ${studentName}`, subject: title });

  function drawPageChrome() {
    doc.setFillColor(...COLOR_NAVY);
    doc.rect(0, 0, PAGE_WIDTH, HEADER_HEIGHT, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    const titleLines = doc.splitTextToSize(title, CONTENT_WIDTH) as string[];
    const titleTop = HEADER_HEIGHT / 2 - ((titleLines.length - 1) * 7) / 2 + 2;
    doc.text(titleLines, MARGIN_X, titleTop);

    doc.setFillColor(...COLOR_WINE);
    doc.rect(0, PAGE_HEIGHT - FOOTER_HEIGHT, PAGE_WIDTH, FOOTER_HEIGHT, "F");
    setBodyStyle();
  }

  function setBodyStyle(bold = false, size = 10.5) {
    doc.setTextColor(...COLOR_TEXT);
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
  }

  function ensureSpace(height: number) {
    if (y + height <= CONTENT_BOTTOM) return;
    doc.addPage();
    drawPageChrome();
    y = CONTENT_TOP;
  }

  function writeLines(text: string, x: number, width: number, lineHeight = 5) {
    const lines = doc.splitTextToSize(toPdfText(text), width) as string[];
    for (const line of lines) {
      ensureSpace(lineHeight);
      doc.text(line, x, y);
      y += lineHeight;
    }
  }

  function drawParties() {
    const parties = getContractParties(fields);
    const rowHeight = 6;
    const blockHeight =
      parties.reduce((total, party) => total + party.rows.length * rowHeight, 0) +
      (parties.length - 1) * 5 +
      10;

    ensureSpace(blockHeight);
    doc.setFillColor(...COLOR_PARTIES_BG);
    doc.rect(0, y - 5, PAGE_WIDTH, blockHeight, "F");
    y += 2;

    parties.forEach((party, index) => {
      if (index > 0) y += 5;
      for (const [label, value] of party.rows) {
        setBodyStyle(true, 9.5);
        const labelText = `${toPdfText(label)}: `;
        doc.text(labelText, MARGIN_X, y);
        const labelWidth = doc.getTextWidth(labelText) + 1;
        setBodyStyle(false, 9.5);
        const valueLines = doc.splitTextToSize(
          toPdfText(value || "-"),
          CONTENT_WIDTH - labelWidth,
        ) as string[];
        doc.text(valueLines[0] ?? "", MARGIN_X + labelWidth, y);
        y += rowHeight;
      }
    });

    y += 4;
    setBodyStyle();
  }

  function drawSignatures() {
    const signers = getContractSigners(fields);
    const neededHeight = 30 + Math.ceil(signers.length / 2) * 32;
    ensureSpace(neededHeight);

    setBodyStyle();
    y += 4;
    doc.text(toPdfText(fields.data_contrato || "____ de ______________ de 20____"), MARGIN_X, y);
    y += 26;

    const columnWidth = 75;
    const positions = [MARGIN_X + 5, PAGE_WIDTH - MARGIN_X - 5 - columnWidth];

    signers.forEach((signer, index) => {
      const isLastAlone = index === signers.length - 1 && signers.length % 2 === 1 && index > 0;
      const x = isLastAlone ? (PAGE_WIDTH - columnWidth) / 2 : positions[index % 2]!;
      const center = x + columnWidth / 2;

      if (index > 0 && index % 2 === 0) y += 32;

      doc.setDrawColor(...COLOR_TEXT);
      doc.line(x, y, x + columnWidth, y);
      setBodyStyle(true, 10);
      doc.text(toPdfText(signer.role), center, y + 6, { align: "center" });
      setBodyStyle(false, 9.5);
      doc.text(toPdfText(signer.name || "-").toUpperCase(), center, y + 11, {
        align: "center",
        maxWidth: columnWidth,
      });
    });

    y += 18;
    setBodyStyle();
  }

  drawPageChrome();

  for (const block of parseContractBody(contract.body)) {
    switch (block.type) {
      case "heading":
        ensureSpace(14);
        y += 2;
        setBodyStyle(true, 11);
        writeLines(block.text, MARGIN_X, CONTENT_WIDTH, 5.5);
        y += 1;
        setBodyStyle();
        break;
      case "paragraph":
        setBodyStyle();
        writeLines(block.text, MARGIN_X, CONTENT_WIDTH);
        break;
      case "bullet": {
        setBodyStyle();
        ensureSpace(5);
        doc.setFillColor(...COLOR_TEXT);
        doc.circle(MARGIN_X + 1.2, y - 1.3, 0.7, "F");
        writeLines(block.text, MARGIN_X + 5, CONTENT_WIDTH - 5);
        break;
      }
      case "spacer":
        y += 3;
        break;
      case "parties":
        drawParties();
        break;
      case "signatures":
        drawSignatures();
        break;
    }
  }

  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(number, MARGIN_X, PAGE_HEIGHT - FOOTER_HEIGHT / 2 + 1);
    doc.text(
      `Página ${page} de ${pageCount}`,
      PAGE_WIDTH - MARGIN_X,
      PAGE_HEIGHT - FOOTER_HEIGHT / 2 + 1,
      { align: "right" },
    );
  }

  doc.save(`${number}-${slugify(studentName)}.pdf`);
}

// jsPDF's built-in fonts only cover Latin-1, so typographic characters that are common
// when pasting from Word or Canva are mapped to plain equivalents and the rest dropped.
const PDF_CHAR_REPLACEMENTS: Record<number, string> = {
  0x00a0: " ",
  0x2013: "-",
  0x2014: "-",
  0x2018: "'",
  0x2019: "'",
  0x201c: '"',
  0x201d: '"',
  0x2022: "-",
  0x2026: "...",
  0x25cf: "-",
};

function toPdfText(value: string) {
  return Array.from(value, (char) => {
    const code = char.codePointAt(0) ?? 0;
    return PDF_CHAR_REPLACEMENTS[code] ?? (code > 0xff ? "" : char);
  }).join("");
}

// ----------------------------------------------------------------------------
// Formatting helpers
// ----------------------------------------------------------------------------

export function toInputDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;
}

function parseInputDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year!, (month ?? 1) - 1, day ?? 1);
}

export function formatShortDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(parseInputDate(value));
}

export function formatLongDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(parseInputDate(value));
}

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}
