import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  View,
  type ListRenderItem,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ReportNoteSheet } from '@/features/report/components/report-note-sheet';
import { useReportNote } from '@/features/report/hooks/use-report-note';
import { USER_ROLE } from '@/services/auth';
import type { FeedReport } from '@/services/report';
import { ReportListCard } from '@/shared/components/report';
import {
  ChipTabs,
  ConfirmationModal,
  RecommendationSheet,
  SearchBar,
  Toast,
} from '@/shared/components/ui';
import { useRole } from '@/shared/context/theme-context';
import { palette } from '@/shared/theme';
import { ReportFilterSheet } from '../components/report-filter-sheet';
import { useCurrentUser } from '../hooks/use-current-user';
import { useHomeFeed } from '../hooks/use-home-feed';
import { toDisplayDate } from '../utils/feed';

function ItemSeparator(): React.JSX.Element {
  return <View className="h-3" />;
}

export function AllReportsScreen(): React.JSX.Element {
  const { theme } = useRole();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const user = useCurrentUser();
  const isTeacher = user?.role === USER_ROLE.GURU;
  const feed = useHomeFeed();
  const { vote, recommend, refresh } = feed;
  const { saveNote, removeNote, isDeleting } = useReportNote({
    onSuccess: async () => {
      await refresh();
    },
  });

  const [now, setNow] = useState(() => Date.now());
  const [filterOpen, setFilterOpen] = useState(false);
  const [recommendationReportId, setRecommendationReportId] = useState<
    string | null
  >(null);
  const [recommendationSubmitting, setRecommendationSubmitting] =
    useState(false);
  const [unvoteReportId, setUnvoteReportId] = useState<string | null>(null);
  const [unrecommendReportId, setUnrecommendReportId] = useState<string | null>(
    null,
  );
  const [unvoteSubmitting, setUnvoteSubmitting] = useState(false);
  const [unrecommendSubmitting, setUnrecommendSubmitting] = useState(false);

  const [noteSheetVisible, setNoteSheetVisible] = useState(false);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [selectedNoteMode, setSelectedNoteMode] = useState<'create' | 'edit'>(
    'create',
  );
  const [selectedInitialNote, setSelectedInitialNote] = useState('');
  const [deleteNoteReportId, setDeleteNoteReportId] = useState<string | null>(
    null,
  );
  const [toast, setToast] = useState<{
    visible: boolean;
    message: string;
    type: 'success' | 'error' | 'info';
  }>({
    visible: false,
    message: '',
    type: 'error',
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const openEdit = useCallback(
    (reportId: string) => navigation.navigate('EditReport', { reportId }),
    [navigation],
  );

  const openDetail = useCallback(
    (reportId: string) => navigation.navigate('ReportDetail', { reportId }),
    [navigation],
  );

  const handleVote = useCallback(
    async (id: string, votedByMe: boolean) => {
      if (votedByMe) {
        setUnvoteReportId(id);
        return;
      }
      const message = await vote(id);
      if (message) {
        setToast({
          visible: true,
          message,
          type: 'error',
        });
      }
    },
    [vote],
  );

  const handleRecommendation = useCallback(
    async (id: string, recommendedByMe: boolean) => {
      if (!recommendedByMe) {
        setRecommendationReportId(id);
        return;
      }
      setUnrecommendReportId(id);
    },
    [],
  );

  const handleConfirmUnvote = useCallback(async () => {
    if (!unvoteReportId || unvoteSubmitting) return;
    setUnvoteSubmitting(true);
    try {
      const message = await vote(unvoteReportId);
      if (message) {
        setToast({
          visible: true,
          message,
          type: 'error',
        });
        return;
      }
      setUnvoteReportId(null);
    } finally {
      setUnvoteSubmitting(false);
    }
  }, [unvoteReportId, unvoteSubmitting, vote]);

  const handleConfirmRemoveRecommendation = useCallback(async () => {
    if (!unrecommendReportId || unrecommendSubmitting) return;
    setUnrecommendSubmitting(true);
    try {
      const message = await recommend(unrecommendReportId);
      if (message) {
        setToast({
          visible: true,
          message,
          type: 'error',
        });
        return;
      }
      setUnrecommendReportId(null);
    } finally {
      setUnrecommendSubmitting(false);
    }
  }, [recommend, unrecommendReportId, unrecommendSubmitting]);

  const handleRecommendationSubmit = useCallback(
    async (reason: string) => {
      if (!recommendationReportId || recommendationSubmitting) {
        return;
      }
      setRecommendationSubmitting(true);
      try {
        const message = await recommend(recommendationReportId, reason);
        setRecommendationReportId(null);
        if (message) {
          setToast({
            visible: true,
            message,
            type: 'error',
          });
          return;
        }
      } finally {
        setRecommendationSubmitting(false);
      }
    },
    [recommend, recommendationReportId, recommendationSubmitting],
  );

  const handleConfirmDeleteNote = useCallback(async () => {
    if (!deleteNoteReportId) return;
    const reportId = deleteNoteReportId;
    try {
      await removeNote(reportId);
      setDeleteNoteReportId(null);
      setToast({
        visible: true,
        message: 'Catatan berhasil dihapus.',
        type: 'success',
      });
    } catch (err) {
      setDeleteNoteReportId(null);
      setToast({
        visible: true,
        message:
          err instanceof Error
            ? err.message
            : 'Gagal menghapus catatan. Silakan coba lagi.',
        type: 'error',
      });
    }
  }, [deleteNoteReportId, removeNote]);

  const renderReport: ListRenderItem<FeedReport> = useCallback(
    ({ item }) => {
      const isOwner = item.reporter_id === user?.id;
      const editDeadline = new Date(item.createdAt).getTime() + 15 * 60 * 1000;
      const canStillEdit = now < editDeadline;

      const remainingMs = Math.max(0, editDeadline - now);
      const remainingSeconds = Math.floor(remainingMs / 1000);
      const remainingTime = [
        Math.floor(remainingSeconds / 3600),
        Math.floor((remainingSeconds % 3600) / 60),
        remainingSeconds % 60,
      ]
        .map(value => String(value).padStart(2, '0'))
        .join(':');

      const finalTime = new Date(editDeadline).toLocaleString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

      return (
        <View className="px-5">
          <ReportListCard
            title={item.title}
            description={item.description}
            location={item.location}
            status={item.status}
            imageUrl={item.imageUrl}
            reporterName={item.reporterName}
            reporterClass={item.reporterClass}
            date={toDisplayDate(item.createdAt)}
            votes={item.votes}
            comments={item.comments}
            onPress={() => openDetail(item.id)}
            canEdit={isOwner && canStillEdit}
            isOwner={isOwner}
            onEditPress={() => openEdit(item.id)}
            canAddNote={isOwner && !canStillEdit}
            note={item.note}
            onAddNotePress={() => {
              setSelectedReportId(item.id);
              setSelectedNoteMode('create');
              setSelectedInitialNote('');
              setNoteSheetVisible(true);
            }}
            onEditNotePress={() => {
              setSelectedReportId(item.id);
              setSelectedNoteMode('edit');
              setSelectedInitialNote(item.note?.text ?? '');
              setNoteSheetVisible(true);
            }}
            onDeleteNotePress={() => {
              setDeleteNoteReportId(item.id);
            }}
            canStillEdit={canStillEdit}
            remainingTime={remainingTime}
            finalTime={finalTime}
            action={
              isOwner || item.status !== 'waiting_verification'
                ? undefined
                : isTeacher
                  ? {
                      label: item.recommendedByMe
                        ? 'Direkomendasikan'
                        : 'Rekomendasi',
                      variant: item.recommendedByMe ? 'muted' : 'solid',
                      tone: 'teacher',
                      accessibilityLabel: item.recommendedByMe
                        ? `Batalkan rekomendasi untuk ${item.title}`
                        : `Rekomendasikan ${item.title}`,
                      onPress: () => {
                        handleRecommendation(
                          item.id,
                          item.recommendedByMe,
                        ).catch(() => {});
                      },
                    }
                  : {
                      label: item.votedByMe ? 'Voted' : 'Vote',
                      variant: item.votedByMe ? 'muted' : 'solid',
                      accessibilityLabel: item.votedByMe
                        ? `Batalkan vote untuk ${item.title}`
                        : `Vote ${item.title}`,
                      onPress: () => {
                        handleVote(item.id, item.votedByMe).catch(() => {});
                      },
                    }
            }
          />
        </View>
      );
    },
    [
      handleRecommendation,
      handleVote,
      isTeacher,
      now,
      openDetail,
      openEdit,
      user?.id,
    ],
  );

  const renderEmpty = () => {
    if (feed.loading) {
      return (
        <View className="items-center py-12">
          <ActivityIndicator color={theme.primary} />
        </View>
      );
    }
    if (feed.error) {
      return (
        <View className="items-center gap-3 px-5 py-12">
          <Text
            style={{ color: theme.textSecondary }}
            className="text-center text-sm"
          >
            {feed.error}
          </Text>
          <Pressable
            onPress={feed.refresh}
            accessibilityRole="button"
            style={{
              backgroundColor: isTeacher
                ? palette.teacherPrimary
                : theme.primary,
            }}
            className="min-h-[44px] justify-center rounded-lg px-5 active:opacity-70"
          >
            <Text className="font-semibold text-white">Coba lagi</Text>
          </Pressable>
        </View>
      );
    }
    return (
      <Text
        style={{ color: theme.textSecondary }}
        className="px-5 py-12 text-center text-sm"
      >
        {feed.query || feed.categoryId !== 'all' || feed.filterActive
          ? 'Tidak ada laporan yang cocok.'
          : 'Belum ada laporan di sekolahmu.'}
      </Text>
    );
  };

  return (
    <View className="flex-1" style={{ backgroundColor: theme.background }}>
      <View
        className="gap-4 px-5 pb-5"
        style={{
          backgroundColor: isTeacher ? palette.teacherPrimary : theme.primary,
          paddingTop: insets.top + 16,
        }}
      >
        <View className="flex-row items-center">
          <Pressable
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="Kembali"
            hitSlop={12}
            className="h-11 w-11 items-start justify-center active:opacity-70"
          >
            <Text className="text-4xl font-light leading-[38px] text-white">
              ‹
            </Text>
          </Pressable>
          <View className="flex-1">
            <Text
              accessibilityRole="header"
              numberOfLines={1}
              className="text-xl font-bold text-white"
            >
              {isTeacher ? 'Semua Laporan Sekolah' : 'Semua Laporan'}
            </Text>
            {feed.schoolName ? (
              <Text numberOfLines={1} className="text-xs text-white/80">
                {feed.schoolName}
              </Text>
            ) : null}
          </View>
        </View>

        <SearchBar
          value={feed.query}
          onChangeText={feed.setQuery}
          placeholder="Cari Laporan"
          onFilterPress={() => setFilterOpen(true)}
          filterActive={feed.filterActive}
        />

        <ChipTabs
          options={feed.categoryOptions}
          value={feed.categoryId}
          onChange={feed.setCategoryId}
          accessibilityLabel="Kategori laporan"
          tone={isTeacher ? 'teacher' : 'primary'}
        />
      </View>

      <FlatList
        data={feed.loading ? [] : feed.reports}
        keyExtractor={item => item.id}
        renderItem={renderReport}
        ItemSeparatorComponent={ItemSeparator}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={
          feed.loadingMore ? (
            <View className="items-center py-4">
              <ActivityIndicator color={theme.primary} />
            </View>
          ) : undefined
        }
        onEndReached={feed.loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            refreshing={feed.refreshing}
            onRefresh={feed.refresh}
          />
        }
        contentContainerStyle={{
          paddingTop: 16,
          paddingBottom: insets.bottom + 24,
        }}
        keyboardShouldPersistTaps="handled"
      />

      <ReportFilterSheet
        visible={filterOpen}
        value={feed.filters}
        onClose={() => setFilterOpen(false)}
        onApply={filters => {
          feed.setFilters(filters);
          setFilterOpen(false);
        }}
      />
      <RecommendationSheet
        visible={recommendationReportId !== null}
        loading={recommendationSubmitting}
        onSubmit={reason => {
          handleRecommendationSubmit(reason).catch(() => {});
        }}
        onCancel={() => setRecommendationReportId(null)}
      />
      <ConfirmationModal
        visible={unvoteReportId !== null}
        title="Batalkan Vote?"
        message="Yakin ingin membatalkan vote untuk laporan ini?"
        confirmLabel="Ya, Batalkan"
        cancelLabel="Kembali"
        tone="danger"
        loading={unvoteSubmitting}
        onConfirm={() => {
          handleConfirmUnvote().catch(() => {});
        }}
        onCancel={() => setUnvoteReportId(null)}
      />
      <ConfirmationModal
        visible={unrecommendReportId !== null}
        title="Batalkan Rekomendasi?"
        message="Yakin ingin membatalkan rekomendasi untuk laporan ini?"
        confirmLabel="Ya, Batalkan"
        cancelLabel="Kembali"
        tone="danger"
        loading={unrecommendSubmitting}
        onConfirm={() => {
          handleConfirmRemoveRecommendation().catch(() => {});
        }}
        onCancel={() => setUnrecommendReportId(null)}
      />
      <ReportNoteSheet
        visible={noteSheetVisible}
        mode={selectedNoteMode}
        initialNote={selectedInitialNote}
        onClose={() => setNoteSheetVisible(false)}
        onSave={async noteText => {
          if (!selectedReportId) return;

          await saveNote(selectedReportId, noteText, selectedNoteMode);

          setNoteSheetVisible(false);
          setToast({
            visible: true,
            message:
              selectedNoteMode === 'create'
                ? 'Catatan berhasil ditambahkan.'
                : 'Catatan berhasil diperbarui.',
            type: 'success',
          });
        }}
        buttonColor={isTeacher ? palette.teacherPrimary : theme.primary}
      />
      <ConfirmationModal
        visible={deleteNoteReportId !== null}
        title="Hapus Catatan?"
        message="Apakah kamu yakin ingin menghapus catatan ini?"
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        tone="danger"
        loading={isDeleting}
        onConfirm={() => {
          handleConfirmDeleteNote().catch(() => {});
        }}
        onCancel={() => setDeleteNoteReportId(null)}
      />
      <Toast
        visible={toast.visible}
        message={toast.message}
        type={toast.type}
        onDismiss={() => setToast(prev => ({ ...prev, visible: false }))}
      />
    </View>
  );
}
