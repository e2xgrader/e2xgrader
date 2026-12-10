import { INotebookTracker } from '@jupyterlab/notebook';
import {
  GradingCellModel,
  NbgraderCellType,
  ToolbarDropdownComponent
} from '@e2xgrader/core';
import { TranslationBundle } from '@jupyterlab/translation';
import { AddNbGraderTaskCommand } from '../commands/addNbGraderTaskCommand';
import { CommandRegistry } from '@lumino/commands';

export type jupyterCellType = 'code' | 'markdown' | 'raw';

export function getCurrentGradingCell(
  tracker: INotebookTracker
): GradingCellModel | undefined {
  const selectedCells = tracker.currentWidget?.content.selectedCells;
  if (!selectedCells || selectedCells.length > 1) {
    return undefined;
  }
  return new GradingCellModel(selectedCells[0].model.sharedModel);
}

export function getDefaultNbGraderTaskCommands(
  commandRegistry: CommandRegistry,
  trans: TranslationBundle
): ToolbarDropdownComponent.IDropdownCommandProps[] {
  return getDefaultNbGraderTasks(trans).map(task => ({
    commands: commandRegistry,
    id: task.id,
    commandId: AddNbGraderTaskCommand.COMMAND_ID,
    args: {
      cellType: task.cellType,
      nbGraderCellType: task.nbGraderCellType
    },
    label: task.label,
    type: 'command'
  }));
}

export function getDefaultNbGraderTasks(trans: TranslationBundle): {
  id: string;
  cellType: jupyterCellType;
  nbGraderCellType: NbgraderCellType;
  label: string;
}[] {
  return [
    {
      id: 'e2xgrader-teacher-add-freetext-task',
      cellType: 'markdown',
      nbGraderCellType: NbgraderCellType.MANUALLY_GRADED_ANSWER,
      label: trans.__('Freetext Task')
    },
    {
      id: 'e2xgrader-teacher-add-manually-graded-code-task',
      cellType: 'code',
      nbGraderCellType: NbgraderCellType.MANUALLY_GRADED_ANSWER,
      label: trans.__('Code Task (Manually Graded)')
    },
    {
      id: 'e2xgrader-teacher-add-automatically-graded-code-task',
      cellType: 'code',
      nbGraderCellType: NbgraderCellType.AUTOGRADED_ANSWER,
      label: trans.__('Code Task (Automatically Graded)')
    }
  ];
}
