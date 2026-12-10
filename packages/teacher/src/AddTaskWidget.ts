import { TranslationBundle } from '@jupyterlab/translation';
import {
  E2xGraderCellRegistry,
  ToolbarDropdownComponent
} from '@e2xgrader/core';
import { LabIcon } from '@jupyterlab/ui-components';
import { CommandRegistry } from '@lumino/commands';
import { AddPluginTaskCommand } from './commands/addPluginTaskCommand';
import { getDefaultNbGraderTaskCommands } from './util/AuthoringCommands';

const TOOLBAR_ADD_TASK_CLASS: string =
  'e2x-notebook-toolbar-widget-add-task-class';

export class AddTaskWidget extends ToolbarDropdownComponent {
  private readonly _pr: ToolbarDropdownComponent.IProps;
  private readonly defaultNbGraderTaskCommands: (
    | ToolbarDropdownComponent.IDropdownCommandProps
    | ToolbarDropdownComponent.IDropdownSpacerProps
  )[];

  constructor(
    private _trans: TranslationBundle,
    private _commandRegistry: CommandRegistry,
    private _cellRegistry: E2xGraderCellRegistry.IE2xGraderCellRegistry
  ) {
    super({
      id: AddTaskWidget.WIDGET_ID,
      dropdownItems: [],
      commands: _commandRegistry
    });
    this._pr = {
      id: AddTaskWidget.WIDGET_ID,
      icon: LabIcon.resolve({ icon: 'ui-components:add' }),
      label: this._trans.__('Add Task'),
      dropdownItems: [],
      commands: _commandRegistry
    };
    this.setProps(this._pr);
    this.addClass(TOOLBAR_ADD_TASK_CLASS);

    this.defaultNbGraderTaskCommands = getDefaultNbGraderTaskCommands(
      this._commandRegistry,
      this._trans
    );

    this._cellRegistry.pluginRegistered.connect(() => this.updateCommands());
    this.updateCommands();
  }

  updateCommands(): void {
    this._pr.dropdownItems = [
      ...this.defaultNbGraderTaskCommands,
      ...this._cellRegistry.getPlugins().map(plugin => ({
        commands: this._commandRegistry,
        id: `e2xgrader-teacher-add-${plugin.cellType}-task`,
        commandId: AddPluginTaskCommand.COMMAND_ID,
        args: {
          cellType: plugin.cellType
        },
        label: this._trans.__('%1 Task', plugin.label),
        type: 'command' as const
      }))
    ];
    this.update();
  }
}

export namespace AddTaskWidget {
  export const WIDGET_ID: string = 'add-task';
}
