import './global.css';
import './src/i18n';
import { StatusBar } from 'expo-status-bar';
import { View, useWindowDimensions } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DirectionToggle } from './src/components/ui/DirectionToggle';
import { SelectionPanel } from './src/components/panel/SelectionPanel';
import { Wheel } from './src/components/wheel/Wheel';
import { ResetLink } from './src/components/ui/ResetLink';

export default function App() {
  const { width } = useWindowDimensions();
  const wheelHeight = width * 0.55;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <View style={{ flex: 1, backgroundColor: '#F5F3EF' }}>
          <StatusBar style="auto" />
          <View style={{ flex: 1 }}>
            <DirectionToggle />
            <SelectionPanel />
          </View>
          <View style={{ height: wheelHeight, position: 'relative' }}>
            <Wheel />
            <ResetLink />
          </View>
        </View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}