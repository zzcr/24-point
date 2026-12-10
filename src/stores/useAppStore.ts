import { defineStore } from 'pinia';
import { ref } from 'vue';
import { applyThemeToDocument, isLightTheme } from '@/composables/useTheme';
import { applyFontSizeToDocument } from '@/composables/useFontSize';
import type { FontSizeId } from '@/core/game/fontSize';
import type { ThemeId } from '@/core/game/theme';
import type { CosmicFxCanvas } from '@/infrastructure/canvas/cosmicFx';
import type { StarfieldCanvas } from '@/infrastructure/canvas/starfield';
import { useCosmosStore } from './useCosmosStore';
import { useArcadeStore } from './useArcadeStore';
import { useMath24Store } from './useMath24Store';
import { useScienceStore } from './useScienceStore';
import { useWorldStore } from './useWorldStore';

/** 全局应用壳状态：管理星空/粒子特效实例与全站初始化 */
export const useAppStore = defineStore('app', () => {
  const ready = ref(false);
  let starfieldCtrl: StarfieldCanvas | null = null;
  let fxCtrl: CosmicFxCanvas | null = null;

  function attachCanvases(starfield: StarfieldCanvas | null, fx: CosmicFxCanvas | null): void {
    starfieldCtrl = starfield;
    fxCtrl = fx;
  }

  function syncVisualSettings(reducedMotion: boolean, themeId: ThemeId, fontSize: FontSizeId): void {
    const eyeCareMode = isLightTheme(themeId);
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('reduced-motion', reducedMotion);
      applyThemeToDocument(document, themeId);
      applyFontSizeToDocument(document, fontSize);
    }
    starfieldCtrl?.setReducedMotion(reducedMotion);
    starfieldCtrl?.setEyeCareMode(eyeCareMode);
    fxCtrl?.setReducedMotion(reducedMotion);
    fxCtrl?.setEyeCareMode(eyeCareMode);
  }

  function burstCelebrate(intensity: 'small' | 'big'): void {
    fxCtrl?.burst(intensity);
  }

  function getFx(): CosmicFxCanvas | null {
    return fxCtrl;
  }

  /** 初始化只跑一次：路由守卫也可能在 App 挂载前等它完成，复用同一份 promise。 */
  let bootstrapPromise: Promise<{ shouldResumeMath24: boolean }> | null = null;

  async function bootstrapAll(): Promise<{ shouldResumeMath24: boolean }> {
    if (!bootstrapPromise) {
      bootstrapPromise = runBootstrap();
      // 初始化失败时清掉缓存的 rejected promise，允许之后重试，不毒化后续调用。
      bootstrapPromise.catch(() => {
        bootstrapPromise = null;
      });
    }
    return bootstrapPromise;
  }

  async function runBootstrap(): Promise<{ shouldResumeMath24: boolean }> {
    const math24 = useMath24Store();
    const science = useScienceStore();
    const world = useWorldStore();
    const cosmos = useCosmosStore();
    const arcade = useArcadeStore();

    await Promise.all([math24.init(), science.loadStats(), world.loadStats(), cosmos.loadStats(), arcade.loadStats()]);

    ready.value = true;
    return {
      shouldResumeMath24: math24.state.view === 'game' && math24.state.activeSession !== null,
    };
  }

  return {
    ready,
    attachCanvases,
    syncVisualSettings,
    burstCelebrate,
    getFx,
    bootstrapAll,
  };
});
