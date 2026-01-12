import {
  E2xGraderCellRegistry,
  E2XMarkdownCell,
  E2X_BUTTON_CLASS
} from '@e2xgrader/core';
import { DiagramAttachmentModel } from './attachment-model';
import { Widget } from '@lumino/widgets';
import { DiagramEditorFactory } from './editor/factory';

export namespace DiagramCell {
  namespace Utils {
    export const DIAGRAM_NAME = 'diagram.png';
    export const ATTACHMENT_STRING = `![diagram](attachment:${DIAGRAM_NAME})`;
    export const ATTACHMENT_COMMENT = '<!-- Display the diagram attachment -->';

    export function newDiagram(): string | undefined {
      const canvas = document.createElement('canvas');
      canvas.width = 320;
      canvas.height = 240;
      const ctx = canvas.getContext('2d');
      let blankImageBase64 = undefined;
      if (ctx) {
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        blankImageBase64 = canvas.toDataURL('image/png');
      }
      canvas.remove();
      return blankImageBase64;
    }

    export function hasAttachmentString(cell: E2XMarkdownCell): boolean {
      return cell.model.sharedModel.getSource().indexOf(ATTACHMENT_STRING) > -1;
    }

    export function addAttachmentString(cell: E2XMarkdownCell): void {
      const source = cell.model.sharedModel.getSource();
      cell.model.sharedModel.setSource(
        source + `\n\n${ATTACHMENT_STRING}\n${ATTACHMENT_COMMENT}`
      );
    }

    export async function waitForDiagram(
      html: HTMLElement,
      timeout: number = 5000
    ): Promise<HTMLImageElement> {
      return new Promise((resolve, reject) => {
        const startTime = Date.now();
        const checkInterval = setInterval(() => {
          const diagramImage = html.querySelector('img[alt="diagram"]');
          if (diagramImage) {
            clearInterval(checkInterval);
            resolve(diagramImage as HTMLImageElement);
          } else if (Date.now() - startTime > timeout) {
            clearInterval(checkInterval);
            reject(new Error('Diagram image not found within timeout period'));
          }
        }, 100);
      });
    }
  }
  export const E2X_DIAGRAM_CELL_TYPE = 'diagram';

  export const cleanMetadata = {
    type: E2X_DIAGRAM_CELL_TYPE
  } as Record<string, any>;

  export async function renderCell(
    diagramEditorFactory: DiagramEditorFactory,
    widget: Widget,
    cell: E2XMarkdownCell
  ): Promise<void> {
    console.log('Rendering diagram cell', cell);
    const attachmentModel = new DiagramAttachmentModel(
      cell,
      Utils.DIAGRAM_NAME
    );
    if (!attachmentModel.hasDiagram()) {
      const blankImage = Utils.newDiagram();
      if (blankImage !== undefined) {
        attachmentModel.setDiagram(blankImage);
      }
    }
    if (!Utils.hasAttachmentString(cell)) {
      Utils.addAttachmentString(cell);
    }
    const html = widget.node;
    const diagramImage = await Utils.waitForDiagram(html);
    diagramImage.classList.add('e2x-diagram-image');
    const diagramEditButton = document.createElement('button');
    diagramEditButton.innerHTML = 'Edit Diagram';
    diagramEditButton.className = E2X_BUTTON_CLASS;
    diagramEditButton.onclick = () => {
      const editor = diagramEditorFactory.createEditor(
        attachmentModel,
        diagramImage
      );
      editor.startEditing();
    };
    html.appendChild(diagramEditButton);
  }

  export function createCellPlugin(
    diagramEditorFactory: DiagramEditorFactory
  ): E2xGraderCellRegistry.IE2xGraderCellPlugin {
    return {
      cellType: E2X_DIAGRAM_CELL_TYPE,
      label: 'Diagram',
      renderCell: (widget, cell) =>
        renderCell(diagramEditorFactory, widget, cell),
      cleanMetadata: cleanMetadata
    };
  }
}
