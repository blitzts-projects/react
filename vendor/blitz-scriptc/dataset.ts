/// <reference path="./blitz.d.ts" />
//! Typed `data-*` attribute map for `element.dataset`.
//!
//! ScriptC forbids `any` Proxy traps, so the identifiers used by real DOM
//! consumers are declared explicitly and arbitrary names are available via
//! `get` / `set` / `delete` / `has`.

/** Reads and writes `data-*` attributes on an element. */
export class DOMStringMap {
  private getAttr: (name: string) => string | null;
  private setAttr: (name: string, value: string) => void;
  private removeAttr: (name: string) => void;

  constructor(
    getAttr: (name: string) => string | null,
    setAttr: (name: string, value: string) => void,
    removeAttr: (name: string) => void,
  ) {
    this.getAttr = getAttr;
    this.setAttr = setAttr;
    this.removeAttr = removeAttr;
  }

  get(name: string): string | null {
    return this.getAttr(kebabName(name));
  }
  set(name: string, value: string | null): void {
    if (value === null) this.removeAttr(kebabName(name));
    else this.setAttr(kebabName(name), value);
  }
  delete(name: string): void {
    this.removeAttr(kebabName(name));
  }
  has(name: string): boolean {
    return this.getAttr(kebabName(name)) !== null;
  }

