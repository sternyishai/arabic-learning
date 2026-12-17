import { useCallback, useState } from "react";
import { data, Outlet, useLoaderData, useOutletContext, type LoaderFunctionArgs } from "react-router";
import type { Lesson } from "@arabic/lesson-types";
import { loadProgress, saveProgress, type Progress } from "../shared/progress";
import { findLesson, rememberLesson } from "./catalog";

/**
 * Runs before /:lessonId/* renders. `params.lessonId` is the ":lessonId" part of the URL.
 * Throwing a 404 here sends React Router to the nearest ErrorBoundary instead of rendering.
 */
export async function loader({ params }: LoaderFunctionArgs): Promise<Lesson> {
  const entry = findLesson(params.lessonId);
  if (!entry) throw data(`No lesson "${params.lessonId}"`, { status: 404 });
  rememberLesson(entry.id);
  return entry.load();
}

/** What every page under /:lessonId gets, through <Outlet context>. */
export interface LessonContext {
  lesson: Lesson;
  progress: Progress;
  setProgress: (p: Progress) => void;
}

/** Child pages call this instead of taking props. */
export const useLesson = () => useOutletContext<LessonContext>();

/**
 * The parent route of the three pages. Moving from lesson1 to lesson2 keeps this same component
 * mounted (only the param changed), so the state lives in <LessonState key={lesson.id}>:
 * a new key makes React throw the old state away and start from that lesson's saved progress.
 */
export function LessonLayout() {
  const lesson = useLoaderData<typeof loader>();
  return <LessonState key={lesson.id} lesson={lesson} />;
}

/** Owns the saved progress, so Practice and Progress share it. */
function LessonState({ lesson }: { lesson: Lesson }) {
  const [progress, setProgressState] = useState<Progress>(() => loadProgress(lesson.id));
  const setProgress = useCallback((p: Progress) => {
    saveProgress(lesson.id, p);
    setProgressState(p);
  }, [lesson.id]);

  return <Outlet context={{ lesson, progress, setProgress } satisfies LessonContext} />;
}
