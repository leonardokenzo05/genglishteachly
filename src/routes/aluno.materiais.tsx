import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ExternalLink, FileText, Link2, Loader2, Presentation, Video } from "lucide-react";
import { toast } from "sonner";

import {
  EmptyState,
  PortalError,
  PortalLoading,
  PortalPageHeader,
  usePortalMaterials,
} from "@/components/student/portal-shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatBytes } from "@/lib/format";
import { openPortalMaterial, type PortalMaterial } from "@/lib/student-portal";
import { materialTypeLabels, type MaterialType } from "@/lib/students";

export const Route = createFileRoute("/aluno/materiais")({
  head: () => ({ meta: [{ title: "Materiais - Area do aluno - GenGlish" }] }),
  component: StudentMaterials,
});

const materialIcons: Partial<Record<MaterialType, typeof FileText>> = {
  slides: Presentation,
  video: Video,
  link: Link2,
};

function StudentMaterials() {
  const materialsQuery = usePortalMaterials();
  const [openingId, setOpeningId] = useState<string | null>(null);

  async function handleOpen(material: PortalMaterial) {
    setOpeningId(material.id);
    try {
      await openPortalMaterial(material);
    } catch (error) {
      console.error(error);
      toast.error("Nao foi possivel abrir o material.");
    } finally {
      setOpeningId(null);
    }
  }

  const materials = materialsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <PortalPageHeader
        title="Materiais"
        description="Materiais que seu professor compartilhou com voce."
      />

      {materialsQuery.isLoading ? (
        <PortalLoading />
      ) : materialsQuery.isError ? (
        <PortalError />
      ) : materials.length === 0 ? (
        <EmptyState>Nenhum material compartilhado ainda.</EmptyState>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {materials.map((material) => {
            const Icon = materialIcons[material.type] ?? FileText;
            return (
              <Card key={material.id}>
                <CardContent className="flex items-start gap-3 p-4">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-muted">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate text-sm font-medium text-foreground">{material.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {materialTypeLabels[material.type]}
                      {material.type !== "link" && ` · ${formatBytes(material.size_bytes)}`}
                    </p>
                    {material.description && (
                      <p className="line-clamp-2 text-xs text-muted-foreground">
                        {material.description}
                      </p>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void handleOpen(material)}
                    disabled={openingId === material.id}
                  >
                    {openingId === material.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ExternalLink className="h-4 w-4" />
                    )}
                    Abrir
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
