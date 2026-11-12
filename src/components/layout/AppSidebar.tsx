import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Users,
  Calendar,
  DollarSign,
  BookOpen,
  BarChart3,
  Receipt,
  ScrollText,
  Settings,
  HelpCircle,
  LogOut,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { GenGlishLogo } from "@/components/layout/GenGlishLogo";
import { useAuth } from "@/lib/auth";
import { initials } from "@/lib/format";
import { getTeacherProfile } from "@/lib/teachers";

const nav = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Alunos", url: "/students", icon: Users },
  { title: "Agenda", url: "/schedule", icon: Calendar },
  { title: "Contratos", url: "/contracts", icon: ScrollText },
  { title: "Financeiro", url: "/financial", icon: DollarSign },
  { title: "Materiais", url: "/materials", icon: BookOpen },
  { title: "Relatórios", url: "/reports", icon: BarChart3 },
  { title: "Recibos", url: "/receipts", icon: Receipt },
  { title: "Configurações", url: "/settings", icon: Settings },
  { title: "Dúvidas frequentes", url: "/ajuda", icon: HelpCircle },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const { user, signOut } = useAuth();
  const profileQuery = useQuery({
    queryKey: ["teacher-profile", user?.id],
    queryFn: () => getTeacherProfile(user!.id),
    enabled: Boolean(user),
  });
  const navigate = useNavigate();
  const collapsed = state === "collapsed";
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isActive = (url: string) => (url === "/" ? pathname === "/" : pathname.startsWith(url));
  const authDisplayName =
    getStringMetadata(user, "full_name") ||
    getStringMetadata(user, "name") ||
    user?.email?.split("@")[0] ||
    "Professor";
  const displayName = profileQuery.data?.name || authDisplayName;
  const displayEmail = profileQuery.data?.email || user?.email;
  const avatarUrl = profileQuery.data?.avatar_display_url || getStringMetadata(user, "avatar_url");

  async function handleSignOut() {
    await signOut();
    void navigate({ to: "/auth" });
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex items-center gap-2 px-2 py-2">
          <GenGlishLogo className="h-8 w-8 shrink-0 text-primary" />
          {!collapsed && (
            <div className="flex flex-col leading-tight">
              <span className="text-sm font-semibold">GenGlish</span>
              <span className="text-[11px] text-muted-foreground">Teacher Suite</span>
            </div>
          )}
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          {!collapsed && <SidebarGroupLabel>Menu</SidebarGroupLabel>}
          <SidebarGroupContent>
            <SidebarMenu>
              {nav.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton asChild isActive={isActive(item.url)} tooltip={item.title}>
                    <Link to={item.url}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border">
        <div className="flex items-center gap-2 px-2 py-2">
          <Avatar className="h-8 w-8">
            {avatarUrl && <AvatarImage src={avatarUrl} />}
            <AvatarFallback>{initials(displayName) || "PR"}</AvatarFallback>
          </Avatar>
          {!collapsed && (
            <div className="flex min-w-0 flex-col leading-tight">
              <span className="truncate text-sm font-medium">{displayName}</span>
              <span className="truncate text-[11px] text-muted-foreground">{displayEmail}</span>
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="ml-auto h-8 w-8"
            onClick={handleSignOut}
            title="Sair"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}

function getStringMetadata(user: ReturnType<typeof useAuth>["user"], key: string) {
  const value = user?.user_metadata?.[key];
  return typeof value === "string" ? value : undefined;
}
