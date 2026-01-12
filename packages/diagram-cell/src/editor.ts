import { ISettingRegistry } from '@jupyterlab/settingregistry';
import { DiagramAttachmentModel } from './attachment-model';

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

export class DiagramEditorUI {
  private previousCursor: string | null = null;
  private previousOverflow: string | null = null;
  private loadingSpinner: HTMLDivElement | null = null;

  showLoadingSpinner(): void {
    const loadingContainer = document.createElement('div');
    loadingContainer.className = 'e2x-spinner-container';

    const spinner = document.createElement('div');
    spinner.classList.add('jp-SpinnerContent', 'e2x-spinner');

    loadingContainer.appendChild(spinner);
    this.loadingSpinner = loadingContainer;
    document.body.appendChild(loadingContainer);
  }

  hideLoadingSpinner(): void {
    if (this.loadingSpinner) {
      document.body.removeChild(this.loadingSpinner);
      this.loadingSpinner = null;
    }
  }

  activate(): void {
    this.previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }

  deactivate(): void {
    if (this.previousOverflow) {
      document.body.style.overflow = this.previousOverflow;
    }
  }

  private setWaiting(
    frame: HTMLIFrameElement | null,
    element: HTMLElement,
    waiting: boolean
  ): void {
    if (frame) {
      let elt = element;
      const name = elt.nodeName.toLowerCase();

      if (name === 'svg' || name === 'object') {
        elt = elt.parentNode as HTMLElement;
      }

      if (elt) {
        if (waiting) {
          frame.style.pointerEvents = 'none';
          this.previousCursor = elt.style.cursor;
          elt.style.cursor = 'wait';
        } else {
          elt.style.cursor = this.previousCursor ?? '';
          frame.style.pointerEvents = '';
        }
      }
    }
  }

  startWaiting(frame: HTMLIFrameElement | null, element: HTMLElement): void {
    this.setWaiting(frame, element, true);
  }

  stopWaiting(frame: HTMLIFrameElement | null, element: HTMLElement): void {
    this.setWaiting(frame, element, false);
  }
}

export class DiagramEditor {
  private readonly attachmentModel: DiagramAttachmentModel;
  private readonly options: DiagramEditor.IDiagramEditorOptions;
  private readonly startElement: HTMLElement;
  private readonly iframeManager: IframeManager;
  private readonly ui: DiagramEditorUI = new DiagramEditorUI();
  private xml: string | null = null;

  constructor(
    attachmentModel: DiagramAttachmentModel,
    element: HTMLElement,
    options: DiagramEditor.IDiagramEditorOptions
  ) {
    this.attachmentModel = attachmentModel;
    this.options = options;
    this.startElement = element;
    this.iframeManager = new IframeManager(this.drawOrigin);
    this.handleMessageEvent = this.handleMessageEvent.bind(this);
  }
  private get drawDomain(): string {
    return this.options.drawDomain;
  }
  private get drawOrigin(): string {
    return this.options.drawOrigin;
  }
  private get libs(): string[] {
    return this.options.libs || [];
  }

  private handleMessageEvent(evt: MessageEvent): void {
    const frame = this.iframeManager.getFrame();
    if (frame && evt.source === frame.contentWindow && evt.data.length > 0) {
      try {
        const msg = JSON.parse(evt.data);

        if (msg !== null) {
          this.handleMessage(msg);
        }
      } catch (e) {
        console.error('[DiagramEditor] Failed to parse message:', e);
      }
    }
  }

  private handleMessage(msg: DiagramEditor.IDiagramMessage): void {
    console.log('Received message from draw.io:', msg);
    if (msg.event === 'configure') {
      this.postMessage({ action: 'configure' });
    } else if (msg.event === 'init') {
      this.initializeEditor();
    } else if (msg.event === 'export') {
      this.attachmentModel.setDiagram(msg.data);
      DiagramEditor.setElementData(this.startElement, msg.data);
      this.stopEditing();
      this.xml = null;
    } else if (msg.event === 'save') {
      this.xml = msg.xml;
      if (msg.exit) {
        msg.event = 'exit';
      } else {
        this.setStatus('allChangesSaved', false);
      }
    }

    if (msg.event === 'exit') {
      this.handleExitMessage();
    }
  }

  private postMessage(msg: Record<string, any>): void {
    this.iframeManager.postMessage(msg);
  }

