import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ChangeEvent } from "react";
import { toast } from "sonner";
import {
  Download,
  FileText,
  FileType,
  FileVideo,
  Folder,
  FolderPlus,
  Link as LinkIcon,
  Loader2,
  Pencil,
  Plus,
  Presentation,
  Search,
  Trash2,
  Upload,
} from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createMaterial,
  createMaterialFolder,
  deleteMaterial,
  deleteMaterialFolder,
  getMaterialDownloadUrl,
  listMaterialFolders,
  listMaterials,
  renameMaterialFolder,
  type Material,
  type MaterialFolder,
} from "@/lib/materials";
import { materialTypeLabels, type MaterialType } from "@/lib/students";
import { formatBytes } from "@/lib/format";

export const Route = createFileRoute("/materials")({
  head: () => ({ meta: [{ title: "Materiais - GenGlish" }] }),
  component: Materials,
});

const allFoldersValue = "all";
const noFolderValue = "none";
const typeFilters: Array<"all" | MaterialType> = ["all", "pdf", "docx", "slides", "video", "link"];
const materialTypeOptions: MaterialType[] = ["pdf", "docx", "slides", "video", "link"];

const typeIcon: Record<MaterialType, React.ComponentType<{ className?: string }>> = {
  pdf: FileText,
  docx: FileType,
  slides: Presentation,
  video: FileVideo,
  link: LinkIcon,
};

type FolderForm = {
  name: string;
  parentId: string;
};

type MaterialForm = {
  title: string;
  description: string;
  type: MaterialType;
  folderId: string;
  externalUrl: string;
  file: File | null;
};

const emptyFolders: MaterialFolder[] = [];
const emptyMaterials: Material[] = [];

