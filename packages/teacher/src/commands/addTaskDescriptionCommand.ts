import { CommandRegistry } from '@lumino/commands';
import { INotebookTracker, Notebook } from '@jupyterlab/notebook';
import { TranslationBundle } from '@jupyterlab/translation';
import { GradingCellModel, E2xGraderMetadata } from '@e2xgrader/core';
import { getCurrentGradingCell } from '../util/AuthoringCommands';
import { TeacherNotebookActions } from './TeacherNotebookActions';

export class AddTaskDescriptionCommand
  implements CommandRegistry.ICommandOptions
{
  constructor(
    private _tracker: INotebookTracker,
    private _trans: TranslationBundle
  ) {}

  label = (args: any): string => {
    return this._trans.__('Add Task Description Cell');
  };

  caption = (args: any): string => {
    return this._trans.__('Add a task description that is linked to this task');
  };

  isEnabled = (args: any): boolean => {
    return getCurrentGradingCell(this._tracker)?.task !== undefined; //only available if the current cell belongs to a task
  };

  isVisible = (args: any): boolean => this.isEnabled(args);

  execute = (args: any): void => {
    const currentGradingCell: GradingCellModel | undefined =
      getCurrentGradingCell(this._tracker);
    const notebook: Notebook | undefined = this._tracker.currentWidget?.content;
    const taskMetadata: E2xGraderMetadata.IE2xGraderTaskMetadata | undefined =
      currentGradingCell?.task;

    if (!currentGradingCell || !notebook || !taskMetadata) {
      return;
    }

    TeacherNotebookActions.addTaskDescription(
      notebook,
      this._trans,
      taskMetadata
    );
  };
}

export namespace AddTaskDescriptionCommand {
  export const COMMAND_ID: string = 'teacher:add-task-description';
}
