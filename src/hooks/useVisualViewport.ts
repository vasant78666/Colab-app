import { useEffect, useState } from 'react';

export interface VisualViewportState {
  height: number;
  offsetTop: number;
  keyboardOffsetBottom: number;
  isKeyboardOpen: boolean;
  isMobileWidth: boolean;
}

export function useVisualViewport(): VisualViewportState {
  const readState = (): VisualViewportState => {
    if (typeof window === 'undefined') {
      return {
        height: 800,
        offsetTop: 0,
        keyboardOffsetBottom: 0,
        isKeyboardOpen: false,
        isMobileWidth: false,
      };
    }

    const vv = window.visualViewport;
    const layoutHeight = window.innerHeight;
    const vvHeight = vv ? vv.height : layoutHeight;
    const vvOffsetTop = vv ? vv.offsetTop : 0;
    const keyboardOffsetBottom = Math.max(0, Math.round(layoutHeight - (vvHeight + vvOffsetTop)));
    const isKeyboardOpen = layoutHeight - vvHeight > 120;
    const isMobileWidth = window.innerWidth < 768;

    return {
      height: Math.round(vvHeight),
      offsetTop: Math.round(vvOffsetTop),
      keyboardOffsetBottom,
      isKeyboardOpen,
      isMobileWidth,
    };
  };

  const [state, setState] = useState<VisualViewportState>(readState);

  useEffect(() => {
    const update = () => setState(readState());
    const vv = window.visualViewport;

    window.addEventListener('resize', update);
    vv?.addEventListener('resize', update);
    vv?.addEventListener('scroll', update);

    return () => {
      window.removeEventListener('resize', update);
      vv?.removeEventListener('resize', update);
      vv?.removeEventListener('scroll', update);
    };
  }, []);

  return state;
}
