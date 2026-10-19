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
};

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
