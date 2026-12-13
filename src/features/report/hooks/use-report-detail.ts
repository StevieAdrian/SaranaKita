import { useCallback, useEffect, useRef, useState } from 'react';
import { toUserMessage } from '@/services/api';
import { COMMENT_MAX_LENGTH } from '../constants';
import { REPORT_STATUS } from '@/services/report/status.constants';
import {
  getReportDetail,
  createReportComment,
  getReportComments,
  updateReportComment,
  deleteReportComment,
  unvoteReport,
  voteReport,
  recommendReport,
  removeRecommendation,
  rejectReport as rejectReportApi,
  updateReportStatus as updateReportStatusApi,
  deleteReport,
  type ReportDetail,
  type ReportComment,
  type UpdateReportStatusInput,
} from '@/services/report';

export type UseReportDetail = {
  readonly report: ReportDetail | null;
  readonly loading: boolean;
  readonly error: string | null;
  readonly isNotFound: boolean;
  readonly voting: boolean;
  readonly recommending: boolean;
  readonly rejecting: boolean;
  readonly comments: readonly ReportComment[];
  readonly commentsError: string | null;
  readonly submittingComment: boolean;
  readonly updatingCommentId: string | null;
  readonly deletingCommentId: string | null;
  readonly changingStatus: boolean;
  readonly reload: () => void;
  readonly toggleVote: () => Promise<string | null>;
  readonly toggleRecommendation: (reason?: string) => Promise<string | null>;
  readonly submitReject: () => Promise<string | null>;
  readonly submitComment: (text: string) => Promise<string | null>;
  readonly updateComment: (
    commentId: string,
    text: string,
  ) => Promise<string | null>;
  readonly deleteComment: (commentId: string) => Promise<string | null>;
  readonly changeStatus: (
    input: UpdateReportStatusInput,
  ) => Promise<string | null>;
  readonly deleting: boolean;
  readonly deleteCurrentReport: () => Promise<string | null>;
};

