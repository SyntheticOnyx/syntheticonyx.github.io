/* Placeholder artwork drawn in code. Replace with real screenshots later. */
const svg = (body: string) =>
  `<svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true" fill="currentColor">${body}</svg>`;

export const art = {
  crystal: svg(`<g stroke="currentColor" stroke-opacity=".7"><path fill-opacity=".45" d="M590 60 700 190 590 250Z"/><path fill-opacity=".2" d="M590 60 480 190 590 250Z"/><path fill-opacity=".12" d="M480 190 590 250 590 440Z"/><path fill-opacity=".3" d="M700 190 590 250 590 440Z"/><path fill-opacity=".25" d="M430 270 470 330 440 420 400 340Z"/><path fill-opacity=".18" d="M730 290 770 350 735 410 710 350Z"/></g>`),
  orbit: svg(`<circle cx="580" cy="220" r="90" fill-opacity=".35"/><circle cx="550" cy="195" r="90" fill-opacity=".18"/><g fill="none" stroke="currentColor" stroke-opacity=".45"><ellipse cx="580" cy="220" rx="180" ry="55" transform="rotate(-18 580 220)"/><ellipse cx="580" cy="220" rx="260" ry="100" transform="rotate(-18 580 220)" stroke-dasharray="3 9"/></g><circle cx="750" cy="165" r="12"/><circle cx="380" cy="90" r="3"/><circle cx="700" cy="60" r="2"/><circle cx="470" cy="390" r="4"/>`),
  peaks: svg(`<circle cx="590" cy="190" r="80" fill-opacity=".6"/><path fill-opacity=".14" d="M250 500 480 220 610 370 690 270 800 400V500Z"/><path fill-opacity=".22" d="M150 500 380 330 500 420 650 300 800 470V500Z"/><path fill-opacity=".35" d="M0 500 260 410 430 470 620 390 800 500Z"/>`),
};
