import * as monaco from "monaco-editor";
import EditorWorker from "monaco-editor/esm/vs/editor/editor.worker?worker";
import JsonWorker from "monaco-editor/esm/vs/language/json/json.worker?worker";
import CssWorker from "monaco-editor/esm/vs/language/css/css.worker?worker";
import HtmlWorker from "monaco-editor/esm/vs/language/html/html.worker?worker";
import TsWorker from "monaco-editor/esm/vs/language/typescript/ts.worker?worker";
import { setBaseLayerHoverDelegate } from "monaco-editor/esm/vs/base/browser/ui/hover/hoverDelegate2.js";
import "monaco-editor/min/vs/editor/editor.main.css";
import { createIcons, icons } from "lucide";
import "./styles/theme-dark.css";

setBaseLayerHoverDelegate({
  showInstantHover: () => undefined,
  showDelayedHover: () => undefined,
  setupDelayedHover: () => ({ dispose: () => undefined }),
  setupDelayedHoverAtMouse: () => ({ dispose: () => undefined }),
  hideHover: () => undefined,
  showAndFocusLastHover: () => undefined,
  setupManagedHover: () => ({
    dispose: () => undefined,
    show: () => undefined,
    hide: () => undefined,
    update: () => undefined,
  }),
  showManagedHover: () => undefined,
});

self.MonacoEnvironment = {
  getWorker(_moduleId: string, label: string) {
    if (label === "json") return new JsonWorker();
    if (label === "css" || label === "scss" || label === "less")
      return new CssWorker();
    if (label === "html" || label === "handlebars" || label === "razor")
      return new HtmlWorker();
    if (label === "typescript" || label === "javascript") return new TsWorker();
    return new EditorWorker();
  },
};

const editorHost = document.querySelector<HTMLElement>("#editor");
const documentName = document.querySelector<HTMLElement>("#document-name");
const dirtyIndicator = document.querySelector<HTMLElement>("#dirty-indicator");
const statusMessage = document.querySelector<HTMLElement>("#status-message");
const languageName = document.querySelector<HTMLElement>("#language-name");
const fileTree = document.querySelector<HTMLElement>("#file-tree");
const workspaceName = document.querySelector<HTMLElement>("#workspace-name");

if (
  !editorHost ||
  !documentName ||
  !dirtyIndicator ||
  !statusMessage ||
  !languageName ||
  !fileTree ||
  !workspaceName
) {
  throw new Error("The editor interface could not be initialized.");
}

let activePath: string | undefined;
let workspaceRoot = "";
let fileDirty = false;
let lintTimer: number | undefined;

const languageByExtension: Record<string, string> = {
  c: "c",
  h: "c",
  cpp: "cpp",
  cc: "cpp",
  hpp: "cpp",
  java: "java",
  js: "javascript",
  jsx: "javascript",
  mjs: "javascript",
  lua: "lua",
  sh: "shell",
  bash: "shell",
  py: "python",
  rs: "rust",
  html: "html",
  htm: "html",
  css: "css",
};

const languageLabels: Record<string, string> = {
  c: "C",
  cpp: "C++",
  java: "Java",
  javascript: "JavaScript",
  lua: "Lua",
  shell: "Bash",
  python: "Python",
  rust: "Rust",
  html: "HTML",
  css: "CSS",
  plaintext: "Plain Text",
};

const editor = monaco.editor.create(editorHost, {
  value: "",
  language: "plaintext",
  theme: "netizen-dark",
  automaticLayout: true,
  minimap: { enabled: true },
  fontFamily: '"JetBrains Mono", "Liberation Mono", monospace',
  fontSize: 14,
  lineHeight: 21,
  padding: { top: 12 },
  glyphMargin: true,
  tabSize: 4,
  renderWhitespace: "selection",
  scrollBeyondLastLine: false,
  smoothScrolling: true,
  contextmenu: true,
});

interface EditorTheme {
  name: string;
  background: string;
  panel: string;
  sidebar: string;
  foreground: string;
  muted: string;
  border: string;
  accent: string;
  selection: string;
  line: string;
}

