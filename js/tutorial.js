document.querySelectorAll(".copy-btn").forEach(button => {
  button.addEventListener("click", async () => {
    const code = button.previousElementSibling.innerText;

    try {
      await navigator.clipboard.writeText(code);
      button.textContent = "Copied!";
      setTimeout(() => button.textContent = "Copy code", 1500);
    } catch {
      button.textContent = "Copy unavailable";
    }
  });
});
