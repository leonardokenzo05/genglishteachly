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
import { ensureTeacherProfile } from "@/lib/teachers";

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  profileReady: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (params: { name: string; email: string; password: string }) => Promise<void>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  // So muda quando troca o usuario logado. Renovacoes de token (que o Supabase faz ao
  // voltar para a aba) trocam a session mas nao devem refazer o perfil nem travar a tela.
  const [profileUser, setProfileUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileReady, setProfileReady] = useState(false);

  const syncTeacherProfile = useCallback((user: User) => ensureTeacherProfile(user), []);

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
        return;
      }

      setProfileReady(false);
      try {
        await syncTeacherProfile(profileUser);
        if (active) {
          setProfileReady(true);
        }
      } catch (error) {
        console.error("Could not sync teacher profile", error);
        if (active) {
          setProfileReady(false);
        }
      }
    }

    void syncProfile();

    return () => {
      active = false;
    };
  }, [syncTeacherProfile, profileUser]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      throw error;
    }
  }, []);

  const signUp = useCallback(
    async ({
      name,
      email,
      password,
    }: AuthContextValue["signUp"] extends (params: infer P) => Promise<void> ? P : never) => {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: name,
          },
        },
      });

      if (error) {
        throw error;
      }
    },
    [],
  );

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
      signIn,
      signUp,
      signOut,
      requestPasswordReset,
      updatePassword,
    }),
    [loading, profileReady, requestPasswordReset, session, signIn, signOut, signUp, updatePassword],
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
