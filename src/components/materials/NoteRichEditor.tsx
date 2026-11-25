import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import { Placeholder } from "@tiptap/extensions";
import { Bold, Eraser, Italic, Redo2, Underline, Undo2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

// Pastel colors so dark text stays readable in light and dark mode
// (see `.note-editor mark` in styles.css).
const highlightColors = [
  { label: "Amarelo", value: "#fef08a" },
  { label: "Verde", value: "#bbf7d0" },
  { label: "Azul", value: "#bfdbfe" },
  { label: "Rosa", value: "#fbcfe8" },
];

// Basic formatting only (owner decision): bold, italic, underline and
// highlight. Lists, headings, etc. are disabled so pasted content and
// markdown shortcuts can't create formats the toolbar can't undo.
const extensions = [
  StarterKit.configure({
    blockquote: false,
    bulletList: false,
    code: false,
    codeBlock: false,
    heading: false,
    horizontalRule: false,
    listItem: false,
    listKeymap: false,
    orderedList: false,
    strike: false,
    link: {
      autolink: true,
      linkOnPaste: true,
      openOnClick: false,
      defaultProtocol: "https",
      HTMLAttributes: { target: "_blank", rel: "noopener noreferrer" },
    },
  }),
  Highlight.configure({ multicolor: true }),
  Placeholder.configure({ placeholder: "Escreva sua anotação..." }),
];

export default function NoteRichEditor({
  initialContent,
  autoFocus,
  onChange,
}: {
  initialContent: string;
  autoFocus: boolean;
  onChange: (html: string) => void;
}) {
  const editor = useEditor({
    extensions,
    content: initialContent,
    autofocus: autoFocus ? "end" : false,
    // TanStack Start renders on the server; the editor must mount on the client.
    immediatelyRender: false,
    editorProps: {
      attributes: {
        "aria-label": "Conteúdo da anotação",
        class:
          "note-editor min-h-72 max-h-[60vh] overflow-y-auto px-3 py-2 text-base focus-visible:outline-none md:text-sm",
      },
      // Plain click places the cursor; Ctrl/Cmd+click opens the link.
      handleClick: (_view, _pos, event) => {
        const anchor = (event.target as HTMLElement).closest("a");
        if (!anchor || !(event.ctrlKey || event.metaKey)) return false;
        window.open(anchor.href, "_blank", "noopener,noreferrer");
        return true;
      },
    },
    // An empty editor still has "<p></p>"; save it as "" so empty notes are detected.
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : editor.getHTML()),
  });

  return (
    <div className="rounded-md border border-input shadow-sm focus-within:ring-1 focus-within:ring-ring">
      {editor ? <Toolbar editor={editor} /> : <div className="h-10 border-b" />}
      <EditorContent editor={editor} />
    </div>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      underline: editor.isActive("underline"),
      highlight: highlightColors.map((color) =>
        editor.isActive("highlight", { color: color.value }),
      ),
      anyHighlight: editor.isActive("highlight"),
      canUndo: editor.can().undo(),
      canRedo: editor.can().redo(),
    }),
  });

  return (
    <div className="flex flex-wrap items-center gap-1 border-b px-1.5 py-1">
      <ToolbarButton
        label="Negrito (Ctrl+B)"
        active={state.bold}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        <Bold className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Itálico (Ctrl+I)"
        active={state.italic}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        <Italic className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Sublinhado (Ctrl+U)"
        active={state.underline}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      >
        <Underline className="h-4 w-4" />
      </ToolbarButton>
      <div className="mx-1 h-5 w-px bg-border" />
      {highlightColors.map((color, index) => (
        <ToolbarButton
          key={color.value}
          label={`Marca-texto ${color.label.toLowerCase()}`}
          active={state.highlight[index]}
          onClick={() => editor.chain().focus().toggleHighlight({ color: color.value }).run()}
        >
          <span
            className="h-4 w-4 rounded-full border border-black/10"
            style={{ backgroundColor: color.value }}
          />
        </ToolbarButton>
      ))}
      <ToolbarButton
        label="Remover marca-texto"
        disabled={!state.anyHighlight}
        onClick={() => editor.chain().focus().unsetHighlight().run()}
      >
        <Eraser className="h-4 w-4" />
      </ToolbarButton>
      <div className="ml-auto flex gap-1">
        <ToolbarButton
          label="Desfazer (Ctrl+Z)"
          disabled={!state.canUndo}
          onClick={() => editor.chain().focus().undo().run()}
        >
          <Undo2 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Refazer (Ctrl+Y)"
          disabled={!state.canRedo}
          onClick={() => editor.chain().focus().redo().run()}
        >
          <Redo2 className="h-4 w-4" />
        </ToolbarButton>
      </div>
    </div>
  );
}

function ToolbarButton({
  label,
  active = false,
  disabled = false,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant={active ? "secondary" : "ghost"}
      size="icon"
      className="h-8 w-8"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}
