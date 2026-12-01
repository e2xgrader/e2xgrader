import { ISettingRegistry } from '@jupyterlab/settingregistry';
import { DiagramAttachmentModel } from '../attachment-model';
import { DiagramEditor } from './diagram-editor';

export class DiagramEditorFactory {
  private readonly settings: ISettingRegistry.ISettings;

  constructor(settings: ISettingRegistry.ISettings) {
    this.settings = settings;
  }

  createEditor(
    attachmentModel: DiagramAttachmentModel,
    element: HTMLElement
  ): DiagramEditor {
    return new DiagramEditor(attachmentModel, element, {
      drawDomain: this.settings.get('drawDomain').composite as string,
      drawOrigin: this.settings.get('drawOrigin').composite as string,
      libs: this.settings.get('libs').composite as string[]
    });
  }
}
