document.addEventListener("DOMContentLoaded", () => {

  // Smooth navigation
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener("click", event => {
      const target = document.querySelector(link.getAttribute("href"));

      if (target) {
        event.preventDefault();
        target.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      }
    });
  });

  // Course card interaction
  document.querySelectorAll(".course-card").forEach(card => {
    card.addEventListener("mouseenter", () => {
      card.style.transition = "transform 0.25s ease";
    });
  });

  console.log("ANVESAR homepage initialized.");
});

// ANVESAR Learning Dashboard
// Course totals are read from data/python.json so they can never go out of date.
// The numbers written in index.html are only a fallback (no JavaScript, or the
// file could not be loaded, for example when index.html is opened without a server).
async function loadPythonCourseStats() {
  const response = await fetch("data/python.json");

  if (!response.ok) {
    throw new Error("Could not load course data.");
  }

  const { course } = await response.json();
  const lessonIds = course.chapters.flatMap(chapter =>
    chapter.lessons.map(lesson => lesson.id)
  );

  return {
    chapters: course.chapters.length,
    lessons: lessonIds.length,
    lessonIds
  };
}

function renderDashboard(progress) {
  const remaining = Math.max(0, progress.total - progress.completed);

  document.querySelector("#dashboard-completed").textContent = progress.completed;
  document.querySelector("#dashboard-total").textContent = progress.total;
  document.querySelector("#dashboard-percentage").textContent =
    progress.percentage + "%";
  document.querySelector("#dashboard-remaining").textContent = remaining;
  document.querySelector("#dashboard-progress-fill").style.width =
    progress.percentage + "%";
}

document.addEventListener("DOMContentLoaded", async () => {
  const completedElement = document.querySelector("#dashboard-completed");

  if (!completedElement || typeof getCourseProgress !== "function") {
    return;
  }

  // Fallback first (uses the totals already written in the page)
  const fallbackTotal = Number(document.querySelector("#dashboard-total").textContent) || 0;
  renderDashboard(getCourseProgress(fallbackTotal));

  try {
    const stats = await loadPythonCourseStats();

    renderDashboard(getCourseProgress(stats.lessons, stats.lessonIds));

    const setText = (selector, value) => {
      const element = document.querySelector(selector);
      if (element) element.textContent = value;
    };

    setText("#stat-python-chapters", stats.chapters);
    setText("#stat-python-lessons", stats.lessons);
    setText("#card-python-chapters", `${stats.chapters} Chapters`);
    setText("#card-python-lessons", `${stats.lessons} Lessons`);
  } catch (error) {
    console.warn("ANVESAR: using fallback course totals.", error);
  }
});

// ANVESAR STREAK DASHBOARD
document.addEventListener("DOMContentLoaded", () => {
  if (typeof getLearningStreak !== "function") return;

  const streak = getLearningStreak();

  const current = document.querySelector("#dashboard-streak");
  const best = document.querySelector("#dashboard-best-streak");

  if (current) current.textContent = streak.current + (streak.current === 1 ? " Day" : " Days");
  if (best) best.textContent = streak.best + (streak.best === 1 ? " Day" : " Days");
});



// ANVESAR — GITHUB STYLE ACTIVITY HEATMAP
function renderActivityHeatmap() {
  const calendar = document.querySelector("#activity-calendar-grid");
  if (!calendar || typeof getProgress !== "function") return;

  const learningDates = new Set(getProgress().learningDates);
  const today = new Date();
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const start = new Date(end);
  start.setDate(start.getDate() - 29);

  const gridStart = new Date(start);
  gridStart.setDate(gridStart.getDate() - gridStart.getDay());

  const gridEnd = new Date(end);
  gridEnd.setDate(gridEnd.getDate() + (6 - gridEnd.getDay()));

  const weeks = [];
  let week = [];
  let cursor = new Date(gridStart);

  while (cursor <= gridEnd) {
    const date = new Date(cursor);
    const key = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0")
    ].join("-");

    const inRange = date >= start && date <= end;
    const active = inRange && learningDates.has(key);
    const isToday = date.getTime() === end.getTime();

    week.push(inRange
      ? `<div class="activity-cell ${active ? "active" : ""} ${isToday ? "today" : ""}"
             title="${key} — ${active ? "Learning activity" : "No activity"}"
             aria-label="${key}"></div>`
      : `<div class="activity-cell empty"></div>`
    );

    if (date.getDay() === 6) {
      weeks.push({ month: date.getMonth(), cells: week });
      week = [];
    }

    cursor.setDate(cursor.getDate() + 1);
  }

  const weekdayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  calendar.innerHTML = `
    <div class="heatmap-weekdays">
      ${weekdayLabels.map(day => `<span>${day}</span>`).join("")}
    </div>
    <div class="heatmap-weeks">
      ${weeks.map((item, index) => {
        const firstDate = new Date(gridStart);
        firstDate.setDate(firstDate.getDate() + index * 7);

        const monthLabel =
          index === 0 || firstDate.getMonth() !== weeks[index - 1].month
            ? firstDate.toLocaleDateString("en-US", { month: "short" })
            : "";

        return `
          <div class="heatmap-week">
            <span class="heatmap-month">${monthLabel}</span>
            ${item.cells.join("")}
          </div>
        `;
      }).join("")}
    </div>
  `;
}

document.addEventListener("DOMContentLoaded", renderActivityHeatmap);

document.addEventListener("anvesar:refresh-heatmap", renderActivityHeatmap);

// ANVESAR — LIVE DASHBOARD SYNCHRONIZATION
async function refreshAnvesarDashboard() {
  if (typeof getProgress !== "function") return;

  try {
    const stats = await loadPythonCourseStats();
    renderDashboard(getCourseProgress(stats.lessons, stats.lessonIds));
  } catch (error) {
    console.warn("ANVESAR: dashboard refresh using fallback totals.", error);
    const total = Number(document.querySelector("#dashboard-total")?.textContent) || 0;
    if (total) renderDashboard(getCourseProgress(total));
  }

  if (typeof getLearningStreak === "function") {
    const streak = getLearningStreak();
    const current = document.querySelector("#dashboard-streak");
    const best = document.querySelector("#dashboard-best-streak");

    if (current) current.textContent = `${streak.current} ${streak.current === 1 ? "Day" : "Days"}`;
    if (best) best.textContent = `${streak.best} ${streak.best === 1 ? "Day" : "Days"}`;
  }

  renderActivityHeatmap();
}

window.addEventListener("pageshow", refreshAnvesarDashboard);

window.addEventListener("storage", event => {
  if (event.key === "startgrow_learning_progress") {
    refreshAnvesarDashboard();
  }
});
