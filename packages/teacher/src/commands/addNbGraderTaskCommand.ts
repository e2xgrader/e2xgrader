import { CommandRegistry } from '@lumino/commands';
import { NbgraderCellType, NbgraderCellTypes } from '@e2xgrader/core';
import { TranslationBundle } from '@jupyterlab/translation';
import { INotebookTracker, Notebook } from '@jupyterlab/notebook';
import { TeacherNotebookActions } from './TeacherNotebookActions';

type jupyterCellTypes = 'code' | 'markdown' | 'raw';
const INVALID_CELL_TYPE_ERROR_MESSAGE: string = 'ERROR: invalid cell type';

export class AddNbGraderTaskCommand implements CommandRegistry.ICommandOptions {
  constructor(
    private _tracker: INotebookTracker,
    private _trans: TranslationBundle
  ) {}

  label = (args: any): string => {
    return this._trans.__('Add new NbGrader Task');
  };

  caption = (args: any): string => {
    if (this.isInvalidArgs(args)) {
      return INVALID_CELL_TYPE_ERROR_MESSAGE;
    }
    return this._trans.__(
      'Creates a new task with %1 in %2.',
      NbgraderCellTypes.cellTypeLabels[
        (args as AddNbGraderTaskCommand.IArgs).nbGraderCellType
      ],
      (args as AddNbGraderTaskCommand.IArgs).cellType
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

    const cellType: jupyterCellTypes =
      (args as AddNbGraderTaskCommand.IArgs).cellType ??
      notebook.notebookConfig.defaultCell;
    const nbGraderCellType:
      | NbgraderCellType.MANUALLY_GRADED_ANSWER
      | NbgraderCellType.AUTOGRADED_ANSWER = (
      args as AddNbGraderTaskCommand.IArgs
    ).nbGraderCellType;

    return TeacherNotebookActions.createNbGraderTask(
      notebook,
      this._trans,
      cellType,
      nbGraderCellType
    );
  };

  private isInvalidArgs(args: any): boolean {
    return (
      ![
        NbgraderCellType.MANUALLY_GRADED_ANSWER,
        NbgraderCellType.AUTOGRADED_ANSWER
      ].includes(args?.nbGraderCellType) ||
      !['code', 'markdown', 'raw'].includes(args?.cellType)
    );
  }
}

export namespace AddNbGraderTaskCommand {
  export const COMMAND_ID = 'teacher:add-nbgrader-task';
  export interface IArgs {
    cellType: jupyterCellTypes;
    nbGraderCellType:
      | NbgraderCellType.MANUALLY_GRADED_ANSWER
      | NbgraderCellType.AUTOGRADED_ANSWER;
  }
}