const editorThemes: Record<string, EditorTheme> = {
  onedark: {
    name: "One Dark",
    background: "#282c34",
    panel: "#21252b",
    sidebar: "#21252b",
    foreground: "#abb2bf",
    muted: "#5c6370",
    border: "#3e4451",
    accent: "#61afef",
    selection: "#3e4451",
    line: "#2c313c",
  },
  nord: {
    name: "Nord",
    background: "#2e3440",
    panel: "#3b4252",
    sidebar: "#272c36",
    foreground: "#d8dee9",
    muted: "#4c566a",
    border: "#4c566a",
    accent: "#88c0d0",
    selection: "#434c5e",
    line: "#3b4252",
  },
  catppucin: {
    name: "Catppuccin",
    background: "#1e1e2e",
    panel: "#181825",
    sidebar: "#11111b",
    foreground: "#cdd6f4",
    muted: "#6c7086",
    border: "#45475a",
    accent: "#89b4fa",
    selection: "#45475a",
    line: "#313244",
  },
  "tokyo-night": {
    name: "Tokyo Night",
    background: "#1a1b26",
    panel: "#16161e",
    sidebar: "#16161e",
    foreground: "#c0caf5",
    muted: "#565f89",
    border: "#292e42",
    accent: "#7aa2f7",
    selection: "#364a82",
    line: "#24283b",
  },
  gruvbox: {
    name: "Gruvbox",
    background: "#282828",
    panel: "#1d2021",
    sidebar: "#1d2021",
    foreground: "#ebdbb2",
    muted: "#928374",
    border: "#504945",
    accent: "#b8bb26",
    selection: "#504945",
    line: "#32302f",
  },
  solarized: {
    name: "Solarized",
    background: "#002b36",
    panel: "#073642",
    sidebar: "#073642",
    foreground: "#839496",
    muted: "#586e75",
    border: "#586e75",
    accent: "#268bd2",
    selection: "#586e75",
    line: "#00212b",
  },
  everforest: {
    name: "Everforest",
    background: "#2d353b",
    panel: "#272e33",
    sidebar: "#232a2e",
    foreground: "#d3c6aa",
    muted: "#859289",
    border: "#475258",
    accent: "#a7c080",
    selection: "#4b565c",
    line: "#343f44",
  },
};

const syntaxThemes: Record<
  string,
  {
    keyword: string;
    string: string;
    comment: string;
    number: string;
    type: string;
    function: string;
  }
> = {
  onedark: {
    keyword: "#c678dd",
    string: "#98c379",
    comment: "#5c6370",
    number: "#d19a66",
    type: "#e5c07b",
    function: "#61afef",
  },
  nord: {
    keyword: "#81a1c1",
    string: "#a3be8c",
    comment: "#616e88",
    number: "#b48ead",
    type: "#8fbcbb",
    function: "#88c0d0",
  },
  catppucin: {
    keyword: "#cba6f7",
    string: "#a6e3a1",
    comment: "#6c7086",
    number: "#fab387",
    type: "#f9e2af",
    function: "#89b4fa",
  },
  "tokyo-night": {
    keyword: "#bb9af7",
    string: "#9ece6a",
    comment: "#565f89",
    number: "#ff9e64",
    type: "#2ac3de",
    function: "#7aa2f7",
  },
  gruvbox: {
    keyword: "#fb4934",
    string: "#b8bb26",
    comment: "#928374",
    number: "#d3869b",
    type: "#fabd2f",
    function: "#fabd2f",
  },
  solarized: {
    keyword: "#859900",
    string: "#2aa198",
    comment: "#586e75",
    number: "#d33682",
    type: "#b58900",
    function: "#268bd2",
  },
  everforest: {
    keyword: "#e67e80",
    string: "#a7c080",
    comment: "#859289",
    number: "#d699b6",
    type: "#dbbc7f",
    function: "#a7c080",
  },
};

