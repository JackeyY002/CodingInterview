"use client";
import Editor, { loader } from "@monaco-editor/react";
loader.config({ paths: { vs: "/monaco/vs" } });
export function CodeEditor({
  value,
  onChange,
  readOnly = false,
}: {
  value: string;
  onChange: (code: string) => void;
  readOnly?: boolean;
}) {
  return (
    <Editor
      height="100%"
      language="java"
      value={value}
      theme="roundtable"
      loading={
        <textarea
          aria-label="Java 代码（编辑器加载中）"
          className="editor-fallback"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          readOnly={readOnly}
          spellCheck={false}
        />
      }
      beforeMount={(monaco) =>
        monaco.editor.defineTheme("roundtable", {
          base: "vs-dark",
          inherit: true,
          rules: [
            { token: "comment", foreground: "697d80", fontStyle: "italic" },
            { token: "keyword", foreground: "d9b9f7" },
            { token: "string", foreground: "bee49c" },
            { token: "number", foreground: "efbd88" },
          ],
          colors: {
            "editor.background": "#101719",
            "editor.foreground": "#dce6e4",
            "editorLineNumber.foreground": "#4f6265",
            "editorLineNumber.activeForeground": "#c4d5cf",
            "editor.lineHighlightBackground": "#182326",
            "editor.selectionBackground": "#325a4d70",
            "editorCursor.foreground": "#c1f299",
            "editorIndentGuide.background1": "#233134",
            "editorWidget.background": "#172225",
          },
        })
      }
      onChange={(code) => onChange(code ?? "")}
      options={{
        readOnly,
        fontSize: 14,
        fontFamily: "'SFMono-Regular', Consolas, 'Liberation Mono', monospace",
        lineHeight: 24,
        minimap: { enabled: false },
        padding: { top: 20, bottom: 16 },
        scrollBeyondLastLine: false,
        automaticLayout: true,
        tabSize: 4,
        insertSpaces: true,
        quickSuggestions: false,
        suggestOnTriggerCharacters: false,
        wordBasedSuggestions: "off",
        inlineSuggest: { enabled: false },
        parameterHints: { enabled: false },
        wordWrap: "on",
        renderLineHighlight: "line",
        bracketPairColorization: { enabled: true },
        contextmenu: false,
        accessibilitySupport: "auto",
        ariaLabel: "Java 面试代码编辑器",
        fixedOverflowWidgets: true,
      }}
    />
  );
}
