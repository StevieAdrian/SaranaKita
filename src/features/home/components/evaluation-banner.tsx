import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRole } from '@/shared/context/theme-context';

type EvaluationBannerProps = {
  hasEvaluated: boolean;
  onAdd: () => void;
  onView: () => void;
};

export function EvaluationBanner({
  hasEvaluated,
  onAdd,
  onView,
}: EvaluationBannerProps): React.JSX.Element {
  const { theme } = useRole();

  return (
    <View
      className="rounded-xl border p-4"
      style={{
        backgroundColor: '#FFFBEB',
        borderColor: '#FDE68A',
      }}
    >
      <Text className="text-base font-bold text-amber-900">
        Evaluasi Laporan
      </Text>

      <Text className="mt-1 text-sm leading-5 text-amber-800">
        {hasEvaluated
          ? 'Laporan ini telah dievaluasi. Lihat catatan evaluasi untuk referensi ke depannya.'
          : 'Berikan evaluasi terhadap hasil pengerjaan laporan ini.'}
      </Text>

      <Pressable
        onPress={hasEvaluated ? onView : onAdd}
        accessibilityRole="button"
        className="mt-3 min-h-11 items-center justify-center rounded-lg px-4 active:opacity-80"
        style={{ backgroundColor: '#D97706' }}
      >
        <Text className="font-semibold text-white">
          {/* {hasEvaluated ? 'Lihat Semua Evaluasi' : 'Tambah Evaluasi +'} */}
          {hasEvaluated ? (
            <Pressable onPress={onView}>
              <Text>Lihat Semua Evaluasi</Text>
            </Pressable>
          ) : (
            <Pressable onPress={onAdd}>
              <Text>Tambah Evaluasi</Text>
            </Pressable>
          )}
        </Text>
      </Pressable>
    </View>
  );
}
