import {
  CellPresets,
  E2xGraderCellRegistry,
  E2xGraderMetadata,
  IE2xCellMetadata,
  NbGraderAutograding,
  NbgraderCellType
} from '@e2xgrader/core';
import { Notebook } from '@jupyterlab/notebook';
import { showTaskPropertiesDialog } from '../task-properties/taskPropertiesDialog';
import { Dialog } from '@jupyterlab/apputils';
import { TranslationBundle } from '@jupyterlab/translation';
import { ICellMetadata } from '@jupyterlab/nbformat';
import { jupyterCellType } from '../util/AuthoringCommands';

export namespace TeacherNotebookActions {
  export async function createNbGraderTask(
    notebook: Notebook,
    trans: TranslationBundle,
    cellType: jupyterCellType = notebook.notebookConfig
      .defaultCell as jupyterCellType,
    nbGraderCellType: NbgraderCellType,
    taskMetadata?: E2xGraderMetadata.IE2xGraderTaskMetadata,
    points: number = 0
  ): Promise<void> {
    if (!taskMetadata) {
      return showTaskPropertiesDialog(notebook, trans, undefined, true).then(
        (
          result: Dialog.IResult<{
            task: E2xGraderMetadata.IE2xGraderTaskMetadata;
            points?: number;
          }>
        ) => {
          if (result.button.accept) {
            return addNbGraderTask(
              notebook,
              trans,
              cellType,
              nbGraderCellType,
              result.value!.task,
              result.value!.points ?? 0
            );
          }
        }
      );
    } else {
      return addNbGraderTask(
        notebook,
        trans,
        cellType,
        nbGraderCellType,
        taskMetadata,
        points
      );
    }
  }

  export function addNbGraderTask(
    notebook: Notebook,
    trans: TranslationBundle,
    cellType: jupyterCellType,
    nbGraderCellType: NbgraderCellType,
    taskMetadata: E2xGraderMetadata.IE2xGraderTaskMetadata,
    points: number
  ): void {
    const newCellIndex: number = notebook.activeCellIndex + 1;
    const task: E2xGraderMetadata.IE2xGraderTaskMetadata =
      E2xGraderMetadata.getNewTaskMetadata(taskMetadata);

    let source: string;
    switch (cellType) {
      case 'markdown':
        source = trans.__(
          '## Answer\n' + '\n' + 'Please write your markdown answer here.'
        );
        break;
      case 'code':
        source =
          NbGraderAutograding.SOLUTION_START_DELIMITER +
          '\n' +
          trans.__(
            '# Answer\n' +
              '\n' +
              '# Please write your code answer here.\n' +
              '\n'
          ) +
          NbGraderAutograding.SOLUTION_END_DELIMITER;
        break;
      case 'raw':
        source = trans.__(
          'Answer\n' + '\n' + 'Write your answer here.\n' + '\n'
        );
        break;
    }
    notebook.model?.sharedModel.insertCell(newCellIndex, {
      cell_type: cellType,
      metadata: CellPresets.getCleanMetadata(nbGraderCellType, {
        task: task,
        points
      }) as ICellMetadata & IE2xCellMetadata,
      source: source
    });
    notebook.activeCellIndex = newCellIndex;
    if (nbGraderCellType === NbgraderCellType.AUTOGRADED_ANSWER) {
      addAutograderTest(notebook, trans, task, points);
    }
    notebook.activeCellIndex = newCellIndex;
    addTaskDescription(notebook, trans, task);
    notebook.activeCellIndex = newCellIndex;
  }

  export async function createPluginTask(
    notebook: Notebook,
    trans: TranslationBundle,
    cellRegistry: E2xGraderCellRegistry.IE2xGraderCellRegistry,
    pluginId: string,
    taskMetadata?: E2xGraderMetadata.IE2xGraderTaskMetadata,
    points: number = 0
  ): Promise<void> {
    if (!taskMetadata) {
      return showTaskPropertiesDialog(notebook, trans, undefined, true).then(
        (
          result: Dialog.IResult<{
            task: E2xGraderMetadata.IE2xGraderTaskMetadata;
            points?: number;
          }>
        ) => {
          if (result.button.accept) {
            return addPluginTask(
              notebook,
              cellRegistry,
              pluginId,
              result.value!.task,
              result.value!.points ?? 0
            );
          }
        }
      );
    } else {
      return addPluginTask(
        notebook,
        cellRegistry,
        pluginId,
        taskMetadata,
        points
      );
    }
  }

  export function addPluginTask(
    notebook: Notebook,
    cellRegistry: E2xGraderCellRegistry.IE2xGraderCellRegistry,
    pluginId: string,
    taskMetadata: E2xGraderMetadata.IE2xGraderTaskMetadata,
    points: number
  ): void {
    const plugin: E2xGraderCellRegistry.IE2xGraderCellPlugin | undefined =
      cellRegistry.getPlugin(pluginId);
    if (!plugin) {
      console.warn(
        `Unable to add plugin task. The cell plugin ${pluginId} could not be found!`
      );
      return;
    }
    const newCellIndex: number = notebook.activeCellIndex + 1;
    notebook.model?.sharedModel.insertCells(
      newCellIndex,
      plugin.getTaskPreset(taskMetadata, points)
    );
    notebook.activeCellIndex = newCellIndex;
  }

  export function addTaskDescription(
    notebook: Notebook,
    trans: TranslationBundle,
    taskMetadata: E2xGraderMetadata.IE2xGraderTaskMetadata
  ): void {
    const newCellIndex: number = notebook.activeCellIndex;
    const task: E2xGraderMetadata.IE2xGraderTaskMetadata =
      E2xGraderMetadata.getNewTaskMetadata(taskMetadata);

    notebook.model?.sharedModel.insertCell(newCellIndex, {
      ...CellPresets.getTaskDescriptionPreset(task),
      source: trans.__(
        '## Question\n' + '\n' + 'Please write your question here.'
      )
    });

    notebook.activeCellIndex = newCellIndex;
  }

  export function addAutograderTest(
    notebook: Notebook,
    trans: TranslationBundle,
    taskMetadata: E2xGraderMetadata.IE2xGraderTaskMetadata,
    points: number
  ): void {
    const newCellIndex: number = notebook.activeCellIndex + 1;
    const task: E2xGraderMetadata.IE2xGraderTaskMetadata =
      E2xGraderMetadata.getNewTaskMetadata(taskMetadata);

    notebook.model?.sharedModel.insertCell(newCellIndex, {
      ...CellPresets.getAutograderTestPreset(task, points),
      source:
        NbGraderAutograding.TEST_START_DELIMITER +
        '\n' +
        trans.__(
          '# Test\n' + '\n' + '# Please write your code test here.\n' + '\n'
        ) +
        NbGraderAutograding.TEST_END_DELIMITER
    });

    notebook.activeCellIndex = newCellIndex;
  }
}
