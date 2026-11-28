export interface InputState {
  accelerate: boolean;
  brake: boolean;
  steer: number; // -1 (left) to +1 (right)
  drift: boolean;
  nitro: boolean;
  touchActive: boolean;
}

export interface EdgeActions {
  toggleCamera: boolean;
  resetCar: boolean;
  togglePause: boolean;
  usePowerUp: boolean;
}

export class InputManager {
  private readonly heldKeys = new Set<string>();
  private cameraRequested = false;
  private resetRequested = false;
  private pauseRequested = false;
  private powerUpRequested = false;

  // Touch state (driven by React touch buttons)
  private touchSteerLeft = false;
  private touchSteerRight = false;
  private touchBrake = false;
  private touchDrift = false;
  private touchNitro = false;
  private touchEnabled = false;

  private readonly onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    const wasHeld = this.heldKeys.has(code);
    this.heldKeys.add(code);

    if (!wasHeld) {
      if (code === 'KeyC') this.cameraRequested = true;
      if (code === 'KeyR') this.resetRequested = true;
      if (code === 'KeyP' || code === 'Escape') this.pauseRequested = true;
      if (code === 'KeyE') this.powerUpRequested = true;
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private readonly onBlur = () => {
    this.heldKeys.clear();
    this.touchSteerLeft = false;
    this.touchSteerRight = false;
    this.touchBrake = false;
    this.touchDrift = false;
    this.touchNitro = false;
  };

  constructor() {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);

    if (typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0)) {
      this.touchEnabled = true;
    }
  }

  public triggerPowerUp(): void {
    this.powerUpRequested = true;
  }

  public setTouchControl(
    control: 'left' | 'right' | 'brake' | 'drift' | 'nitro',
    pressed: boolean
  ): void {
    this.touchEnabled = true;
    switch (control) {
      case 'left':
        this.touchSteerLeft = pressed;
        break;
      case 'right':
        this.touchSteerRight = pressed;
        break;
      case 'brake':
        this.touchBrake = pressed;
        break;
      case 'drift':
        this.touchDrift = pressed;
        break;
      case 'nitro':
        this.touchNitro = pressed;
        break;
    }
  }

  public setTouchEnabled(enabled: boolean): void {
    this.touchEnabled = enabled;
  }

  public getState(): InputState {
    const kAccel = this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp');
    const kBrake = this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown');
    const kLeft = this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft');
    const kRight = this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight');
    const kDrift = this.heldKeys.has('Space');
    const kNitro = this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight');

    const steerLeft = kLeft || this.touchSteerLeft;
    const steerRight = kRight || this.touchSteerRight;
    let steer = 0;
    if (steerLeft) steer -= 1;
    if (steerRight) steer += 1;

    const brake = kBrake || this.touchBrake;
    const accelerate = kAccel || (this.touchEnabled && !brake);

    return {
      accelerate,
      brake,
      steer,
      drift: kDrift || this.touchDrift,
      nitro: kNitro || this.touchNitro,
      touchActive: this.touchEnabled,
    };
  }

  public consumeActions(): EdgeActions {
    const actions: EdgeActions = {
      toggleCamera: this.cameraRequested,
      resetCar: this.resetRequested,
      togglePause: this.pauseRequested,
      usePowerUp: this.powerUpRequested,
    };
    this.cameraRequested = false;
    this.resetRequested = false;
    this.pauseRequested = false;
    this.powerUpRequested = false;
    return actions;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }
}
