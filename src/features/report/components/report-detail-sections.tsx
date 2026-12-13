import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import checkIcon from '@/assets/images/check.png';
import type { ReportComment, ReportTimelineEvent } from '@/services/report';
import { ConfirmationModal } from '@/shared/components/ui';
import { palette } from '@/shared/theme';
import { useRole } from '@/shared/context/theme-context';
import { COMMENT_MAX_LENGTH } from '../constants';
import {
  formatShortDate,
  formatCommentAuthor,
  initialOf,
  timelineCopy,
} from '../utils/detail-format';

const WHITE_TINT = { tintColor: palette.white } as const;

type DetailStatsProps = {
  votes: number;
  comments: number;
  recommendations: number;
  onRecommendationPress: () => void;
};

export function DetailStats({
  votes,
  comments,
  recommendations,
  onRecommendationPress,
}: DetailStatsProps): React.JSX.Element {
  const { theme } = useRole();

  return (
    <View className="gap-3">
      {/* Votes dan Komentar */}
      <View className="flex-row gap-3">
        <View className="flex-1 items-center justify-center rounded-[8px] bg-primary py-4">
          <Text className="text-2xl font-bold text-white">{votes}</Text>
          <Text className="text-xs text-white/90">Votes</Text>
        </View>

        <View className="flex-1 items-center justify-center rounded-[8px] bg-primary py-4">
          <Text className="text-2xl font-bold text-white">{comments}</Text>
          <Text className="text-xs text-white/90">Komentar</Text>
        </View>
      </View>

      <Pressable
        onPress={onRecommendationPress}
        accessibilityRole="button"
        accessibilityLabel={`${recommendations} rekomendasi guru. Lihat daftar rekomendasi`}
        className="flex-row items-center justify-between rounded-[8px] bg-[#1E40AF] px-5 py-4 active:opacity-80"
      >
        <View className="flex-row items-center gap-3">
          <Text className="text-2xl font-bold text-white pl-2">
            {recommendations}
          </Text>

          <Text className="text-m font-semibold text-white">
            Rekomendasi Guru
          </Text>
        </View>

        <Text className="text-lg text-white">›</Text>
      </Pressable>
    </View>
  );
}

function Avatar({
  name,
  uri,
  size,
}: {
  name: string;
  uri: string | null;
  size: number;
}) {
  const style = { width: size, height: size };
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={style}
        className="rounded-full bg-gray-200"
        accessibilityIgnoresInvertColors
      />
    );
  }
  return (
    <View
      className="items-center justify-center rounded-full"
      style={[style, { backgroundColor: palette.success }]}
    >
      <Text className="font-bold text-white">{initialOf(name)}</Text>
    </View>
  );
}

export function ReporterCard({
  name,
  roleLabel,
  avatarUrl,
  date,
}: {
  name: string;
  roleLabel: string;
  avatarUrl: string | null;
  date: string;
}): React.JSX.Element {
  const { theme } = useRole();
  return (
    <View
      style={{ borderColor: theme.borderSubtle }}
      className="flex-row items-center gap-3 rounded-xl border p-3"
    >
      <Avatar name={name} uri={avatarUrl} size={44} />
      <View className="flex-1">
        <Text style={{ color: theme.textMuted }} className="text-xs">
          Dilaporkan oleh
        </Text>
        <Text
          numberOfLines={1}
          style={{ color: theme.textHeading }}
          className="text-base font-bold"
        >
          {name}
        </Text>
        <Text style={{ color: theme.textSecondary }} className="text-xs">
          {roleLabel}
        </Text>
      </View>
      <Text style={{ color: theme.textMuted }} className="text-xs">
        {date}
      </Text>
    </View>
  );
}

