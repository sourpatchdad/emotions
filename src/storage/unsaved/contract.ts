/** The name a check-in that was never saved is kept under. One that was goes by its id. */
export const NEW_CHECK_IN = 'new';

/**
 * Text a person has not saved yet, kept on this device in case the app closes. In a browser each tab
 * keeps its own, so two tabs never write over each other.
 */
export interface Unsaved {
  /** What this tab kept under a name. */
  read(name: string): string | null;
  /** Keeps text for this tab. Empty text forgets it. */
  keep(name: string, text: string): void;
  /**
   * Takes over what a tab that is gone left under a name: this tab's own from before, or else the newest. `wanted` is asked right
   * before, because the person may have started something meanwhile.
   */
  find(name: string, wanted: () => boolean): Promise<string | null>;
  /** Forgets it in every tab, once the check-in it belongs to is deleted. */
  forget(name: string): void;
}
