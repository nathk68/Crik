// Keyboard input handler for player movement and UI actions.
// Tracks key state (pressed/released) and resolves simultaneous keys
// into a single Direction using "last-pressed wins" priority.

import type { Direction } from '@shared/types/network.js';

/** All actions the input handler can report. */
export type InputAction =
  | { type: 'move'; direction: Direction }
  | { type: 'chat' }
  | { type: 'cancel' };

/** Keys that map to directions. */
const DIRECTION_KEYS: Record<string, Direction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
};

export class InputHandler {
  /** Set of currently held key codes */
  private held: Set<string> = new Set();

  /** Ordered stack of direction keys (most recent last) */
  private directionStack: Direction[] = [];

  /** Whether chat mode is requested (consumed on read) */
  private chatRequested: boolean = false;

  /** Whether cancel (Escape) was pressed (consumed on read) */
  private cancelRequested: boolean = false;

  /** Whether input is suppressed (e.g. while typing in chat) */
  private suppressed: boolean = false;

  constructor() {
    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);
    this.onBlur = this.onBlur.bind(this);
  }

  /**
   * Attach event listeners to the window. Call once during initialization.
   */
  attach(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  /**
   * Detach event listeners.
   */
  detach(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }

  /**
   * Suppress movement input (e.g. while chat box is open).
   */
  suppress(): void {
    this.suppressed = true;
    this.directionStack.length = 0;
    this.held.clear();
  }

  /**
   * Resume movement input.
   */
  resume(): void {
    this.suppressed = false;
  }

  /**
   * Returns the current movement direction, or null if no direction key is held.
   * "Last pressed" wins when multiple direction keys are held.
   */
  getDirection(): Direction | null {
    if (this.suppressed || this.directionStack.length === 0) return null;
    return this.directionStack[this.directionStack.length - 1];
  }

  /**
   * Consume and return the chat-open request flag.
   */
  consumeChatRequest(): boolean {
    if (this.chatRequested) {
      this.chatRequested = false;
      return true;
    }
    return false;
  }

  /**
   * Consume and return the cancel/escape request flag.
   */
  consumeCancelRequest(): boolean {
    if (this.cancelRequested) {
      this.cancelRequested = false;
      return true;
    }
    return false;
  }

  /**
   * Check if a specific key code is currently held.
   */
  isKeyHeld(code: string): boolean {
    return this.held.has(code);
  }

  // -- Event handlers --

  private onKeyDown(e: KeyboardEvent): void {
    // Ignore repeats
    if (e.repeat) return;

    const code = e.code;
    this.held.add(code);

    if (this.suppressed) {
      // Only handle Escape while suppressed
      if (code === 'Escape') {
        this.cancelRequested = true;
      }
      return;
    }

    // Direction keys
    const dir = DIRECTION_KEYS[code];
    if (dir !== undefined) {
      e.preventDefault();
      // Remove if already in stack (re-pressing), then push to end
      const idx = this.directionStack.indexOf(dir);
      if (idx !== -1) {
        this.directionStack.splice(idx, 1);
      }
      this.directionStack.push(dir);
      return;
    }

    // Chat toggle
    if (code === 'Enter') {
      e.preventDefault();
      this.chatRequested = true;
      return;
    }

    // Escape
    if (code === 'Escape') {
      e.preventDefault();
      this.cancelRequested = true;
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    const code = e.code;
    this.held.delete(code);

    const dir = DIRECTION_KEYS[code];
    if (dir !== undefined) {
      const idx = this.directionStack.indexOf(dir);
      if (idx !== -1) {
        this.directionStack.splice(idx, 1);
      }
    }
  }

  /**
   * Clear all state when window loses focus to prevent stuck keys.
   */
  private onBlur(): void {
    this.held.clear();
    this.directionStack.length = 0;
  }
}
