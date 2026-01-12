import { DiagramAttachmentModel } from '../attachment-model';
import { IframeManager } from './iframe-manager';
import { DiagramEditorUI } from './diagram-editor-ui';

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
    const handlers: Record<
      string,
      (msg: DiagramEditor.IDiagramMessage) => void
    > = {
      configure: this.handleConfigureMessage.bind(this),
      init: this.handleInitializeMessage.bind(this),
      export: this.handleExportMessage.bind(this),
      exit: this.handleExitMessage.bind(this),
      save: this.handleSaveMessage.bind(this)
    };
    const handler = handlers[msg.event];
    if (handler) {
      handler(msg);
    } else {
      console.warn(`[DiagramEditor] No handler for event: ${msg.event}`);
    }
  }

  private handleConfigureMessage(_msg: DiagramEditor.IDiagramMessage): void {
    this.postMessage({
      action: 'configure'
    });
  }

  private handleInitializeMessage(_msg: DiagramEditor.IDiagramMessage): void {
    this.postMessage({
      action: 'load',
      autosave: 1,
      saveAndExit: '1',
      modified: 'unsavedChanges',
      xml: DiagramEditor.getElementData(this.startElement)
    });
    this.ui.stopWaiting(this.iframeManager.getFrame(), this.startElement);
    this.ui.activate();
  }

  private handleExportMessage(msg: DiagramEditor.IDiagramMessage): void {
    this.attachmentModel.setDiagram(msg.data);
    DiagramEditor.setElementData(this.startElement, msg.data);
    this.stopEditing();
    this.xml = null;
  }

  private handleExitMessage(_msg: DiagramEditor.IDiagramMessage): void {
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

  private handleSaveMessage(msg: DiagramEditor.IDiagramMessage): void {
    this.xml = msg.xml;
    if (msg.exit) {
      this.handleExitMessage(msg);
    } else {
      this.setStatus('allChangesSaved', false);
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
}

export namespace DiagramEditor {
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
