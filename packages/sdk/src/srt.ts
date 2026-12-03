export interface Cue {
  index: number;
  start: number;
  end: number;
  text: string;
}

function parseTime(value: string): number {
  const match = value.trim().match(/^(\d+):(\d{2}):(\d{2})[.,](\d{1,3})$/);
  if (!match) throw new Error(`invalid SRT timestamp: ${value}`);
  const [, hours, minutes, seconds, millis] = match;
  return Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds) + Number(millis.padEnd(3, '0')) / 1000;
}

function formatTime(seconds: number): string {
  const total = Math.max(0, Math.round(seconds * 1000));
  const millis = total % 1000;
  const secs = Math.floor(total / 1000) % 60;
  const mins = Math.floor(total / 60000) % 60;
  const hours = Math.floor(total / 3600000);
  const pad = (value: number, width = 2) => String(value).padStart(width, '0');
  return `${pad(hours)}:${pad(mins)}:${pad(secs)},${pad(millis, 3)}`;
}

export function parseSrt(input: string): Cue[] {
  const text = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const blocks = text
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  const cues: Cue[] = [];
  for (const block of blocks) {
    const lines = block.split('\n');
    let cursor = 0;
    let index = cues.length + 1;
    if (/^\d+$/.test(lines[0].trim())) {
      index = Number(lines[0].trim());
      cursor = 1;
    }
    const match = lines[cursor]?.match(/^(.+?)\s*-->\s*(.+?)$/);
    if (!match) throw new Error(`invalid SRT cue: ${lines[0] ?? ''}`);
    const start = parseTime(match[1]);
    const end = parseTime(match[2].split(/\s+/)[0]);
    if (end < start) throw new Error(`cue end precedes start: ${lines[cursor]}`);
    cues.push({ index, start, end, text: lines.slice(cursor + 1).join('\n') });
  }
  return cues;
}

export function formatSrt(cues: Cue[]): string {
  return (
    cues
      .map((cue, position) => `${cue.index || position + 1}\n${formatTime(cue.start)} --> ${formatTime(cue.end)}\n${cue.text}`)
      .join('\n\n') + '\n'
  );
}
