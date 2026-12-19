import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import checkIcon from '@/assets/images/check.png';
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { REPORT_PROGRESS, ReportProgress } from '@/shared/components/report';
import {
  ConfirmationModal,
  RecommendationSheet,
  ScreenHeader,
  Toast,
} from '@/shared/components/ui';
import { palette } from '@/shared/theme';
import { USER_ROLE } from '@/services/auth';
import { REPORT_STATUS } from '@/services/report/status.constants';
import { NotFoundScreen } from '@/features/auth/screens/transitions';
import { ReportGallery } from '../components/report-gallery';
import {
  CommentSection,
  DetailStats,
  ReporterCard,
  ReportTimeline,
} from '../components/report-detail-sections';
import { useCurrentUser } from '../hooks/use-current-user';
import { useReportDetail } from '../hooks/use-report-detail';
import { formatIsoDate, formatReporterRole } from '../utils/detail-format';
import { useRole } from '@/shared/context/theme-context';
import { useReportNote } from '../hooks/use-report-note';
import { ReportNoteSheet } from '../components/report-note-sheet';
import { getReportEvaluasi } from '@/services/report/feed.api';
import { useReportEvaluasi } from '@/features/history/hooks/use-report-evaluasi';
import { EvaluationBanner } from '@/features/home/components/evaluation-banner';
import { EvaluasiSheet } from '@/features/history/components/evaluasi-sheet';
import {
  getReportRecommendations,
  ReportEngagementPerson,
} from '@/services/report';
import { RecommendationListModal } from '../components/recommendation-list-modal';
type DetailRoute = RouteProp<
  { ReportDetail: { reportId: string } },
  'ReportDetail'
>;

