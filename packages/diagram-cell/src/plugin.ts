import { E2xGraderCellRegistry, E2XMarkdownCell } from '@e2xgrader/core';

import { Widget } from '@lumino/widgets';

export namespace DiagramCellUtils {

}

export namespace Diagram {
  export const E2X_DIAGRAM_CELL_TYPE = 'diagram';

  export const cleanMetadata = {
    type: E2X_DIAGRAM_CELL_TYPE
  } as Record<string, any>;

  export function renderCell(widget: Widget, cell: E2XMarkdownCell): void {
    console.log('Rendering Diagram cell:', cell);
    const html = widget.node;

    //todo: perform rendering operations here, by modifying DOM via "html" variable
  }

  export const cellPlugin: E2xGraderCellRegistry.IE2xGraderCellPlugin = {
    cellType: E2X_DIAGRAM_CELL_TYPE,
    label: 'Diagram',
    renderCell: renderCell,
    cleanMetadata: cleanMetadata
  };
}

export const diagramCellPlugins = [
  Diagram.cellPlugin
];
