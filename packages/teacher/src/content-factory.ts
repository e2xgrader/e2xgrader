import { E2XContentFactory, E2xGraderCellRegistry } from '@e2xgrader/core';
import { Cell, ICellHeader } from '@jupyterlab/cells';
import { TeacherCellToolbar } from './cell-toolbar/toolbar';
import { TranslationBundle } from '@jupyterlab/translation';
import { ISettingRegistry } from '@jupyterlab/settingregistry';
import { Signal } from '@lumino/signaling';
import { Notebook, NotebookWindowedLayout } from '@jupyterlab/notebook';
import { AddTaskNotebookFooter } from './AddTaskNotebookFooter';

export class NotebookWithAddTaskFooter extends Notebook {
  constructor(
    options: Notebook.IOptions,
    protected _cellRegistry?: E2xGraderCellRegistry.IE2xGraderCellRegistry
  ) {
    super(options);
  }

  protected override addFooter() {
    const getCellRegistry = () => this._cellRegistry; //this is necessary because addFooter() is called by the superclass before this._cellRegistry is set inside the constructor
    (this.layout as NotebookWindowedLayout).footer = new AddTaskNotebookFooter(
      this,
      getCellRegistry
    );
  }
}

export class E2XContentFactoryTeacher extends E2XContentFactory {
  private readonly _cellMetaDataChange: Signal<E2XContentFactory, string>;
  private readonly _taskPropertiesChange: Signal<E2XContentFactory, string>;
  private readonly _cellRegistry:
    E2xGraderCellRegistry.IE2xGraderCellRegistry | undefined;

  constructor(
    options: Cell.ContentFactory.IOptions,
    settings: ISettingRegistry.ISettings | undefined,
    cellRegistry: E2xGraderCellRegistry.IE2xGraderCellRegistry | undefined,
    private trans: TranslationBundle
  ) {
    super(options, settings, cellRegistry);
    this._cellRegistry = cellRegistry;
    this._cellMetaDataChange = new Signal<E2XContentFactory, string>(this);
    this._taskPropertiesChange = new Signal<E2XContentFactory, string>(this);
  }

  createCellHeader(): ICellHeader {
    return TeacherCellToolbar.createTeacherCellToolbar(
      this.cellRegistry,
      this.trans,
      this._cellMetaDataChange,
      this._taskPropertiesChange
    );
  }

  createNotebook(options: Notebook.IOptions): Notebook {
    return new NotebookWithAddTaskFooter(options, this._cellRegistry);
  }
}
