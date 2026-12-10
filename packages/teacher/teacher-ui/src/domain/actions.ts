// Texts for the server's action trees (docs/dev/frontend.md §7.3). A text map
// typed against a generated actions type must cover every action, so a new
// action breaks the build until it has a label.

export interface ActionText {
  label: string;
  description: string;
  short?: string;
}

export type ActionTextMap<T> = {
  [K in keyof T]-?: T[K] extends boolean ? ActionText : ActionGroupText<T[K]>;
};

export type ActionGroupText<T> = ActionTextMap<T> & { title: string };
