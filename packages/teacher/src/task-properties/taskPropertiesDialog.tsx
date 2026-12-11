import { Dialog } from '@jupyterlab/apputils';
import { TranslationBundle } from '@jupyterlab/translation';
import { ReactWidget } from '@jupyterlab/ui-components';
import * as React from 'react';
import TaskNameInput, {
  TASK_NAME_MAX_LENGTH,
  TASK_NAME_MIN_LENGTH
} from './control-widgets/TaskNameInput';
import PointsInput from './control-widgets/PointsInput';
import { FormDialog, showFormDialog } from '../FormDialog';
import TaskLinkSelector from './control-widgets/TaskLinkSelector';
import { E2xGraderMetadata } from '@e2xgrader/core';
import { findAllTasks } from '../cell-toolbar/util';
import { Notebook } from '@jupyterlab/notebook';
import TaskColorInput from './control-widgets/TaskColorInput';
import { TaskColorService } from '../TaskColorService';

export const TASK_PROPERTIES_DIALOG_CLASS = 'e2x-task-properties-dialog';
export const INPUT_VALIDATION_ERROR_SPAN_CLASS = 'e2x-input-validation-error';
export const COLOR_INPUT_CLASS = 'e2x-task-properties-color-input';

export async function showTaskPropertiesDialog(
  notebook: Notebook,
  trans: TranslationBundle,
  existingTask?: E2xGraderMetadata.IE2xGraderTaskMetadata,
  includePoints: boolean = false
): Promise<
  Dialog.IResult<{
    task: E2xGraderMetadata.IE2xGraderTaskMetadata;
    points?: number;
  }>
> {
  const body = new TaskPropertiesDialogBody(
    notebook,
    trans,
    existingTask,
    includePoints
  );
  return showFormDialog({
    title: trans.__('Task Properties'),
    body: body,
    buttons: [
      Dialog.cancelButton({
        label: trans.__('Cancel')
      }),
      !existingTask
        ? FormDialog.createButton({
            label: trans.__('Add Task'),
            canActivate: () => body.isValid()
          })
        : FormDialog.okButton({
            label: trans.__('Save'),
            canActivate: () => body.isValid()
          })
    ]
  });
}

class TaskPropertiesDialogBody extends ReactWidget {
  private readonly _task: E2xGraderMetadata.IE2xGraderTaskMetadata;
  private _points?: number;
  private _taskNameErrorMessage: string | undefined;
  private _pointsErrorMessage: string | undefined;
  private _colorErrorMessage: string | undefined;
  private _parentTaskErrorMessage: string | undefined;
  private _isTaskNameTouched: boolean = false;
  private _isPointsTouched: boolean = false;
  private _isColorTouched: boolean = false;
  private _isParentTaskTouched: boolean = false;

  constructor(
    private _notebook: Notebook,
    private _trans: TranslationBundle,
    task?: E2xGraderMetadata.IE2xGraderTaskMetadata,
    private _includePoints: boolean = false
  ) {
    super();
    this._task = task ?? E2xGraderMetadata.getNewTaskMetadata();
  }

  handleTaskNameErrors(errors: string[]): void {
    if (errors.includes('duplicate')) {
      this._taskNameErrorMessage = this._trans.__(
        'This task name is already in use. Please choose a unique task name.'
      );
    } else if (errors.includes('minLength')) {
      this._taskNameErrorMessage = this._trans._n(
        `The task name must be at least ${TASK_NAME_MIN_LENGTH} character long!`,
        `The task name must be at least ${TASK_NAME_MIN_LENGTH} characters long!`,
        TASK_NAME_MIN_LENGTH
      );
    } else if (errors.includes('maxLength')) {
      this._taskNameErrorMessage = this._trans.__(
        `The task name must not be more than ${TASK_NAME_MAX_LENGTH} characters long!`
      );
    } else {
      this._taskNameErrorMessage = undefined;
    }
    this.update();
  }

  handleTaskNameTouched(): void {
    this._isTaskNameTouched = true;
  }

  handlePointsErrors(errors: string[]): void {
    if (errors.includes('finiteNumber')) {
      this._pointsErrorMessage = this._trans.__(
        'Points must be a finite number'
      );
    } else if (errors.includes('min')) {
      this._pointsErrorMessage = this._trans.__('Points must be at least 0');
    } else {
      this._pointsErrorMessage = undefined;
    }
    this.update();
  }

  handlePointsTouched(): void {
    this._isPointsTouched = true;
  }

  handleColorErrors(errors: string[]): void {
    if (errors.includes('required')) {
      this._colorErrorMessage = this._trans.__('A task color must be set!');
    } else if (errors.includes('format')) {
      this._colorErrorMessage = this._trans.__(
        'The color must pe provided in a 6-digit hexadecimal format with leading hash.'
      );
    } else {
      this._colorErrorMessage = undefined;
    }
    this.update();
  }

  handleColorTouched(): void {
    this._isColorTouched = true;
  }

