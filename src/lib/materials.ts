import { supabase } from "@/lib/supabase";
import { ensureTeacherProfile } from "@/lib/teachers";
import type { MaterialType } from "@/lib/students";

export type MaterialFolder = {
  id: string;
  teacher_id: string;
  parent_id: string | null;
  name: string;
  created_at: string;
  updated_at: string;
};

export type Material = {
  id: string;
  teacher_id: string;
  folder_id: string | null;
  title: string;
  description: string | null;
  file_path: string | null;
  external_url: string | null;
  content: string | null;
  category: string | null;
  type: MaterialType;
  tags: string[] | null;
  size_bytes: number | null;
  created_at: string;
  updated_at: string;
};

export type FolderInput = {
  name: string;
  parent_id: string | null;
};

export type MaterialInput = {
  title: string;
  description: string | null;
  folder_id: string | null;
  type: MaterialType;
  file?: File | null;
  external_url?: string | null;
  content?: string | null;
};

export type NoteInput = {
  title: string;
  content: string;
  folder_id: string | null;
};

// Material types that can be shared with students or assigned to lessons.
// Notes are private for now; this list mirrors is_material_type_shareable()
// in the database, so change both together.
export const shareableMaterialTypes: MaterialType[] = ["pdf", "docx", "slides", "video", "link"];

export function isMaterialShareable(material: Pick<Material, "type">) {
  return shareableMaterialTypes.includes(material.type);
}

const materialsBucket = "materials";

export async function listMaterialFolders() {
  const { data, error } = await supabase
    .from("material_folders")
    .select("*")
    .order("name", { ascending: true });

  if (error) throw error;

  return (data ?? []) as MaterialFolder[];
}

export async function listMaterials() {
  const { data, error } = await supabase
    .from("materials")
    .select("*")
    .order("updated_at", { ascending: false });

  if (error) throw error;

  return (data ?? []) as Material[];
}

export async function createMaterialFolder(input: FolderInput) {
  const user = await getCurrentUser();
  await ensureTeacherProfile(user);

  const { data, error } = await supabase
    .from("material_folders")
    .insert({
      teacher_id: user.id,
      name: input.name,
      parent_id: input.parent_id,
    })
    .select("id")
    .single();

  if (error) throw error;

  return data.id as string;
}

export async function renameMaterialFolder(folderId: string, name: string) {
  const user = await getCurrentUser();
  const { data, error } = await supabase
    .from("material_folders")
    .update({ name: name.trim() })
    .eq("id", folderId)
    .eq("teacher_id", user.id)
    .select("id")
    .single();

  if (error) throw error;
  return data.id as string;
}

export async function deleteMaterialFolder(folderId: string) {
  const user = await getCurrentUser();
  const { data, error } = await supabase
    .from("material_folders")
    .delete()
    .eq("id", folderId)
    .eq("teacher_id", user.id)
    .select("id")
    .single();

  if (error) throw error;
  return data.id as string;
}

export async function createMaterial(input: MaterialInput) {
  const user = await getCurrentUser();
  await ensureTeacherProfile(user);

  const filePath = input.file ? await uploadMaterialFile(user.id, input.file) : null;

  const { data, error } = await supabase
    .from("materials")
    .insert({
      teacher_id: user.id,
      folder_id: input.folder_id,
      title: input.title,
      description: input.description,
      file_path: filePath,
      external_url: input.external_url,
      content: input.content ?? null,
      category: null,
      type: input.type,
      tags: [],
      size_bytes: input.file?.size ?? null,
    })
    .select("id")
    .single();

  if (error) {
    if (filePath) {
      await supabase.storage.from(materialsBucket).remove([filePath]);
    }
    throw error;
  }

  return data.id as string;
}

export async function updateMaterialNote(materialId: string, input: NoteInput) {
  const user = await getCurrentUser();
  const { data, error } = await supabase
    .from("materials")
    .update({ title: input.title, content: input.content, folder_id: input.folder_id })
    .eq("id", materialId)
    .eq("teacher_id", user.id)
    .eq("type", "note")
    .select("*")
    .single();

  if (error) throw error;
  return data as Material;
}

export async function deleteMaterial(materialId: string) {
  const user = await getCurrentUser();
  const { data, error } = await supabase
    .from("materials")
    .delete()
    .eq("id", materialId)
    .eq("teacher_id", user.id)
    .select("file_path")
    .single();

  if (error) throw error;

  if (data.file_path) {
    const { error: storageError } = await supabase.storage
      .from(materialsBucket)
      .remove([data.file_path]);
    if (storageError) return { fileCleanupFailed: true };
  }

  return { fileCleanupFailed: false };
}

export async function getMaterialDownloadUrl(material: Material) {
  if (material.external_url) return material.external_url;
  if (!material.file_path) return null;

  const { data, error } = await supabase.storage
    .from(materialsBucket)
    .createSignedUrl(material.file_path, 60);

  if (error) throw error;

  return data.signedUrl;
}

function getMaterialStoragePath(teacherId: string, file: File) {
  const cleanName = file.name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();

  return `${teacherId}/${crypto.randomUUID()}-${cleanName || "material"}`;
}

async function uploadMaterialFile(teacherId: string, file: File) {
  const path = getMaterialStoragePath(teacherId, file);
  const { error } = await supabase.storage.from(materialsBucket).upload(path, file, {
    cacheControl: "3600",
    upsert: false,
  });

  if (error) throw error;

  return path;
}

async function getCurrentUser() {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) throw error;
  if (!user) throw new Error("Sessao expirada. Entre novamente para continuar.");

  return user;
}

// ---------------------------------------------------------------------------
// Compartilhamento com alunos (student_materials). O aluno ve os materiais
// compartilhados na area do aluno (/aluno/materiais).
// ---------------------------------------------------------------------------

export type ShareableStudent = {
  id: string;
  name: string;
  active: boolean;
  auth_user_id: string | null;
};

export async function listShareableStudents() {
  const { data, error } = await supabase
    .from("students")
    .select("id, name, active, auth_user_id")
    .order("name", { ascending: true });

  if (error) throw error;

  return (data ?? []) as ShareableStudent[];
}

export async function listMaterialShareStudentIds(materialId: string) {
  const { data, error } = await supabase
    .from("student_materials")
    .select("student_id")
    .eq("material_id", materialId);

  if (error) throw error;

  return (data ?? []).map((row) => row.student_id as string);
}

export async function updateMaterialShares(
  materialId: string,
  currentStudentIds: string[],
  nextStudentIds: string[],
) {
  const current = new Set(currentStudentIds);
  const next = new Set(nextStudentIds);
  const toAdd = nextStudentIds.filter((id) => !current.has(id));
  const toRemove = currentStudentIds.filter((id) => !next.has(id));

  if (toAdd.length > 0) {
    const { error } = await supabase
      .from("student_materials")
      .insert(toAdd.map((studentId) => ({ student_id: studentId, material_id: materialId })));
    if (error) throw error;
  }

  if (toRemove.length > 0) {
    const { error } = await supabase
      .from("student_materials")
      .delete()
      .eq("material_id", materialId)
      .in("student_id", toRemove);
    if (error) throw error;
  }

  return { added: toAdd.length, removed: toRemove.length };
}
