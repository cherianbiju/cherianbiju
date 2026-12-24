import { readFile, writeFile } from 'node:fs/promises';

// Render the contribution calendar as a wave of light across the weeks.
export function renderWave(days, mode) {
  const dark = mode === 'dark';
  const colors = dark
    ? ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353']
    : ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39'];
  const text = dark ? '#e6edf3' : '#1f2328';
  const muted = dark ? '#8b949e' : '#59636e';
  const border = dark ? '#30363d' : '#d0d7de';
  const bg = dark ? '#0d1117' : '#ffffff';
  const ordered = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const weeks = [];
  for (const day of ordered) {
    const weekday = new Date(`${day.date}T00:00:00Z`).getUTCDay();
    if (!weeks.length || weekday === 0) weeks.push([]);
    weeks.at(-1).push({ ...day, weekday });
  }
  const step = 12, size = 9, left = 43, top = 48;
  const width = Math.max(700, left + weeks.length * step + 20);
  const cells = [];
  weeks.forEach((week, column) => week.forEach(day => {
    const count = day.contributionCount;
    const level = day.level ?? (count === 0 ? 0 : count < 3 ? 1 : count < 6 ? 2 : count < 10 ? 3 : 4);
    const x = left + column * step, y = top + day.weekday * step;
    // The translucent overlay travels left to right, then rests before repeating.
    const delay = (column * 0.055 + day.weekday * 0.025).toFixed(2);
    const detail = count == null ? `activity level ${level}` : `${count} contributions`;
    cells.push(`<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="2" fill="${colors[level]}"><title>${day.date}: ${detail}</title></rect>`);
    if (level > 0) cells.push(`<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="2" fill="#7ee787" opacity="0"><animate attributeName="opacity" values="0;0.65;0;0" keyTimes="0;0.12;0.28;1" begin="${delay}s" dur="5.8s" repeatCount="indefinite" /></rect>`);
  }));
  const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day, i) =>
    i % 2 ? '' : `<text x="9" y="${top + i * step + 8}" font-size="9" fill="${muted}">${day}</text>`).join('');
  const months = weeks.map((week, i) => {
    const day = week.find(d => d.date.endsWith('-01'));
    return day ? `<text x="${left + i * step}" y="40" font-size="10" fill="${muted}">${new Date(`${day.date}T00:00:00Z`).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })}</text>` : '';
  }).join('');
  const total = ordered.every(day => day.contributionCount != null)
    ? ordered.reduce((sum, day) => sum + day.contributionCount, 0) : null;
  const totalLabel = total == null ? 'Contribution calendar' : `${total.toLocaleString('en-US')} contributions`;
  const legend = colors.map((color, i) => `<rect x="${width - 99 + i * 14}" y="145" width="10" height="10" rx="2" fill="${color}" />`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 170" width="${width}" height="170" role="img" aria-label="GitHub contribution wave">
<rect x="1" y="1" width="${width - 2}" height="168" rx="12" fill="${bg}" stroke="${border}" />
<g font-family="Arial,Segoe UI,sans-serif"><text x="12" y="23" font-size="15" font-weight="600" fill="${text}">Contribution wave</text><text x="${width - 12}" y="23" text-anchor="end" font-size="12" fill="${muted}">${totalLabel}</text>${months}${labels}${cells.join('')}<text x="${width - 128}" y="153" font-size="10" fill="${muted}">Less</text>${legend}<text x="${width - 23}" y="153" font-size="10" fill="${muted}">More</text></g></svg>`;
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  const data = JSON.parse(await readFile('profile/data/github.json', 'utf8'));
  for (const mode of ['light', 'dark']) {
    await writeFile(`profile/cards/contribution-wave-${mode}.svg`, renderWave(data.calendar.days, mode));
  }
}
