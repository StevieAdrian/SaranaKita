import { apiClient } from '@/services/api';
import type { UserRole } from '@/services/auth';
import type { ReportStatus } from './feed.api';
import type { UpdateReportStatusName } from './status.constants';

export type ReportTimelineEvent = {
  readonly type: 'created' | ReportStatus;
  readonly at: string;
};

export type ReportComment = {
  readonly id: string;
  readonly reportId: string;
  readonly userId: string;
  readonly authorName: string;
  readonly authorRole: UserRole | null;
  readonly avatarUrl: string | null;
  readonly commentText: string;
  readonly createdAt: string;
};

export type ReportEngagementPerson = {
  readonly id: string;
  readonly name: string;
  readonly avatarUrl: string | null;
  readonly reason?: string | null;
  readonly createdAt: string;
};

export function getReportVotes(id: string): Promise<ReportEngagementPerson[]> {
  return apiClient.get(`/reports/${encodeURIComponent(id)}/votes`);
}

export function getReportRecommendations(
  id: string,
): Promise<ReportEngagementPerson[]> {
  return apiClient.get(`/reports/${encodeURIComponent(id)}/recommendations`);
}

export type ReportDetail = {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly location: string;
  readonly brokenDate: string | null;
  readonly category: { readonly id: string; readonly name: string } | null;
  readonly status: ReportStatus;
  readonly imageUrls: readonly string[];
  readonly reporter: {
    readonly id: string; //baru ditambah
    readonly name: string;
    readonly role: UserRole | null;
    readonly className: string | null;
    readonly avatarUrl: string | null;
  };
  readonly createdAt: string;
  readonly votes: number;
  readonly comments: number;
  readonly recommendations: number;
  readonly priorityScore: number;
  readonly votedByMe: boolean;
  readonly verifiedBy: string | null;
  readonly rejectedBy: string | null;
  readonly updatedBy: string | null;
  readonly recommendedByMe: boolean;
  readonly timeline: readonly ReportTimelineEvent[];
  readonly note: {
    readonly id: string;
    readonly authorId: string;
    readonly text: string;
    readonly createdAt: string;
  } | null;
};

export function getReportDetail(id: string): Promise<ReportDetail> {
  return apiClient.get<ReportDetail>(`/reports/${encodeURIComponent(id)}`);
}

export function getReportComments(id: string): Promise<ReportComment[]> {
  return apiClient.get<ReportComment[]>(
    `/reports/${encodeURIComponent(id)}/comments`,
  );
}

export function createReportComment(
  id: string,
  commentText: string,
): Promise<ReportComment> {
  return apiClient.post<ReportComment>(
    `/reports/${encodeURIComponent(id)}/comments`,
    { commentText },
  );
}

export function updateReportComment(
  reportId: string,
  commentId: string,
  commentText: string,
): Promise<ReportComment> {
  return apiClient.patch<ReportComment>(
    `/reports/${encodeURIComponent(reportId)}/comments/${encodeURIComponent(commentId)}`,
    { commentText },
  );
}

export function deleteReportComment(
  reportId: string,
  commentId: string,
): Promise<{ id: string }> {
  return apiClient.delete<{ id: string }>(
    `/reports/${encodeURIComponent(reportId)}/comments/${encodeURIComponent(commentId)}`,
  );
}

export type RejectReportResult = {
  readonly reportId: string;
  readonly status: string;
};

export function rejectReport(id: string): Promise<RejectReportResult> {
  return apiClient.post<RejectReportResult>(
    `/reports/${encodeURIComponent(id)}/reject`,
  );
}

export type UpdateReportStatusInput = {
  readonly statusName: UpdateReportStatusName;
};

export function updateReportStatus(
  id: string,
  input: UpdateReportStatusInput,
): Promise<ReportDetail> {
  return apiClient.patch<ReportDetail>(
    `/reports/${encodeURIComponent(id)}/status`,
    input,
  );
}
