import {
  E2xGraderCellRegistry,
  E2XMarkdownCell,
  E2X_BUTTON_CLASS,
  E2xGraderSharedCell,
  CellPresets,
  NbgraderCellType,
  E2xGraderMetadata,
  IE2xCellMetadata
} from '@e2xgrader/core';
import { DiagramAttachmentModel } from './attachment-model';
import { Widget } from '@lumino/widgets';
import { DiagramEditorFactory } from './editor/factory';
import { TranslationBundle } from '@jupyterlab/translation';
import { ICellMetadata } from '@jupyterlab/nbformat';

export class DiagramCell implements E2xGraderCellRegistry.IE2xGraderCellPlugin {
  public cellType: string = DiagramCell.E2X_DIAGRAM_CELL_TYPE;
  public label: string = this._trans.__('Diagram');
  public cleanMetadata = DiagramCell.cleanMetadata;

  constructor(
    private _diagramEditorFactory: DiagramEditorFactory,
    private _trans: TranslationBundle
  ) {}

  async renderCell(widget: Widget, cell: E2XMarkdownCell): Promise<void> {
    console.log('Rendering diagram cell', cell);
    const attachmentModel = new DiagramAttachmentModel(
      cell,
      DiagramCell.Utils.DIAGRAM_NAME
    );
    if (!attachmentModel.hasDiagram()) {
      const blankImage = DiagramCell.Utils.newDiagram();
      if (blankImage !== undefined) {
        attachmentModel.setDiagram(blankImage);
      }
    }
    if (!DiagramCell.Utils.hasAttachmentString(cell)) {
      DiagramCell.Utils.addAttachmentString(cell);
    }
    const html = widget.node;
    const diagramImage = await DiagramCell.Utils.waitForDiagram(html);
    diagramImage.classList.add('e2x-diagram-image');
    const diagramEditButton = document.createElement('button');
    diagramEditButton.innerHTML = this._trans.__('Edit Diagram');
    diagramEditButton.className = E2X_BUTTON_CLASS;
    diagramEditButton.onclick = () => {
      const editor = this._diagramEditorFactory.createEditor(
        attachmentModel,
        diagramImage
      );
      editor.startEditing();
    };
    html.appendChild(diagramEditButton);
  }

  public getTaskPreset(
    task?: E2xGraderMetadata.IE2xGraderTaskMetadata,
    points?: number
  ): E2xGraderSharedCell[] {
    const emptyCanvas: string = DiagramCell.Utils.newDiagram() as string;
    task = E2xGraderMetadata.getNewTaskMetadata(task);
    return [
      {
        ...CellPresets.getTaskDescriptionPreset(task),
        source: this._trans.__(
          '## Diagram Question\n' +
            '\n' +
            '<!-- Please write your question here! -->'
        )
      },
      {
        cell_type: DiagramCell.BASE_CELL_TYPE,
        metadata: CellPresets.getCleanMetadata(DiagramCell.NBGRADER_CELL_TYPE, {
          e2xgraderCellType: DiagramCell.E2X_DIAGRAM_CELL_TYPE,
          task: task,
          points: points
        }) as ICellMetadata & IE2xCellMetadata,
        source:
          this._trans.__('## Answer\n' + '\n') +
          DiagramCell.Utils.ATTACHMENT_STRING +
          '\n' +
          DiagramCell.Utils.ATTACHMENT_COMMENT,
        attachments: {
          'diagram.png': {
            'image/png': emptyCanvas.substring(emptyCanvas?.indexOf(',') + 1) //remove the base64 prefix (mime type etc.) -> remove all up to (including first comma)
          }
        }
      }
    ];
  }
}

export namespace DiagramCell {
  export namespace Utils {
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

  export const E2X_DIAGRAM_CELL_TYPE: string = 'diagram';
  export const BASE_CELL_TYPE: string = 'markdown';
  export const NBGRADER_CELL_TYPE: NbgraderCellType =
    NbgraderCellType.MANUALLY_GRADED_ANSWER;

  export const cleanMetadata = {
    type: E2X_DIAGRAM_CELL_TYPE
  } as Record<string, any>;
}
