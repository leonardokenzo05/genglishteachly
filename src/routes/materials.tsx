import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from "react";
import { toast } from "sonner";
import {
  Download,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  ExternalLink,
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
  Redo2,
  Search,
  StickyNote,
  Trash2,
  Undo2,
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
import { Textarea } from "@/components/ui/textarea";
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
  updateMaterialNote,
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
const typeFilters: Array<"all" | MaterialType> = [
  "all",
  "pdf",
  "docx",
  "slides",
  "video",
  "link",
  "note",
];
const materialTypeOptions: MaterialType[] = ["pdf", "docx", "slides", "video", "link"];

const typeIcon: Record<MaterialType, React.ComponentType<{ className?: string }>> = {
  pdf: FileText,
  docx: FileType,
  slides: Presentation,
  video: FileVideo,
  link: LinkIcon,
  note: StickyNote,
};

const noteAutosaveDelayMs = 800;
const untitledNoteTitle = "Sem título";
// Typing without a pause longer than this is undone in one step, like Word does.
const noteUndoGroupMs = 1000;
const noteUndoLimit = 200;
const noteLinkPattern = /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi;

type FolderForm = {
  name: string;
  parentId: string;
};

type NoteEditorState = {
  note: Material | null;
  folderId: string;
  session: number;
};

type NoteSaveStatus = "idle" | "pending" | "saving" | "saved" | "error";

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
const collapsedFoldersStorageKey = "genglish-materials-collapsed-folders";

function readCollapsedFolders() {
  try {
    const raw = localStorage.getItem(collapsedFoldersStorageKey);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return new Set<string>(
      Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [],
    );
  } catch {
    return new Set<string>();
  }
}

function writeCollapsedFolders(ids: Set<string>) {
  try {
    localStorage.setItem(collapsedFoldersStorageKey, JSON.stringify([...ids]));
  } catch {
    // Preferencia apenas visual; ignorar se o armazenamento estiver indisponivel.
  }
}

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
  const [noteEditor, setNoteEditor] = useState<NoteEditorState | null>(null);
  const [noteEditorOpen, setNoteEditorOpen] = useState(false);
  const [collapsedFolderIds, setCollapsedFolderIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    setCollapsedFolderIds(readCollapsedFolders());
  }, []);

  function updateCollapsedFolders(update: (current: Set<string>) => Set<string>) {
    setCollapsedFolderIds((current) => {
      const next = update(current);
      writeCollapsedFolders(next);
      return next;
    });
  }

  function toggleFolderCollapsed(folderId: string) {
    updateCollapsedFolders((current) => {
      const next = new Set(current);
      if (next.has(folderId)) next.delete(folderId);
      else next.add(folderId);
      return next;
    });
  }

  function expandFolder(folderId: string) {
    updateCollapsedFolders((current) => {
      if (!current.has(folderId)) return current;
      const next = new Set(current);
      next.delete(folderId);
      return next;
    });
  }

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
  const parentFolderIds = new Set(
    folders.map((folder) => folder.parent_id).filter((id): id is string => !!id),
  );
  const hasCollapsibleFolders = parentFolderIds.size > 0;
  const allCollapsed =
    hasCollapsibleFolders && [...parentFolderIds].every((id) => collapsedFolderIds.has(id));
  const isLoading = foldersQuery.isLoading || materialsQuery.isLoading;
  const isError = foldersQuery.isError || materialsQuery.isError;
  const materialCountLabel =
    filtered.length === 1 ? "1 material encontrado" : `${filtered.length} materiais encontrados`;

  const folderMutation = useMutation({
    mutationFn: createMaterialFolder,
    onSuccess: async (folderId, variables) => {
      await queryClient.invalidateQueries({ queryKey: ["material-folders"] });
      if (variables.parent_id) expandFolder(variables.parent_id);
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

  function openNoteEditor(note: Material | null = null) {
    setNoteEditor({
      note,
      folderId: selectedFolderId === allFoldersValue ? noFolderValue : selectedFolderId,
      session: Date.now(),
    });
    setNoteEditorOpen(true);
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
            <Button variant="outline" onClick={() => openNoteEditor()}>
              <StickyNote className="h-4 w-4" />
              Nova anotação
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
            <div className="flex items-center gap-1">
              {hasCollapsibleFolders && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() =>
                    updateCollapsedFolders(() =>
                      allCollapsed ? new Set<string>() : new Set(parentFolderIds),
                    )
                  }
                  aria-label={
                    allCollapsed ? "Expandir todas as pastas" : "Recolher todas as pastas"
                  }
                  title={allCollapsed ? "Expandir todas" : "Recolher todas"}
                >
                  {allCollapsed ? (
                    <ChevronsUpDown className="h-4 w-4" />
                  ) : (
                    <ChevronsDownUp className="h-4 w-4" />
                  )}
                </Button>
              )}
              <Button variant="outline" size="icon" onClick={() => openFolderDialog()}>
                <FolderPlus className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="space-y-1 p-2">
            <div className="flex items-center gap-1">
              {hasCollapsibleFolders && <span className="h-7 w-7 shrink-0" aria-hidden />}
              <FolderButton
                active={selectedFolderId === allFoldersValue}
                label="Todos os materiais"
                count={materials.length}
                onClick={() => setSelectedFolderId(allFoldersValue)}
              />
            </div>
            {rootFolders.map((folder) => (
              <FolderTree
                key={folder.id}
                folder={folder}
                folders={folders}
                materials={materials}
                selectedFolderId={selectedFolderId}
                onSelect={setSelectedFolderId}
                collapsedFolderIds={collapsedFolderIds}
                onToggleCollapsed={toggleFolderCollapsed}
                showToggleSlot={hasCollapsibleFolders}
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
                  onOpenNote={() => openNoteEditor(material)}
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
      {noteEditor && (
        <NoteEditorDialog
          key={noteEditor.session}
          open={noteEditorOpen}
          note={noteEditor.note}
          initialFolderId={noteEditor.folderId}
          folders={folders}
          onOpenChange={setNoteEditorOpen}
        />
      )}
    </div>
  );
}

function FolderTree({
  folder,
  folders,
  materials,
  selectedFolderId,
  onSelect,
  collapsedFolderIds,
  onToggleCollapsed,
  showToggleSlot,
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
  collapsedFolderIds: Set<string>;
  onToggleCollapsed: (folderId: string) => void;
  showToggleSlot: boolean;
  onCreateSubfolder: (parentId?: string) => void;
  onRename: (folder: MaterialFolder) => void;
  onDelete: (folderId: string) => void;
  deleteBusy: boolean;
}) {
  const children = folders.filter((item) => item.parent_id === folder.id);
  const count = countMaterialsInFolderTree(materials, folders, folder.id);
  const collapsed = children.length > 0 && collapsedFolderIds.has(folder.id);
  const hidesSelected =
    collapsed && getDescendantFolderIds(folders, folder.id).includes(selectedFolderId);

  return (
    <div>
      <div className="group flex items-center gap-1">
        {children.length > 0 ? (
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0 text-muted-foreground"
            onClick={() => onToggleCollapsed(folder.id)}
            aria-expanded={!collapsed}
            aria-label={`${collapsed ? "Expandir" : "Recolher"} ${folder.name}`}
            title={collapsed ? "Expandir subpastas" : "Recolher subpastas"}
          >
            <ChevronRight
              className={`h-4 w-4 transition-transform ${collapsed ? "" : "rotate-90"}`}
            />
          </Button>
        ) : (
          showToggleSlot && <span className="h-7 w-7 shrink-0" aria-hidden />
        )}
        <FolderButton
          active={selectedFolderId === folder.id}
          highlighted={hidesSelected}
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
      {children.length > 0 && !collapsed && (
        <div className="ml-3.5 border-l pl-1">
          {children.map((child) => (
            <FolderTree
              key={child.id}
              folder={child}
              folders={folders}
              materials={materials}
              selectedFolderId={selectedFolderId}
              onSelect={onSelect}
              collapsedFolderIds={collapsedFolderIds}
              onToggleCollapsed={onToggleCollapsed}
              showToggleSlot={showToggleSlot}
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
  highlighted = false,
  label,
  count,
  onClick,
}: {
  active: boolean;
  highlighted?: boolean;
  label: string;
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition ${
        active
          ? "bg-primary text-primary-foreground"
          : highlighted
            ? "bg-primary/10 text-foreground hover:bg-accent"
            : "text-muted-foreground hover:bg-accent"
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
  onOpenNote,
}: {
  material: Material;
  folder?: MaterialFolder;
  deleteBusy: boolean;
  deleting: boolean;
  onDelete: () => void;
  onOpenNote: () => void;
}) {
  const [opening, setOpening] = useState(false);
  const Icon = typeIcon[material.type] ?? FileText;
  const isNote = material.type === "note";
  const preview = isNote ? material.content : material.description;

  async function openMaterial() {
    if (isNote) {
      onOpenNote();
      return;
    }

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
        {preview && (
          <p
            className={`mt-1 whitespace-pre-line text-xs text-muted-foreground ${
              isNote ? "line-clamp-3" : "line-clamp-2"
            }`}
          >
            {preview}
          </p>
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
          <p className="text-[10px] text-muted-foreground">
            {isNote
              ? `Editado em ${formatNoteDate(material.updated_at)}`
              : formatBytes(material.size_bytes)}
          </p>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={openMaterial}
              disabled={opening || deleting}
            >
              {opening ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : isNote ? (
                <Pencil className="h-3.5 w-3.5" />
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

function NoteEditorDialog({
  open,
  note,
  initialFolderId,
  folders,
  onOpenChange,
}: {
  open: boolean;
  note: Material | null;
  initialFolderId: string;
  folders: MaterialFolder[];
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(note?.title ?? "");
  const [content, setContent] = useState(note?.content ?? "");
  const [folderId, setFolderId] = useState(
    note ? (note.folder_id ?? noFolderValue) : initialFolderId,
  );
  const [status, setStatus] = useState<NoteSaveStatus>(note ? "saved" : "idle");
  const noteIdRef = useRef(note?.id ?? null);
  const draftRef = useRef({ title, content, folderId });
  const dirtyRef = useRef(false);
  const savingRef = useRef(false);
  const timerRef = useRef<number | undefined>(undefined);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const lastEditAtRef = useRef(0);
  const noteLinks = useMemo(() => extractNoteLinks(content), [content]);
  const [showAllLinks, setShowAllLinks] = useState(false);
  const visibleLinks = showAllLinks ? noteLinks : noteLinks.slice(0, NOTE_LINKS_PREVIEW);
  draftRef.current = { title, content, folderId };

  // Saves the latest draft. Edits made while a save is running are picked up
  // by a follow-up save, so requests never overlap.
  const saveNow = useCallback(async () => {
    window.clearTimeout(timerRef.current);
    if (!dirtyRef.current || savingRef.current) return;

    const draft = draftRef.current;
    if (!noteIdRef.current && !draft.title.trim() && !draft.content.trim()) return;

    dirtyRef.current = false;
    savingRef.current = true;
    setStatus("saving");

    const input = {
      title: draft.title.trim() || untitledNoteTitle,
      content: draft.content,
      folder_id: draft.folderId === noFolderValue ? null : draft.folderId,
    };
    let saved = false;

    try {
      if (noteIdRef.current) {
        await updateMaterialNote(noteIdRef.current, input);
      } else {
        noteIdRef.current = await createMaterial({ ...input, description: null, type: "note" });
      }
      saved = true;
      void queryClient.invalidateQueries({ queryKey: ["materials"] });
    } catch (error) {
      console.error("Could not save note", error);
      dirtyRef.current = true;
      setStatus("error");
      toast.error(getErrorMessage(error, "Não foi possível salvar a anotação."));
    } finally {
      savingRef.current = false;
    }

    if (!saved) return;
    if (dirtyRef.current) {
      void saveNow();
    } else {
      setStatus("saved");
    }
  }, [queryClient]);

  // Flush pending edits if the page unmounts with the editor open.
  useEffect(() => () => void saveNow(), [saveNow]);

  useEffect(() => {
    if (!open) return;

    function warnUnsaved(event: BeforeUnloadEvent) {
      if (!dirtyRef.current && !savingRef.current) return;
      event.preventDefault();
    }

    window.addEventListener("beforeunload", warnUnsaved);
    return () => window.removeEventListener("beforeunload", warnUnsaved);
  }, [open]);

  function scheduleSave() {
    dirtyRef.current = true;
    setStatus("pending");
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => void saveNow(), noteAutosaveDelayMs);
  }

  function handleContentChange(nextContent: string) {
    const now = Date.now();
    if (now - lastEditAtRef.current > noteUndoGroupMs) {
      setUndoStack((stack) => [...stack, content].slice(-noteUndoLimit));
    }
    lastEditAtRef.current = now;
    setRedoStack([]);
    setContent(nextContent);
    scheduleSave();
  }

  // The content history is kept here instead of relying on the browser's native
  // undo, which is unreliable on React-controlled fields.
  function restoreContent(nextContent: string) {
    const caret = getFirstDifferenceIndex(content, nextContent);
    lastEditAtRef.current = 0;
    setContent(nextContent);
    scheduleSave();
    requestAnimationFrame(() => contentRef.current?.setSelectionRange(caret, caret));
  }

  function undoContent() {
    const previous = undoStack.at(-1);
    if (previous === undefined) return;
    setUndoStack((stack) => stack.slice(0, -1));
    setRedoStack((stack) => [...stack, content]);
    restoreContent(previous);
  }

  function redoContent() {
    const next = redoStack.at(-1);
    if (next === undefined) return;
    setRedoStack((stack) => stack.slice(0, -1));
    setUndoStack((stack) => [...stack, content]);
    restoreContent(next);
  }

  function handleContentKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (!event.ctrlKey && !event.metaKey) return;
    const key = event.key.toLowerCase();

    if (key === "z" && !event.shiftKey) {
      event.preventDefault();
      undoContent();
    } else if (key === "y" || (key === "z" && event.shiftKey)) {
      event.preventDefault();
      redoContent();
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) void saveNow();
    onOpenChange(nextOpen);
  }

  const statusLabel: Record<NoteSaveStatus, string> = {
    idle: "As alterações são salvas automaticamente.",
    pending: "Salvando...",
    saving: "Salvando...",
    saved: "Salvo",
    error: "Não foi possível salvar.",
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{note ? "Anotação" : "Nova anotação"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-4 md:grid-cols-[1fr_14rem]">
            <div className="grid gap-2">
              <Label htmlFor="note-title">Titulo</Label>
              <Input
                id="note-title"
                autoFocus={!note}
                maxLength={255}
                value={title}
                onChange={(event) => {
                  setTitle(event.target.value);
                  scheduleSave();
                }}
                placeholder="Ex.: Ideias para a aula da Ana"
              />
            </div>
            <div className="grid gap-2">
              <Label>Pasta</Label>
              <Select
                value={folderId}
                onValueChange={(value) => {
                  setFolderId(value);
                  scheduleSave();
                }}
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
          <Textarea
            ref={contentRef}
            aria-label="Conteúdo da anotação"
            autoFocus={!!note}
            value={content}
            onChange={(event) => handleContentChange(event.target.value)}
            onKeyDown={handleContentKeyDown}
            placeholder="Escreva sua anotação..."
            className="min-h-72 resize-y"
          />
          {noteLinks.length > 0 && (
            <div className="grid gap-1.5">
              <p className="text-xs font-medium text-muted-foreground">
                Links na anotação ({noteLinks.length})
              </p>
              <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
                {visibleLinks.map((link) => (
                  <a
                    key={link}
                    href={link}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={link}
                    className="inline-flex max-w-[16rem] items-center gap-1.5 rounded-md border px-2 py-1 text-xs text-primary hover:bg-muted"
                  >
                    <ExternalLink className="h-3 w-3 shrink-0" />
                    <span className="truncate">{formatNoteLinkLabel(link)}</span>
                  </a>
                ))}
                {noteLinks.length > NOTE_LINKS_PREVIEW && (
                  <button
                    type="button"
                    onClick={() => setShowAllLinks((value) => !value)}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    {showAllLinks
                      ? "Mostrar menos"
                      : `+${noteLinks.length - NOTE_LINKS_PREVIEW} links`}
                    <ChevronDown
                      className={`h-3 w-3 transition-transform ${showAllLinks ? "rotate-180" : ""}`}
                    />
                  </button>
                )}
              </div>
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            <p
              className={`flex items-center gap-1.5 text-xs ${
                status === "error" ? "text-destructive" : "text-muted-foreground"
              }`}
              aria-live="polite"
            >
              {(status === "pending" || status === "saving") && (
                <Loader2 className="h-3 w-3 animate-spin" />
              )}
              {statusLabel[status]}
            </p>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={undoContent}
                disabled={undoStack.length === 0}
                title="Desfazer (Ctrl+Z)"
                aria-label="Desfazer"
              >
                <Undo2 className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={redoContent}
                disabled={redoStack.length === 0}
                title="Refazer (Ctrl+Y)"
                aria-label="Refazer"
              >
                <Redo2 className="h-4 w-4" />
              </Button>
              {status === "error" && (
                <Button variant="outline" onClick={() => void saveNow()}>
                  Tentar novamente
                </Button>
              )}
              <Button onClick={() => handleOpenChange(false)}>Concluir</Button>
            </div>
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
    material.content ?? "",
    folderName,
    material.external_url ?? "",
    ...(material.tags ?? []),
  ].some((value) => value.toLowerCase().includes(normalizedQuery));
}

// Only http(s) links are listed; "www." links get https:// so they open as web pages.
const NOTE_LINKS_PREVIEW = 4;

// Short chip label: domain plus the last path segment (e.g. a file name),
// so long URLs don't take over the editor. The full URL stays in the tooltip.
function formatNoteLinkLabel(link: string) {
  try {
    const url = new URL(link);
    const host = url.hostname.replace(/^www\./, "");
    const segments = url.pathname.split("/").filter(Boolean);
    const last = segments.at(-1);
    if (!last) return host;
    let name = last;
    try {
      name = decodeURIComponent(last.replace(/\+/g, " "));
    } catch {
      // keep the raw segment
    }
    return `${host} · ${name}`;
  } catch {
    return link;
  }
}

function extractNoteLinks(text: string) {
  const links = new Set<string>();

  for (const match of text.matchAll(noteLinkPattern)) {
    const raw = match[0].replace(/[.,;:!?)\]}]+$/, "");
    const link = raw.toLowerCase().startsWith("www.") ? `https://${raw}` : raw;
    if (isValidExternalUrl(link)) links.add(link);
  }

  return Array.from(links);
}

function getFirstDifferenceIndex(previous: string, next: string) {
  let index = 0;
  while (index < previous.length && index < next.length && previous[index] === next[index]) {
    index += 1;
  }
  return index;
}

function formatNoteDate(value: string) {
  return new Date(value).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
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
