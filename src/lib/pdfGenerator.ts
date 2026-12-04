// Pure TypeScript Client-Side PDF 1.4 Generator (Zero dependencies, Zero server load)
// Generates a direct downloadable .pdf file with clickable Jump-to-Day links.

export interface PdfExercise {
  name: string;
  sets: string;
  reps?: string;
  notes?: string;
}

export interface PdfDay {
  weekLabel?: string;
  dayLabel: string;
  focusTitle: string;
  exercises: PdfExercise[];
}

export interface PdfRoutineInput {
  title: string;
  trainerName: string;
  gymName?: string;
  memberName?: string;
  goal?: string;
  guideNotes?: string;
  days: PdfDay[];
}

const PAGE_W = 595; // A4 width in pt
const PAGE_H = 842; // A4 height in pt
const MARGIN = 28;
const CONTENT_W = PAGE_W - MARGIN * 2;

function toWinAnsiSafe(str: string): string {
  return String(str || "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2013|\u2014/g, "-")
    .replace(/\u2022/g, "-")
    .replace(/\u00D7/g, "x")
    .replace(/[^\x20-\x7E]/g, " ");
}

function pdfEsc(str: string): string {
  return toWinAnsiSafe(str)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrapText(text: string, maxChars: number): string[] {
  const clean = toWinAnsiSafe(text).trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += " " + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function approxTextWidth(text: string, fontSize: number, bold = false): number {
  const avg = bold ? 0.56 : 0.51;
  return toWinAnsiSafe(text).length * fontSize * avg;
}

function drawRect(
  cmds: string[],
  x: number,
  topY: number,
  w: number,
  h: number,
  fillRgb?: [number, number, number],
  strokeRgb?: [number, number, number],
  lineWidth = 0.75
) {
  const y = PAGE_H - topY - h;
  cmds.push("q");
  if (fillRgb) cmds.push(`${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg`);
  if (strokeRgb) {
    cmds.push(`${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG`);
    cmds.push(`${lineWidth} w`);
  }
  cmds.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re`);
  if (fillRgb && strokeRgb) cmds.push("B");
  else if (fillRgb) cmds.push("f");
  else if (strokeRgb) cmds.push("S");
  cmds.push("Q");
}

function drawText(
  cmds: string[],
  text: string,
  x: number,
  topY: number,
  fontSize: number,
  rgb: [number, number, number],
  bold = false
) {
  const y = PAGE_H - topY;
  const font = bold ? "/F2" : "/F1";
  cmds.push("BT");
  cmds.push(`${font} ${fontSize} Tf`);
  cmds.push(`${rgb[0]} ${rgb[1]} ${rgb[2]} rg`);
  cmds.push(`1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm`);
  cmds.push(`(${pdfEsc(text)}) Tj`);
  cmds.push("ET");
}

interface PendingLink {
  sourcePageIdx: number;
  rect: [number, number, number, number]; // [x1, y1, x2, y2] in PDF bottom-left coords
  dayIdx: number;
}

export function buildRoutinePdfBytes(
  routine: PdfRoutineInput,
  overrideMemberName?: string
): Uint8Array {
  const member =
    overrideMemberName !== undefined ? overrideMemberName : routine.memberName || "";

  const weekSet = Array.from(
    new Set(routine.days.map((d) => (d.weekLabel || "Week 1").trim() || "Week 1"))
  );
  const hasMultipleWeeks = weekSet.length > 1;

  // Group days by week preserving original day indices for Jump-to-Day links
  const weekGroups: Array<{ weekLabel: string; items: Array<{ day: PdfDay; idx: number }> }> = [];
  routine.days.forEach((day, idx) => {
    const wl = (day.weekLabel || "Week 1").trim() || "Week 1";
    let g = weekGroups.find((item) => item.weekLabel === wl);
    if (!g) {
      g = { weekLabel: wl, items: [] };
      weekGroups.push(g);
    }
    g.items.push({ day, idx });
  });

  const pages: string[][] = [[]];
  let pageIdx = 0;
  let curY = MARGIN;

  const dayTargets: Record<number, { pageIdx: number; topY: number }> = {};
  const pendingLinks: PendingLink[] = [];

  const ensureSpace = (neededH: number) => {
    if (curY + neededH > PAGE_H - MARGIN) {
      pages.push([]);
      pageIdx += 1;
      curY = MARGIN;
    }
  };

  // --- HEADER BOX ---
  const notesLines = routine.guideNotes ? wrapText(routine.guideNotes, 95) : [];
  const jumpItems = routine.days.map((d, idx) => ({
    idx,
    label: `${hasMultipleWeeks ? `${d.weekLabel || "Week 1"} - ` : ""}${d.dayLabel} (${d.focusTitle})`,
  }));

  // Pre-calculate jump bar rows
  const jumpRows: Array<Array<{ idx: number; label: string; w: number }>> = [[]];
  let jx = 0;
  for (const item of jumpItems) {
    const pillW = Math.min(approxTextWidth(item.label, 8, true) + 14, CONTENT_W - 24);
    if (jx > 0 && jx + pillW > CONTENT_W - 24) {
      jumpRows.push([]);
      jx = 0;
    }
    jumpRows[jumpRows.length - 1].push({ idx: item.idx, label: item.label, w: pillW });
    jx += pillW + 6;
  }

  const headerH =
    78 +
    (notesLines.length > 0 ? 22 + notesLines.length * 12 : 0) +
    (jumpItems.length > 0 ? 20 + jumpRows.length * 20 : 0);

  drawRect(pages[pageIdx], MARGIN, curY, CONTENT_W, headerH, [0.98, 0.99, 1], [0.8, 0.84, 0.9], 1);

  // Badges
  let bx = MARGIN + 14;
  const badgeTop = curY + 12;
  const tag1 = "GYM ROUTINE & GUIDE";
  const tag1W = approxTextWidth(tag1, 7.5, true) + 14;
  drawRect(pages[pageIdx], bx, badgeTop, tag1W, 15, [0.94, 0.99, 0.98], [0.6, 0.96, 0.89]);
  drawText(pages[pageIdx], tag1, bx + 7, badgeTop + 10.5, 7.5, [0.06, 0.46, 0.43], true);
  bx += tag1W + 6;

  if (routine.gymName) {
    const gW = approxTextWidth(routine.gymName.toUpperCase(), 7.5, true) + 14;
    drawRect(pages[pageIdx], bx, badgeTop, gW, 15, [0.95, 0.96, 0.98], [0.8, 0.84, 0.9]);
    drawText(
      pages[pageIdx],
      routine.gymName.toUpperCase(),
      bx + 7,
      badgeTop + 10.5,
      7.5,
      [0.12, 0.16, 0.23],
      true
    );
    bx += gW + 6;
  }

  if (routine.goal) {
    const goalTxt = routine.goal.toUpperCase();
    const goalW = approxTextWidth(goalTxt, 7.5, true) + 14;
    drawRect(pages[pageIdx], bx, badgeTop, goalW, 15, [0.93, 0.95, 1], [0.78, 0.82, 0.99]);
    drawText(pages[pageIdx], goalTxt, bx + 7, badgeTop + 10.5, 7.5, [0.22, 0.19, 0.64], true);
  }

  // Title
  drawText(pages[pageIdx], routine.title, MARGIN + 14, curY + 46, 17, [0.06, 0.09, 0.16], true);

  // Meta line
  const metaParts = [`Trainer: ${routine.trainerName}`];
  if (member) metaParts.push(`Member: ${member}`);
  metaParts.push(
    `${hasMultipleWeeks ? `${weekSet.length} Weeks - ` : ""}${routine.days.length} Days`
  );
  drawText(
    pages[pageIdx],
    metaParts.join("   |   "),
    MARGIN + 14,
    curY + 63,
    9,
    [0.28, 0.33, 0.41],
    false
  );

  let innerY = curY + 74;

  // Trainer's Guide box
  if (notesLines.length > 0) {
    const notesH = 16 + notesLines.length * 12;
    drawRect(
      pages[pageIdx],
      MARGIN + 14,
      innerY,
      CONTENT_W - 28,
      notesH,
      [0.94, 0.99, 0.98],
      [0.6, 0.96, 0.89]
    );
    drawText(
      pages[pageIdx],
      "TRAINER'S GUIDE & NOTES",
      MARGIN + 22,
      innerY + 11,
      7.5,
      [0.06, 0.46, 0.43],
      true
    );
    notesLines.forEach((line, i) => {
      drawText(pages[pageIdx], line, MARGIN + 22, innerY + 23 + i * 12, 8.5, [0.07, 0.31, 0.29]);
    });
    innerY += notesH + 8;
  }

  // Clickable Jump to Day bar
  if (jumpItems.length > 0) {
    drawText(
      pages[pageIdx],
      "JUMP TO DAY (CLICKABLE):",
      MARGIN + 14,
      innerY + 10,
      7.5,
      [0.39, 0.45, 0.55],
      true
    );
    innerY += 16;

    for (const row of jumpRows) {
      let rx = MARGIN + 14;
      for (const pill of row) {
        drawRect(
          pages[pageIdx],
          rx,
          innerY,
          pill.w,
          15,
          [0.94, 0.99, 0.98],
          [0.05, 0.58, 0.53],
          0.7
        );
        drawText(pages[pageIdx], pill.label, rx + 7, innerY + 10.5, 8, [0.06, 0.46, 0.43], true);

        const pdfBottomY = PAGE_H - (innerY + 15);
        const pdfTopY = PAGE_H - innerY;
        pendingLinks.push({
          sourcePageIdx: pageIdx,
          rect: [rx, pdfBottomY, rx + pill.w, pdfTopY],
          dayIdx: pill.idx,
        });

        rx += pill.w + 6;
      }
      innerY += 20;
    }
  }

  curY += headerH + 14;

  // --- DAY CARDS (2-Column Grid) ---
  const colGap = 12;
  const colW = (CONTENT_W - colGap) / 2;

  for (const group of weekGroups) {
    if (hasMultipleWeeks) {
      ensureSpace(26);
      drawText(pages[pageIdx], group.weekLabel.toUpperCase(), MARGIN, curY + 12, 10.5, [0.05, 0.58, 0.53], true);
      drawRect(pages[pageIdx], MARGIN, curY + 16, CONTENT_W, 1.2, [0.6, 0.96, 0.89]);
      curY += 24;
    }

    for (let i = 0; i < group.items.length; i += 2) {
      const leftItem = group.items[i];
      const rightItem = group.items[i + 1];

      const calcCardHeight = (day: PdfDay) => {
        const count = Math.max(1, day.exercises.length);
        return 42 + count * 22 + 8;
      };

      const leftH = calcCardHeight(leftItem.day);
      const rightH = rightItem ? calcCardHeight(rightItem.day) : 0;
      const rowH = Math.max(leftH, rightH);

      ensureSpace(rowH);

      const renderCard = (item: { day: PdfDay; idx: number }, x: number, cardH: number) => {
        dayTargets[item.idx] = { pageIdx, topY: curY };

        drawRect(pages[pageIdx], x, curY, colW, cardH, [1, 1, 1], [0.8, 0.84, 0.9], 0.9);
        drawRect(pages[pageIdx], x, curY, colW, 34, [0.97, 0.98, 0.99], [0.88, 0.91, 0.94], 0.7);

        // Day Pill
        const dBadgeW = Math.max(32, approxTextWidth(item.day.dayLabel.toUpperCase(), 8, true) + 12);
        drawRect(pages[pageIdx], x + 10, curY + 8, dBadgeW, 17, [0.05, 0.58, 0.53]);
        drawText(
          pages[pageIdx],
          item.day.dayLabel.toUpperCase(),
          x + 16,
          curY + 19.5,
          8,
          [1, 1, 1],
          true
        );

        // Focus Title & Count
        drawText(
          pages[pageIdx],
          item.day.focusTitle.slice(0, 26),
          x + 16 + dBadgeW,
          curY + 16,
          10.5,
          [0.06, 0.09, 0.16],
          true
        );
        drawText(
          pages[pageIdx],
          `${item.day.exercises.length} exercises`,
          x + 16 + dBadgeW,
          curY + 27,
          7.5,
          [0.39, 0.45, 0.55]
        );

        // Exercises
        let ey = curY + 42;
        if (item.day.exercises.length === 0) {
          drawText(pages[pageIdx], "Rest / Active Recovery", x + 14, ey + 12, 8.5, [0.45, 0.5, 0.58]);
        } else {
          item.day.exercises.forEach((ex, exIdx) => {
            drawRect(
              pages[pageIdx],
              x + 10,
              ey,
              colW - 20,
              18,
              [0.99, 0.99, 1],
              [0.9, 0.92, 0.95],
              0.6
            );

            // Number box
            drawRect(pages[pageIdx], x + 14, ey + 3, 16, 12, [0.94, 0.99, 0.98]);
            drawText(
              pages[pageIdx],
              String(exIdx + 1).padStart(2, "0"),
              x + 17,
              ey + 11.5,
              7,
              [0.06, 0.46, 0.43],
              true
            );

            const pillText = [ex.sets, ex.reps ? `${ex.reps} reps` : ""].filter(Boolean).join(" x ");
            const pillW = pillText ? approxTextWidth(pillText, 7.5, true) + 10 : 0;

            const maxNameChars = Math.max(14, Math.floor((colW - 60 - pillW) / 4.6));
            const displayName =
              ex.name.length > maxNameChars ? ex.name.slice(0, maxNameChars - 2) + ".." : ex.name;

            drawText(pages[pageIdx], displayName, x + 35, ey + 11.8, 8.5, [0.06, 0.09, 0.16], true);

            if (pillText) {
              const px = x + colW - 14 - pillW;
              drawRect(
                pages[pageIdx],
                px,
                ey + 2.5,
                pillW,
                13,
                [0.94, 0.99, 0.98],
                [0.6, 0.96, 0.89],
                0.6
              );
              drawText(pages[pageIdx], pillText, px + 5, ey + 11, 7.5, [0.06, 0.46, 0.43], true);
            }

            ey += 22;
          });
        }
      };

      renderCard(leftItem, MARGIN, rowH);
      if (rightItem) {
        renderCard(rightItem, MARGIN + colW + colGap, rowH);
      }

      curY += rowH + 12;
    }
  }

  // --- ASSEMBLE PDF OBJECTS ---
  // 1: Catalog, 2: Pages, 3: Helvetica, 4: Helvetica-Bold
  // 5..(5+N-1): Page objects
  // Next N: Content stream objects
  // Remaining: Link Annotation objects
  const numPages = pages.length;
  const pageObjIds = pages.map((_, i) => 5 + i);
  const contentObjIds = pages.map((_, i) => 5 + numPages + i);
  let nextObjId = 5 + numPages * 2;

  const pageAnnots: number[][] = pages.map(() => []);
  const annotObjects: Array<{ id: number; body: string }> = [];

  for (const link of pendingLinks) {
    const target = dayTargets[link.dayIdx];
    if (!target) continue;
    const annotId = nextObjId++;
    pageAnnots[link.sourcePageIdx].push(annotId);
    const targetPageObjId = pageObjIds[target.pageIdx];
    const targetPdfY = Math.max(0, PAGE_H - target.topY + 10);
    const [x1, y1, x2, y2] = link.rect;
    annotObjects.push({
      id: annotId,
      body: `<< /Type /Annot /Subtype /Link /Rect [${x1.toFixed(2)} ${y1.toFixed(2)} ${x2.toFixed(2)} ${y2.toFixed(2)}] /Border [0 0 0] /Dest [${targetPageObjId} 0 R /XYZ 0 ${targetPdfY.toFixed(2)} 0] >>`,
    });
  }

  const objects: Array<{ id: number; body: string }> = [
    { id: 1, body: "<< /Type /Catalog /Pages 2 0 R >>" },
    {
      id: 2,
      body: `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${numPages} >>`,
    },
    { id: 3, body: "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>" },
    { id: 4, body: "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>" },
  ];

  pages.forEach((_, i) => {
    const annotsStr =
      pageAnnots[i].length > 0
        ? ` /Annots [${pageAnnots[i].map((id) => `${id} 0 R`).join(" ")}]`
        : "";
    objects.push({
      id: pageObjIds[i],
      body: `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjIds[i]} 0 R${annotsStr} >>`,
    });
  });

  pages.forEach((cmds, i) => {
    const stream = cmds.join("\n");
    objects.push({
      id: contentObjIds[i],
      body: `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    });
  });

  objects.push(...annotObjects);

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let bytePos = 0;

  const pushStr = (s: string) => {
    const b = encoder.encode(s);
    chunks.push(b);
    bytePos += b.length;
  };

  pushStr("%PDF-1.4\n");

  for (const obj of objects) {
    offsets[obj.id] = bytePos;
    pushStr(`${obj.id} 0 obj\n${obj.body}\nendobj\n`);
  }

  const xrefOffset = bytePos;
  pushStr(`xref\n0 ${objects.length + 1}\n`);
  pushStr("0000000000 65535 f \n");
  for (let id = 1; id <= objects.length; id++) {
    const off = String(offsets[id] || 0).padStart(10, "0");
    pushStr(`${off} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`
  );

  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

export function downloadRoutinePdf(routine: PdfRoutineInput, overrideMemberName?: string) {
  const bytes = buildRoutinePdfBytes(routine, overrideMemberName);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);

  const memberSuffix =
    overrideMemberName && overrideMemberName.trim()
      ? `-${overrideMemberName.trim()}`
      : routine.memberName && routine.memberName.trim()
      ? `-${routine.memberName.trim()}`
      : "";
  const safeBase = `${routine.title}${memberSuffix}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeBase || "gym-routine"}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
