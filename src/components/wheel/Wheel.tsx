import { GestureHandlerRootView } from 'react-native-gesture-handler';
import EmotionWheel from '../../../components/EmotionWheel';
import { useWheelSelection } from '../../hooks/useWheelSelection';

const RING_TO_TIER = ['core', 'nuanced', 'physical'] as const;

export function Wheel() {
  const { state, selectCore, selectNuanced, selectPhysical } = useWheelSelection();

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <EmotionWheel
        direction={state.direction}
        onSelect={(seg) => {
          if (seg.ring === 0) selectCore(seg.id);
          else if (seg.ring === 1) selectNuanced(seg.id);
          else selectPhysical(seg.id);
        }}
        onActiveRingChange={(ring) => {
          // Surfaced for instrumentation; tier sync is driven by selection callbacks above.
          console.log('active tier ->', RING_TO_TIER[ring]);
        }}
      />
    </GestureHandlerRootView>
  );
}
