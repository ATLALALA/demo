import { AbstractMesh, Color3, MeshBuilder, Scene, Vector3 } from '@babylonjs/core';
import { AdvancedDynamicTexture, Control, TextBlock } from '@babylonjs/gui';

const BASE_FONT_SIZE = 26;
const FONT_SIZE_MULTIPLIER = 18;
type FloatingTextOptions = {
  color?: Color3;
  size?: number;
  duration?: number;
  upwardSpeed?: number;
};

type FloatingTextEntry = {
  anchor: AbstractMesh;
  label: TextBlock;
  remainingTime: number;
  totalDuration: number;
  upwardSpeed: number;
};

export class FloatingTextManager {
  private static instance: FloatingTextManager | undefined;
  private readonly scene: Scene;
  private readonly ui: AdvancedDynamicTexture;
  private readonly activeTexts: FloatingTextEntry[] = [];

  private constructor(scene: Scene, ui: AdvancedDynamicTexture) {
    this.scene = scene;
    this.ui = ui;
    this.scene.onBeforeRenderObservable.add(this.update);
  }

  static initialize(scene: Scene, ui: AdvancedDynamicTexture) {
    if (!FloatingTextManager.instance) {
      FloatingTextManager.instance = new FloatingTextManager(scene, ui);
    }
    return FloatingTextManager.instance;
  }

  static getInstance(): FloatingTextManager {
    if (!FloatingTextManager.instance) {
      throw new Error('FloatingTextManager has not been initialized.');
    }
    return FloatingTextManager.instance;
  }

  showText(text: string, position: Vector3, options?: FloatingTextOptions) {
    if (!text.trim()) {
      return;
    }
    const sanitized = text.trim();
    const duration = Math.max(0.05, options?.duration ?? 1);
    const sizeFactor = Math.max(0.1, options?.size ?? 1.2);
    const upwardSpeed = options?.upwardSpeed ?? 0.9;
    const color = options?.color ?? new Color3(1, 1, 1);

    const anchor = MeshBuilder.CreatePlane(
      `floatingTextAnchor-${performance.now()}`,
      { width: 0.01, height: 0.01 },
      this.scene,
    );
    anchor.position.copyFrom(position);
    anchor.isPickable = false;
    anchor.isVisible = false;
    anchor.doNotSyncBoundingInfo = true;

    const label = new TextBlock(`floatingText-${performance.now()}`);
    label.text = sanitized;
    label.color = this.toHex(color);
    label.outlineColor = '#000000';
    label.outlineWidth = 4;
    label.fontSize = Math.round(BASE_FONT_SIZE + FONT_SIZE_MULTIPLIER * sizeFactor);
    label.alpha = 1;
    label.isPointerBlocker = false;
    label.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    label.textVerticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    label.zIndex = 40;
    label.linkWithMesh(anchor);

    this.ui.addControl(label);

    this.activeTexts.push({
      anchor,
      label,
      remainingTime: duration,
      totalDuration: duration,
      upwardSpeed,
    });
  }

  private readonly update = () => {
    const deltaSeconds = this.scene.getEngine().getDeltaTime() / 1000;
    for (let index = this.activeTexts.length - 1; index >= 0; index -= 1) {
      const entry = this.activeTexts[index];
      entry.remainingTime -= deltaSeconds;
      entry.anchor.position.y += entry.upwardSpeed * deltaSeconds;

      const lifeRatio =
        entry.totalDuration > 0
          ? Math.max(0, Math.min(1, entry.remainingTime / entry.totalDuration))
          : 0;
      entry.label.alpha = lifeRatio;

      if (entry.remainingTime <= 0) {
        entry.label.dispose();
        entry.anchor.dispose();
        this.activeTexts.splice(index, 1);
      }
    }
  };

  private toHex(color: Color3): string {
    const clamp = (value: number) => Math.max(0, Math.min(1, value));
    const r = Math.round(clamp(color.r) * 255);
    const g = Math.round(clamp(color.g) * 255);
    const b = Math.round(clamp(color.b) * 255);
    const toHex = (value: number) => value.toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }
}
