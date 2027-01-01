/// <reference path="./blitz.d.ts" />
//! Minimal `navigator` surface for Web front-ends.

/** In-process clipboard implementation; a host can replace it via `setClipboard`. */
export class Clipboard {
  private text: string = "";
  writeText(text: string): Promise<void> {
    this.text = text;
    return Promise.resolve();
  }
  readText(): Promise<string> {
    return Promise.resolve(this.text);
  }
}

export class Navigator {
  readonly language: string = "en-US";
  readonly languages: string[] = ["en-US"];
  readonly userAgent: string = "Mozilla/5.0 (X11; Linux x86_64) Blitz/scriptc";
  readonly platform: string = "Linux x86_64";
  readonly onLine: boolean = true;
  readonly hardwareConcurrency: number = 1;
  readonly maxTouchPoints: number = 0;
  readonly cookieEnabled: boolean = false;
  clipboard: Clipboard = new Clipboard();

  /** Install a host-provided clipboard implementation. */
  setClipboard(clipboard: Clipboard): void {
    this.clipboard = clipboard;
  }
}

export const navigator = new Navigator();
