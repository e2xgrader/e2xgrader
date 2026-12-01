import {
  JupyterFrontEnd,
  JupyterFrontEndPlugin
} from '@jupyterlab/application';

import { ISettingRegistry } from '@jupyterlab/settingregistry';

import { E2xGraderCellRegistry } from '@e2xgrader/core';
import { DiagramCell } from './plugin';
import { DiagramEditorFactory } from './editor/factory';

import {
  ITranslator,
  TranslationBundle,
  nullTranslator
} from '@jupyterlab/translation';

/**
 * Initialization data for the @e2xgrader/diagram-cell extension.
 */
const plugin: JupyterFrontEndPlugin<void> = {
  id: '@e2xgrader/diagram-cell:plugin',
  description: 'A JupyterLab extension for diagram cells',
  autoStart: true,
  requires: [E2xGraderCellRegistry.IE2xGraderCellRegistry, ISettingRegistry],
  optional: [ITranslator],
  activate: async (
    app: JupyterFrontEnd,
    cellRegistry: E2xGraderCellRegistry.IE2xGraderCellRegistry,
    settingRegistry: ISettingRegistry,
    translator: ITranslator
  ) => {
    console.log('JupyterLab extension @e2xgrader/diagram-cell is activated!');
    console.log('Setting registry:', settingRegistry);

    const trans: TranslationBundle = (translator ?? nullTranslator).load(
      'e2xgrader_diagram_cell'
    );

    settingRegistry
      .load(plugin.id)
      .then(settings => {
        console.log(
          '@e2xgrader/diagram-cell settings loaded:',
          settings.composite
        );
        cellRegistry.registerPlugin(
          new DiagramCell(new DiagramEditorFactory(settings), trans)
        );
      })
      .catch(reason => {
        console.error(
          'Failed to load settings for @e2xgrader/diagram-cell.',
          reason
        );
      });
  }
};

export default plugin;
