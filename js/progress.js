const ANVESAR_PROGRESS_KEY = "startgrow_learning_progress";

function createEmptyProgress() {
  return {
    completedLessons: [],
    learningDates: []
  };
}

// Never trust stored data: it can be edited, corrupted or from an older version.
// Anything that is not the expected shape is dropped; unknown extra keys are kept.
function sanitizeProgress(raw) {
  const progress = createEmptyProgress();

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return progress;
  }

  if (Array.isArray(raw.completedLessons)) {
    progress.completedLessons = [...new Set(
      raw.completedLessons.filter(id => typeof id === "string" && id.length > 0)
    )];
  }

  if (Array.isArray(raw.learningDates)) {
    progress.learningDates = [...new Set(
      raw.learningDates.filter(date => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date))
    )];
  }

  return { ...raw, ...progress };
}

function getProgress() {
  try {
    return sanitizeProgress(
      JSON.parse(localStorage.getItem(ANVESAR_PROGRESS_KEY))
    );
  } catch {
    return createEmptyProgress();
  }
}

// Returns true when saved, false when the browser blocked or rejected storage.
function saveProgress(progress) {
  try {
    localStorage.setItem(
      ANVESAR_PROGRESS_KEY,
      JSON.stringify(progress)
    );
    return true;
  } catch (error) {
    console.warn("ANVESAR: progress could not be saved.", error);
    return false;
  }
}

function markLessonComplete(lessonId) {
  const progress = getProgress();

  if (!progress.completedLessons.includes(lessonId)) {
    progress.completedLessons.push(lessonId);
  }

  const today = new Date().toLocaleDateString("en-CA");

  if (!progress.learningDates.includes(today)) {
    progress.learningDates.push(today);
  }

  saveProgress(progress);
  return progress;
}

function isLessonComplete(lessonId) {
  return getProgress().completedLessons.includes(lessonId);
}

// validLessonIds (optional): only lessons that still exist in the course are
// counted, so removed or renamed lessons can never push progress above 100%.
function getCourseProgress(totalLessons, validLessonIds) {
  const progress = getProgress();

  const completed = Array.isArray(validLessonIds)
    ? progress.completedLessons.filter(id => validLessonIds.includes(id)).length
    : progress.completedLessons.length;

  return {
    completed,
    total: totalLessons,
    percentage: totalLessons
      ? Math.min(100, Math.round((completed / totalLessons) * 100))
      : 0
  };
}

console.log("ANVESAR Progress System Ready");

// ANVESAR LEARNING STREAK
function getLearningStreak() {
  const dates = [...new Set(getProgress().learningDates)].sort().reverse();

  if (!dates.length) {
    return { current: 0, best: 0 };
  }

  const toDate = value => {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day));
  };

  const today = new Date();
  const todayKey = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0")
  ].join("-");

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const yesterdayKey = [
    yesterday.getFullYear(),
    String(yesterday.getMonth() + 1).padStart(2, "0"),
    String(yesterday.getDate()).padStart(2, "0")
  ].join("-");

  let current = 0;

  if (dates[0] === todayKey || dates[0] === yesterdayKey) {
    let expected = toDate(dates[0]);

    for (const date of dates) {
      if (toDate(date).getTime() !== expected.getTime()) break;
      current++;
      expected.setUTCDate(expected.getUTCDate() - 1);
    }
  }

  let best = 0;
  let streak = 0;
  let previous = null;

  for (const date of [...dates].reverse()) {
    const currentDate = toDate(date);

    if (previous && previous.getTime() === currentDate.getTime() - 86400000) {
      streak++;
    } else {
      streak = 1;
    }

    best = Math.max(best, streak);
    previous = currentDate;
  }

  return { current, best };
}