export function ReportDetailScreen(): React.JSX.Element {
  const navigation = useNavigation();
  const { params } = useRoute<DetailRoute>();
  const insets = useSafeAreaInsets();
  const { theme } = useRole();
  const user = useCurrentUser();
  const {
    report,
    loading,
    error,
    isNotFound,
    voting,
    recommending,
    rejecting,
    deleting,
    comments,
    commentsError,
    submittingComment,
    updatingCommentId,
    deletingCommentId,
    reload,
    toggleVote,
    toggleRecommendation,
    submitReject,
    submitComment,
    updateComment,
    deleteComment,
    deleteCurrentReport,
  } = useReportDetail(params.reportId);

  const [noteMode, setNoteMode] = useState<'create' | 'edit'>('create');
  const { saveNote, removeNote, isDeleting } = useReportNote({
    onSuccess: async () => {
      await reload();
    },
  });

  const [toast, setToast] = useState<{
    visible: boolean;
    message: string;
    type: 'success' | 'error' | 'info';
  }>({
    visible: false,
    message: '',
    type: 'error',
  });

  const handleConfirmDeleteNote = async () => {
    if (!report) return;

    try {
      await removeNote(report.id);
      setShowDeleteNoteConfirm(false);

      setToast({
        visible: true,
        message: 'Catatan berhasil dihapus.',
        type: 'success',
      });
    } catch (err) {
      setToast({
        visible: true,
        message:
          err instanceof Error ? err.message : 'Gagal menghapus catatan.',
        type: 'error',
      });
    }
  };
  const [showRecommendSheet, setShowRecommendSheet] = useState(false);
  const [showUnvoteConfirm, setShowUnvoteConfirm] = useState(false);
  const [showRemoveRecommendationConfirm, setShowRemoveRecommendationConfirm] =
    useState(false);
  const [showRejectConfirm, setShowRejectConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showDeleteNoteConfirm, setShowDeleteNoteConfirm] = useState(false);

  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);
  const [showNoteSheet, setShowNoteSheet] = useState(false);

  //Untuk evaluasi laporan
  const [evaluatedByMe, setEvaluatedByMe] = useState(false);
  const [hasEvaluations, setHasEvaluations] = useState(false);
  const [showEvaluationSheet, setShowEvaluationSheet] = useState(false);

  //Untuk Rekomendasi
  const [recommendationList, setRecommendationList] = useState<
    ReportEngagementPerson[]
  >([]);

  const [showRecommendationModal, setShowRecommendationModal] = useState(false);

  const [loadingRecommendations, setLoadingRecommendations] = useState(false);

  const handleShowRecommendations = async () => {
    if (!report) return;

    setShowRecommendationModal(true);
    setLoadingRecommendations(true);

    try {
      const data = await getReportRecommendations(report.id);
      setRecommendationList(data);
    } catch (error) {
      console.error('Gagal mengambil rekomendasi:', error);
      setToast({
        visible: true,
        message: 'Gagal mengambil daftar rekomendasi guru.',
        type: 'error',
      });
    } finally {
      setLoadingRecommendations(false);
    }
  };

  //Untuk check laporan diawal apakah laporannya laporan yang divote/dimiliki/direkom dan apakah sudah dievaluasi
  useEffect(() => {
    let active = true;

    async function checkEvaluations() {
      //Kalo status blm selesai/bukan laporannya
      if (!report || report.status !== 'done' || !user?.id) {
        setEvaluatedByMe(false);
        setHasEvaluations(false);
        return;
      }

      //Check apakah lapornnya sudah dievaluasi belum (by report id)
      try {
        const evaluations = await getReportEvaluasi(report.id);

        if (!active) return;

        setHasEvaluations(evaluations.length > 0);

        //Check by id
        setEvaluatedByMe(
          evaluations.some(evaluation => evaluation.evaluator_id === user.id),
        );
      } catch (error) {
        console.error('Gagal mengambil evaluasi:', error);

        if (active) {
          setEvaluatedByMe(false);
          setHasEvaluations(false);
        }
      }
    }

    void checkEvaluations();

    return () => {
      active = false;
    };
  }, [report?.id, report?.status, user?.id]);

  //Untuk Timer Catatan
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  //Check Hak Akses
  const isTeacher = user?.role === USER_ROLE.GURU;
  const isStudent = user?.role === USER_ROLE.SISWA;
  const isStaff = user?.role === USER_ROLE.STAFF;
  const isAdmin = user?.role === USER_ROLE.ADMINISTRATOR;

  const isOwner =
    !!report?.reporter?.id && !!user?.id && report.reporter.id === user.id;

  // Hak akses evaluasi
  const isReportCompleted = report?.status === 'done';

  const canAccessEvaluation =
    isAdmin ||
    (isStudent && (isOwner || !!report?.votedByMe)) ||
    (isTeacher && (isOwner || !!report?.recommendedByMe)) ||
    (isStaff && isOwner);

  // Tampilkan banner evaluasi
  const showEvaluationBanner =
    !!report && isReportCompleted && canAccessEvaluation;
  const handleViewEvaluations = () => {
    if (!report) return;

    navigation.navigate('EvaluationReport', {
      reportId: report.id,
      reportTitle: report.title,
    });
  };
  const { submitEvaluasi } = useReportEvaluasi({
    onSuccess: async () => {
      setShowEvaluationSheet(false);
      await reload();
    },
  });

  // Hak akses tombol Edit dan Hapus -> Batas waktu edit laporan: 15 menit
  const editDeadline = report
    ? Date.parse(report.createdAt) + 15 * 60 * 1000
    : 0;

  const canStillEdit =
    !!report &&
    Number.isFinite(Date.parse(report.createdAt)) &&
    now < editDeadline;

  // Hak akses Edit
  const canEditReport = isAdmin || (isOwner && canStillEdit);

  // Hak akses Delete
  const canDeleteReport = isAdmin || isOwner;

  // Hak akses Tambah Catatan setelah 15 menit dan Check catatan sudah ada belum
  const canManageReportNote = isOwner && !isAdmin && !canStillEdit;
  const hasReportNote = !!report?.note;

  // Hak akses Vote
  const canVote =
    isStudent && report?.status === REPORT_STATUS.WAITING_VERIFICATION;

  // Hak akses Rekomendasi
  const canRecommend = isTeacher && report?.status !== REPORT_STATUS.REJECTED;

  // Hak akses Tolak
  const canReject =
    (isAdmin || isStaff) && report?.status !== REPORT_STATUS.REJECTED;

  // Komentar
  const canComment = isStudent;

  const handleCommentSubmit = async (text: string): Promise<boolean> => {
    const message = await submitComment(text);
    if (message) {
      setToast({
        visible: true,
        message,
        type: 'error',
      });
      return false;
    }
    return true;
  };

  const handleCommentUpdate = async (
    commentId: string,
    text: string,
  ): Promise<boolean> => {
    const message = await updateComment(commentId, text);
    if (message) {
      setToast({ visible: true, message, type: 'error' });
      return false;
    }
    setToast({
      visible: true,
      message: 'Komentar berhasil diperbarui.',
      type: 'success',
    });
    return true;
  };

  const handleCommentDelete = async (commentId: string): Promise<boolean> => {
    const message = await deleteComment(commentId);
    if (message) {
      setToast({ visible: true, message, type: 'error' });
      return false;
    }
    setToast({
      visible: true,
      message: 'Komentar berhasil dihapus.',
      type: 'success',
    });
    return true;
  };

  const handleVote = async () => {
    const message = await toggleVote();
    if (message) {
      setToast({
        visible: true,
        message,
        type: 'error',
      });
    }
  };

  const handleVotePress = () => {
    if (report?.votedByMe) {
      setShowUnvoteConfirm(true);
      return;
    }
    handleVote().catch(() => {});
  };

  const handleConfirmUnvote = async () => {
    const message = await toggleVote();
    if (message) {
      setToast({ visible: true, message, type: 'error' });
      return;
    }
    setShowUnvoteConfirm(false);
  };

  const handleRecommendation = async (reason: string) => {
    const message = await toggleRecommendation(reason);
    setShowRecommendSheet(false);
    if (message) {
      setToast({
        visible: true,
        message,
        type: 'error',
      });
    }
  };

  const handleRecommendationPress = () => {
    if (report?.recommendedByMe) {
      setShowRemoveRecommendationConfirm(true);
      return;
    }
    setShowRecommendSheet(true);
  };

  const handleConfirmRemoveRecommendation = async () => {
    const message = await toggleRecommendation();
    if (message) {
      setToast({ visible: true, message, type: 'error' });
      return;
    }
    setShowRemoveRecommendationConfirm(false);
  };

  const handleEdit = () => {
    if (!report || !canEditReport) return;

    navigation.navigate('EditReport', {
      reportId: report.id,
    });
  };

  const handleDelete = () => {
    if (!report || !canDeleteReport || deleting) return;
    setShowDeleteConfirm(true);
  };

  const handleConfirmDelete = async () => {
    const message = await deleteCurrentReport();

    if (message) {
      setShowDeleteConfirm(false);

      setToast({
        visible: true,
        message: message || 'Gagal menghapus laporan.',
        type: 'error',
      });

      return;
    }

    setShowDeleteConfirm(false);

    setToast({
      visible: true,
      message: 'Laporan berhasil dihapus.',
      type: 'success',
    });

    redirectTimerRef.current = setTimeout(() => {
      navigation.goBack();
    }, 1200);
  };

  const handleAddNote = async (noteText: string) => {
    if (!report || !canManageReportNote) return;

    try {
      await saveNote(report.id, noteText, noteMode);

      setShowNoteSheet(false);

      setToast({
        visible: true,
        message:
          noteMode === 'create'
            ? 'Catatan berhasil ditambahkan.'
            : 'Catatan berhasil diperbarui.',
        type: 'success',
      });
    } catch (err) {
      setToast({
        visible: true,
        message:
          err instanceof Error ? err.message : 'Gagal menyimpan catatan.',
        type: 'error',
      });
    }
  };

  const handleReject = () => {
    if (!report) return;
    setShowRejectConfirm(true);
  };

  const handleConfirmReject = async () => {
    setShowRejectConfirm(false);
    const message = await submitReject();
    if (message) {
      setToast({
        visible: true,
        message,
        type: 'error',
      });
    } else {
      setToast({
        visible: true,
        message: 'Laporan berhasil ditolak.',
        type: 'success',
      });
    }
  };

  const renderBody = () => {
    if (loading && !report) {
      return (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={palette.navy} />
        </View>
      );
    }
    if (error || !report) {
      return (
        <View className="flex-1 items-center justify-center gap-3 px-6">
          <Text className="text-center text-sm text-gray-500">
            {error ?? 'Laporan tidak ditemukan.'}
          </Text>
          <Pressable
            onPress={reload}
            accessibilityRole="button"
            className="min-h-[44px] justify-center rounded-lg bg-navy px-5 active:opacity-70"
          >
            <Text className="font-semibold text-white">Coba lagi</Text>
          </Pressable>
        </View>
      );
    }

    const progress = REPORT_PROGRESS[report.status];
    const hasTeacherBar =
      isTeacher && report.status === REPORT_STATUS.WAITING_VERIFICATION;
    const scrollContent = {
      paddingBottom: canVote || hasTeacherBar ? 24 : insets.bottom + 24,
    };

    return (
      <ScrollView contentContainerStyle={scrollContent}>
        <ReportGallery imageUrls={report.imageUrls} title={report.title} />
        <View
          style={{ backgroundColor: theme.surface }}
          className="-mt-6 gap-5 rounded-t-3xl px-5 pt-6"
        >
          //Check Evaluasi
          {showEvaluationBanner && (
            <EvaluationBanner
              hasEvaluated={evaluatedByMe}
              onAdd={() => setShowEvaluationSheet(true)}
              onView={handleViewEvaluations}
            />
          )}
          <View className="gap-2">
            <View className="flex-row items-start gap-3">
              <Text
                accessibilityRole="header"
                style={{ color: theme.textHeading }}
                className="flex-1 text-2xl font-bold"
              >
                {report.title}
              </Text>
              {report.location ? (
                <View
                  className="mt-1 rounded-md px-2 py-0.5"
                  style={{ backgroundColor: palette.infoBackground }}
                >
                  <Text className="text-xs font-semibold text-navy">
                    {report.location}
                  </Text>
                </View>
              ) : null}
            </View>
            {report.category ? (
              <Text className="text-xs font-medium text-primary">
                {report.category.name}
              </Text>
            ) : null}
            <Text
              style={{ color: theme.textSecondary }}
              className="text-sm leading-5"
            >
              {report.description}
            </Text>
            // Tampilkan Note
            {report.note && (
              <View className="mt-2 rounded-[8px] border border-primary bg-white px-4 py-2">
                <Text className="mb-2 text-base font-semibold">
                  Catatan Laporan
                </Text>

                <Text className="text-sm leading-6 text-gray-600">
                  {report.note.text}
                </Text>
              </View>
            )}
          </View>
          <DetailStats
            votes={report.votes}
            comments={report.comments}
            recommendations={report.recommendations}
            onRecommendationPress={handleShowRecommendations}
          />
          <ReporterCard
            name={report.reporter.name}
            roleLabel={formatReporterRole(
              report.reporter.role,
              report.reporter.className,
            )}
            avatarUrl={report.reporter.avatarUrl}
            date={formatIsoDate(report.createdAt)}
          />
          <View className="gap-4">
            <View className="flex-row items-center justify-between">
              <Text
                accessibilityRole="header"
                style={{ color: theme.textHeading }}
                className="text-lg font-bold"
              >
                Progres Laporan
              </Text>
              <View
                className="rounded-full px-3 py-0.5"
                style={{ backgroundColor: palette.infoBackground }}
              >
                <Text className="text-xs font-semibold text-primary">
                  {progress.percent}%
                </Text>
              </View>
            </View>
            <ReportProgress status={report.status} />
            <ReportTimeline events={report.timeline} color={progress.color} />
          </View>
          <CommentSection
            count={report.comments}
            userName={user?.displayName ?? ''}
            comments={comments}
            error={commentsError}
            canComment={canComment}
            submitting={submittingComment}
            currentUserId={isStudent ? user?.id : undefined}
            updatingCommentId={updatingCommentId}
            deletingCommentId={deletingCommentId}
            onSubmit={handleCommentSubmit}
            onUpdate={handleCommentUpdate}
            onDelete={handleCommentDelete}
            onRetry={reload}
          />
          <EvaluasiSheet
            visible={showEvaluationSheet}
            reportId={report?.id ?? null}
            reportTitle={report?.title ?? ''}
            onClose={() => setShowEvaluationSheet(false)}
            onSubmit={submitEvaluasi}
          />
        </View>
      </ScrollView>
    );
  };

  if (
    !loading &&
    (isNotFound ||
      (!report && error?.toLowerCase().includes('tidak ditemukan')))
  ) {
    return (
      <NotFoundScreen
        navigation={navigation}
        message="Laporan tidak ditemukan."
      />
    );
  }

  return (
    <View className="flex-1 bg-white">
      <ScreenHeader
        title="Detail Laporan"
        onBack={navigation.goBack}
        role={user?.role ?? null}
      />
      <View className="flex-1">{renderBody()}</View>
      {/* Tombol Vote untuk Siswa */}
      {report && canVote ? (
        <View
          className="bg-white px-5 pt-3"
          style={{ paddingBottom: insets.bottom + 12 }}
        >
          <Pressable
            onPress={handleVotePress}
            disabled={voting}
            accessibilityRole="button"
            accessibilityState={{
              busy: voting,
              selected: report.votedByMe,
            }}
            className={`min-h-[52px] items-center justify-center rounded-xl active:opacity-80 ${
              report.votedByMe ? 'border border-primary bg-white' : 'bg-primary'
            }`}
          >
            {voting ? (
              <ActivityIndicator
                color={report.votedByMe ? palette.brand : palette.white}
              />
            ) : (
              <Text
                className={`text-base font-semibold ${
                  report.votedByMe ? 'text-primary' : 'text-white'
                }`}
              >
                {report.votedByMe ? 'Batalkan Dukungan' : 'Dukung Laporan'}
              </Text>
            )}
          </Pressable>
        </View>
      ) : null}
      {/* Tombol Tolak untuk Admin dan Staff */}
      {report && canReject ? (
        <View
          className="bg-white px-5 pt-3"
          style={{ paddingBottom: insets.bottom + 12 }}
        >
          <Pressable
            onPress={handleReject}
            disabled={rejecting || recommending}
            accessibilityRole="button"
            accessibilityLabel="Tolak laporan"
            accessibilityState={{ busy: rejecting }}
            className="min-h-[52px] flex-row items-center justify-center gap-2 rounded-xl bg-red-600 active:opacity-70"
          >
            {rejecting ? (
              <ActivityIndicator color={palette.white} />
            ) : (
              <>
                <Text className="text-base font-bold text-white">✕</Text>
                <Text className="text-base font-semibold text-white">
                  Tolak
                </Text>
              </>
            )}
          </Pressable>
        </View>
      ) : null}
      {/* Tombol Rekomendasi untuk Guru */}
      {report && canRecommend ? (
        <View
          className="px-5 pt-3"
          style={{
            backgroundColor: palette.teacherPrimary,
            paddingBottom: insets.bottom + 12,
          }}
        >
          <Pressable
            onPress={handleRecommendationPress}
            disabled={recommending || rejecting}
            accessibilityRole="button"
            accessibilityLabel={
              report.recommendedByMe
                ? 'Batalkan rekomendasi'
                : 'Rekomendasikan laporan'
            }
            accessibilityState={{
              busy: recommending,
              selected: report.recommendedByMe,
            }}
            className="min-h-[52px] flex-row items-center justify-center gap-2 rounded-xl bg-white active:opacity-80"
          >
            {recommending ? (
              <ActivityIndicator color={palette.teacherPrimary} />
            ) : (
              <>
                <Image
                  source={checkIcon}
                  resizeMode="contain"
                  className="h-4 w-4"
                  style={{ tintColor: palette.teacherText }}
                />
                <Text
                  className="text-base font-semibold"
                  style={{ color: palette.teacherText }}
                >
                  {report.recommendedByMe ? 'Direkomendasikan' : 'Rekomendasi'}
                </Text>
              </>
            )}
          </Pressable>
        </View>
      ) : null}
      {/* Tombol Edit dan Hapus untuk Owner dan Admin */}
      {report && (canEditReport || canManageReportNote || canDeleteReport) ? (
        <View
          className="flex-row gap-3 bg-white px-5 pt-1"
          style={{
            backgroundColor: isTeacher ? palette.teacherPrimary : '#FFFFFF',
            paddingBottom: insets.bottom + 12,
          }}
        >
          {/* Edit Laporan */}
          {canEditReport ? (
            <Pressable
              onPress={handleEdit}
              accessibilityRole="button"
              className="min-h-[52px] flex-1 justify-center rounded-xl border px-4 active:opacity-70"
              style={{
                backgroundColor: theme.surface,
                borderColor: theme.primary,
              }}
            >
              <Text
                className="text-center font-semibold"
                style={{ color: theme.primary }}
              >
                Edit Laporan
              </Text>
            </Pressable>
          ) : null}

          {/* Tambah atau Edit Catatan */}
          {canManageReportNote ? (
            <Pressable
              onPress={() => {
                setNoteMode(hasReportNote ? 'edit' : 'create');
                setShowNoteSheet(true);
              }}
              accessibilityRole="button"
              className="min-h-[52px] flex-1 justify-center rounded-xl border px-4 active:opacity-70"
              style={{
                backgroundColor: theme.surface,
                borderColor: theme.primary,
              }}
            >
              <Text
                className="text-center font-semibold"
                style={{ color: theme.primary }}
              >
                {hasReportNote ? 'Edit Catatan' : '+ Catatan'}
              </Text>
            </Pressable>
          ) : null}

          {/* Hapus Catatan */}
          {canManageReportNote && hasReportNote ? (
            <Pressable
              onPress={() => setShowDeleteNoteConfirm(true)}
              accessibilityRole="button"
              className="min-h-[52px] flex-1 justify-center rounded-xl px-4 active:opacity-70"
              style={{ backgroundColor: theme.dangerSurface }}
            >
              <Text
                className="text-center font-semibold"
                style={{ color: theme.danger }}
              >
                Hapus Catatan
              </Text>
            </Pressable>
          ) : null}

          {/* Hapus Laporan */}
          {canDeleteReport ? (
            <Pressable
              onPress={handleDelete}
              accessibilityRole="button"
              className="min-h-[52px] flex-1 justify-center rounded-xl px-4 active:opacity-70"
              style={{ backgroundColor: theme.dangerSurface }}
            >
              <Text
                className="text-center font-semibold"
                style={{ color: theme.danger }}
              >
                Hapus Laporan
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {/* Sheet Rekomendasi */}
      <RecommendationSheet
        visible={showRecommendSheet}
        loading={recommending}
        onSubmit={reason => {
          handleRecommendation(reason).catch(() => {});
        }}
        onCancel={() => setShowRecommendSheet(false)}
      />
      {/* Untuk Tampilin semua Rekomendasi */}
      <RecommendationListModal
        visible={showRecommendationModal}
        loading={loadingRecommendations}
        recommendations={recommendationList}
        onClose={() => setShowRecommendationModal(false)}
      />
      <ReportNoteSheet
        visible={showNoteSheet}
        mode={noteMode}
        initialNote={report?.note?.text ?? ''}
        onClose={() => setShowNoteSheet(false)}
        onSave={handleAddNote}
        buttonColor={isTeacher ? palette.teacherPrimary : palette.primary}
      />
      <ConfirmationModal
        visible={showUnvoteConfirm}
        title="Batalkan Dukungan?"
        message="Yakin ingin membatalkan dukungan untuk laporan ini?"
        confirmLabel="Ya, Batalkan"
        cancelLabel="Kembali"
        tone="danger"
        loading={voting}
        onConfirm={() => {
          handleConfirmUnvote().catch(() => {});
        }}
        onCancel={() => setShowUnvoteConfirm(false)}
      />
      <ConfirmationModal
        visible={showRemoveRecommendationConfirm}
        title="Batalkan Rekomendasi?"
        message="Yakin ingin membatalkan rekomendasi untuk laporan ini?"
        confirmLabel="Ya, Batalkan"
        cancelLabel="Kembali"
        tone="danger"
        loading={recommending}
        onConfirm={() => {
          handleConfirmRemoveRecommendation().catch(() => {});
        }}
        onCancel={() => setShowRemoveRecommendationConfirm(false)}
      />
      {/* Konfirmasi Tolak */}
      <ConfirmationModal
        visible={showRejectConfirm}
        title="Tolak Laporan?"
        message="Apakah kamu yakin ingin menolak laporan ini?"
        confirmLabel="Ya, Tolak"
        cancelLabel="Batal"
        tone="danger"
        loading={rejecting}
        onConfirm={() => {
          handleConfirmReject().catch(() => {});
        }}
        onCancel={() => setShowRejectConfirm(false)}
      />
      {/* Konfirmasi Hapus Laporan */}
      <ConfirmationModal
        visible={showDeleteConfirm}
        title="Hapus Laporan?"
        message="Laporan yang dihapus tidak dapat dikembalikan. Yakin ingin menghapus?"
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        tone="danger"
        loading={deleting}
        onConfirm={() => {
          handleConfirmDelete().catch(() => {});
        }}
        onCancel={() => setShowDeleteConfirm(false)}
      />
      {/* Konfirmasi Hapus Catatan */}
      <ConfirmationModal
        visible={showDeleteNoteConfirm}
        title="Hapus Catatan?"
        message="Apakah kamu yakin ingin menghapus catatan laporan ini?"
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        tone="danger"
        loading={isDeleting}
        onConfirm={() => {
          handleConfirmDeleteNote().catch(() => {});
        }}
        onCancel={() => setShowDeleteNoteConfirm(false)}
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
