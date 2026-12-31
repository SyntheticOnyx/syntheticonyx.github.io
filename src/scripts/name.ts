/* The name on the home page: its outline is drawn when the page opens and, now and then, letters
   flicker into wire frames and other characters. The looks are in global.css, under ".hub h1". */

/* seconds between one interference and the next, drawn at random every time */
const CALMEST = 15, BUSIEST = 5;

const GLYPHS = "acegnosuvxz0123456789<>=+*"; // narrow ones, so they fit where the letters go
const pick = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
const between = (a: number, b: number) => a + Math.random() * (b - a);

export function animateName(title: HTMLHeadingElement) {
  const name = title.textContent!.trim();

  /* one box per letter, "Onyx" keeping its colour; screen readers still hear the whole name */
  title.setAttribute("aria-label", name);
  const letters: HTMLSpanElement[] = [];
  for (const part of [...title.childNodes]) {
    const split = [...part.textContent!].map((char) => {
      const span = document.createElement("span");
      span.className = "ll";
      /* data-char feeds the second outline drawn beside a letter in wireframe */
      span.textContent = span.dataset.char = char;
      span.setAttribute("aria-hidden", "true");
      span.style.setProperty("--i", String(letters.length));
      letters.push(span);
      return span;
    });
    if (part instanceof HTMLElement) part.replaceChildren(...split);
    else part.replaceWith(...split);
  }
  const write = (i: number, char: string) => (letters[i].textContent = letters[i].dataset.char = char);

  /* a few letters turn into wire frames for a moment, or now and then all of them; three also change */
  const interfere = () => {
    const all = letters.map((_, i) => i).sort(() => Math.random() - 0.5);
    const whole = Math.random() < 0.22;
    (whole ? all : all.slice(0, 3)).forEach((i, n) => {
      const letter = letters[i];
      letter.style.width = `${letter.getBoundingClientRect().width}px`;
      letter.classList.add("wire");
      if (n < 3) {
        write(i, pick());
        setTimeout(() => write(i, name[i]), 110 + n * 50);
      }
      setTimeout(() => {
        letter.classList.remove("wire");
        write(i, name[i]);
        letter.style.width = "";
      }, whole ? between(360, 520) : 260 + n * 70);
    });
    wait();
  };
  const wait = () => setTimeout(interfere, between(BUSIEST, CALMEST) * 1000);

  title.dataset.anim = "trace";
  /* once drawn, the tracing is let go: it would otherwise hold the letters filled */
  setTimeout(() => {
    title.dataset.anim = "idle";
    wait();
  }, 1500 + (letters.length - 1) * 90);
}
