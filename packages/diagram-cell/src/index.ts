import {
  JupyterFrontEnd,
  JupyterFrontEndPlugin
} from '@jupyterlab/application';

import { ISettingRegistry } from '@jupyterlab/settingregistry';

import { E2xGraderCellRegistry } from '@e2xgrader/core';
import { DiagramCell } from './plugin';
import { DiagramEditorFactory } from './editor/factory';

/**
 * Initialization data for the @e2xgrader/diagram-cell extension.
 */
const plugin: JupyterFrontEndPlugin<void> = {
  id: '@e2xgrader/diagram-cell:plugin',
  description: 'A JupyterLab extension for diagram cells',
  autoStart: true,
  requires: [E2xGraderCellRegistry.IE2xGraderCellRegistry, ISettingRegistry],
  activate: async (
    app: JupyterFrontEnd,
    cellRegistry: E2xGraderCellRegistry.IE2xGraderCellRegistry,
    settingRegistry: ISettingRegistry
  ) => {
    console.log('JupyterLab extension @e2xgrader/diagram-cell is activated!');
    console.log('Setting registry:', settingRegistry);

    settingRegistry
      .load(plugin.id)
      .then(settings => {
        console.log(
          '@e2xgrader/diagram-cell settings loaded:',
          settings.composite
        );
        cellRegistry.registerPlugin(
          DiagramCell.createCellPlugin(new DiagramEditorFactory(settings))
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