const applyEditorTheme = (themeId: string) => {
  const theme = editorThemes[themeId] ?? editorThemes.onedark;
  const syntax = syntaxThemes[themeId] ?? syntaxThemes.onedark;
  monaco.editor.defineTheme(themeId, {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "", foreground: theme.foreground.slice(1).toUpperCase() },
      {
        token: "comment",
        foreground: syntax.comment.slice(1).toUpperCase(),
        fontStyle: "italic",
      },
      { token: "keyword", foreground: syntax.keyword.slice(1).toUpperCase() },
      { token: "string", foreground: syntax.string.slice(1).toUpperCase() },
      { token: "number", foreground: syntax.number.slice(1).toUpperCase() },
      { token: "type", foreground: syntax.type.slice(1).toUpperCase() },
      { token: "function", foreground: syntax.function.slice(1).toUpperCase() },
      {
        token: "identifier",
        foreground: theme.foreground.slice(1).toUpperCase(),
      },
    ],
    colors: {
      "editor.background": theme.background,
      "editor.foreground": theme.foreground,
      "editorLineNumber.foreground": theme.muted,
      "editorLineNumber.activeForeground": theme.accent,
      "editor.lineHighlightBackground": theme.line,
      "editor.selectionBackground": theme.selection,
      "editorCursor.foreground": theme.accent,
      "editorWidget.background": theme.panel,
      "editorWidget.foreground": theme.foreground,
      "editorWidget.border": theme.border,
      "editorWidget.resizeBorder": theme.accent,
      "contextMenu.background": theme.panel,
      "contextMenu.foreground": theme.foreground,
      "contextMenu.border": theme.border,
      "contextMenu.selectionBackground": theme.selection,
      "contextMenu.selectionForeground": theme.foreground,
      "contextMenu.selectionBorder": theme.accent,
      "contextMenu.separatorBackground": theme.border,
      "menu.background": theme.panel,
      "menu.foreground": theme.foreground,
      "menu.selectionBackground": theme.selection,
      "menu.selectionForeground": theme.foreground,
      "menu.selectionBorder": theme.accent,
      "menu.separatorBackground": theme.border,
      "input.background": theme.background,
      "input.foreground": theme.foreground,
      "input.border": theme.border,
      "inputOption.activeBackground": theme.selection,
      "inputOption.activeBorder": theme.accent,
      "editorSuggestWidget.background": theme.panel,
      "editorSuggestWidget.foreground": theme.foreground,
      "editorSuggestWidget.border": theme.border,
      "editorSuggestWidget.selectedBackground": theme.selection,
      "editorSuggestWidget.highlightForeground": theme.accent,
      "editorHoverWidget.background": theme.panel,
      "editorHoverWidget.foreground": theme.foreground,
      "editorHoverWidget.border": theme.border,
      "editorIndentGuide.background1": theme.border,
    },
  });
  monaco.editor.setTheme(themeId);

  document.documentElement.dataset.theme = themeId;
  document.documentElement.style.setProperty(
    "--app-background",
    theme.background,
  );
  document.documentElement.style.setProperty("--app-panel", theme.panel);
  document.documentElement.style.setProperty("--app-sidebar", theme.sidebar);
  document.documentElement.style.setProperty(
    "--app-foreground",
    theme.foreground,
  );
  document.documentElement.style.setProperty("--app-muted", theme.muted);
  document.documentElement.style.setProperty("--app-border", theme.border);
  document.documentElement.style.setProperty("--app-accent", theme.accent);
  document.documentElement.style.setProperty(
    "--app-selection",
    theme.selection,
  );
  localStorage.setItem("netizen-code-theme", themeId);
};

const storedTheme = localStorage.getItem("netizen-code-theme") ?? "onedark";
applyEditorTheme(storedTheme);

