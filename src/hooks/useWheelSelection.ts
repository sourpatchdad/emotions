import { useState } from 'react';
import type { WheelState } from '../types';

export function useWheelSelection(): {
  state: WheelState;
  selectCore: (id: string) => void;
  selectNuanced: (id: string) => void;
  selectPhysical: (id: string) => void;
  reset: () => void;
} {
  const [state, setState] = useState<WheelState>({
    direction: 'inside-out',
    activeTier: 'core',
    selectedCore: null,
    selectedNuanced: null,
    selectedPhysical: null,
  });

  const selectCore = (id: string) => setState(s => ({
    ...s,
    activeTier: 'nuanced',
    selectedCore: id,
    selectedNuanced: null,
    selectedPhysical: null,
  }));

  const selectNuanced = (id: string) => setState(s => ({
    ...s,
    activeTier: 'physical',
    selectedNuanced: id,
    selectedPhysical: null,
  }));

  const selectPhysical = (id: string) => setState(s => ({
    ...s,
    selectedPhysical: id,
  }));

  const reset = () => setState({
    direction: 'inside-out',
    activeTier: 'core',
    selectedCore: null,
    selectedNuanced: null,
    selectedPhysical: null,
  });

  return { state, selectCore, selectNuanced, selectPhysical, reset };
}
