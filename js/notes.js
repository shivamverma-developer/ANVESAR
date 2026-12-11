"use strict";

async function loadNotesLibrary() {
  const grid = document.getElementById("chapter-grid");
  const error = document.getElementById("notes-error");

  try {
    const response = await fetch("../data/python.json");

    if (!response.ok) {
      throw new Error("Course data request failed.");
    }

    const data = await response.json();
    const course = data.course;

    if (!course || !Array.isArray(course.chapters)) {
      throw new Error("Invalid course data.");
    }

    const chapters = course.chapters;
    const totalLessons = chapters.reduce(
      (total, chapter) => total + (Array.isArray(chapter.lessons) ? chapter.lessons.length : 0),
      0
    );

    document.getElementById("chapter-total").textContent = chapters.length;
    document.getElementById("lesson-total").textContent = totalLessons;
    document.getElementById("chapter-count").textContent =
      `${chapters.length} CHAPTERS`;

    const fragment = document.createDocumentFragment();

    chapters.forEach((chapter, index) => {
      const number = String(index + 1).padStart(2, "0");
      const card = document.createElement("article");
      card.className = "chapter-card";

      const chapterNumber = document.createElement("span");
      chapterNumber.className = "chapter-number";
      chapterNumber.textContent = `CHAPTER ${number}`;

      const title = document.createElement("h3");
      title.textContent = chapter.title || `Chapter ${number}`;

      const details = document.createElement("p");
      const lessonCount = Array.isArray(chapter.lessons) ? chapter.lessons.length : 0;
      details.textContent = `${lessonCount} Lessons · PDF Notes`;

      const link = document.createElement("a");
      link.className = "chapter-download";
      link.href = `../assets/notes/python-chapter-${number}.pdf`;
      link.download = `ANVESAR-Python-Chapter-${number}.pdf`;
      link.textContent = "Download PDF ↓";
      link.setAttribute("aria-label", `Download notes for ${chapter.title || `chapter ${number}`}`);

      card.append(chapterNumber, title, details, link);
      fragment.appendChild(card);
    });

    grid.replaceChildren(fragment);
  } catch (err) {
    console.error("Notes library error:", err);
    grid.replaceChildren();
    error.hidden = false;
  }
}

loadNotesLibrary();
