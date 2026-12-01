import { CommandRegistry } from '@lumino/commands';
import { TranslationBundle } from '@jupyterlab/translation';
import { JupyterFrontEnd } from '@jupyterlab/application';
import { INotebookTracker, Notebook } from '@jupyterlab/notebook';
import { E2xGraderMetadata, GradingCellModel } from '@e2xgrader/core';
import { Dialog, showDialog } from '@jupyterlab/apputils';
import {
  findTaskCells,
  findAllTasks,
  findTaskGradingCells
} from '../cell-toolbar/util';

export const JUPYTERLAB_DELETE_CELL_COMMAND_ID: string = 'notebook:delete-cell';

export class DeleteCellCommand implements CommandRegistry.ICommandOptions {
  constructor(
    private _app: JupyterFrontEnd,
    private _tracker: INotebookTracker,
    private _trans: TranslationBundle
  ) {}

  label = (args: any): string => {
    return this._trans._n(
      'Delete Cell',
      'Delete Cells',
      this._tracker.currentWidget?.content.selectedCells.length ?? 1
    );
  };

  caption = (args: any): string => {
    return this._trans._n(
      'Delete this cell',
      'Delete these %1 cells',
      this._tracker.currentWidget?.content.selectedCells.length ?? 1
    );
  };

  isEnabled = (args: any): boolean => {
    const current = this._tracker.currentWidget;
    if (!current) {
      return false;
    }
    // The 'deletable' metadata is optional, null and undefined values should be made truthy
    const deletable =
      (current.content.activeCell?.model.getMetadata(
        'deletable'
      ) as unknown as boolean) !== false;
    return deletable;
  };

  execute = async (args: any): Promise<any> => {
    const notebook: Notebook | undefined = this._tracker.currentWidget?.content;
    const selectedCells: GradingCellModel[] | undefined =
      notebook?.selectedCells.map(
        cell => new GradingCellModel(cell.model.sharedModel)
      );
    if (!notebook || !selectedCells) {
      throw new Error('Unable to delete cells! No cells selected.');
    }

    const performDeletion = async () => {
      return this._app.commands.execute(
        JUPYTERLAB_DELETE_CELL_COMMAND_ID,
        args
      );
    };

    const resetParents = (
      tasks: E2xGraderMetadata.IE2xGraderTaskMetadata[]
    ) => {
      tasks.forEach(childTask => {
        childTask.parent_id = undefined;
        findTaskGradingCells(notebook, childTask.id).forEach(
          gCell => (gCell.task = childTask)
        );
      });
    };

    const findChildTasks = (
      tasks: E2xGraderMetadata.IE2xGraderTaskMetadata[],
      parentTaskIds: string[]
    ) => {
      return tasks.filter(
        task => task.parent_id && parentTaskIds.includes(task.parent_id)
      );
    };

    if (selectedCells.some(cell => cell.task !== undefined)) {
      const deleteSelectedButton = Dialog.okButton({
        label: this._trans.__(
          'Delete only the selected cell',
          'Delete only the selected cells',
          selectedCells
        )
      });

      const deleteWholeTaskButton = Dialog.warnButton({
        label: this._trans.__('Delete the whole task')
      });

      const deleteWholeTaskIncludingChildrenButton = Dialog.warnButton({
        label: this._trans.__('Delete the whole task and its children')
      });

      const allTasks: E2xGraderMetadata.IE2xGraderTaskMetadata[] =
        findAllTasks(notebook);
      const selectedTaskIds: Set<string> = new Set<string>(
        selectedCells.filter(cell => !!cell.task).map(cell => cell.task!.id)
      );
      const children: E2xGraderMetadata.IE2xGraderTaskMetadata[] =
        findChildTasks(allTasks, [...selectedTaskIds]);

      return showDialog({
        title: this._trans.__('Deleting Task Cells'),
        body:
          children.length > 0
            ? this._trans.__(
                'The selected cell is part of a task, that consists of multiple cells and has child-tasks. Do you want to delete to the whole task and its child-tasks?',
                'At least one of the selected cells is part of a task, that consists of multiple cells and has child-tasks. Do you want to delete all cells of the task(s) and their child-tasks?',
                selectedCells.length
              )
            : this._trans.__(
                'The selected cell is part of a task, that consists of multiple cells. Do you want to delete to the whole task?',
                'At least one of the selected cells is part of a task, that consists of multiple cells. Do you want to delete all cells of the task(s)?',
                selectedCells.length
              ),
        buttons: [
          Dialog.cancelButton({
            label: this._trans.__('Cancel')
          }),
          deleteSelectedButton,
          deleteWholeTaskButton,
          ...(children.length > 0
            ? [deleteWholeTaskIncludingChildrenButton]
            : [])
        ],
        defaultButton: 0
      }).then(async result => {
        if (
          result.button === deleteWholeTaskButton ||
          result.button === deleteWholeTaskIncludingChildrenButton
        ) {
          if (result.button === deleteWholeTaskIncludingChildrenButton) {
            const newTaskIds: string[] = [...selectedTaskIds];
            while (newTaskIds.length > 0) {
              const currentTaskId = newTaskIds.shift();
              allTasks
                .filter(task => task.parent_id === currentTaskId)
                .forEach(task => {
                  if (selectedTaskIds.has(task.id)) {
                    return;
                  }
                  selectedTaskIds.add(task.id);
                  newTaskIds.push(task.id);
                });
            }
          } else if (children.length > 0) {
            // if the tasks have children, that should not be deleted, their parent_id need to be reset
            resetParents(children);
          }

          selectedTaskIds.forEach(taskId => {
            findTaskCells(notebook, taskId).forEach(cell =>
              notebook.select(cell)
            ); // find all cells that belong to this task and select them
          });

          return performDeletion();
        } else if (result.button === deleteSelectedButton) {
          //even if only the selected cells shall be deleted, it must be ensured that the parent-ids of the child tasks are removed, if the deletion includes a whole task
          const purgedTaskIds: string[] = [...selectedTaskIds].filter(
            // filter the selected tasks for tasks that will be deleted entirely
            taskId =>
              findTaskCells(notebook, taskId) // find all cells that belong to a task
                .every(
                  taskCell =>
                    selectedCells.find(
                      selectedCell =>
                        selectedCell.id === taskCell.model.sharedModel.id
                    ) !== undefined
                ) // include it, if all of its cells are selected
          );
          const children: E2xGraderMetadata.IE2xGraderTaskMetadata[] =
            findChildTasks(allTasks, purgedTaskIds);
          if (children.length > 0) {
            // if the tasks have children, that should not be deleted, their parent_id need to be reset
            resetParents(children);
          }

          return performDeletion();
        }
      });
    } else {
      return performDeletion();
    }
  };
}

export namespace DeleteCellCommand {
  export const COMMAND_ID: string = 'teacher:delete-cell';
}
