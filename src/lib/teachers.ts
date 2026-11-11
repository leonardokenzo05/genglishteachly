import type { User } from "@supabase/supabase-js";

import { getProfilePhotoDisplayUrl, uploadTeacherAvatar } from "@/lib/profile-photos";
import { supabase } from "@/lib/supabase";

export type TeacherProfile = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  cpf_cnpj: string | null;
  pix_key: string | null;
  timezone: string;
  currency: string;
  language: string;
  avatar_url: string | null;
  avatar_display_url: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export type TeacherProfileUpdate = {
  name: string;
  phone: string | null;
  cpf_cnpj: string | null;
  pix_key: string | null;
  timezone: string;
  currency: string;
  language: string;
  avatar_file?: File | null;
};

export async function getTeacherProfile(userId: string) {
  const { data, error } = await supabase
    .from("teachers")
    .select(
      "id, name, email, phone, cpf_cnpj, pix_key, timezone, currency, language, avatar_url, active, created_at, updated_at",
    )
    .eq("id", userId)
    .maybeSingle();

  if (error) throw error;

  return data ? addTeacherAvatarDisplayUrl(data as TeacherProfile) : null;
}

export async function updateTeacherProfile(userId: string, input: TeacherProfileUpdate) {
  const { avatar_file, ...profileInput } = input;
  const avatarPath = avatar_file ? await uploadTeacherAvatar(avatar_file) : null;

  const { data, error } = await supabase
    .from("teachers")
    .update(avatarPath ? { ...profileInput, avatar_url: avatarPath } : profileInput)
    .eq("id", userId)
    .select(
      "id, name, email, phone, cpf_cnpj, pix_key, timezone, currency, language, avatar_url, active, created_at, updated_at",
    )
    .single();

  if (error) {
    if (avatarPath) {
      await supabase.storage.from("profile-photos").remove([avatarPath]);
    }
    throw error;
  }

  return addTeacherAvatarDisplayUrl(data as TeacherProfile);
}

export async function ensureTeacherProfile(user: User) {
  const existing = await getTeacherProfile(user.id);
  if (existing) return existing;

  const name =
    getStringMetadata(user, "full_name") ||
    getStringMetadata(user, "name") ||
    user.email?.split("@")[0] ||
    "Professor";

  const avatarUrl = getStringMetadata(user, "avatar_url") ?? null;

  const { data, error } = await supabase
    .from("teachers")
    .insert({
      id: user.id,
      name,
      email: user.email ?? "",
      avatar_url: avatarUrl,
    })
    .select(
      "id, name, email, phone, cpf_cnpj, pix_key, timezone, currency, language, avatar_url, active, created_at, updated_at",
    )
    .single();

  if (error) throw error;

  return addTeacherAvatarDisplayUrl(data as TeacherProfile);
}

async function addTeacherAvatarDisplayUrl(profile: TeacherProfile) {
  return {
    ...profile,
    avatar_display_url: await getProfilePhotoDisplayUrl(profile.avatar_url),
  };
}

function getStringMetadata(user: User, key: string) {
  const value = user.user_metadata?.[key];
  return typeof value === "string" ? value : undefined;
}
