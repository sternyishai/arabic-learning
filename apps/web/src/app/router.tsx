import { createHashRouter, redirect } from "react-router";
import { RootLayout } from "./RootLayout";
import { RootError, RouteError } from "./RouteError";
import { LessonLayout, loader as lessonLoader } from "../lessons/LessonLayout";
import { lastLessonId } from "../lessons/catalog";

/**
 * The whole URL scheme lives here:
 *
 *   #/                                   → redirects to #/<last lesson>/practice
 *   #/:lessonId                          → redirects to #/:lessonId/practice
 *   #/:lessonId/practice?topic=…&form=…  → PracticePage
 *   #/:lessonId/words                    → WordsPage
 *   #/:lessonId/progress                 → ProgressPage
 *   #/:lessonId/sentences?set=…          → SentencesPage (lessons that have sentences)
 *   #/:lessonId/endings?set=…&noun=…     → EndingsPage (lessons that have ending tables)
 *
 * A hash router, not a browser router: GitHub Pages serves only real files, so a reload of
 * /arabic-learning/lesson1/practice would 404, while everything after # stays in the browser.
 *
 * `lazy` loads a page's code the first time it is opened: each page is its own JS chunk.
 * A lazily loaded module provides `Component` (and could provide `loader`, `ErrorBoundary`, …).
 */
const Empty = () => null;

export const router = createHashRouter([
  {
    path: "/",
    Component: RootLayout,
    ErrorBoundary: RootError,
    HydrateFallback: () => null,
    children: [
      // Redirect-only routes: the loader always redirects, so the Component never shows.
      { index: true, loader: () => redirect(`/${lastLessonId()}/practice`), Component: Empty },
      {
        path: ":lessonId",
        loader: lessonLoader,
        Component: LessonLayout,
        ErrorBoundary: RouteError, // an unknown lesson shows the error under the header
        children: [
          { index: true, loader: ({ params }) => redirect(`/${params.lessonId}/practice`), Component: Empty },
          { path: "practice", lazy: { Component: async () => (await import("../features/practice/PracticePage")).PracticePage } },
          { path: "words", lazy: { Component: async () => (await import("../features/words/WordsPage")).WordsPage } },
          { path: "sentences", lazy: { Component: async () => (await import("../features/sentences/SentencesPage")).SentencesPage } },
          { path: "endings", lazy: { Component: async () => (await import("../features/endings/EndingsPage")).EndingsPage } },
          { path: "progress", lazy: { Component: async () => (await import("../features/progress/ProgressPage")).ProgressPage } },
        ],
      },
    ],
  },
]);