  handleParentTaskTouched(): void {
    this._isParentTaskTouched = true;
  }

  isValid(): boolean {
    this.handlePointsTouched();
    this.handleTaskNameTouched();
    this.handleColorTouched();
    this.handleParentTaskTouched();
    this.update();
    return (
      !this._taskNameErrorMessage &&
      !this._pointsErrorMessage &&
      !this._colorErrorMessage &&
      !this._parentTaskErrorMessage
    );
  }

  private setParentTask(
    parentTask?: E2xGraderMetadata.IE2xGraderTaskMetadata
  ): void {
    this.handleParentTaskTouched();

    const setParent = (taskId: string | undefined) => {
      this._task.parent_id = taskId;
      this._parentTaskErrorMessage = '';
      this.update();
    };

    if (!parentTask) {
      setParent(undefined);
      return;
    }
    let cTask: E2xGraderMetadata.IE2xGraderTaskMetadata | undefined =
      parentTask;
    const tasks: E2xGraderMetadata.IE2xGraderTaskMetadata[] = findAllTasks(
      this._notebook
    );
    while (cTask?.parent_id) {
      cTask = tasks.find(task => task.id === cTask!.parent_id);
      if (cTask!.id === this._task.id) {
        this._parentTaskErrorMessage = this._trans.__(
          'This parent task cannot be selected because it creates a cyclic redundancy!'
        );
        this.update();
        return;
      }
    }
    setParent(parentTask.id);
  }

  protected render(): React.JSX.Element {
    const taskNameInputLabel: string = this._trans.__('Task Name');
    const pointsInputLabel: string = this._trans.__('Points');
    const taskColorInputLabel: string = this._trans.__('Task Color');
    const parentTaskInputLabel: string = this._trans.__('Parent Task');

    const otherTasks: E2xGraderMetadata.IE2xGraderTaskMetadata[] = findAllTasks(
      this._notebook
    ).filter(task => task.id !== this._task.id);
    const initialParentTask:
      E2xGraderMetadata.IE2xGraderTaskMetadata | undefined = otherTasks.find(
      task => task.id === this._task.parent_id
    );
    const otherTaskNames: string[] = otherTasks.map(task => task.name);
    const initialPoints: number = this._points ?? 0;
    this._points = initialPoints;
    if (!this._task.color || this._task.color === '') {
      this._task.color = TaskColorService.getInstance().getNextColor();
    }

    return (
      <div className={TASK_PROPERTIES_DIALOG_CLASS + ' e2x-controls'}>
        <div className={'form-group'}>
          <label>{parentTaskInputLabel}</label>
          <TaskLinkSelector
            initiallyLinkedTask={initialParentTask}
            onChange={e => this.setParentTask(e)}
            tasks={otherTasks}
          />
          <span className={INPUT_VALIDATION_ERROR_SPAN_CLASS}>
            {this._isParentTaskTouched ? this._parentTaskErrorMessage : ''}
          </span>
        </div>
        <div className={'form-group'}>
          <label>{taskNameInputLabel} *</label>
          <TaskNameInput
            initialName={this._task.name}
            onChange={e => {
              this._task.name = e;
            }}
            otherTaskNames={otherTaskNames}
            onError={e => this.handleTaskNameErrors(e)}
            onTouched={() => this.handleTaskNameTouched()}
          />
          <span className={INPUT_VALIDATION_ERROR_SPAN_CLASS}>
            {this._isTaskNameTouched ? this._taskNameErrorMessage : ''}
          </span>
        </div>
        {this._includePoints ? (
          <div className={'form-group'}>
            <label>{pointsInputLabel} *</label>
            <PointsInput
              initialPoints={initialPoints}
              onChange={e => {
                this._points = e;
              }}
              onError={e => this.handlePointsErrors(e)}
              onTouched={() => this.handlePointsTouched()}
            />
            <span className={INPUT_VALIDATION_ERROR_SPAN_CLASS}>
              {this._isPointsTouched ? this._pointsErrorMessage : ''}
            </span>
          </div>
        ) : null}
        <div className={'form-group'}>
          <label>{taskColorInputLabel} *</label>
          <TaskColorInput
            initialColor={this._task.color}
            className={COLOR_INPUT_CLASS}
            onChange={e => {
              this._task.color = e;
              this._task.is_light_color = TaskColorService.isLightContrast(e);
            }}
            onError={e => this.handleColorErrors(e)}
            onTouched={() => this.handleColorTouched()}
          />
          <span className={INPUT_VALIDATION_ERROR_SPAN_CLASS}>
            {this._isColorTouched ? this._colorErrorMessage : ''}
          </span>
        </div>
      </div>
    );
  }

  getValue(): {
    task: E2xGraderMetadata.IE2xGraderTaskMetadata;
    points?: number;
  } {
    return {
      task: this._task,
      ...(this._includePoints ? { points: this._points } : {})
    };
  }
}
