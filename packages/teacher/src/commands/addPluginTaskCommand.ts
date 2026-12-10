import { TranslationBundle } from '@jupyterlab/translation';
import { E2xGraderCellRegistry } from '@e2xgrader/core';
import { CommandRegistry } from '@lumino/commands';
import { INotebookTracker, Notebook } from '@jupyterlab/notebook';
import { TeacherNotebookActions } from './TeacherNotebookActions';
const INVALID_CELL_TYPE_ERROR_MESSAGE: string = 'ERROR: invalid cell type';

export class AddPluginTaskCommand implements CommandRegistry.ICommandOptions {
  constructor(
    private _tracker: INotebookTracker,
    private _cellRegistry: E2xGraderCellRegistry.IE2xGraderCellRegistry,
    private _trans: TranslationBundle
  ) {}

  label = (args: any): string => {
    return this._trans.__('Add new Plugin Task');
  };

  caption = (args: any): string => {
    if (this.isInvalidArgs(args)) {
      return INVALID_CELL_TYPE_ERROR_MESSAGE;
    }
    return this._trans.__(
      'Creates a new %1 task',
      this._cellRegistry.getPluginLabel(
        (args as AddPluginTaskCommand.IArgs).cellType
      ) as string
    );
  };

  isEnabled = (args: any): boolean => {
    return (
      !this.isInvalidArgs(args) &&
      this._tracker.currentWidget?.content !== undefined
    );
  };

  isVisible = (args: any): boolean => this.isEnabled(args);

  execute = async (args: any): Promise<void> => {
    const notebook: Notebook | undefined = this._tracker.currentWidget?.content;
    if (!notebook || this.isInvalidArgs(args)) {
      return;
    }

    return TeacherNotebookActions.createPluginTask(
      notebook,
      this._trans,
      this._cellRegistry,
      (args as AddPluginTaskCommand.IArgs).cellType
    );
  };

  private isInvalidArgs(args: any): boolean {
    return !this._cellRegistry.getPluginTypes().includes(args?.cellType);
  }
}

export namespace AddPluginTaskCommand {
  export const COMMAND_ID = 'teacher:add-plugin-task';
  export interface IArgs {
    cellType: string;
  }
}
