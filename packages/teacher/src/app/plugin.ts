import {
  JupyterFrontEnd,
  JupyterFrontEndPlugin
} from '@jupyterlab/application';
import { ICommandPalette, MainAreaWidget } from '@jupyterlab/apputils';
import { PageConfig, URLExt } from '@jupyterlab/coreutils';
import { ILauncher } from '@jupyterlab/launcher';
import { ITranslator, nullTranslator } from '@jupyterlab/translation';
import { IFrame, launchIcon, listIcon } from '@jupyterlab/ui-components';

/** Command IDs. The e2xgrader main menu in schema/app.json refers to them. */
export const OPEN_APP_COMMAND = 'e2xgrader:open-app';
export const OPEN_APP_IN_BROWSER_TAB_COMMAND =
  'e2xgrader:open-app-in-browser-tab';

const CATEGORY = 'e2xgrader';

/**
 * The teacher app, served by the e2xgrader service: proxy name plus feature
 * name (docs/design/teacher-m2-app-scaffold.md §2).
 */
function appUrl(): string {
  return URLExt.join(PageConfig.getBaseUrl(), 'e2xgrader/teacher/');
}

function createAppWidget(label: string): MainAreaWidget<IFrame> {
  const content = new IFrame({
    sandbox: [
      'allow-scripts',
      'allow-same-origin', // Jupyter's login cookie and XSRF token
      'allow-forms',
      'allow-downloads',
      'allow-popups',
      'popups-to-escape-sandbox', // tabs the app opens are not sandboxed
      'allow-top-navigation-by-user-activation' // "Log in again" reloads JupyterLab
    ]
  });
  content.url = appUrl();

  const widget = new MainAreaWidget({ content });
  widget.id = 'e2xgrader-teacher-app';
  widget.title.label = label;
  widget.title.closable = true;
  return widget;
}

/**
 * Opens the teacher app in a JupyterLab tab (one at most) or a browser tab,
 * from the launcher, the e2xgrader main menu and the command palette.
 */
export const appPlugin: JupyterFrontEndPlugin<void> = {
  id: '@e2xgrader/teacher:app',
  description: 'Opens the e2xgrader teacher app.',
  autoStart: true,
  optional: [ILauncher, ICommandPalette, ITranslator],
  activate: (
    app: JupyterFrontEnd,
    launcher: ILauncher | null,
    palette: ICommandPalette | null,
    translator: ITranslator | null
  ) => {
    const trans = (translator ?? nullTranslator).load('e2xgrader_teacher');
    let widget: MainAreaWidget<IFrame> | null = null;

    app.commands.addCommand(OPEN_APP_COMMAND, {
      label: args =>
        args.isLauncher ? trans.__('e2xgrader') : trans.__('Open e2xgrader'),
      icon: listIcon,
      execute: () => {
        if (!widget || widget.isDisposed) {
          widget = createAppWidget(trans.__('e2xgrader'));
          app.shell.add(widget, 'main');
        }
        app.shell.activateById(widget.id);
      }
    });

    app.commands.addCommand(OPEN_APP_IN_BROWSER_TAB_COMMAND, {
      label: trans.__('Open e2xgrader in a new browser tab'),
      icon: launchIcon,
      execute: () => {
        window.open(appUrl(), '_blank', 'noopener');
      }
    });

    launcher?.add({ command: OPEN_APP_COMMAND, category: CATEGORY });
    for (const command of [OPEN_APP_COMMAND, OPEN_APP_IN_BROWSER_TAB_COMMAND]) {
      palette?.addItem({ command, category: CATEGORY });
    }
  }
};
