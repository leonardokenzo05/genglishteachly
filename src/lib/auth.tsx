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

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  profileReady: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (params: { name: string; email: string; password: string }) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileReady, setProfileReady] = useState(false);

  const ensureTeacherProfile = useCallback(async (user: User) => {
    const name =
      getStringMetadata(user, "full_name") ||
      getStringMetadata(user, "name") ||
      user.email?.split("@")[0] ||
      "Professor";

    const { error } = await supabase.from("teachers").upsert(
      {
        id: user.id,
        name,
        email: user.email ?? "",
      },
      { onConflict: "id" },
    );

    if (error) {
      throw error;
    }
  }, []);

  useEffect(() => {
    let active = true;

    if (!isSupabaseConfigured) {
      setSession(null);
      setProfileReady(false);
      setLoading(false);
      return () => {
        active = false;
      };
    }

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function syncProfile() {
      if (!session?.user || !isSupabaseConfigured) {
        setProfileReady(false);
        return;
      }

      setProfileReady(false);
      try {
        await ensureTeacherProfile(session.user);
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
  }, [ensureTeacherProfile, session]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      throw error;
    }
  }, []);

  const signUp = useCallback(async ({ name, email, password }: AuthContextValue["signUp"] extends (params: infer P) => Promise<void> ? P : never) => {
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
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();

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
    }),
    [loading, profileReady, session, signIn, signOut, signUp],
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

function getStringMetadata(user: User, key: string) {
  const value = user.user_metadata?.[key];
  return typeof value === "string" ? value : undefined;
}