  private getFrameStyle(): string {
    const header = document.getElementById('header');
    const headerOffsetHeight = header ? header.offsetHeight : 0;
    return `
      position:absolute;bottom:0;border:0;width:100%;height:100%;
      left: ${document.body.scrollLeft}px;
      top: ${document.body.scrollTop + headerOffsetHeight}px;
    `;
  }

  private getFrameUrl(): string {
    const url = new URL(this.drawDomain);
    url.searchParams.append('proto', 'json');
    url.searchParams.append('spin', '1');
    if (this.libs && this.libs.length > 0) {
      url.searchParams.append('libs', this.libs.join(';'));
    }
    return url.href;
  }

  startEditing(): void {
    if (!this.iframeManager.getFrame()) {
      this.ui.showLoadingSpinner();
      window.addEventListener('message', this.handleMessageEvent);
      this.iframeManager.create(this.getFrameUrl(), this.getFrameStyle());
      this.ui.startWaiting(this.iframeManager.getFrame(), this.startElement);
    }
  }

  private stopEditing(): void {
    if (this.iframeManager.getFrame()) {
      window.removeEventListener('message', this.handleMessageEvent);
      this.iframeManager.remove();
      this.ui.deactivate();
    }
  }

  private setStatus(messageKey: string, modified: boolean) {
    this.postMessage({
      action: 'status',
      messageKey: messageKey,
      modified: modified
    });
  }

  private handleExitMessage() {
    const format = DiagramEditor.getFormat(this.startElement);
    if (format !== 'xml') {
      if (this.xml !== null) {
        this.postMessage({
          action: 'export',
          format: format,
          xml: this.xml,
          spinKey: 'export'
        });
      } else {
        this.stopEditing();
      }
    } else {
      this.stopEditing();
    }
  }

  private initializeEditor() {
    this.postMessage({
      action: 'load',
      autosave: 1,
      saveAndExit: '1',
      modified: 'unsavedChanges',
      xml: DiagramEditor.getElementData(this.startElement)
    });
    this.ui.stopWaiting(this.iframeManager.getFrame(), this.startElement);
    this.ui.activate();
    this.ui.hideLoadingSpinner();
  }
}

export namespace DiagramEditor {
  export type InitializedCallback = () => void;

  export interface IDiagramEditorOptions {
    drawDomain: string;
    drawOrigin: string;
    libs?: string[];
  }

  type DiagramMessageEvent =
    | 'configure'
    | 'init'
    | 'autosave'
    | 'export'
    | 'save'
    | 'exit';

  export interface IDiagramMessage {
    event: DiagramMessageEvent;
    xml: any;
    data: any;
    modified: any;
    exit: any;
  }

  export function getElementData(elem: HTMLElement): string {
    const name = elem.nodeName.toLowerCase();

    let attribute = '';
    if (name === 'svg') {
      attribute = 'content';
    } else if (name === 'img') {
      attribute = 'src';
    } else {
      attribute = 'data';
    }

    return elem.getAttribute(attribute) ?? '';
  }

  export function setElementData(elem: HTMLElement, data: string): HTMLElement {
    const name = elem.nodeName.toLowerCase();

    if (name === 'svg') {
      elem.outerHTML = atob(data.substring(data.indexOf(',') + 1));
    } else {
      elem.setAttribute(name === 'img' ? 'src' : 'data', data);
    }

    return elem;
  }

  export function getFormat(elem: HTMLElement): string {
    const src = DiagramEditor.getElementData(elem);
    if (src.startsWith('data:image/png;')) {
      return 'xmlpng';
    } else if (
      src.startsWith('data:image/svg+xml;') ||
      elem.nodeName.toLowerCase() === 'svg'
    ) {
      return 'xmlsvg';
    }
    return 'xml'; // default format
  }
}

export class DiagramEditorFactory {
  private readonly settings: ISettingRegistry.ISettings;

  constructor(settings: ISettingRegistry.ISettings) {
    this.settings = settings;
  }

  createEditor(
    attachmentModel: DiagramAttachmentModel,
    element: HTMLElement
  ): DiagramEditor {
    return new DiagramEditor(attachmentModel, element, {
      drawDomain: this.settings.get('drawDomain').composite as string,
      drawOrigin: this.settings.get('drawOrigin').composite as string,
      libs: this.settings.get('libs').composite as string[]
    });
  }
}
