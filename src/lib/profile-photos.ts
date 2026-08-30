import { supabase } from "@/lib/supabase";

const profilePhotosBucket = "profile-photos";
const maxPhotoSizeBytes = 5 * 1024 * 1024;
const signedUrlTtlSeconds = 60 * 60;

export async function uploadStudentPhoto(file: File) {
  return uploadProfilePhoto("students", file);
}

export async function uploadTeacherAvatar(file: File) {
  return uploadProfilePhoto("teacher", file);
}

export async function getProfilePhotoDisplayUrl(path: string | null) {
  if (!path) return null;
  if (isAlreadyDisplayableUrl(path)) return path;

  const { data, error } = await supabase.storage
    .from(profilePhotosBucket)
    .createSignedUrl(path, signedUrlTtlSeconds);

  if (error) throw error;

  return data.signedUrl;
}

export async function addProfilePhotoDisplayUrl<T extends { photo_url: string | null }>(row: T) {
  return {
    ...row,
    photo_display_url: await getProfilePhotoDisplayUrl(row.photo_url),
  };
}

export async function addProfilePhotoDisplayUrls<T extends { photo_url: string | null }>(
  rows: T[],
) {
  return Promise.all(rows.map(addProfilePhotoDisplayUrl));
}

function isAlreadyDisplayableUrl(value: string) {
  return /^(https?:|data:|blob:)/i.test(value);
}

async function uploadProfilePhoto(folder: "students" | "teacher", file: File) {
  validatePhotoFile(file);

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) throw error;
  if (!user) throw new Error("Sessao expirada. Entre novamente para continuar.");

  const path = `${user.id}/${folder}/${crypto.randomUUID()}-${cleanFileName(file.name)}`;
  const { error: uploadError } = await supabase.storage
    .from(profilePhotosBucket)
    .upload(path, file, {
      cacheControl: "3600",
      upsert: false,
    });

  if (uploadError) throw uploadError;

  return path;
}

function validatePhotoFile(file: File) {
  if (!file.type.startsWith("image/")) {
    throw new Error("Envie um arquivo de imagem.");
  }

  if (file.size > maxPhotoSizeBytes) {
    throw new Error("A foto deve ter no maximo 5 MB.");
  }
}

function cleanFileName(name: string) {
  const cleanName = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();

  return cleanName || "foto";
}