function Materials() {
  const queryClient = useQueryClient();
  const [selectedFolderId, setSelectedFolderId] = useState(allFoldersValue);
  const [typeFilter, setTypeFilter] = useState<"all" | MaterialType>("all");
  const [q, setQ] = useState("");
  const [folderDialogOpen, setFolderDialogOpen] = useState(false);
  const [folderToRename, setFolderToRename] = useState<MaterialFolder | null>(null);
  const [renameName, setRenameName] = useState("");
  const [materialDialogOpen, setMaterialDialogOpen] = useState(false);
  const [folderForm, setFolderForm] = useState<FolderForm>({
    name: "",
    parentId: noFolderValue,
  });
  const [materialForm, setMaterialForm] = useState<MaterialForm>(() => buildMaterialForm());

  const foldersQuery = useQuery({
    queryKey: ["material-folders"],
    queryFn: listMaterialFolders,
  });
  const materialsQuery = useQuery({
    queryKey: ["materials"],
    queryFn: listMaterials,
  });

  const folders = foldersQuery.data ?? emptyFolders;
  const materials = materialsQuery.data ?? emptyMaterials;
  const visibleFolderIds =
    selectedFolderId === allFoldersValue
      ? null
      : new Set([selectedFolderId, ...getDescendantFolderIds(folders, selectedFolderId)]);

  const filtered = materials.filter(
    (material) =>
      (!visibleFolderIds || (material.folder_id && visibleFolderIds.has(material.folder_id))) &&
      (typeFilter === "all" || material.type === typeFilter) &&
      matchesSearch(material, q, folders),
  );
  const selectedFolder = folders.find((folder) => folder.id === selectedFolderId);
  const rootFolders = folders.filter((folder) => folder.parent_id === null);
  const isLoading = foldersQuery.isLoading || materialsQuery.isLoading;
  const isError = foldersQuery.isError || materialsQuery.isError;
  const materialCountLabel =
    filtered.length === 1 ? "1 material encontrado" : `${filtered.length} materiais encontrados`;

  const folderMutation = useMutation({
    mutationFn: createMaterialFolder,
    onSuccess: async (folderId) => {
      await queryClient.invalidateQueries({ queryKey: ["material-folders"] });
      setSelectedFolderId(folderId);
      setFolderDialogOpen(false);
      toast.success("Pasta criada.");
    },
    onError: (error) => {
      console.error("Could not create material folder", error);
      toast.error(getErrorMessage(error, "Nao foi possivel criar a pasta."));
    },
  });

  const renameFolderMutation = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => renameMaterialFolder(id, name),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["material-folders"] });
      setFolderToRename(null);
      toast.success("Pasta renomeada.");
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Não foi possível renomear a pasta."));
    },
  });

  const deleteFolderMutation = useMutation({
    mutationFn: (folderId: string) => deleteMaterialFolder(folderId),
    onSuccess: async (_, folderId) => {
      if (
        selectedFolderId === folderId ||
        getDescendantFolderIds(folders, folderId).includes(selectedFolderId)
      ) {
        setSelectedFolderId(allFoldersValue);
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["material-folders"] }),
        queryClient.invalidateQueries({ queryKey: ["materials"] }),
      ]);
      toast.success("Pasta excluída.");
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Não foi possível excluir a pasta."));
    },
  });

  const materialMutation = useMutation({
    mutationFn: createMaterial,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["materials"] });
      setMaterialDialogOpen(false);
      toast.success("Material salvo.");
    },
    onError: (error) => {
      console.error("Could not save material", error);
      toast.error(getErrorMessage(error, "Nao foi possivel salvar o material."));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (material: Material) => deleteMaterial(material.id),
    onSuccess: async ({ fileCleanupFailed }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["materials"] }),
        queryClient.invalidateQueries({ queryKey: ["student-profile"] }),
      ]);
      if (fileCleanupFailed) {
        toast.warning("Material excluído, mas não foi possível apagar o arquivo do armazenamento.");
      } else {
        toast.success("Material excluído.");
      }
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Não foi possível excluir o material."));
    },
  });

  function openFolderDialog(parentId = noFolderValue) {
    setFolderForm({ name: "", parentId });
    setFolderDialogOpen(true);
  }

  function saveFolder() {
    const name = folderForm.name.trim();
    if (!name) return;

    folderMutation.mutate({
      name,
      parent_id: folderForm.parentId === noFolderValue ? null : folderForm.parentId,
    });
  }

  function openRenameFolder(folder: MaterialFolder) {
    setFolderToRename(folder);
    setRenameName(folder.name);
  }

  function saveRenamedFolder() {
    const name = renameName.trim();
    if (!folderToRename || !name || name === folderToRename.name) return;
    renameFolderMutation.mutate({ id: folderToRename.id, name });
  }

  function openMaterialDialog() {
    setMaterialForm(
      buildMaterialForm(selectedFolderId === allFoldersValue ? noFolderValue : selectedFolderId),
    );
    setMaterialDialogOpen(true);
  }

  function saveMaterial() {
    const title = materialForm.title.trim();
    if (!title) return;

    materialMutation.mutate({
      title,
      description: materialForm.description.trim() || null,
      folder_id: materialForm.folderId === noFolderValue ? null : materialForm.folderId,
      type: materialForm.type,
      file: materialForm.type === "link" ? null : materialForm.file,
      external_url: materialForm.type === "link" ? materialForm.externalUrl.trim() : null,
    });
  }

  return (
    <div className="space-y-6 p-4 md:p-6">
      <PageHeader
        title="Biblioteca de materiais"
        description="Organize arquivos e links reais em pastas criadas pelo professor"
        actions={
          <>
            <Button variant="outline" onClick={() => openFolderDialog()}>
              <FolderPlus className="h-4 w-4" />
              Nova pasta
            </Button>
            <Button onClick={openMaterialDialog}>
              <Upload className="h-4 w-4" />
              Enviar material
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[18rem_1fr]">
        <aside className="rounded-lg border bg-background">
          <div className="flex items-center justify-between border-b p-3">
            <div>
              <p className="text-sm font-semibold">Pastas</p>
              <p className="text-xs text-muted-foreground">{folders.length} organizacoes</p>
            </div>
            <Button variant="outline" size="icon" onClick={() => openFolderDialog()}>
              <FolderPlus className="h-4 w-4" />
            </Button>
          </div>

          <div className="space-y-1 p-2">
            <FolderButton
              active={selectedFolderId === allFoldersValue}
              label="Todos os materiais"
              count={materials.length}
              onClick={() => setSelectedFolderId(allFoldersValue)}
            />
            {rootFolders.map((folder) => (
              <FolderTree
                key={folder.id}
                folder={folder}
                folders={folders}
                materials={materials}
                selectedFolderId={selectedFolderId}
                onSelect={setSelectedFolderId}
                onCreateSubfolder={openFolderDialog}
                onRename={openRenameFolder}
                onDelete={(folderId) => deleteFolderMutation.mutate(folderId)}
                deleteBusy={deleteFolderMutation.isPending}
              />
            ))}
            {!isLoading && folders.length === 0 && (
              <div className="px-2 py-6 text-center text-sm text-muted-foreground">
                Crie sua primeira pasta.
              </div>
            )}
          </div>
        </aside>

        <main className="space-y-4">
          <div className="flex flex-col gap-3 rounded-lg border bg-background p-3 md:flex-row md:items-center">
            <div className="relative min-w-0 flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar por titulo, descricao ou pasta..."
                value={q}
                onChange={(event) => setQ(event.target.value)}
                className="pl-9"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {typeFilters.map((type) => (
                <button
                  key={type}
                  onClick={() => setTypeFilter(type)}
                  className={`rounded-full border px-3 py-1 text-xs transition ${
                    typeFilter === type
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:bg-accent"
                  }`}
                >
                  {type === "all" ? "Todos" : materialTypeLabels[type]}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Folder className="h-4 w-4" />
                <span>{selectedFolder?.name ?? "Todos os materiais"}</span>
              </div>
              <h2 className="text-xl font-semibold">{materialCountLabel}</h2>
            </div>
            {selectedFolderId !== allFoldersValue && (
              <Button variant="outline" onClick={() => openFolderDialog(selectedFolderId)}>
                <Plus className="h-4 w-4" />
                Subpasta
              </Button>
            )}
          </div>

          {isLoading ? (
            <EmptyState icon={Loader2} title="Carregando materiais..." spinning />
          ) : isError ? (
            <EmptyState
              icon={Folder}
              title="Nao foi possivel carregar os materiais"
              description="Verifique se a migration de materiais e o bucket do Storage foram criados."
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={Folder}
              title="Nenhum material encontrado"
              description="Ajuste a busca ou adicione um material nesta pasta."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((material) => (
                <MaterialCard
                  key={material.id}
                  material={material}
                  folder={getFolder(folders, material.folder_id)}
                  deleteBusy={deleteMutation.isPending}
                  deleting={
                    deleteMutation.isPending && deleteMutation.variables?.id === material.id
                  }
                  onDelete={() => deleteMutation.mutate(material)}
                />
              ))}
            </div>
          )}
        </main>
      </div>

      <FolderFormDialog
        open={folderDialogOpen}
        form={folderForm}
        folders={folders}
        busy={folderMutation.isPending}
        onOpenChange={setFolderDialogOpen}
        onFormChange={setFolderForm}
        onSave={saveFolder}
      />
      <Dialog open={!!folderToRename} onOpenChange={(open) => !open && setFolderToRename(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Renomear pasta</DialogTitle>
          </DialogHeader>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              saveRenamedFolder();
            }}
          >
            <div className="grid gap-2">
              <Label htmlFor="rename-folder-name">Nome</Label>
              <Input
                id="rename-folder-name"
                autoFocus
                maxLength={120}
                value={renameName}
                onChange={(event) => setRenameName(event.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={renameFolderMutation.isPending}
                onClick={() => setFolderToRename(null)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={
                  !renameName.trim() ||
                  renameName.trim() === folderToRename?.name ||
                  renameFolderMutation.isPending
                }
              >
                {renameFolderMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Salvar
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <MaterialFormDialog
        open={materialDialogOpen}
        form={materialForm}
        folders={folders}
        busy={materialMutation.isPending}
        onOpenChange={setMaterialDialogOpen}
        onFormChange={setMaterialForm}
        onSave={saveMaterial}
      />
    </div>
  );
}

function FolderTree({
  folder,
  folders,
  materials,
  selectedFolderId,
  onSelect,
  onCreateSubfolder,
  onRename,
  onDelete,
  deleteBusy,
}: {
  folder: MaterialFolder;
  folders: MaterialFolder[];
  materials: Material[];
  selectedFolderId: string;
  onSelect: (folderId: string) => void;
  onCreateSubfolder: (parentId?: string) => void;
  onRename: (folder: MaterialFolder) => void;
  onDelete: (folderId: string) => void;
  deleteBusy: boolean;
}) {
  const children = folders.filter((item) => item.parent_id === folder.id);
  const count = countMaterialsInFolderTree(materials, folders, folder.id);

  return (
    <div>
      <div className="group flex items-center gap-1">
        <FolderButton
          active={selectedFolderId === folder.id}
          label={folder.name}
          count={count}
          onClick={() => onSelect(folder.id)}
        />
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
          onClick={() => onCreateSubfolder(folder.id)}
          aria-label={`Criar subpasta em ${folder.name}`}
        >
          <Plus className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
          onClick={() => onRename(folder)}
          aria-label={`Renomear ${folder.name}`}
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
              disabled={deleteBusy}
              aria-label={`Excluir ${folder.name}`}
            >
              {deleteBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir a pasta “{folder.name}”?</AlertDialogTitle>
              <AlertDialogDescription>
                A pasta e todas as suas subpastas serão excluídas.
                {count > 0 &&
                  ` ${count === 1 ? "O material dentro delas continuará" : `Os ${count} materiais dentro delas continuarão`} na biblioteca, sem pasta.`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={() => onDelete(folder.id)}>
                Excluir pasta
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
      {children.length > 0 && (
        <div className="ml-4 border-l pl-2">
          {children.map((child) => (
            <FolderTree
              key={child.id}
              folder={child}
              folders={folders}
              materials={materials}
              selectedFolderId={selectedFolderId}
              onSelect={onSelect}
              onCreateSubfolder={onCreateSubfolder}
              onRename={onRename}
              onDelete={onDelete}
              deleteBusy={deleteBusy}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function FolderButton({
  active,
  label,
  count,
  onClick,
}: {
  active: boolean;
  label: string;
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition ${
        active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"
      }`}
    >
      <Folder className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span className="text-xs opacity-75">{count}</span>
    </button>
  );
}

function MaterialCard({
  material,
  folder,
  deleteBusy,
  deleting,
  onDelete,
}: {
  material: Material;
  folder?: MaterialFolder;
  deleteBusy: boolean;
  deleting: boolean;
  onDelete: () => void;
}) {
  const [opening, setOpening] = useState(false);
  const Icon = typeIcon[material.type] ?? FileText;

  async function openMaterial() {
    setOpening(true);
    try {
      const url = await getMaterialDownloadUrl(material);
      if (!url) {
        toast.error("Este material ainda nao tem arquivo ou link.");
        return;
      }
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (error) {
      toast.error(getErrorMessage(error, "Nao foi possivel abrir o material."));
    } finally {
      setOpening(false);
    }
  }

  return (
    <Card className="transition hover:border-primary/40 hover:shadow-sm">
      <CardContent className="p-4">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-muted">
            <Icon className="h-5 w-5 text-muted-foreground" />
          </div>
          <Badge variant="outline" className="text-[10px]">
            {materialTypeLabels[material.type]}
          </Badge>
        </div>
        <h3 className="line-clamp-2 text-sm font-semibold">{material.title}</h3>
        {material.description && (
          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{material.description}</p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <Badge variant="secondary" className="max-w-full text-[10px]">
            <span className="truncate">{folder?.name ?? "Sem pasta"}</span>
          </Badge>
          {(material.tags ?? []).map((tag) => (
            <Badge key={tag} variant="outline" className="text-[10px]">
              {tag}
            </Badge>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-[10px] text-muted-foreground">{formatBytes(material.size_bytes)}</p>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={openMaterial}
              disabled={opening || deleting}
            >
              {opening ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Abrir
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  disabled={deleteBusy}
                  aria-label={`Excluir ${material.title}`}
                >
                  {deleting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Excluir este material?</AlertDialogTitle>
                  <AlertDialogDescription>
                    “{material.title}” será excluído permanentemente.
                    {material.file_path ? " O arquivo enviado também será apagado." : ""}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
                  <AlertDialogAction disabled={deleting} onClick={onDelete}>
                    Excluir
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function FolderFormDialog({
  open,
  form,
  folders,
  busy,
  onOpenChange,
  onFormChange,
  onSave,
}: {
  open: boolean;
  form: FolderForm;
  folders: MaterialFolder[];
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onFormChange: (form: FolderForm) => void;
  onSave: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nova pasta</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label>Nome</Label>
            <Input
              value={form.name}
              onChange={(event) => onFormChange({ ...form, name: event.target.value })}
              placeholder="Ex.: A1, Ana Silva, Grammar"
            />
          </div>
          <div className="grid gap-2">
            <Label>Dentro de</Label>
            <Select
              value={form.parentId}
              onValueChange={(parentId) => onFormChange({ ...form, parentId })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={noFolderValue}>Pasta principal</SelectItem>
                {folders.map((folder) => (
                  <SelectItem key={folder.id} value={folder.id}>
                    {buildFolderPath(folders, folder)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button disabled={!form.name.trim() || busy} onClick={onSave}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Criar pasta
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function MaterialFormDialog({
  open,
  form,
  folders,
  busy,
  onOpenChange,
  onFormChange,
  onSave,
}: {
  open: boolean;
  form: MaterialForm;
  folders: MaterialFolder[];
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onFormChange: (form: MaterialForm) => void;
  onSave: () => void;
}) {
  const needsFile = form.type !== "link";
  const canSave =
    !!form.title.trim() &&
    ((needsFile && !!form.file) || (!needsFile && isValidExternalUrl(form.externalUrl)));

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    onFormChange({ ...form, file: event.target.files?.[0] ?? null });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Enviar material</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label>Titulo</Label>
            <Input
              value={form.title}
              onChange={(event) => onFormChange({ ...form, title: event.target.value })}
              placeholder="Ex.: Present Perfect Guide"
            />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="grid gap-2">
              <Label>Tipo</Label>
              <Select
                value={form.type}
                onValueChange={(type) =>
                  onFormChange({
                    ...form,
                    type: type as MaterialType,
                    file: type === "link" ? null : form.file,
                    externalUrl: type === "link" ? form.externalUrl : "",
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {materialTypeOptions.map((type) => (
                    <SelectItem key={type} value={type}>
                      {materialTypeLabels[type]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Pasta</Label>
              <Select
                value={form.folderId}
                onValueChange={(folderId) => onFormChange({ ...form, folderId })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={noFolderValue}>Sem pasta</SelectItem>
                  {folders.map((folder) => (
                    <SelectItem key={folder.id} value={folder.id}>
                      {buildFolderPath(folders, folder)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {needsFile ? (
            <div className="grid gap-2">
              <Label>Arquivo</Label>
              <Input type="file" onChange={handleFileChange} />
              {form.file && (
                <p className="text-xs text-muted-foreground">
                  {form.file.name} - {formatBytes(form.file.size)}
                </p>
              )}
            </div>
          ) : (
            <div className="grid gap-2">
              <Label>Link</Label>
              <Input
                type="url"
                value={form.externalUrl}
                onChange={(event) => onFormChange({ ...form, externalUrl: event.target.value })}
                placeholder="https://..."
              />
            </div>
          )}
          <div className="grid gap-2">
            <Label>Descricao</Label>
            <Input
              value={form.description}
              onChange={(event) => onFormChange({ ...form, description: event.target.value })}
              placeholder="Resumo rapido do material"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button disabled={!canSave || busy} onClick={onSave}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Salvar material
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function EmptyState({
  icon: Icon,
  title,
  description,
  spinning = false,
}: {
  icon: typeof Folder;
  title: string;
  description?: string;
  spinning?: boolean;
}) {
  return (
    <div className="grid min-h-72 place-items-center rounded-lg border bg-background p-8 text-center">
      <div>
        <Icon
          className={`mx-auto h-9 w-9 text-muted-foreground ${spinning ? "animate-spin" : ""}`}
        />
        <p className="mt-3 font-medium">{title}</p>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
    </div>
  );
}

function matchesSearch(material: Material, query: string, folders: MaterialFolder[]) {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return true;

  const folderName = getFolder(folders, material.folder_id)?.name ?? "";
  return [
    material.title,
    material.description ?? "",
    folderName,
    material.external_url ?? "",
    ...(material.tags ?? []),
  ].some((value) => value.toLowerCase().includes(normalizedQuery));
}

function getFolder(folders: MaterialFolder[], folderId: string | null) {
  if (!folderId) return undefined;
  return folders.find((folder) => folder.id === folderId);
}

function getDescendantFolderIds(folders: MaterialFolder[], folderId: string): string[] {
  const directChildren = folders.filter((folder) => folder.parent_id === folderId);
  return directChildren.flatMap((folder) => [
    folder.id,
    ...getDescendantFolderIds(folders, folder.id),
  ]);
}

function countMaterialsInFolderTree(
  materials: Material[],
  folders: MaterialFolder[],
  folderId: string,
) {
  const folderIds = new Set([folderId, ...getDescendantFolderIds(folders, folderId)]);
  return materials.filter((material) => material.folder_id && folderIds.has(material.folder_id))
    .length;
}

function buildFolderPath(folders: MaterialFolder[], folder: MaterialFolder) {
  const parts = [folder.name];
  let parent = folder.parent_id ? folders.find((item) => item.id === folder.parent_id) : undefined;

  while (parent) {
    parts.unshift(parent.name);
    parent = parent.parent_id ? folders.find((item) => item.id === parent?.parent_id) : undefined;
  }

  return parts.join(" / ");
}

function buildMaterialForm(folderId = noFolderValue): MaterialForm {
  return {
    title: "",
    description: "",
    type: "pdf",
    folderId,
    externalUrl: "",
    file: null,
  };
}

function isValidExternalUrl(url: string) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "object" && error && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message) return message;
  }
  return fallback;
}
