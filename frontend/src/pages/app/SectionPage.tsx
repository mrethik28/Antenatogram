import type { LucideIcon } from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader.tsx";
import { Card } from "../../components/ui/Card.tsx";
import { EmptyState } from "../../components/ui/Feedback.tsx";
import { useTitle } from "../../lib/useTitle.ts";

/** A section whose screens arrive in the next phase of the rebuild. */
export function SectionPage({
  title,
  description,
  icon,
  coming,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  coming: string;
}) {
  useTitle(title);
  return (
    <>
      <PageHeader title={title} description={description} />
      <Card>
        <EmptyState icon={icon} title="Being rebuilt">
          {coming}
        </EmptyState>
      </Card>
    </>
  );
}
