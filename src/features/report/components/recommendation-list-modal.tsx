import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { palette } from '@/shared/theme';
import { useRole } from '@/shared/context/theme-context';
import type { ReportEngagementPerson } from '@/services/report/detail.api';
import { formatShortDate } from '../utils/detail-format';

type RecommendationListModalProps = {
  visible: boolean;
  loading: boolean;
  recommendations: ReportEngagementPerson[];
  onClose: () => void;
};

export function RecommendationListModal({
  visible,
  loading,
  recommendations,
  onClose,
}: RecommendationListModalProps): React.JSX.Element {
  const { theme } = useRole();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end bg-black/40">
        <View
          style={{ backgroundColor: theme.surface }}
          className="max-h-[75%] rounded-t-3xl px-5 pb-8 pt-8"
        >
          <View className="mb-4 flex-row items-center justify-between">
            <Text
              style={{ color: theme.textHeading }}
              className="text-[16px] font-bold"
            >
              Rekomendasi Guru
            </Text>

            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              className="h-9 w-9 items-center justify-center rounded-full bg-gray-100"
            >
              <Text className="text-lg text-gray-600">✕</Text>
            </Pressable>
          </View>

          {loading ? (
            <View className="items-center py-10">
              <ActivityIndicator color={palette.primary} />
              <Text className="mt-3 text-sm text-gray-500">
                Memuat rekomendasi...
              </Text>
            </View>
          ) : recommendations.length === 0 ? (
            <View className="items-center py-10">
              <Text style={{ color: theme.textSecondary }}>
                Belum ada guru yang merekomendasikan laporan ini.
              </Text>
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false}>
              {recommendations.map(item => (
                <View
                  key={item.id}
                  style={{ borderColor: theme.borderSubtle }}
                  className="mb-3 rounded-xl border p-4"
                >
                  <Text
                    style={{ color: theme.textHeading }}
                    className="text-base font-semibold"
                  >
                    {item.name}
                  </Text>
                  <Text className="mt-1 text-xs text-gray-400">
                    {formatShortDate(item.createdAt)}
                  </Text>

                  {item.reason ? (
                    <Text
                      style={{ color: theme.textSecondary }}
                      className="mt-2 text-sm leading-5"
                    >
                      {item.reason}
                    </Text>
                  ) : null}
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}
