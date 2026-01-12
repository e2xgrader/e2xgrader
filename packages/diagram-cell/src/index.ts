import {
  JupyterFrontEnd,
  JupyterFrontEndPlugin
} from '@jupyterlab/application';

import { ISettingRegistry } from '@jupyterlab/settingregistry';

import { E2xGraderCellRegistry } from '@e2xgrader/core';
import { diagramCellPlugins } from './plugin';

/**
 * Initialization data for the @e2xgrader/diagram-cell extension.
 */
const plugin: JupyterFrontEndPlugin<void> = {
  id: '@e2xgrader/diagram-cell:plugin',
  description: 'A JupyterLab extension for diagram cells',
  autoStart: true,
  requires: [E2xGraderCellRegistry.IE2xGraderCellRegistry
  ],
  optional: [ISettingRegistry],
  activate: async (
    app: JupyterFrontEnd,
    settingRegistry: ISettingRegistry | null,
    cellRegistry: E2xGraderCellRegistry.IE2xGraderCellRegistry
  ) => {
    console.log('JupyterLab extension @e2xgrader/diagram-cell is activated!');

    if (settingRegistry) {
      settingRegistry
        .load(plugin.id)
        .then(settings => {
          console.log('@e2xgrader/diagram-cell settings loaded:', settings.composite);
        })
        .catch(reason => {
          console.error('Failed to load settings for @e2xgrader/diagram-cell.', reason);
        });
    }

    // Register the diagram cell plugins
    diagramCellPlugins.forEach(plugin => {
      cellRegistry.registerPlugin(plugin);
    });
  }
};

export default plugin;