export function ReportTimeline({
  events,
  color,
}: {
  events: readonly ReportTimelineEvent[];
  color: string;
}): React.JSX.Element {
  const { theme } = useRole();
  return (
    <View className="gap-3">
      {events.map(event => {
        const copy = timelineCopy(event.type);
        return (
          <View
            key={`${event.type}-${event.at}`}
            className="flex-row items-start gap-3"
          >
            <View
              className="mt-3 h-7 w-7 items-center justify-center rounded-full"
              style={{ backgroundColor: color }}
            >
              <Image
                source={checkIcon}
                resizeMode="contain"
                className="h-3.5 w-3.5"
                style={WHITE_TINT}
              />
            </View>
            <View
              style={{
                borderColor: theme.borderSubtle,
                backgroundColor: theme.surface,
              }}
              className="flex-1 rounded-lg border p-3"
            >
              <View className="flex-row justify-between gap-2">
                <Text
                  style={{ color: theme.textHeading }}
                  className="flex-1 font-semibold"
                >
                  {copy.title}
                </Text>
                <Text style={{ color: theme.textMuted }} className="text-xs">
                  {formatShortDate(event.at)}
                </Text>
              </View>
              <Text
                style={{ color: theme.textSecondary }}
                className="mt-1 text-sm"
              >
                {copy.body}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

export type CommentSectionProps = {
  count: number;
  userName: string;
  comments: readonly ReportComment[];
  error: string | null;
  canComment: boolean;
  submitting: boolean;
  currentUserId?: string;
  updatingCommentId: string | null;
  deletingCommentId: string | null;
  onSubmit: (text: string) => Promise<boolean>;
  onUpdate: (commentId: string, text: string) => Promise<boolean>;
  onDelete: (commentId: string) => Promise<boolean>;
  onRetry: () => void;
};

export function CommentSection({
  count,
  userName,
  comments,
  error,
  canComment,
  submitting,
  currentUserId,
  updatingCommentId,
  deletingCommentId,
  onSubmit,
  onUpdate,
  onDelete,
  onRetry,
}: CommentSectionProps): React.JSX.Element {
  const { theme } = useRole();
  const [text, setText] = useState('');
  const [editingCommentId, setEditingCommentId] = useState<string | null>(
    null,
  );
  const [editingText, setEditingText] = useState('');
  const [deleteCommentId, setDeleteCommentId] = useState<string | null>(null);
  const trimmedText = text.trim();
  const handleSubmit = async () => {
    if (!trimmedText || submitting) {
      return;
    }
    if (await onSubmit(trimmedText)) {
      setText('');
    }
  };

  const handleUpdate = async (commentId: string) => {
    const updatedText = editingText.trim();
    if (!updatedText || updatingCommentId || deletingCommentId) {
      return;
    }
    if (await onUpdate(commentId, updatedText)) {
      setEditingCommentId(null);
      setEditingText('');
    }
  };

  const handleDelete = async () => {
    if (!deleteCommentId || deletingCommentId || updatingCommentId) {
      return;
    }
    if (await onDelete(deleteCommentId)) {
      setDeleteCommentId(null);
    }
  };

  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-3">
        <View className="h-px flex-1 bg-gray-200" />
        <Text className="text-xs text-gray-400">Diskusi</Text>
        <View className="h-px flex-1 bg-gray-200" />
      </View>
      <View className="flex-row items-center justify-between">
        <Text
          accessibilityRole="header"
          style={{ color: theme.textHeading }}
          className="text-lg font-bold"
        >
          Komentar
        </Text>
        <View
          className="rounded-full px-3 py-0.5"
          style={{ backgroundColor: palette.infoBackground }}
        >
          <Text className="text-xs font-semibold text-primary">{count}</Text>
        </View>
      </View>
      <View
        style={{
          backgroundColor: theme.surfaceInput,
          borderColor: theme.borderInput,
        }}
        className="gap-2 rounded-xl border p-3"
      >
        <View className="flex-row items-start gap-3">
          <Avatar name={userName} uri={null} size={32} />
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Tambahkan komentar..."
            placeholderTextColor={theme.textPlaceholder}
            maxLength={COMMENT_MAX_LENGTH}
            multiline
            editable={canComment && !submitting}
            accessibilityLabel="Tulis komentar"
            style={{ color: theme.textInput }}
            className="min-h-[48px] flex-1 text-sm"
          />
        </View>
        <View className="flex-row items-center justify-between">
          <Text className="text-xs text-gray-400">
            {text.length}/{COMMENT_MAX_LENGTH}
          </Text>
          <Pressable
            onPress={() => {
              handleSubmit().catch(() => {});
            }}
            disabled={!canComment || !trimmedText || submitting}
            accessibilityRole="button"
            accessibilityState={{
              disabled: !canComment || !trimmedText || submitting,
              busy: submitting,
            }}
            accessibilityLabel="Kirim komentar"
            className={`min-h-[36px] justify-center rounded-lg px-5 ${
              canComment && trimmedText && !submitting
                ? 'bg-primary'
                : 'bg-gray-300'
            }`}
          >
            {submitting ? (
              <ActivityIndicator size="small" color={palette.white} />
            ) : (
              <Text className="font-semibold text-white">Kirim</Text>
            )}
          </Pressable>
        </View>
      </View>
      {!canComment ? (
        <Text className="text-xs text-gray-500">
          Silakan masuk untuk menambahkan komentar.
        </Text>
      ) : null}
      {error ? (
        <View className="flex-row items-center justify-between gap-3">
          <Text style={{ color: palette.danger }} className="flex-1 text-sm">
            {error}
          </Text>
          <Pressable
            onPress={onRetry}
            accessibilityRole="button"
            className="min-h-[40px] justify-center px-2"
          >
            <Text className="font-semibold text-primary">Coba lagi</Text>
          </Pressable>
        </View>
      ) : null}
      {comments.map(comment => (
        <View key={comment.id} className="flex-row items-start gap-3 py-1">
          <Avatar name={comment.authorName} uri={comment.avatarUrl} size={32} />
          <View
            style={{ backgroundColor: theme.surfaceInput }}
            className="flex-1 gap-1 rounded-xl p-3"
          >
            <View className="flex-row items-center justify-between gap-2">
              <Text
                style={{ color: theme.textHeading }}
                className="flex-1 text-sm font-semibold"
              >
                {formatCommentAuthor(comment.authorName, comment.authorRole)}
              </Text>
              <Text className="text-xs text-gray-400">
                {formatShortDate(comment.createdAt)}
              </Text>
            </View>
            {editingCommentId === comment.id ? (
              <>
                <TextInput
                  value={editingText}
                  onChangeText={setEditingText}
                  maxLength={COMMENT_MAX_LENGTH}
                  multiline
                  autoFocus
                  editable={!updatingCommentId && !deletingCommentId}
                  accessibilityLabel="Edit komentar"
                  style={{
                    color: theme.textInput,
                    borderColor: theme.borderInput,
                  }}
                  className="min-h-[72px] rounded-lg border p-2 text-sm"
                />
                <View className="flex-row items-center justify-between">
                  <Text className="text-xs text-gray-400">
                    {editingText.length}/{COMMENT_MAX_LENGTH}
                  </Text>
                  <View className="flex-row gap-3">
                    <Pressable
                      onPress={() => {
                        setEditingCommentId(null);
                        setEditingText('');
                      }}
                      disabled={!!updatingCommentId}
                      accessibilityRole="button"
                      accessibilityLabel="Batal edit komentar"
                    >
                      <Text className="text-sm font-semibold text-gray-500">
                        Batal
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        handleUpdate(comment.id).catch(() => {});
                      }}
                      disabled={
                        !editingText.trim() ||
                        !!updatingCommentId ||
                        !!deletingCommentId
                      }
                      accessibilityRole="button"
                      accessibilityLabel="Simpan perubahan komentar"
                    >
                      {updatingCommentId === comment.id ? (
                        <ActivityIndicator size="small" color={palette.brand} />
                      ) : (
                        <Text className="text-sm font-semibold text-primary">
                          Simpan
                        </Text>
                      )}
                    </Pressable>
                  </View>
                </View>
              </>
            ) : (
              <Text
                style={{ color: theme.textBody }}
                className="text-sm leading-5"
              >
                {comment.commentText}
              </Text>
            )}
            {currentUserId === comment.userId && editingCommentId !== comment.id ? (
              <View className="flex-row justify-end gap-4 pt-1">
                <Pressable
                  onPress={() => {
                    setEditingCommentId(comment.id);
                    setEditingText(comment.commentText);
                  }}
                  disabled={!!updatingCommentId || !!deletingCommentId}
                  accessibilityRole="button"
                  accessibilityLabel="Edit komentar Anda"
                >
                  <Text className="text-xs font-semibold text-primary">Edit</Text>
                </Pressable>
                <Pressable
                  onPress={() => setDeleteCommentId(comment.id)}
                  disabled={!!updatingCommentId || !!deletingCommentId}
                  accessibilityRole="button"
                  accessibilityLabel="Hapus komentar Anda"
                >
                  <Text style={{ color: theme.danger }} className="text-xs font-semibold">
                    Hapus
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        </View>
      ))}
      <ConfirmationModal
        visible={deleteCommentId !== null}
        title="Hapus Komentar?"
        message="Komentar yang dihapus tidak dapat dikembalikan. Yakin ingin menghapus?"
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        tone="danger"
        loading={deleteCommentId === deletingCommentId}
        onConfirm={() => {
          handleDelete().catch(() => {});
        }}
        onCancel={() => setDeleteCommentId(null)}
      />
    </View>
  );
}