const completionLanguages = [
  "c",
  "cpp",
  "java",
  "javascript",
  "lua",
  "shell",
  "python",
  "rust",
  "html",
  "css",
];
const completionEntries: Record<string, string[]> = {
  c: [
    "int",
    "char",
    "float",
    "double",
    "void",
    "if",
    "else",
    "for",
    "while",
    "return",
    "#include",
    "printf",
    "sizeof",
    "struct",
    "typedef",
  ],
  cpp: [
    "int",
    "char",
    "double",
    "void",
    "auto",
    "if",
    "else",
    "for",
    "while",
    "return",
    "#include",
    "std::cout",
    "std::string",
    "std::vector",
    "class",
    "template",
    "namespace",
  ],
  java: [
    "public",
    "private",
    "protected",
    "class",
    "interface",
    "static",
    "void",
    "String",
    "int",
    "boolean",
    "if",
    "else",
    "for",
    "while",
    "return",
    "System.out.println",
  ],
  javascript: [
    "const",
    "let",
    "var",
    "function",
    "return",
    "if",
    "else",
    "for",
    "while",
    "async",
    "await",
    "class",
    "import",
    "export",
    "console.log",
  ],
  lua: [
    "local",
    "function",
    "return",
    "if",
    "then",
    "else",
    "elseif",
    "end",
    "for",
    "while",
    "do",
    "pairs",
    "ipairs",
    "print",
    "table",
  ],
  shell: [
    "if",
    "then",
    "else",
    "elif",
    "fi",
    "for",
    "while",
    "do",
    "done",
    "case",
    "esac",
    "function",
    "echo",
    "export",
    "read",
    "#!/bin/bash",
  ],
  python: [
    "def",
    "class",
    "return",
    "if",
    "elif",
    "else",
    "for",
    "while",
    "import",
    "from",
    "with",
    "as",
    "True",
    "False",
    "None",
    "print",
  ],
  rust: [
    "fn",
    "let",
    "mut",
    "const",
    "struct",
    "enum",
    "impl",
    "trait",
    "pub",
    "use",
    "match",
    "if",
    "else",
    "for",
    "while",
    "return",
    "println!",
  ],
  html: [
    "div",
    "span",
    "main",
    "section",
    "header",
    "footer",
    "button",
    "input",
    "form",
    "table",
    "class",
    "id",
    "script",
    "style",
  ],
  css: [
    "display",
    "position",
    "grid",
    "flex",
    "width",
    "height",
    "margin",
    "padding",
    "color",
    "background",
    "border",
    "font-size",
    "@media",
    ":hover",
  ],
};

completionLanguages.forEach((language) => {
  monaco.languages.registerCompletionItemProvider(language, {
    provideCompletionItems(model, position) {
      const word = model.getWordUntilPosition(position);
      const range = new monaco.Range(
        position.lineNumber,
        word.startColumn,
        position.lineNumber,
        word.endColumn,
      );
      return {
        suggestions: (completionEntries[language] ?? []).map((label) => ({
          label,
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText: label,
          range,
        })),
      };
    },
  });
});

const setStatus = (message: string) => {
  statusMessage.textContent = message;
};
const updateTitle = () => {
  const name =
    activePath === undefined
      ? "Untitled"
      : (activePath.split("/").at(-1) ?? activePath);
  documentName.textContent = name;
  dirtyIndicator.hidden = !fileDirty;
  document.title = `${fileDirty ? "* " : ""}${name} - Netizen Code`;
};

const lintDocument = () => {
  if (activePath === undefined) return;
  const model = editor.getModel();
  if (!model) return;
  const markers: monaco.editor.IMarkerData[] = [];
  const text = model.getValue();
  const language = model.getLanguageId();
  const lines = text.split("\n");
  lines.forEach((line, index) => {
    if (/\s+$/.test(line))
      markers.push({
        severity: monaco.MarkerSeverity.Warning,
        message: "Trailing whitespace",
        startLineNumber: index + 1,
        startColumn: line.length + 1,
        endLineNumber: index + 1,
        endColumn: line.length + 2,
      });
  });
  if (language === "javascript") {
    lines.forEach((line, index) => {
      if (/\b(?:var)\b/.test(line))
        markers.push({
          severity: monaco.MarkerSeverity.Hint,
          message: "Prefer 'const' or 'let' over 'var'",
          startLineNumber: index + 1,
          startColumn: 1,
          endLineNumber: index + 1,
          endColumn: 5,
        });
    });
  }
  monaco.editor.setModelMarkers(model, "netizen-lint", markers);
  setStatus(
    markers.length === 0
      ? "Lint clean"
      : `${markers.length} lint issue${markers.length === 1 ? "" : "s"}`,
  );
};

