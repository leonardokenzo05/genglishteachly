import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  listMaterialShareStudentIds,
  listShareableStudents,
  updateMaterialShares,
  type Material,
} from "@/lib/materials";

// Escolhe com quais alunos um material e compartilhado. O aluno ve o material
// em /aluno/materiais (e o professor no perfil do aluno, aba Materiais).
export function ShareMaterialDialog({
  material,
  onClose,
}: {
  material: Material | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const materialId = material?.id ?? "";
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");

  const studentsQuery = useQuery({
    queryKey: ["material-share-students"],
    queryFn: listShareableStudents,
    enabled: Boolean(material),
  });
  const sharesQuery = useQuery({
    queryKey: ["material-shares", materialId],
    queryFn: () => listMaterialShareStudentIds(materialId),
    enabled: Boolean(material),
  });

  // Recomeca da lista salva sempre que o dialogo abre (descarta marcacoes nao salvas).
  useEffect(() => {
    if (material && sharesQuery.data) setSelected(new Set(sharesQuery.data));
  }, [material, sharesQuery.data]);

  useEffect(() => {
    if (!material) setSearch("");
  }, [material]);

  const saveMutation = useMutation({
    mutationFn: () => updateMaterialShares(materialId, sharesQuery.data ?? [], [...selected]),
    onSuccess: async () => {
      toast.success("Compartilhamento atualizado.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["material-shares", materialId] }),
        queryClient.invalidateQueries({ queryKey: ["student-profile"] }),
      ]);
      onClose();
    },
    onError: (error) =>
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : "Nao foi possivel atualizar o compartilhamento.",
      ),
  });

  // Alunos inativos so aparecem se ja tiverem o material, para poder remover.
  const students = useMemo(() => {
    const shared = new Set(sharesQuery.data ?? []);
    const query = normalize(search);
    return (studentsQuery.data ?? []).filter(
      (student) =>
        (student.active || shared.has(student.id)) &&
        (!query || normalize(student.name).includes(query)),
    );
  }, [search, sharesQuery.data, studentsQuery.data]);

  function toggle(studentId: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(studentId);
      else next.delete(studentId);
      return next;
    });
  }

  const loading = studentsQuery.isLoading || sharesQuery.isLoading;

  return (
    <Dialog open={Boolean(material)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Compartilhar com alunos</DialogTitle>
          <DialogDescription>
            “{material?.title}” aparece na area do aluno de quem estiver marcado.
          </DialogDescription>
        </DialogHeader>

        <Input
          placeholder="Buscar aluno"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <div className="max-h-72 space-y-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Carregando alunos...
            </div>
          ) : studentsQuery.isError || sharesQuery.isError ? (
            <p className="py-4 text-sm text-destructive">Nao foi possivel carregar os alunos.</p>
          ) : students.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">Nenhum aluno encontrado.</p>
          ) : (
            students.map((student) => (
              <label
                key={student.id}
                className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-sm hover:bg-accent"
              >
                <Checkbox
                  checked={selected.has(student.id)}
                  onCheckedChange={(checked) => toggle(student.id, checked === true)}
                />
                <span className="flex-1 truncate">{student.name}</span>
                {!student.active ? (
                  <Badge variant="outline" className="text-[10px]">
                    Inativo
                  </Badge>
                ) : !student.auth_user_id ? (
                  <Badge variant="outline" className="text-[10px]" title="Ainda sem acesso">
                    Sem acesso
                  </Badge>
                ) : null}
              </label>
            ))
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saveMutation.isPending}>
            Cancelar
          </Button>
          <Button
            onClick={() => saveMutation.mutate()}
            disabled={loading || saveMutation.isPending}
          >
            {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function normalize(value: string) {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}
