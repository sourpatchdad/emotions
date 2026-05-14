import { Pressable, Text } from 'react-native';

type ResetLinkProps = {
  onPress: () => void;
  label: string;
};

export function ResetLink({ onPress, label }: ResetLinkProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      className="px-2 py-1"
    >
      {({ pressed }) => (
        <Text
          className={`text-sm font-medium text-neutral-500 underline ${
            pressed ? 'opacity-60' : 'opacity-100'
          }`}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}
