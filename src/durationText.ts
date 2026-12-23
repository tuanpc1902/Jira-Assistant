/** Reads "1h 30m", "1h30", "1:30", "1.5h", "90m" or a plain number of hours. Returns seconds, or 0 when it is not between 1 minute and 24 hours. */
export function duration(str: string) {
  const v = str.trim().toLowerCase().replace(',', '.').replace(/\s+/g, '');
  let minutes = NaN;
  if (/^\d+(\.\d+)?h?$/.test(v)) minutes = parseFloat(v) * 60;
  else if (/^\d+m$/.test(v)) minutes = parseInt(v);
  else {
    const a = v.match(/^(\d+)(?:h|:)(\d{1,2})m?$/);
    if (a && +a[2] < 60) minutes = +a[1] * 60 + +a[2];
  }
  return Number.isFinite(minutes) && minutes >= 1 && minutes <= 1440 ? Math.round(minutes) * 60 : 0;
}
