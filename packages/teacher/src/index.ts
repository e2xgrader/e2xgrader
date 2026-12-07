import {
  JupyterFrontEnd,
  JupyterFrontEndPlugin
} from '@jupyterlab/application';
import { IEditorServices } from '@jupyterlab/codeeditor';
import { INotebookTracker, NotebookPanel } from '@jupyterlab/notebook';
import { E2XContentFactoryTeacher } from './content-factory';
import {
  E2xGraderCellRegistry,
  PRIMARY_NOTEBOOK_TOOLBAR_FACTORY_ID
} from '@e2xgrader/core';
import { ICommandPalette, IToolbarWidgetRegistry } from '@jupyterlab/apputils';
import { ITranslator, nullTranslator } from '@jupyterlab/translation';
import {
  DeleteCellCommand /*, JUPYTERLAB_DELETE_CELL_COMMAND_ID*/
} from './commands/deleteCellCommand';
import { AddTaskDescriptionCommand } from './commands/addTaskDescriptionCommand';
import { AddAutograderTestCommand } from './commands/addAutograderTestCommand';
import { AddNbGraderTaskCommand } from './commands/addNbGraderTaskCommand';
import { ISettingRegistry } from '@jupyterlab/settingregistry';
import { AddPluginTaskCommand } from './commands/addPluginTaskCommand';
import { AddTaskWidget } from './AddTaskWidget';
//import {CommandPalette} from '@lumino/widgets';
//import {EditableCommandPalette} from "@e2xgrader/core";

/**
 * Initialization data for the @e2xgrader/teacher extension.
 */
const cellFactoryPlugin: JupyterFrontEndPlugin<NotebookPanel.IContentFactory> =
  {
    id: '@e2xgrader/teacher:plugin',
    description: 'A JupyterLab extension for e2xgrader teacher mode',
    autoStart: true,
    requires: [IEditorServices, E2xGraderCellRegistry.IE2xGraderCellRegistry],
    optional: [ISettingRegistry, ITranslator],
    provides: NotebookPanel.IContentFactory,
    activate: async (
      _app: JupyterFrontEnd,
      editorServices: IEditorServices,
      cellRegistry: E2xGraderCellRegistry.IE2xGraderCellRegistry,
      settingRegistry?: ISettingRegistry,
      translator?: ITranslator
    ) => {
      console.log(
        'JupyterLab extension @e2xgrader/teacher:plugin is activated!'
      );

      const trans = (translator ?? nullTranslator).load('e2xgrader_teacher');

      const editorFactory = editorServices.factoryService.newInlineEditor;
      const contentFactory = new E2XContentFactoryTeacher(
        {
          editorFactory
        },
        settingRegistry
          ? await settingRegistry.load('@e2xgrader/core:cell-factory')
          : undefined,
        cellRegistry,
        trans
      );
      return contentFactory;
    }
  };

const toolbarWidgetFactoryPlugin: JupyterFrontEndPlugin<void> = {
  id: '@e2xgrader/teacher:toolbar-widgets',
  description:
    'A JupyterLab extension for toolbar widgets in e2xgrader teacher mode',
  autoStart: true,
  requires: [
    IToolbarWidgetRegistry,
    E2xGraderCellRegistry.IE2xGraderCellRegistry
  ],
  optional: [ITranslator],
  activate: (
    _app: JupyterFrontEnd,
    toolbarWidgetRegistry: IToolbarWidgetRegistry,
    cellRegistry: E2xGraderCellRegistry.IE2xGraderCellRegistry,
    translator?: ITranslator
  ) => {
    console.log(
      'JupyterLab extension @e2xgrader/teacher:toolbar-widgets is activated!'
    );
  }
};

const authoringCommandsPlugin: JupyterFrontEndPlugin<void> = {
  id: '@e2xgrader/teacher:authoring-commands',
  description:
    'A JupyterLab extension for authoring commands in e2xgrader teacher mode',
  autoStart: true,
  requires: [
    INotebookTracker,
    ICommandPalette,
    E2xGraderCellRegistry.IE2xGraderCellRegistry,
    ISettingRegistry,
    IToolbarWidgetRegistry
  ],
  optional: [ITranslator],
  activate: async (
    _app: JupyterFrontEnd,
    tracker: INotebookTracker,
    commandPalette: ICommandPalette,
    cellRegistry: E2xGraderCellRegistry.IE2xGraderCellRegistry,
    settingsRegistry: ISettingRegistry,
    toolbarWidgetRegistry: IToolbarWidgetRegistry,
    translator?: ITranslator
  ) => {
    console.log(
      'JupyterLab extension @e2xgrader/teacher:authoring-commands is activated!'
    );
    const trans = (translator ?? nullTranslator).load('e2xgrader_teacher');
    const settings: ISettingRegistry.ISettings = await settingsRegistry.load(
      '@e2xgrader/teacher:plugin'
    );
    console.log(settings);

    console.log(_app.commands);
    _app.commands.addCommand(
      DeleteCellCommand.COMMAND_ID,
      new DeleteCellCommand(_app, tracker, trans)
    );
    commandPalette.addItem({
      command: DeleteCellCommand.COMMAND_ID,
      category: 'e2xgrader'
    });
    _app.commands.addKeyBinding({
      command: DeleteCellCommand.COMMAND_ID,
      keys: ['D', 'D'],
      selector: '.jp-Notebook.jp-mod-commandMode:not(.jp-mod-readWrite) :focus'
    });

    _app.commands.addCommand(
      AddTaskDescriptionCommand.COMMAND_ID,
      new AddTaskDescriptionCommand(tracker, trans)
    );
    commandPalette.addItem({
      command: AddTaskDescriptionCommand.COMMAND_ID,
      category: 'e2xgrader'
    });

    _app.commands.addCommand(
      AddAutograderTestCommand.COMMAND_ID,
      new AddAutograderTestCommand(tracker, trans)
    );
    commandPalette.addItem({
      command: AddAutograderTestCommand.COMMAND_ID,
      category: 'e2xgrader'
    });

    _app.commands.addCommand(
      AddNbGraderTaskCommand.COMMAND_ID,
      new AddNbGraderTaskCommand(tracker, trans)
    );
    commandPalette.addItem({
      command: AddNbGraderTaskCommand.COMMAND_ID,
      category: 'e2xgrader'
    });

    _app.commands.addCommand(
      AddPluginTaskCommand.COMMAND_ID,
      new AddPluginTaskCommand(tracker, cellRegistry, trans)
    );
    commandPalette.addItem({
      command: AddPluginTaskCommand.COMMAND_ID,
      category: 'e2xgrader'
    });

    toolbarWidgetRegistry.addFactory<NotebookPanel>(
      PRIMARY_NOTEBOOK_TOOLBAR_FACTORY_ID,
      AddTaskWidget.WIDGET_ID,
      () => new AddTaskWidget(trans, _app.commands, cellRegistry)
    );

    //const cPalette: CommandPalette = (commandPalette as EditableCommandPalette).palette;
    //const originalDeleteCommandItem = cPalette.items.find(commandItem => commandItem.command === JUPYTERLAB_DELETE_CELL_COMMAND_ID);
    //if(originalDeleteCommandItem) cPalette.removeItem(originalDeleteCommandItem);
  }
};

export default [
  cellFactoryPlugin,
  toolbarWidgetFactoryPlugin,
  authoringCommandsPlugin
] as JupyterFrontEndPlugin<any>[];

export * from './icons';