  get theme(): string | null { return this.getAttr("data-theme"); }
  set theme(v: string | null) {
    if (v === null) this.removeAttr("data-theme");
    else this.setAttr("data-theme", v);
  }
  get line(): string | null { return this.getAttr("data-line"); }
  set line(v: string | null) {
    if (v === null) this.removeAttr("data-line");
    else this.setAttr("data-line", v);
  }
  get path(): string | null { return this.getAttr("data-path"); }
  set path(v: string | null) {
    if (v === null) this.removeAttr("data-path");
    else this.setAttr("data-path", v);
  }
  get pluginTheme(): string | null { return this.getAttr("data-plugin-theme"); }
  set pluginTheme(v: string | null) {
    if (v === null) this.removeAttr("data-plugin-theme");
    else this.setAttr("data-plugin-theme", v);
  }
  get colorTheme(): string | null { return this.getAttr("data-color-theme"); }
  set colorTheme(v: string | null) {
    if (v === null) this.removeAttr("data-color-theme");
    else this.setAttr("data-color-theme", v);
  }
  get tooltip(): string | null { return this.getAttr("data-tooltip"); }
  set tooltip(v: string | null) {
    if (v === null) this.removeAttr("data-tooltip");
    else this.setAttr("data-tooltip", v);
  }
  get key(): string | null { return this.getAttr("data-key"); }
  set key(v: string | null) {
    if (v === null) this.removeAttr("data-key");
    else this.setAttr("data-key", v);
  }
  get kind(): string | null { return this.getAttr("data-kind"); }
  set kind(v: string | null) {
    if (v === null) this.removeAttr("data-kind");
    else this.setAttr("data-kind", v);
  }
  get colResized(): string | null { return this.getAttr("data-col-resized"); }
  set colResized(v: string | null) {
    if (v === null) this.removeAttr("data-col-resized");
    else this.setAttr("data-col-resized", v);
  }
  get index(): string | null { return this.getAttr("data-index"); }
  set index(v: string | null) {
    if (v === null) this.removeAttr("data-index");
    else this.setAttr("data-index", v);
  }
  get contrast(): string | null { return this.getAttr("data-contrast"); }
  set contrast(v: string | null) {
    if (v === null) this.removeAttr("data-contrast");
    else this.setAttr("data-contrast", v);
  }
  get src(): string | null { return this.getAttr("data-src"); }
  set src(v: string | null) {
    if (v === null) this.removeAttr("data-src");
    else this.setAttr("data-src", v);
  }
  get reduceMotion(): string | null { return this.getAttr("data-reduce-motion"); }
  set reduceMotion(v: string | null) {
    if (v === null) this.removeAttr("data-reduce-motion");
    else this.setAttr("data-reduce-motion", v);
  }
  get dragging(): string | null { return this.getAttr("data-dragging"); }
  set dragging(v: string | null) {
    if (v === null) this.removeAttr("data-dragging");
    else this.setAttr("data-dragging", v);
  }
  get row(): string | null { return this.getAttr("data-row"); }
  set row(v: string | null) {
    if (v === null) this.removeAttr("data-row");
    else this.setAttr("data-row", v);
  }
  get pluginThemeKind(): string | null { return this.getAttr("data-plugin-theme-kind"); }
  set pluginThemeKind(v: string | null) {
    if (v === null) this.removeAttr("data-plugin-theme-kind");
    else this.setAttr("data-plugin-theme-kind", v);
  }
  get glass(): string | null { return this.getAttr("data-glass"); }
  set glass(v: string | null) {
    if (v === null) this.removeAttr("data-glass");
    else this.setAttr("data-glass", v);
  }
  get treeKey(): string | null { return this.getAttr("data-tree-key"); }
  set treeKey(v: string | null) {
    if (v === null) this.removeAttr("data-tree-key");
    else this.setAttr("data-tree-key", v);
  }
  get endLine(): string | null { return this.getAttr("data-end-line"); }
  set endLine(v: string | null) {
    if (v === null) this.removeAttr("data-end-line");
    else this.setAttr("data-end-line", v);
  }
  get chunk(): string | null { return this.getAttr("data-chunk"); }
  set chunk(v: string | null) {
    if (v === null) this.removeAttr("data-chunk");
    else this.setAttr("data-chunk", v);
  }
  get refPath(): string | null { return this.getAttr("data-ref-path"); }
  set refPath(v: string | null) {
    if (v === null) this.removeAttr("data-ref-path");
    else this.setAttr("data-ref-path", v);
  }
  get refLines(): string | null { return this.getAttr("data-ref-lines"); }
  set refLines(v: string | null) {
    if (v === null) this.removeAttr("data-ref-lines");
    else this.setAttr("data-ref-lines", v);
  }
  get pos(): string | null { return this.getAttr("data-pos"); }
  set pos(v: string | null) {
    if (v === null) this.removeAttr("data-pos");
    else this.setAttr("data-pos", v);
  }
  get resized(): string | null { return this.getAttr("data-resized"); }
  set resized(v: string | null) {
    if (v === null) this.removeAttr("data-resized");
    else this.setAttr("data-resized", v);
  }
  get naturalWidth(): string | null { return this.getAttr("data-natural-width"); }
  set naturalWidth(v: string | null) {
    if (v === null) this.removeAttr("data-natural-width");
    else this.setAttr("data-natural-width", v);
  }
  get active(): string | null { return this.getAttr("data-active"); }
  set active(v: string | null) {
    if (v === null) this.removeAttr("data-active");
    else this.setAttr("data-active", v);
  }
  get commit(): string | null { return this.getAttr("data-commit"); }
  set commit(v: string | null) {
    if (v === null) this.removeAttr("data-commit");
    else this.setAttr("data-commit", v);
  }
  get terminalSession(): string | null { return this.getAttr("data-terminal-session"); }
  set terminalSession(v: string | null) {
    if (v === null) this.removeAttr("data-terminal-session");
    else this.setAttr("data-terminal-session", v);
  }
  get refRel(): string | null { return this.getAttr("data-ref-rel"); }
  set refRel(v: string | null) {
    if (v === null) this.removeAttr("data-ref-rel");
    else this.setAttr("data-ref-rel", v);
  }
  get ghKind(): string | null { return this.getAttr("data-gh-kind"); }
  set ghKind(v: string | null) {
    if (v === null) this.removeAttr("data-gh-kind");
    else this.setAttr("data-gh-kind", v);
  }
  get ghNumber(): string | null { return this.getAttr("data-gh-number"); }
  set ghNumber(v: string | null) {
    if (v === null) this.removeAttr("data-gh-number");
    else this.setAttr("data-gh-number", v);
  }
  get formFactor(): string | null { return this.getAttr("data-form-factor"); }
  set formFactor(v: string | null) {
    if (v === null) this.removeAttr("data-form-factor");
    else this.setAttr("data-form-factor", v);
  }
  get boot(): string | null { return this.getAttr("data-boot"); }
  set boot(v: string | null) {
    if (v === null) this.removeAttr("data-boot");
    else this.setAttr("data-boot", v);
  }
  get label(): string | null { return this.getAttr("data-label"); }
  set label(v: string | null) {
    if (v === null) this.removeAttr("data-label");
    else this.setAttr("data-label", v);
  }
  get markdownLineOffset(): string | null { return this.getAttr("data-markdown-line-offset"); }
  set markdownLineOffset(v: string | null) {
    if (v === null) this.removeAttr("data-markdown-line-offset");
    else this.setAttr("data-markdown-line-offset", v);
  }
  get backgroundImageScope(): string | null { return this.getAttr("data-background-image-scope"); }
  set backgroundImageScope(v: string | null) {
    if (v === null) this.removeAttr("data-background-image-scope");
    else this.setAttr("data-background-image-scope", v);
  }
  get redGreen(): string | null { return this.getAttr("data-red-green"); }
  set redGreen(v: string | null) {
    if (v === null) this.removeAttr("data-red-green");
    else this.setAttr("data-red-green", v);
  }
  get item(): string | null { return this.getAttr("data-item"); }
  set item(v: string | null) {
    if (v === null) this.removeAttr("data-item");
    else this.setAttr("data-item", v);
  }
  get hoverActionLine(): string | null { return this.getAttr("data-hover-action-line"); }
  set hoverActionLine(v: string | null) {
    if (v === null) this.removeAttr("data-hover-action-line");
    else this.setAttr("data-hover-action-line", v);
  }
  get pluginWebview(): string | null { return this.getAttr("data-plugin-webview"); }
  set pluginWebview(v: string | null) {
    if (v === null) this.removeAttr("data-plugin-webview");
    else this.setAttr("data-plugin-webview", v);
  }
  get ready(): string | null { return this.getAttr("data-ready"); }
  set ready(v: string | null) {
    if (v === null) this.removeAttr("data-ready");
    else this.setAttr("data-ready", v);
  }
  get zoomed(): string | null { return this.getAttr("data-zoomed"); }
  set zoomed(v: string | null) {
    if (v === null) this.removeAttr("data-zoomed");
    else this.setAttr("data-zoomed", v);
  }
  get math(): string | null { return this.getAttr("data-math"); }
  set math(v: string | null) {
    if (v === null) this.removeAttr("data-math");
    else this.setAttr("data-math", v);
  }
  get copy(): string | null { return this.getAttr("data-copy"); }
  set copy(v: string | null) {
    if (v === null) this.removeAttr("data-copy");
    else this.setAttr("data-copy", v);
  }
  get language(): string | null { return this.getAttr("data-language"); }
  set language(v: string | null) {
    if (v === null) this.removeAttr("data-language");
    else this.setAttr("data-language", v);
  }
  get statusItem(): string | null { return this.getAttr("data-status-item"); }
  set statusItem(v: string | null) {
    if (v === null) this.removeAttr("data-status-item");
    else this.setAttr("data-status-item", v);
  }
  get v(): string | null { return this.getAttr("data-v"); }
  set v(v: string | null) {
    if (v === null) this.removeAttr("data-v");
    else this.setAttr("data-v", v);
  }
  get h(): string | null { return this.getAttr("data-h"); }
  set h(v: string | null) {
    if (v === null) this.removeAttr("data-h");
    else this.setAttr("data-h", v);
  }
  get reviewMode(): string | null { return this.getAttr("data-review-mode"); }
  set reviewMode(v: string | null) {
    if (v === null) this.removeAttr("data-review-mode");
    else this.setAttr("data-review-mode", v);
  }
  get previewContained(): string | null { return this.getAttr("data-preview-contained"); }
  set previewContained(v: string | null) {
    if (v === null) this.removeAttr("data-preview-contained");
    else this.setAttr("data-preview-contained", v);
  }
  get previewBlocks(): string | null { return this.getAttr("data-preview-blocks"); }
  set previewBlocks(v: string | null) {
    if (v === null) this.removeAttr("data-preview-blocks");
    else this.setAttr("data-preview-blocks", v);
  }
  get colBalanced(): string | null { return this.getAttr("data-col-balanced"); }
  set colBalanced(v: string | null) {
    if (v === null) this.removeAttr("data-col-balanced");
    else this.setAttr("data-col-balanced", v);
  }
  get mdAutoCol(): string | null { return this.getAttr("data-md-auto-col"); }
  set mdAutoCol(v: string | null) {
    if (v === null) this.removeAttr("data-md-auto-col");
    else this.setAttr("data-md-auto-col", v);
  }
  get y(): string | null { return this.getAttr("data-y"); }
  set y(v: string | null) {
    if (v === null) this.removeAttr("data-y");
    else this.setAttr("data-y", v);
  }
  get i(): string | null { return this.getAttr("data-i"); }
  set i(v: string | null) {
    if (v === null) this.removeAttr("data-i");
    else this.setAttr("data-i", v);
  }
  get projectKey(): string | null { return this.getAttr("data-project-key"); }
  set projectKey(v: string | null) {
    if (v === null) this.removeAttr("data-project-key");
    else this.setAttr("data-project-key", v);
  }
  get iconSource(): string | null { return this.getAttr("data-icon-source"); }
  set iconSource(v: string | null) {
    if (v === null) this.removeAttr("data-icon-source");
    else this.setAttr("data-icon-source", v);
  }
  get postSeq(): string | null { return this.getAttr("data-post-seq"); }
  set postSeq(v: string | null) {
    if (v === null) this.removeAttr("data-post-seq");
    else this.setAttr("data-post-seq", v);
  }
  get aaIde(): string | null { return this.getAttr("data-aa-ide"); }
  set aaIde(v: string | null) {
    if (v === null) this.removeAttr("data-aa-ide");
    else this.setAttr("data-aa-ide", v);
  }
  get aaEditor(): string | null { return this.getAttr("data-aa-editor"); }
  set aaEditor(v: string | null) {
    if (v === null) this.removeAttr("data-aa-editor");
    else this.setAttr("data-aa-editor", v);
  }
  get ligatures(): string | null { return this.getAttr("data-ligatures"); }
  set ligatures(v: string | null) {
    if (v === null) this.removeAttr("data-ligatures");
    else this.setAttr("data-ligatures", v);
  }
  get resize(): string | null { return this.getAttr("data-resize"); }
  set resize(v: string | null) {
    if (v === null) this.removeAttr("data-resize");
    else this.setAttr("data-resize", v);
  }
  get pending(): string | null { return this.getAttr("data-pending"); }
  set pending(v: string | null) {
    if (v === null) this.removeAttr("data-pending");
    else this.setAttr("data-pending", v);
  }
  get springAop(): string | null { return this.getAttr("data-spring-aop"); }
  set springAop(v: string | null) {
    if (v === null) this.removeAttr("data-spring-aop");
    else this.setAttr("data-spring-aop", v);
  }
  get action(): string | null { return this.getAttr("data-action"); }
  set action(v: string | null) {
    if (v === null) this.removeAttr("data-action");
    else this.setAttr("data-action", v);
  }
  get separator(): string | null { return this.getAttr("data-separator"); }
  set separator(v: string | null) {
    if (v === null) this.removeAttr("data-separator");
    else this.setAttr("data-separator", v);
  }
  get result(): string | null { return this.getAttr("data-result"); }
  set result(v: string | null) {
    if (v === null) this.removeAttr("data-result");
    else this.setAttr("data-result", v);
  }
  get paneId(): string | null { return this.getAttr("data-pane-id"); }
  set paneId(v: string | null) {
    if (v === null) this.removeAttr("data-pane-id");
    else this.setAttr("data-pane-id", v);
  }
  get visible(): string | null { return this.getAttr("data-visible"); }
  set visible(v: string | null) {
    if (v === null) this.removeAttr("data-visible");
    else this.setAttr("data-visible", v);
  }
  get interactive(): string | null { return this.getAttr("data-interactive"); }
  set interactive(v: string | null) {
    if (v === null) this.removeAttr("data-interactive");
    else this.setAttr("data-interactive", v);
  }
  get anchor(): string | null { return this.getAttr("data-anchor"); }
  set anchor(v: string | null) {
    if (v === null) this.removeAttr("data-anchor");
    else this.setAttr("data-anchor", v);
  }
  get mdCol(): string | null { return this.getAttr("data-md-col"); }
  set mdCol(v: string | null) {
    if (v === null) this.removeAttr("data-md-col");
    else this.setAttr("data-md-col", v);
  }
  get columnDivider(): string | null { return this.getAttr("data-column-divider"); }
  set columnDivider(v: string | null) {
    if (v === null) this.removeAttr("data-column-divider");
    else this.setAttr("data-column-divider", v);
  }
  get mdCodeActionsSig(): string | null { return this.getAttr("data-md-code-actions-sig"); }
  set mdCodeActionsSig(v: string | null) {
    if (v === null) this.removeAttr("data-md-code-actions-sig");
    else this.setAttr("data-md-code-actions-sig", v);
  }
  get mdxModule(): string | null { return this.getAttr("data-mdx-module"); }
  set mdxModule(v: string | null) {
    if (v === null) this.removeAttr("data-mdx-module");
    else this.setAttr("data-mdx-module", v);
  }
  get runConfigDrop(): string | null { return this.getAttr("data-run-config-drop"); }
  set runConfigDrop(v: string | null) {
    if (v === null) this.removeAttr("data-run-config-drop");
    else this.setAttr("data-run-config-drop", v);
  }
  get runConfigKind(): string | null { return this.getAttr("data-run-config-kind"); }
  set runConfigKind(v: string | null) {
    if (v === null) this.removeAttr("data-run-config-kind");
    else this.setAttr("data-run-config-kind", v);
  }
  get runConfigFolder(): string | null { return this.getAttr("data-run-config-folder"); }
  set runConfigFolder(v: string | null) {
    if (v === null) this.removeAttr("data-run-config-folder");
    else this.setAttr("data-run-config-folder", v);
  }
  get diffFirstLine(): string | null { return this.getAttr("data-diff-first-line"); }
  set diffFirstLine(v: string | null) {
    if (v === null) this.removeAttr("data-diff-first-line");
    else this.setAttr("data-diff-first-line", v);
  }
  get hoverPaused(): string | null { return this.getAttr("data-hover-paused"); }
  set hoverPaused(v: string | null) {
    if (v === null) this.removeAttr("data-hover-paused");
    else this.setAttr("data-hover-paused", v);
  }
  get icon(): string | null { return this.getAttr("data-icon"); }
  set icon(v: string | null) {
    if (v === null) this.removeAttr("data-icon");
    else this.setAttr("data-icon", v);
  }
  get changesTree(): string | null { return this.getAttr("data-changes-tree"); }
  set changesTree(v: string | null) {
    if (v === null) this.removeAttr("data-changes-tree");
    else this.setAttr("data-changes-tree", v);
  }
  get pane(): string | null { return this.getAttr("data-pane"); }
  set pane(v: string | null) {
    if (v === null) this.removeAttr("data-pane");
    else this.setAttr("data-pane", v);
  }
  get logColumn(): string | null { return this.getAttr("data-log-column"); }
  set logColumn(v: string | null) {
    if (v === null) this.removeAttr("data-log-column");
    else this.setAttr("data-log-column", v);
  }
  get combinedBlock(): string | null { return this.getAttr("data-combined-block"); }
  set combinedBlock(v: string | null) {
    if (v === null) this.removeAttr("data-combined-block");
    else this.setAttr("data-combined-block", v);
  }
  get disabled(): string | null { return this.getAttr("data-disabled"); }
  set disabled(v: string | null) {
    if (v === null) this.removeAttr("data-disabled");
    else this.setAttr("data-disabled", v);
  }
  get linkUrl(): string | null { return this.getAttr("data-link-url"); }
  set linkUrl(v: string | null) {
    if (v === null) this.removeAttr("data-link-url");
    else this.setAttr("data-link-url", v);
  }
  get col(): string | null { return this.getAttr("data-col"); }
  set col(v: string | null) {
    if (v === null) this.removeAttr("data-col");
    else this.setAttr("data-col", v);
  }
  get ghState(): string | null { return this.getAttr("data-gh-state"); }
  set ghState(v: string | null) {
    if (v === null) this.removeAttr("data-gh-state");
    else this.setAttr("data-gh-state", v);
  }
  get ghRepo(): string | null { return this.getAttr("data-gh-repo"); }
  set ghRepo(v: string | null) {
    if (v === null) this.removeAttr("data-gh-repo");
    else this.setAttr("data-gh-repo", v);
  }
}

function kebabName(name: string): string {
  let out = "data-";
  for (let i = 0; i < name.length; i++) {
    const ch = name.charAt(i);
    if (ch >= "A" && ch <= "Z") out += "-" + ch.toLowerCase();
    else out += ch;
  }
  return out;
}
