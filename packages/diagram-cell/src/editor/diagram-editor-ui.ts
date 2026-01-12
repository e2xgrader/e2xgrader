export class DiagramEditorUI {
  private previousCursor: string | null = null;
  private previousOverflow: string | null = null;
  private loadingSpinner: HTMLDivElement | null = null;

  /**
   * Displays a loading spinner overlay on the page.
   */
  showLoadingSpinner(): void {
    const loadingContainer = document.createElement('div');
    loadingContainer.className = 'e2x-spinner-container';

    const spinner = document.createElement('div');
    spinner.classList.add('jp-SpinnerContent', 'e2x-spinner');

    loadingContainer.appendChild(spinner);
    this.loadingSpinner = loadingContainer;
    document.body.appendChild(loadingContainer);
  }

  /**
   * Hides the loading spinner overlay from the page.
   */
  hideLoadingSpinner(): void {
    if (this.loadingSpinner) {
      document.body.removeChild(this.loadingSpinner);
      this.loadingSpinner = null;
    }
  }

  /**
   * Activates the UI by hiding the page overflow.
   */
  activate(): void {
    this.previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }

  /**
   * Deactivates the UI by restoring the previous overflow style.
   */
  deactivate(): void {
    if (this.previousOverflow) {
      document.body.style.overflow = this.previousOverflow;
    }
  }

  /**
   * Sets the waiting state for the iframe.
   * @param frame The iframe element to set the waiting state on.
   * @param element The start element of the diagram image.
   * @param waiting Whether to set the waiting state or not.
   */
  private setWaiting(
    frame: HTMLIFrameElement | null,
    element: HTMLElement,
    waiting: boolean
  ): void {
    if (frame) {
      let elt = element;
      const name = elt.nodeName.toLowerCase();

      if (name === 'svg' || name === 'object') {
        elt = elt.parentNode as HTMLElement;
      }

      if (elt) {
        if (waiting) {
          frame.style.pointerEvents = 'none';
          this.previousCursor = elt.style.cursor;
          elt.style.cursor = 'wait';
        } else {
          elt.style.cursor = this.previousCursor ?? '';
          frame.style.pointerEvents = '';
        }
      }
    }
  }

  /**
   * Starts the waiting state for the iframe.
   * @param frame The iframe element to set the waiting state on.
   * @param element The start element of the diagram image.
   */
  startWaiting(frame: HTMLIFrameElement | null, element: HTMLElement): void {
    this.showLoadingSpinner();
    this.setWaiting(frame, element, true);
  }

  /**
   * Stops the waiting state for the iframe.
   * @param frame The iframe element to set the waiting state on.
   * @param element The start element of the diagram image.
   */
  stopWaiting(frame: HTMLIFrameElement | null, element: HTMLElement): void {
    this.setWaiting(frame, element, false);
    this.hideLoadingSpinner();
  }
}
