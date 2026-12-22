import { StudentPreview } from "@/ui/patterns/trainer/student-preview";

export default async function StudentModePreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="mx-auto w-full max-w-5xl py-2">
      <StudentPreview studentId={id} />
    </div>
  );
}
