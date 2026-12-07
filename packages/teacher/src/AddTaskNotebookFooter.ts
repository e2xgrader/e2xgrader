import { showDialog, Dialog } from '@jupyterlab/apputils';
import { TranslationBundle } from '@jupyterlab/translation';
import { Notebook, NotebookActions } from '@jupyterlab/notebook';
import { Widget } from '@lumino/widgets';
import type { Message } from '@lumino/messaging';
import {
  getDefaultNbGraderTasks,
  jupyterCellType
} from './util/AuthoringCommands';
import { E2xGraderCellRegistry, NbgraderCellType } from '@e2xgrader/core';
import { TeacherNotebookActions } from './commands/TeacherNotebookActions';

const NOTEBOOK_FOOTER_CLASS = 'jp-Notebook-footer';
const ADD_NBGRADER_TASK_OPTION_BUTTON_CLASS =
  'e2x-add-nbgrader-task-option-button';
const ADD_PLUGIN_TASK_OPTION_BUTTON_CLASS = 'e2x-add-plugin-task-option-button';

export class AddTaskNotebookFooter extends Widget {
  private readonly _trans: TranslationBundle;

  constructor(
    protected notebook: Notebook,
    protected _getCellRegistry: () =>
      E2xGraderCellRegistry.IE2xGraderCellRegistry | undefined
  ) {
    super({ node: document.createElement('button') });
    this.addClass(NOTEBOOK_FOOTER_CLASS);
    this.node.setAttribute('tabindex', '-1');
    this._trans = notebook.translator.load('e2xgrader_teacher');
    this.node.innerText = this._trans.__('Click to add a task.');
  }

  /**
   * Handle incoming events.
   */
  handleEvent(event: Event): void {
    switch (event.type) {
      case 'click':
        this.onClick();
        break;
      case 'keydown':
        if ((event as KeyboardEvent).key === 'ArrowUp') {
          this.onArrowUp();
          break;
        }
    }
  }

  /**
   * On single click (mouse event), insert a cell below (at the end of the notebook as default behavior).
   */
  protected onClick(): void {
    const nbGraderTasks: {
      id: string;
      cellType: jupyterCellType;
      nbGraderCellType: NbgraderCellType;
      label: string;
    }[] = getDefaultNbGraderTasks(this._trans);

    const pluginTasks: {
      id: string;
      pluginId: string;
      label: string;
    }[] =
      this._getCellRegistry()
        ?.getPlugins()
        .map(plugin => ({
          id: `e2xgrader-teacher-add-${plugin.cellType}-task`,
          pluginId: plugin.cellType,
          label: this._trans.__('%1 Task', plugin.label)
        })) ?? [];

    if (this.notebook.widgets.length > 0) {
      this.notebook.activeCellIndex = this.notebook.widgets.length - 1;
    }

    showDialog({
      title: this._trans.__('Add Task'),
      body: this._trans.__('Please select a kind of task'),
      hasClose: true,
      buttons: [
        ...nbGraderTasks.map(task =>
          Dialog.okButton({
            label: task.label,
            actions: ['nbGrader', task.id],
            className: ADD_NBGRADER_TASK_OPTION_BUTTON_CLASS
          })
        ),
        ...pluginTasks.map(task =>
          Dialog.okButton({
            label: task.label,
            actions: ['e2xGraderPlugin', task.id],
            className: ADD_PLUGIN_TASK_OPTION_BUTTON_CLASS
          })
        )
      ]
    }).then(async value => {
      if (this.notebook.widgets.length > 0) {
        this.notebook.activeCellIndex = this.notebook.widgets.length - 1; //move the cursor to the last cell to insert this task at the end of the notebook
      }

      if (value.button.actions[0] === 'nbGrader') {
        const task = nbGraderTasks.find(t => t.id === value.button.actions[1]);
        if (task) {
          await TeacherNotebookActions.createNbGraderTask(
            this.notebook,
            this._trans,
            task.cellType,
            task.nbGraderCellType
          );
        }
      } else if (value.button.actions[0] === 'e2xGraderPlugin') {
        const task = pluginTasks.find(t => t.id === value.button.actions[1]);
        if (task) {
          await TeacherNotebookActions.createPluginTask(
            this.notebook,
            this._trans,
            this._getCellRegistry()!,
            task.pluginId
          );
        }
      }

      void NotebookActions.focusActiveCell(this.notebook); // Focus on the created cell.
    });
  }

  /**
   * On arrow up key pressed (keydown keyboard event).
   * @deprecated To be removed in v5, this is a no-op
   */
  protected onArrowUp(): void {
    // The specific behavior has been removed in https://github.com/jupyterlab/jupyterlab/pull/14796
  }

  /*
   * Handle `after-detach` messages for the widget.
   */
  protected onAfterAttach(msg: Message): void {
    super.onAfterAttach(msg);
    this.node.addEventListener('click', this);
    this.node.addEventListener('keydown', this);
  }

  /**
   * Handle `before-detach` messages for the widget.
   */
  protected onBeforeDetach(msg: Message): void {
    this.node.removeEventListener('click', this);
    this.node.removeEventListener('keydown', this);
    super.onBeforeDetach(msg);
  }
}