export function useReportDetail(reportId: string): UseReportDetail {
  const [report, setReport] = useState<ReportDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);
  const [voting, setVoting] = useState(false);
  const [recommending, setRecommending] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [comments, setComments] = useState<ReportComment[]>([]);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [updatingCommentId, setUpdatingCommentId] = useState<string | null>(
    null,
  );
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(
    null,
  );
  const [changingStatus, setChangingStatus] = useState(false);
  const submittingCommentRef = useRef(false);
  const requestId = useRef(0);
  const [deleting, setDeleting] = useState(false);

  const reload = useCallback(() => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    setIsNotFound(false);
    getReportDetail(reportId)
      .then(detail => {
        if (id === requestId.current) {
          setReport(detail);
        }
      })
      .catch(err => {
        if (id === requestId.current) {
          const userMsg = toUserMessage(err);
          setError(userMsg);
          const status = (err as any)?.status ?? (err as any)?.response?.status;
          if (
            status === 404 ||
            userMsg.toLowerCase().includes('tidak ditemukan') ||
            userMsg.toLowerCase().includes('not found')
          ) {
            setIsNotFound(true);
          }
        }
      })
      .finally(() => {
        if (id === requestId.current) {
          setLoading(false);
        }
      });
    setCommentsError(null);
    getReportComments(reportId)
      .then(items => {
        if (id === requestId.current) {
          setComments(current => {
            const merged = new Map(current.map(item => [item.id, item]));
            items.forEach(item => merged.set(item.id, item));
            return [...merged.values()].sort((a, b) =>
              a.createdAt.localeCompare(b.createdAt),
            );
          });
        }
      })
      .catch(err => {
        if (id === requestId.current) {
          setCommentsError(toUserMessage(err));
        }
      });
  }, [reportId]);

  useEffect(() => {
    reload();
  }, [reload]);

  const toggleVote = useCallback(async (): Promise<string | null> => {
    if (!report || voting) {
      return null;
    }
    setVoting(true);
    try {
      const result = report.votedByMe
        ? await unvoteReport(report.id)
        : await voteReport(report.id);
      setReport(current =>
        current
          ? {
              ...current,
              votes: result.votes,
              votedByMe: result.votedByMe,
              priorityScore: result.priorityScore,
            }
          : current,
      );
      return null;
    } catch (err) {
      return toUserMessage(err);
    } finally {
      setVoting(false);
    }
  }, [report, voting]);

  const toggleRecommendation = useCallback(
    async (reason?: string): Promise<string | null> => {
      if (!report || recommending) {
        return null;
      }
      const normalizedReason = reason?.trim() ?? '';
      if (!report.recommendedByMe) {
        if (normalizedReason.length < 10) {
          return 'Alasan rekomendasi minimal 10 karakter.';
        }
        if (normalizedReason.length > 300) {
          return 'Alasan rekomendasi maksimal 300 karakter.';
        }
      }
      setRecommending(true);
      try {
        const result = report.recommendedByMe
          ? await removeRecommendation(report.id)
          : await recommendReport(report.id, normalizedReason);
        setReport(current =>
          current
            ? {
                ...current,
                recommendations: result.recommendations,
                recommendedByMe: result.recommendedByMe,
                priorityScore: result.priorityScore,
              }
            : current,
        );
        return null;
      } catch (err) {
        return toUserMessage(err);
      } finally {
        setRecommending(false);
      }
    },
    [report, recommending],
  );

  const submitReject = useCallback(async (): Promise<string | null> => {
    if (!report || rejecting) {
      return null;
    }
    setRejecting(true);
    try {
      await rejectReportApi(report.id);
      setReport(current =>
        current ? { ...current, status: REPORT_STATUS.REJECTED } : current,
      );

      return null;
    } catch (err) {
      return toUserMessage(err);
    } finally {
      setRejecting(false);
    }
  }, [report, rejecting]);

  const submitComment = useCallback(
    async (text: string): Promise<string | null> => {
      if (!report || submittingCommentRef.current) {
        return null;
      }
      const commentText = text.trim();
      if (!commentText || commentText.length > COMMENT_MAX_LENGTH) {
        return `Komentar harus berisi 1 sampai ${COMMENT_MAX_LENGTH} karakter.`;
      }
      submittingCommentRef.current = true;
      setSubmittingComment(true);
      try {
        const created = await createReportComment(report.id, commentText);
        setComments(current => [...current, created]);
        setReport(current =>
          current ? { ...current, comments: current.comments + 1 } : current,
        );
        setCommentsError(null);
        return null;
      } catch (err) {
        return toUserMessage(err);
      } finally {
        submittingCommentRef.current = false;
        setSubmittingComment(false);
      }
    },
    [report, submittingComment],
  );

  const updateComment = useCallback(
    async (commentId: string, text: string): Promise<string | null> => {
      if (!report || updatingCommentId || deletingCommentId) {
        return null;
      }
      const commentText = text.trim();
      if (!commentText || commentText.length > COMMENT_MAX_LENGTH) {
        return `Komentar harus berisi 1 sampai ${COMMENT_MAX_LENGTH} karakter.`;
      }

      setUpdatingCommentId(commentId);
      try {
        const updated = await updateReportComment(
          report.id,
          commentId,
          commentText,
        );
        setComments(current =>
          current.map(comment =>
            comment.id === updated.id ? updated : comment,
          ),
        );
        setCommentsError(null);
        return null;
      } catch (err) {
        return toUserMessage(err);
      } finally {
        setUpdatingCommentId(null);
      }
    },
    [deletingCommentId, report, updatingCommentId],
  );

  const deleteComment = useCallback(
    async (commentId: string): Promise<string | null> => {
      if (!report || deletingCommentId || updatingCommentId) {
        return null;
      }

      setDeletingCommentId(commentId);
      try {
        await deleteReportComment(report.id, commentId);
        setComments(current =>
          current.filter(comment => comment.id !== commentId),
        );
        setReport(current =>
          current
            ? { ...current, comments: Math.max(0, current.comments - 1) }
            : current,
        );
        setCommentsError(null);
        return null;
      } catch (err) {
        return toUserMessage(err);
      } finally {
        setDeletingCommentId(null);
      }
    },
    [deletingCommentId, report, updatingCommentId],
  );

  const changeStatus = useCallback(
    async (input: UpdateReportStatusInput): Promise<string | null> => {
      if (!report || changingStatus) {
        return null;
      }
      setChangingStatus(true);
      try {
        const updated = await updateReportStatusApi(report.id, input);
        setReport(updated);
        setCommentsError(null);
        return null;
      } catch (err) {
        return toUserMessage(err);
      } finally {
        setChangingStatus(false);
      }
    },
    [report, changingStatus],
  );
  const deleteCurrentReport = useCallback(async (): Promise<string | null> => {
    if (!report || deleting) {
      return null;
    }

    setDeleting(true);

    try {
      await deleteReport(report.id);
      return null;
    } catch (err) {
      return toUserMessage(err);
    } finally {
      setDeleting(false);
    }
  }, [report, deleting]);

  return {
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
    changingStatus,
    reload,
    toggleVote,
    toggleRecommendation,
    submitReject,
    submitComment,
    updateComment,
    deleteComment,
    changeStatus,
    deleteCurrentReport,
  };
}
