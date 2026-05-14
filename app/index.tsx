import { View } from 'react-native';
import EmotionWheel from '../components/EmotionWheel';

export default function Index() {
  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <EmotionWheel
        direction="inside-out"
        onSelect={(seg) => console.log(seg)}
        onActiveRingChange={(ring) => console.log('active ring', ring)}
      />
    </View>
  );
}
