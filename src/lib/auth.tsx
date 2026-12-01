import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";

import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import {
  acceptStudentInvite,
  getMyRole,
  getPendingInviteToken,
  inviteTokenMetadataKey,
  type AppRole,
} from "@/lib/student-portal";
import { ensureTeacherProfile } from "@/lib/teachers";

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  profileReady: boolean;
  // Papel da conta logada: professor, aluno ou "none" (conta de convite ainda
  // nao vinculada, por exemplo porque o convite expirou).
  role: AppRole | null;
  // Motivo de uma conta de convite nao ter sido vinculada.
  linkError: string | null;
  refreshRole: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (params: SignUpParams) => Promise<{ needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
};

type SignUpParams = {
  name: string;
  email: string;
  password: string;
  // Cadastro feito pela pagina /convite/$token (area do aluno).
  inviteToken?: string;
};

const AuthContext = createContext<AuthContextValue | null>(null);

// Decide o papel da conta. Contas criadas por convite nunca viram professor
// automaticamente: se o vinculo falhar, ficam como "none" ate um convite valido.
async function resolveRole(user: User): Promise<{ role: AppRole; linkError: string | null }> {
  const inviteToken = getPendingInviteToken(user);

  let role: AppRole;
  try {
    role = await getMyRole();
  } catch (error) {
    // PGRST202 = funcao inexistente: a migration da area do aluno ainda nao rodou
    // neste banco. Mantem o comportamento antigo (todo login e professor).
    if (!inviteToken && isMissingFunctionError(error)) {
      await ensureTeacherProfile(user);
      return { role: "teacher", linkError: null };
    }
    throw error;
  }
  if (role !== "none") return { role, linkError: null };

  if (inviteToken) {
    try {
      await acceptStudentInvite(inviteToken);
      return { role: "student", linkError: null };
    } catch (error) {
      return {
        role: "none",
        linkError: error instanceof Error ? error.message : "Nao foi possivel ativar o convite.",
      };
    }
  }

  await ensureTeacherProfile(user);
  return { role: "teacher", linkError: null };
}

function isMissingFunctionError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: unknown }).code === "PGRST202"
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  // So muda quando troca o usuario logado. Renovacoes de token (que o Supabase faz ao
  // voltar para a aba) trocam a session mas nao devem refazer o perfil nem travar a tela.
  const [profileUser, setProfileUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileReady, setProfileReady] = useState(false);
  const [role, setRole] = useState<AppRole | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);

  const applySession = useCallback((nextSession: Session | null) => {
    setSession(nextSession);
    setProfileUser((current) =>
      current?.id === nextSession?.user.id ? current : (nextSession?.user ?? null),
    );
  }, []);

  useEffect(() => {
    let active = true;

    if (!isSupabaseConfigured) {
      applySession(null);
      setProfileReady(false);
      setLoading(false);
      return () => {
        active = false;
      };
    }

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      applySession(data.session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      applySession(nextSession);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [applySession]);

  useEffect(() => {
    let active = true;

    async function syncProfile() {
      if (!profileUser || !isSupabaseConfigured) {
        setProfileReady(false);
        setRole(null);
        setLinkError(null);
        return;
      }

      setProfileReady(false);
      try {
        const result = await resolveRole(profileUser);
        if (active) {
          setRole(result.role);
          setLinkError(result.linkError);
          setProfileReady(true);
        }
      } catch (error) {
        console.error("Could not resolve account role", error);
        if (active) {
          setProfileReady(false);
        }
      }
    }

    void syncProfile();

    return () => {
      active = false;
    };
  }, [profileUser]);

  // Usado pela pagina de convite depois de vincular uma conta ja logada.
  const refreshRole = useCallback(async () => {
    if (!profileUser) return;
    const result = await resolveRole(profileUser);
    setRole(result.role);
    setLinkError(result.linkError);
  }, [profileUser]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      throw error;
    }
  }, []);

  const signUp = useCallback(async ({ name, email, password, inviteToken }: SignUpParams) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: name,
          ...(inviteToken ? { [inviteTokenMetadataKey]: inviteToken } : {}),
        },
        // O link de confirmacao volta para a pagina do convite. Essa URL precisa
        // estar nas Redirect URLs do Supabase Auth (ex.: https://dominio/convite/*).
        ...(inviteToken
          ? { emailRedirectTo: `${window.location.origin}/convite/${inviteToken}` }
          : {}),
      },
    });

    if (error) {
      throw error;
    }

    return { needsEmailConfirmation: !data.session };
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
      throw error;
    }
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    // O link do email volta para /reset-password. Essa URL precisa estar nas
    // Redirect URLs do Supabase Auth, senao o Supabase manda para a Site URL.
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });

    if (error) {
      throw error;
    }
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      throw error;
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      profileReady,
      role,
      linkError,
      refreshRole,
      signIn,
      signUp,
      signOut,
      requestPasswordReset,
      updatePassword,
    }),
    [
      linkError,
      loading,
      profileReady,
      refreshRole,
      requestPasswordReset,
      role,
      session,
      signIn,
      signOut,
      signUp,
      updatePassword,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
