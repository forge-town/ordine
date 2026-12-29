import { JobDetailPageContent } from "./JobDetailPageContent";

export interface JobDetailPageProps {
  jobId: string;
}

export const JobDetailPage = ({ jobId }: JobDetailPageProps) => (
  <JobDetailPageContent jobId={jobId} />
);
