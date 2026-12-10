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
    course.chapters.map(chapter => `
      <h3>${escapeHTML(chapter.title)}</h3>
      ${chapter.lessons.map(item => `
        <a class="${item.id === lesson.id ? "active" : ""}"
           href="?lesson=${encodeURIComponent(item.id)}">
          ${escapeHTML(item.title)}
        </a>
      `).join("")}
    `).join("");

  document.querySelector("#lesson-content").innerHTML = `
    <p class="lesson-label">${escapeHTML(lesson.chapter)} · LESSON ${currentIndex + 1}</p>

    <h1>${escapeHTML(lesson.title)}</h1>

    ${lesson.sections.map(section => `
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

    <nav class="lesson-navigation">
      ${previous
        ? `<a href="?lesson=${encodeURIComponent(previous.id)}">← Previous Lesson</a>`
        : `<span>Start of Course</span>`}

      ${next
        ? `<a href="?lesson=${encodeURIComponent(next.id)}">Next Lesson →</a>`
        : `<span>End of Course</span>`}
    </nav>
  `;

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
    "Unable to load the tutorial. Check the local server and database.";
});
