export class IframeManager {
  private frame: HTMLIFrameElement | null = null;
  private readonly origin: string;
  private readonly parent: HTMLElement;

  constructor(origin: string, parent: HTMLElement = document.body) {
    this.origin = origin;
    this.parent = parent;
  }

  create(url: string, style: string): HTMLIFrameElement {
    if (this.frame) {
      return this.frame;
    }

    const iframe = document.createElement('iframe');
    iframe.setAttribute('frameborder', '0');
    iframe.setAttribute('style', style);
    iframe.setAttribute('src', url);

    this.parent.appendChild(iframe);
    this.frame = iframe;

    return iframe;
  }

  postMessage(msg: Record<string, any>): void {
    if (this.frame?.contentWindow) {
      this.frame.contentWindow.postMessage(JSON.stringify(msg), this.origin);
    }
  }

  remove(): void {
    if (this.frame) {
      this.parent.removeChild(this.frame);
      this.frame = null;
    }
  }

  getFrame(): HTMLIFrameElement | null {
    return this.frame;
  }
}
