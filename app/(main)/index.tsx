import { View, Text, Dimensions, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DirectionToggle } from '../../src/components/ui/DirectionToggle';
import { SelectionPanel } from '../../src/components/panel/SelectionPanel';
import { Wheel } from '../../src/components/wheel/Wheel';
import { useWheelSelection } from '../../src/hooks/useWheelSelection';

export default function HomeScreen() {
  const { reset } = useWheelSelection();
  const wheelHeight = Dimensions.get('window').width / 2;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F5F3EF' }}>
      <View style={{ flex: 1, padding: 16 }}>
        <View style={{ alignItems: 'center', paddingVertical: 12 }}>
          <DirectionToggle />
        </View>

        <View style={{ flex: 1, justifyContent: 'center' }}>
          <SelectionPanel />
        </View>

        <View style={{ height: wheelHeight, alignItems: 'center', justifyContent: 'center' }}>
          <Wheel />
        </View>

        <View style={{ alignItems: 'flex-end', paddingTop: 8 }}>
          <Pressable onPress={reset}>
            <Text style={{ fontSize: 12, color: '#7A736A' }}>Reset</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