editor.onDidChangeModelContent(() => {
  if (activePath !== undefined) {
    fileDirty = true;
    updateTitle();
  }
  window.clearTimeout(lintTimer);
  lintTimer = window.setTimeout(lintDocument, 350);
});

const readFile = async (path: string) => {
  const result = await window.netizenCode.readFile(path);
  if (!result.ok) {
    setStatus(result.message);
    return;
  }
  activePath = result.value.path;
  const extension = result.value.path.split(".").at(-1)?.toLowerCase() ?? "";
  const language = languageByExtension[extension] ?? "plaintext";
  const uri = monaco.Uri.file(result.value.path);
  let model = monaco.editor.getModel(uri);
  if (model === null) {
    model = monaco.editor.createModel(result.value.contents, language, uri);
  } else {
    monaco.editor.setModelLanguage(model, language);
    model.setValue(result.value.contents);
  }
  editor.setModel(model);
  fileDirty = false;
  languageName.textContent = languageLabels[language] ?? "Plain Text";
  updateTitle();
  setStatus("File opened");
};

const saveFile = async () => {
  if (activePath === undefined) {
    await saveFileAs();
    return;
  }
  const result = await window.netizenCode.writeFile(
    activePath,
    editor.getValue(),
  );
  if (!result.ok) {
    setStatus(result.message);
    return;
  }
  fileDirty = false;
  updateTitle();
  setStatus("File saved");
};

const saveFileAs = async () => {
  const result = await window.netizenCode.saveFileAs(
    editor.getValue(),
    activePath,
  );
  if (!result.ok) {
    setStatus(result.message);
    return;
  }
  if (result.value === null) return;
  activePath = result.value.path;
  fileDirty = false;
  updateTitle();
  await refreshTree();
  setStatus("File saved");
};

const refreshTree = async (directory?: string, container = fileTree) => {
  if (workspaceRoot.length === 0) {
    container.replaceChildren();
    document.querySelector("#explorer-open-folder")?.classList.remove("hidden");
    return;
  }
  document.querySelector("#explorer-open-folder")?.classList.add("hidden");
  const result = await window.netizenCode.getWorkspaceTree(directory);
  if (!result.ok) {
    setStatus(result.message);
    return;
  }
  if (directory === undefined) container.replaceChildren();
  result.value.forEach((entry) => {
    const row = document.createElement("button");
    row.className = "tree-row";
    row.type = "button";
    row.innerHTML = `<i data-lucide="${entry.directory ? "folder" : "file"}"></i><span>${entry.name.replace(/[<>]/g, "")}</span>`;
    row.addEventListener("click", () => {
      if (entry.directory) {
        const existing = row.nextElementSibling;
        if (existing?.classList.contains("tree-children")) existing.remove();
        else {
          const children = document.createElement("div");
          children.className = "tree-children";
          row.insertAdjacentElement("afterend", children);
          void refreshTree(entry.path, children);
        }
      } else void readFile(entry.path);
    });
    container.append(row);
  });
  createIcons({ icons });
};

editor.addAction({
  id: "netizen-save",
  label: "Save",
  keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS],
  run: () => {
    void saveFile();
  },
});
editor.addAction({
  id: "netizen-command-palette",
  label: "Show Command Palette",
  keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyP],
  run: () =>
    monaco.editor
      .getEditors()
      .forEach((view) =>
        view.trigger("keyboard", "editor.action.quickCommand", null),
      ),
});

const openFolder = async () => {
  const result = await window.netizenCode.openFolder();
  if (!result.ok) {
    setStatus(result.message);
    return;
  }
  if (result.value === null) return;
  workspaceRoot = result.value;
  document.querySelector("#explorer-open-folder")?.classList.add("hidden");
  workspaceName.textContent =
    workspaceRoot.split("/").at(-1)?.toUpperCase() ?? "WORKSPACE";
  await refreshTree();
};

document
  .querySelector("#open-folder")
  ?.addEventListener("click", () => void openFolder());
document
  .querySelector("#explorer-open-folder")
  ?.addEventListener("click", () => void openFolder());
