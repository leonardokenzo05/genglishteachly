import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { materials } from "@/lib/mock-data";
import { FileText, FileVideo, Link as LinkIcon, Upload, Search, Presentation, FileType } from "lucide-react";

export const Route = createFileRoute("/materials")({
  head: () => ({ meta: [{ title: "Materiais — GenGlish" }] }),
  component: Materials,
});

const categories = ["Todos", "Grammar", "Vocabulary", "Reading", "Writing", "Listening", "Speaking", "Business English", "IELTS", "TOEFL", "Kids"];

const typeIcon: Record<string, React.ComponentType<{ className?: string }>> = {
  PDF: FileText, DOCX: FileType, Slides: Presentation, "Vídeo": FileVideo, Link: LinkIcon,
};

function Materials() {
  const [cat, setCat] = useState("Todos");
  const [q, setQ] = useState("");
  const filtered = materials.filter((m) =>
    (cat === "Todos" || m.category === cat) && m.title.toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Biblioteca de materiais"
        description={`${materials.length} arquivos disponíveis`}
        actions={<Button><Upload className="h-4 w-4" />Enviar material</Button>}
      />

      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Buscar material..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`rounded-full border px-3 py-1 text-xs transition ${cat === c ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground hover:bg-accent"}`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filtered.map((m) => {
          const Icon = typeIcon[m.type] ?? FileText;
          return (
            <Card key={m.id} className="group cursor-pointer transition hover:border-primary/40 hover:shadow-sm">
              <CardContent className="p-4">
                <div className="mb-3 grid h-10 w-10 place-items-center rounded-lg bg-muted">
                  <Icon className="h-5 w-5 text-muted-foreground" />
                </div>
                <h3 className="line-clamp-2 text-sm font-semibold">{m.title}</h3>
                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{m.description}</p>
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <Badge variant="secondary" className="text-[10px]">{m.category}</Badge>
                  <Badge variant="outline" className="text-[10px]">{m.type}</Badge>
                </div>
                <p className="mt-2 text-[10px] text-muted-foreground">{m.size}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}