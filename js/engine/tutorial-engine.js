const escapeHTML = value =>
  String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);

async function startTutorial() {
  const response = await fetch("../data/python.json");

  if (!response.ok) {
    throw new Error("Could not load Python course database.");
  }

  const data = await response.json();
  const course = data.course;

  const lessons = course.chapters.flatMap(chapter =>
    chapter.lessons.map(lesson => ({
      ...lesson,
      chapter: chapter.title
    }))
  );

  const params = new URLSearchParams(window.location.search);
  const requestedId = params.get("lesson") || lessons[0].id;

  let currentIndex = lessons.findIndex(
    lesson => lesson.id === requestedId
  );

  if (currentIndex === -1) currentIndex = 0;

  const lesson = lessons[currentIndex];
  const previous = lessons[currentIndex - 1];
  const next = lessons[currentIndex + 1];

  document.title = `${lesson.title} | ${course.title}`;

  document.querySelector("#course-title").textContent = course.title;

  document.querySelector("#course-sidebar").innerHTML =
    course.chapters.map(chapter => {
      const isActiveChapter = chapter.lessons.some(item => item.id === lesson.id);
      const completedCount = chapter.lessons.filter(item => isLessonComplete(item.id)).length;

      return `
        <details class="chapter-group" ${isActiveChapter ? "open" : ""}>
          <summary>
            <span class="chapter-title">${escapeHTML(chapter.title)}</span>
            <span class="chapter-count">${completedCount}/${chapter.lessons.length}</span>
          </summary>
          ${chapter.lessons.map(item => `
            <a class="${item.id === lesson.id ? "active" : ""}"
               ${item.id === lesson.id ? 'aria-current="page"' : ""}
               href="?lesson=${encodeURIComponent(item.id)}">
              ${isLessonComplete(item.id) ? "✓ " : ""}${escapeHTML(item.title)}
            </a>
          `).join("")}
        </details>
      `;
    }).join("");

  const activeLink = document.querySelector("#course-sidebar a.active");
  if (activeLink) activeLink.scrollIntoView({ block: "nearest" });

  const sidebarToggle = document.querySelector("#sidebar-toggle");
  const sidebar = document.querySelector(".lesson-sidebar");

  if (sidebarToggle && sidebar) {
    sidebarToggle.addEventListener("click", () => {
      const isOpen = sidebar.classList.toggle("open");
      sidebarToggle.setAttribute("aria-expanded", String(isOpen));
      sidebarToggle.textContent = isOpen ? "Hide lessons ▴" : "Show lessons ▾";
    });
  }

  document.querySelector("#lesson-content").innerHTML = `
    <p class="lesson-label">${escapeHTML(lesson.chapter)} · LESSON ${currentIndex + 1}</p>

    <h1>${escapeHTML(lesson.title)}</h1>

    <div class="lesson-completion">
      <button id="complete-lesson-btn"
              class="complete-btn ${isLessonComplete(lesson.id) ? "is-complete" : ""}"
              ${isLessonComplete(lesson.id) ? "disabled" : ""}>
        ${isLessonComplete(lesson.id) ? "Completed ✓" : "Mark as Completed"}
      </button>
      <p class="completion-message" id="completion-message" role="status" hidden></p>
    </div>


    ${(lesson.sections || []).map(section => `
      <section class="lesson-section">
        <h2>${escapeHTML(section.heading)}</h2>

        ${(
          Array.isArray(section.content)
            ? section.content
            : section.content
              ? [section.content]
              : []
        ).map(paragraph =>
          `<p>${escapeHTML(paragraph)}</p>`
        ).join("")}

        ${section.code ? `
          <pre><code>${escapeHTML(section.code)}</code></pre>
          <button class="copy-btn">Copy code</button>
        ` : ""}

        ${section.output ? `
          <div class="output-box">
            <strong>Expected Output</strong>
            <pre>${escapeHTML(section.output)}</pre>
          </div>
        ` : ""}
      </section>
    `).join("")}

    ${lesson.practice ? `
      <section class="practice-section">
        <h2>Practice Questions</h2>
        <ol>
          ${lesson.practice.map(question =>
            `<li>${escapeHTML(question)}</li>`
          ).join("")}
        </ol>
      </section>
    ` : ""}

    <section class="practice-playground-section">
      <h2>Try It Yourself</h2>
      <p>Write Python code, run it, and check the output. You can edit or reset the starter code.</p>
      <div class="lesson-practice-editor"></div>
    </section>

    <nav class="lesson-navigation">
      ${previous
        ? `<a href="?lesson=${encodeURIComponent(previous.id)}">← Previous Lesson</a>`
        : `<span>Start of Course</span>`}

      ${next
        ? `<a href="?lesson=${encodeURIComponent(next.id)}">Next Lesson →</a>`
        : `<span>End of Course</span>`}
    </nav>
  `;

  const completeButton = document.querySelector("#complete-lesson-btn");

  if (completeButton) {
    completeButton.addEventListener("click", () => {
      markLessonComplete(lesson.id);

      // Confirm it was really stored (storage can be blocked, e.g. private mode)
      if (!isLessonComplete(lesson.id)) {
        const message = document.querySelector("#completion-message");
        message.textContent = "Your browser blocked saving progress, so this lesson was not saved.";
        message.hidden = false;
        return;
      }

      completeButton.textContent = "Completed ✓";
      completeButton.classList.add("is-complete");
      completeButton.disabled = true;

      // Update the sidebar right away (tick on the lesson and the chapter count)
      const activeLink = document.querySelector("#course-sidebar a.active");
      if (activeLink && !activeLink.textContent.trim().startsWith("✓")) {
        activeLink.textContent = "✓ " + activeLink.textContent.trim();
      }

      const activeChapter = activeLink && activeLink.closest("details");
      const countElement = activeChapter && activeChapter.querySelector(".chapter-count");
      if (countElement) {
        const chapterLinks = [...activeChapter.querySelectorAll("a")];
        const doneInChapter = chapterLinks.filter(link => link.textContent.trim().startsWith("✓")).length;
        countElement.textContent = `${doneInChapter}/${chapterLinks.length}`;
      }
    });
  }

  document.querySelectorAll(".copy-btn").forEach(button => {
    button.addEventListener("click", async () => {
      const code = button.previousElementSibling.querySelector("code").textContent;

      try {
        await navigator.clipboard.writeText(code);
        button.textContent = "Copied!";
        setTimeout(() => button.textContent = "Copy code", 1500);
      } catch {
        button.textContent = "Copy unavailable";
      }
    });
  });
}

startTutorial().catch(error => {
  console.error(error);
  document.querySelector("#lesson-content").textContent =
    "Unable to load this lesson. If you opened the file directly from your computer, " +
    "start a local server (python3 -m http.server) and open the page from http://localhost:8000.";
});
