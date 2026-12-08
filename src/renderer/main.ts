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
const breakpoints = new Map<string, Set<number>>();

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
const breakpointDecorations = editor.createDecorationsCollection();
const gdbLineDecorations = editor.createDecorationsCollection();
let gdbActive = false;

monaco.editor.defineTheme("netizen-dark", {
  base: "vs-dark",
  inherit: true,
  rules: [{ token: "", foreground: "D8DEE9" }],
  colors: {
    "editor.background": "#17191d",
    "editor.foreground": "#d8dee9",
    "editorLineNumber.foreground": "#667087",
    "editorLineNumber.activeForeground": "#b8d45c",
    "editor.lineHighlightBackground": "#20242a",
    "editor.selectionBackground": "#39462b",
    "editorCursor.foreground": "#b8d45c",
    "editorWidget.background": "#202124",
    "editorWidget.foreground": "#d8dee9",
    "editorWidget.border": "#414650",
    "editorWidget.resizeBorder": "#b8d45c",
    "button.background": "#30343b",
    "button.foreground": "#d8dee9",
    "button.hoverBackground": "#414650",
    "button.border": "#414650",
    "contextMenu.background": "#202124",
    "contextMenu.foreground": "#d8dee9",
    "contextMenu.border": "#414650",
    "contextMenu.selectionBackground": "#30343b",
    "menu.background": "#202124",
    "menu.foreground": "#d8dee9",
    "menu.selectionBackground": "#30343b",
    "menu.selectionForeground": "#edf2f7",
    "menu.selectionBorder": "#414650",
    "menu.separatorBackground": "#30343b",
    "input.background": "#17191d",
    "input.foreground": "#d8dee9",
    "input.border": "#414650",
    "inputOption.activeBackground": "#39462b",
    "inputOption.activeBorder": "#b8d45c",
    "inputValidation.infoBackground": "#202124",
    "inputValidation.warningBackground": "#202124",
    "inputValidation.errorBackground": "#202124",
    "editorHoverWidget.background": "#202124",
    "editorHoverWidget.foreground": "#d8dee9",
    "editorHoverWidget.border": "#414650",
    "editorSuggestWidget.background": "#202124",
    "editorSuggestWidget.foreground": "#d8dee9",
    "editorSuggestWidget.border": "#414650",
    "editorSuggestWidget.selectedBackground": "#30343b",
    "editorSuggestWidget.highlightForeground": "#b8d45c",
    "editorIndentGuide.background1": "#2c3138",
  },
});
monaco.editor.setTheme("netizen-dark");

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
  syncBreakpointDecorations();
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
  await refreshGit();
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

const refreshGit = async () => {
  const status = await window.netizenCode.gitStatus();
  const statusElement = document.querySelector<HTMLElement>("#git-status");
  if (!statusElement) return;
  statusElement.replaceChildren();
  if (!status.ok) {
    statusElement.textContent = status.message;
    return;
  }
  if (status.value.length === 0)
    statusElement.textContent = "Working tree clean";
  status.value.forEach((entry) => {
    const row = document.createElement("button");
    row.className = "git-row";
    row.type = "button";
    row.textContent = `${entry.status.trim() || "M"}  ${entry.path}`;
    row.addEventListener("click", () => void showDiff(entry.path));
    statusElement.append(row);
  });
};

const showDiff = async (path?: string) => {
  const result = await window.netizenCode.gitDiff(path);
  const diff = document.querySelector<HTMLElement>("#git-diff");
  if (diff)
    diff.textContent = result.ok ? result.value || "No diff" : result.message;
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

const syncBreakpointDecorations = () => {
  if (!activePath) {
    breakpointDecorations.set([]);
    return;
  }
  const lines = breakpoints.get(activePath) ?? new Set<number>();
  breakpointDecorations.set(
    Array.from(lines).map((lineNumber) => ({
      range: new monaco.Range(lineNumber, 1, lineNumber, 1),
      options: {
        glyphMarginClassName: "breakpoint-glyph",
        glyphMarginHoverMessage: {
          value: `Breakpoint on line ${lineNumber}`,
        },
      },
    })),
  );
};

editor.onMouseDown((event) => {
  const isGutterTarget =
    event.target.type === monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN ||
    event.target.type === monaco.editor.MouseTargetType.GUTTER_LINE_NUMBERS;
  if (isGutterTarget && activePath) {
    const line = event.target.position?.lineNumber;
    if (!line) return;
    const set = breakpoints.get(activePath) ?? new Set<number>();
    if (set.has(line)) set.delete(line);
    else set.add(line);
    breakpoints.set(activePath, set);
    syncBreakpointDecorations();
    renderBreakpoints();
    if (gdbActive) {
      void window.netizenCode.gdbSetBreakpoint(activePath, line, set.has(line));
    }
  }
});

const renderBreakpoints = () => {
  const list = document.querySelector<HTMLElement>("#breakpoint-list");
  if (!list) return;
  list.replaceChildren();
  const entries = Array.from(breakpoints.entries()).flatMap(([path, lines]) =>
    Array.from(lines).map((line) => ({ path, line })),
  );
  if (entries.length === 0) {
    list.textContent = "No breakpoints";
    return;
  }
  entries.forEach((entry) => {
    const row = document.createElement("button");
    row.type = "button";
    row.className = "breakpoint-row";
    row.textContent = `${entry.path.split("/").at(-1)}:${entry.line}`;
    row.addEventListener("click", () => {
      void readFile(entry.path).then(() => {
        editor.revealLineInCenter(entry.line);
        editor.setPosition({ lineNumber: entry.line, column: 1 });
        editor.focus();
      });
    });
    list.append(row);
  });
};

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
  await refreshGit();
};

