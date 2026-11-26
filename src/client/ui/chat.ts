/**
 * Chat UI overlay — DOM-based chat window for the game.
 * Displays messages from the server and allows the player to type messages.
 */

import type { ChatChannel } from '@shared/types/network.js';

export interface ChatMessage {
  channel: ChatChannel;
  sender: string;
  message: string;
  timestamp: number;
}

const CHANNEL_COLORS: Record<ChatChannel, string> = {
  global: '#cccccc',
  local: '#aaaaaa',
  guild: '#66cc66',
  alliance: '#6699ff',
  trade: '#ffcc44',
  whisper: '#cc66cc',
};

const CHANNEL_PREFIX: Record<ChatChannel, string> = {
  global: '[Global]',
  local: '[Local]',
  guild: '[Guild]',
  alliance: '[Alliance]',
  trade: '[Trade]',
  whisper: '[Whisper]',
};

export class ChatUI {
  private container: HTMLDivElement;
  private messageList: HTMLDivElement;
  private inputRow: HTMLDivElement;
  private input: HTMLInputElement;
  private activeChannel: ChatChannel = 'global';
  private onSend: ((channel: ChatChannel, message: string) => void) | null = null;

  constructor() {
    this.container = document.createElement('div');
    this.container.id = 'chat-container';
    this.container.style.cssText = `
      position: fixed; bottom: 8px; left: 8px; z-index: 50;
      width: 420px; max-height: 220px;
      font-family: "Courier New", Consolas, monospace;
      font-size: 13px;
      pointer-events: none;
    `;

    this.messageList = document.createElement('div');
    this.messageList.id = 'chat-messages';
    this.messageList.style.cssText = `
      max-height: 170px; overflow-y: auto;
      padding: 4px 8px;
      background: rgba(10, 10, 10, 0.7);
      border: 1px solid #333;
      border-bottom: none;
      pointer-events: auto;
      scrollbar-width: thin;
      scrollbar-color: #333 transparent;
    `;

    this.inputRow = document.createElement('div');
    this.inputRow.style.cssText = `
      display: flex; align-items: center;
      background: rgba(10, 10, 10, 0.85);
      border: 1px solid #333;
      pointer-events: auto;
    `;

    const channelLabel = document.createElement('span');
    channelLabel.id = 'chat-channel-label';
    channelLabel.style.cssText = `
      padding: 4px 8px;
      color: ${CHANNEL_COLORS[this.activeChannel]};
      font-size: 12px;
      white-space: nowrap;
      cursor: pointer;
    `;
    channelLabel.textContent = CHANNEL_PREFIX[this.activeChannel];
    channelLabel.title = 'Click to switch channel';
    channelLabel.addEventListener('click', () => this.cycleChannel());

    this.input = document.createElement('input');
    this.input.type = 'text';
    this.input.maxLength = 200;
    this.input.placeholder = 'Press Enter to chat...';
    this.input.style.cssText = `
      flex: 1; background: transparent; border: none; outline: none;
      color: #e0e0e0; font-family: inherit; font-size: 13px;
      padding: 6px 8px;
    `;

    this.input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        this.sendMessage();
      } else if (e.key === 'Escape') {
        this.input.blur();
      }
    });

    this.inputRow.appendChild(channelLabel);
    this.inputRow.appendChild(this.input);
    this.container.appendChild(this.messageList);
    this.container.appendChild(this.inputRow);
  }

  mount(): void {
    document.body.appendChild(this.container);
  }

  unmount(): void {
    this.container.remove();
  }

  focus(): void {
    this.input.focus();
  }

  blur(): void {
    this.input.blur();
  }

  get isFocused(): boolean {
    return document.activeElement === this.input;
  }

  setSendHandler(handler: (channel: ChatChannel, message: string) => void): void {
    this.onSend = handler;
  }

  addMessage(msg: ChatMessage): void {
    const line = document.createElement('div');
    line.style.cssText = `
      padding: 1px 0; word-wrap: break-word; line-height: 1.4;
    `;

    const prefix = document.createElement('span');
    prefix.style.color = CHANNEL_COLORS[msg.channel];
    prefix.textContent = `${CHANNEL_PREFIX[msg.channel]} `;

    const sender = document.createElement('span');
    sender.style.color = '#ffffff';
    sender.textContent = `${msg.sender}: `;

    const text = document.createElement('span');
    text.style.color = '#c0c0c0';
    text.textContent = msg.message;

    line.appendChild(prefix);
    line.appendChild(sender);
    line.appendChild(text);
    this.messageList.appendChild(line);

    // Auto-scroll to bottom
    this.messageList.scrollTop = this.messageList.scrollHeight;

    // Limit displayed messages
    while (this.messageList.children.length > 100) {
      this.messageList.removeChild(this.messageList.firstChild!);
    }
  }

  addSystemMessage(text: string, color: string = '#4a7c4f'): void {
    const line = document.createElement('div');
    line.style.cssText = `padding: 1px 0; line-height: 1.4; color: ${color};`;
    line.textContent = `* ${text}`;
    this.messageList.appendChild(line);
    this.messageList.scrollTop = this.messageList.scrollHeight;
  }

  private sendMessage(): void {
    const text = this.input.value.trim();
    if (!text) return;
    this.onSend?.(this.activeChannel, text);
    this.input.value = '';
  }

  private cycleChannel(): void {
    const channels: ChatChannel[] = ['global', 'local', 'trade'];
    const idx = channels.indexOf(this.activeChannel);
    this.activeChannel = channels[(idx + 1) % channels.length];

    const label = this.inputRow.querySelector('#chat-channel-label') as HTMLSpanElement;
    if (label) {
      label.textContent = CHANNEL_PREFIX[this.activeChannel];
      label.style.color = CHANNEL_COLORS[this.activeChannel];
    }
  }
}
