import type { Metadata } from "next";
import LessonPage from "@/components/LessonPage";
import { LESSONS } from "@/lib/lessonList";

type Props = { params: Promise<{ day: string }> };

export const dynamicParams = false; // any other address is a page that does not exist
export const generateStaticParams = () => LESSONS.map((lesson) => ({ day: lesson.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { day } = await params, lesson = LESSONS.find((each) => each.slug === day)!;
  return { title: lesson.name, description: lesson.about };
}

export default async function Page({ params }: Props) {
  return <LessonPage slug={(await params).day} />;
}