const applyGdbSnapshot = (snapshot: {
  output: string[];
  active: boolean;
  callStack: Array<{
    level: number;
    function: string;
    file?: string;
    line?: number;
  }>;
  variables: Array<{ name: string; value: string; type?: string }>;
  stopLocation?: { path?: string; line?: number; function?: string };
}) => {
  gdbActive = snapshot.active;
  appendGdbOutput(snapshot.output);

  const callStack = document.querySelector<HTMLElement>("#callstack");
  if (callStack) {
    callStack.replaceChildren();
    if (snapshot.callStack.length === 0) {
      callStack.textContent = "No active call stack";
    } else {
      snapshot.callStack.forEach((frame) => {
        const row = document.createElement("button");
        row.type = "button";
        row.className = "debug-row";
        row.textContent = `#${frame.level} ${frame.function}${frame.file && frame.line ? ` — ${frame.file.split("/").at(-1)}:${frame.line}` : ""}`;
        row.addEventListener("click", () => {
          if (frame.file && frame.line) {
            void readFile(frame.file).then(() => {
              editor.revealLineInCenter(frame.line!);
              editor.setPosition({ lineNumber: frame.line!, column: 1 });
              editor.focus();
            });
          }
        });
        callStack.append(row);
      });
    }
  }

  const variables = document.querySelector<HTMLElement>("#variables");
  if (variables) {
    variables.replaceChildren();
    if (snapshot.variables.length === 0) {
      variables.textContent = "No variables in scope";
    } else {
      snapshot.variables.forEach((variable) => {
        const row = document.createElement("div");
        row.className = "debug-row";
        const name = document.createElement("span");
        name.className = "debug-variable-name";
        name.textContent = variable.name;
        const value = document.createElement("span");
        value.className = "debug-variable-value";
        value.textContent = ` = ${variable.value}${variable.type ? ` (${variable.type})` : ""}`;
        row.append(name, value);
        variables.append(row);
      });
    }
  }

  gdbLineDecorations.set([]);
  if (snapshot.stopLocation?.path && snapshot.stopLocation.line) {
    void readFile(snapshot.stopLocation.path).then(() => {
      gdbLineDecorations.set([
        {
          range: new monaco.Range(
            snapshot.stopLocation!.line!,
            1,
            snapshot.stopLocation!.line!,
            1,
          ),
          options: {
            isWholeLine: true,
            className: "debug-current-line",
            glyphMarginClassName: "debug-current-line",
          },
        },
      ]);
      editor.revealLineInCenter(snapshot.stopLocation!.line!);
    });
  }
};

const appendGdbOutput = (lines: string[]) => {
  const output = document.querySelector<HTMLElement>("#gdb-output");
  if (!output) return;
  output.textContent = lines.join("\n");
  output.scrollTop = output.scrollHeight;
};

const gdbCommand = async (command: string) => {
  const result = await window.netizenCode.gdbCommand(command);
  if (!result.ok) {
    setStatus(result.message);
    return;
  }
  applyGdbSnapshot(result.value);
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
document
  .querySelector("#refresh-git")
  ?.addEventListener("click", () => void refreshGit());
document
  .querySelector("#toggle-debug")
  ?.addEventListener("click", () =>
    document.querySelector("#debug-panel")?.classList.toggle("hidden"),
  );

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

document.querySelectorAll<HTMLElement>("[data-panel]").forEach((button) =>
  button.addEventListener("click", () => {
    document
      .querySelectorAll("[data-panel]")
      .forEach((item) => item.classList.remove("active"));
    document
      .querySelectorAll(".panel-view")
      .forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    document.querySelector(`#${button.dataset.panel}`)?.classList.add("active");
  }),
);

document.querySelector("#gdb-start")?.addEventListener("click", async () => {
  document.querySelector("#debug-panel")?.classList.remove("hidden");
  setStatus("Choosing GDB executable...");
  const chosen = await window.netizenCode.chooseGdbExecutable();
  if (!chosen.ok) {
    setStatus(chosen.message);
    appendGdbOutput([chosen.message]);
    return;
  }
  if (chosen.value === null) {
    setStatus("GDB executable not selected");
    return;
  }
  const executable = chosen.value;
  const debuggerBreakpoints = Array.from(breakpoints.entries()).flatMap(
    ([path, lines]) => Array.from(lines).map((line) => ({ path, line })),
  );
  const result = await window.netizenCode.gdbStart(
    executable,
    undefined,
    debuggerBreakpoints,
  );
  if (!result.ok) {
    setStatus(result.message);
    appendGdbOutput([`GDB start failed: ${result.message}`]);
    return;
  }
  document.querySelector("#debug-panel")?.classList.remove("hidden");
  setStatus(
    result.value.active
      ? "GDB session running or stopped"
      : "GDB session stopped",
  );
  applyGdbSnapshot(result.value);
});
document
  .querySelector("#gdb-command")
  ?.addEventListener("click", () => void gdbCommand("-exec-continue"));
document
  .querySelector("#gdb-step-over")
  ?.addEventListener("click", () => void gdbCommand("-exec-next"));
document
  .querySelector("#gdb-step-in")
  ?.addEventListener("click", () => void gdbCommand("-exec-step"));
document
  .querySelector("#gdb-step-out")
  ?.addEventListener("click", () => void gdbCommand("-exec-finish"));
document.querySelector("#gdb-stop")?.addEventListener("click", async () => {
  const result = await window.netizenCode.gdbStop();
  if (!result.ok) {
    setStatus(result.message);
    return;
  }
  applyGdbSnapshot(result.value);
});
document.querySelector("#gdb-form")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const input = document.querySelector<HTMLInputElement>("#gdb-input");
  if (!input) return;
  const command = input.value.trim();
  input.value = "";
  if (command) void gdbCommand(command);
});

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
    .forEach((element) => element.remove());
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