document
  .querySelector("#save-file")
  ?.addEventListener("click", () => void saveFile());
document
  .querySelector("#refresh-tree")
  ?.addEventListener("click", () => void refreshTree());
document.querySelectorAll<HTMLElement>("[data-view]").forEach((button) =>
  button.addEventListener("click", () => {
    document
      .querySelectorAll("[data-view]")
      .forEach((item) => item.classList.remove("active"));
    document
      .querySelectorAll(".side-view")
      .forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    document
      .querySelector(`#${button.dataset.view}-view`)
      ?.classList.add("active");
  }),
);

window.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
    event.preventDefault();
    void saveFile();
  }
});

const workbench = document.querySelector<HTMLElement>(".workbench");
const sidebar = document.querySelector<HTMLElement>(".sidebar");
const sidebarResizer = document.querySelector<HTMLElement>("#sidebar-resizer");
if (workbench && sidebar && sidebarResizer) {
  sidebarResizer.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    sidebarResizer.classList.add("dragging");
    sidebarResizer.setPointerCapture(event.pointerId);
  });
  sidebarResizer.addEventListener("pointermove", (event) => {
    if (!sidebarResizer.classList.contains("dragging") || !workbench) return;
    const workbenchRect = workbench.getBoundingClientRect();
    const width = Math.min(
      520,
      Math.max(160, event.clientX - workbenchRect.left - 48),
    );
    workbench.style.setProperty("--sidebar-width", `${width}px`);
  });
  sidebarResizer.addEventListener("pointerup", (event) => {
    sidebarResizer.classList.remove("dragging");
    sidebarResizer.releasePointerCapture(event.pointerId);
  });
}

const themeOptions = document.querySelector<HTMLElement>("#theme-options");
if (themeOptions) {
  themeOptions.replaceChildren();
  Object.entries(editorThemes).forEach(([themeId, theme]) => {
    const option = document.createElement("button");
    option.type = "button";
    option.className = "theme-option";
    option.dataset.theme = themeId;
    option.classList.toggle("active", themeId === storedTheme);

    const swatch = document.createElement("span");
    swatch.className = "theme-swatch";
    swatch.style.background = `linear-gradient(135deg, ${theme.background} 0 50%, ${theme.accent} 50% 100%)`;

    const label = document.createElement("span");
    label.textContent = theme.name;
    option.append(swatch, label);
    option.addEventListener("click", () => {
      applyEditorTheme(themeId);
      themeOptions.querySelectorAll(".theme-option").forEach((item) => {
        item.classList.toggle("active", item === option);
      });
      setStatus(`${theme.name} theme applied`);
    });
    themeOptions.append(option);
  });
}

createIcons({ icons });
workspaceName.textContent = "NO FOLDER OPEN";

const suppressFindTooltips = () => {
  const findWidgetElement = document.querySelector<HTMLElement>(".find-widget");
  const visible =
    findWidgetElement !== null &&
    findWidgetElement.classList.contains("visible") &&
    findWidgetElement.offsetParent !== null;

  document.body.classList.toggle("find-widget-active", visible);
  document
    .querySelectorAll<HTMLElement>(".find-widget [title]")
    .forEach((element) => element.removeAttribute("title"));

  if (!visible) return;

  document
    .querySelectorAll<HTMLElement>(
      ".monaco-hover, .hover-widget, [role='tooltip'], .workbench-hover-pointer, .workbench-hover-container",
    )
    .forEach((element) => {
      if (!element.closest(".find-widget")) {
        element.style.setProperty("display", "none", "important");
        element.style.setProperty("visibility", "hidden", "important");
      }
    });
};

suppressFindTooltips();
const findTooltipObserver = new MutationObserver(suppressFindTooltips);
findTooltipObserver.observe(document.body, {
  childList: true,
  subtree: true,
  attributes: true,
  attributeFilter: ["class", "style", "title"],
});

document.addEventListener("pointerover", (event) => {
  if (
    event.target instanceof Element &&
    event.target.closest(".find-widget") !== null
  ) {
    suppressFindTooltips();
  }
});
