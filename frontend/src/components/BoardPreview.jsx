const SKIP_TYPES = new Set(["selection", "frame", "magicframe", "embed", "text"]);

function rotatePoint(x, y, cx, cy, angle) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = x - cx;
  const dy = y - cy;
  return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
}

function getBounds(elements) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of elements) {
    if (SKIP_TYPES.has(el.type)) continue;
    const x = Number.isFinite(el.x) ? el.x : 0;
    const y = Number.isFinite(el.y) ? el.y : 0;
    const width = Number.isFinite(el.width) ? el.width : 0;
    const height = Number.isFinite(el.height) ? el.height : 0;
    const angle = Number.isFinite(el.angle) ? el.angle : 0;
    const cx = x + width / 2;
    const cy = y + height / 2;
    const corners = [
      [x, y],
      [x + width, y],
      [x + width, y + height],
      [x, y + height],
    ].map(([px, py]) => (angle ? rotatePoint(px, py, cx, cy, angle) : [px, py]));

    for (const [px, py] of corners) {
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
    }
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null;
  return { minX, minY, maxX, maxY };
}

function arrowHead(points, x, y, strokeWidth) {
  if (!points || points.length < 2) return null;
  const [x1, y1] = points[points.length - 2];
  const [x2, y2] = points[points.length - 1];
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const size = 9 + strokeWidth * 2;
  const left = [x2 - size * Math.cos(angle - 0.45), y2 - size * Math.sin(angle - 0.45)];
  const right = [x2 - size * Math.cos(angle + 0.45), y2 - size * Math.sin(angle + 0.45)];
  return `M ${x + left[0]} ${y + left[1]} L ${x + x2} ${y + y2} L ${x + right[0]} ${y + right[1]}`;
}

function renderElement(el, index) {
  if (!el || el.isDeleted || SKIP_TYPES.has(el.type)) return null;

  const key = el.id ?? `el-${index}`;
  const opacity = Number.isFinite(el.opacity) ? el.opacity / 100 : 1;
  const stroke =
    el.strokeColor && el.strokeColor !== "transparent" ? el.strokeColor : "none";
  const rawFill =
    el.backgroundColor && el.backgroundColor !== "transparent" ? el.backgroundColor : "none";
  const fill = rawFill === "none" ? "none" : rawFill;
  const fillOpacity = fill === "none" ? 1 : el.fillStyle === "solid" ? 1 : 0.3;
  const strokeWidth = Number.isFinite(el.strokeWidth) ? el.strokeWidth : 1;
  const angle = Number.isFinite(el.angle) ? el.angle : 0;
  const cx = (el.x ?? 0) + (el.width ?? 0) / 2;
  const cy = (el.y ?? 0) + (el.height ?? 0) / 2;
  const transform = angle
    ? `rotate(${(angle * 180) / Math.PI} ${cx} ${cy})`
    : undefined;
  const paint = {
    stroke,
    strokeWidth,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    fill,
    fillOpacity,
    opacity,
    transform,
  };

  if (el.type === "rectangle") {
    const radius = el.roundness
      ? Math.min(Math.abs(el.width ?? 0), Math.abs(el.height ?? 0)) * 0.18
      : 0;
    return (
      <rect
        key={key}
        x={el.x}
        y={el.y}
        width={Math.max(Math.abs(el.width ?? 0), 0)}
        height={Math.max(Math.abs(el.height ?? 0), 0)}
        rx={radius}
        ry={radius}
        {...paint}
      />
    );
  }

  if (el.type === "ellipse") {
    return (
      <ellipse
        key={key}
        cx={cx}
        cy={cy}
        rx={Math.abs((el.width ?? 0) / 2)}
        ry={Math.abs((el.height ?? 0) / 2)}
        {...paint}
      />
    );
  }

  if (el.type === "diamond") {
    const w = el.width ?? 0;
    const h = el.height ?? 0;
    const points = `${el.x + w / 2},${el.y} ${el.x + w},${el.y + h / 2} ${el.x + w / 2},${el.y + h} ${el.x},${el.y + h / 2}`;
    return <polygon key={key} points={points} {...paint} />;
  }

  if (el.type === "line" || el.type === "arrow" || el.type === "freedraw") {
    const rawPoints = Array.isArray(el.points) ? el.points : [];
    if (rawPoints.length < 2) return null;
    const points = rawPoints
      .map(([px, py]) => `${(el.x ?? 0) + px},${(el.y ?? 0) + py}`)
      .join(" ");
    const lineStrokeWidth =
      el.type === "freedraw" ? Math.max(1, strokeWidth * 0.75) : strokeWidth;
    const linePaint = {
      ...paint,
      fill: "none",
      strokeWidth: lineStrokeWidth,
      stroke: stroke === "none" ? "#17131f" : stroke,
    };
    const d = arrowHead(rawPoints, el.x ?? 0, el.y ?? 0, lineStrokeWidth);
    return (
      <g key={key}>
        <polyline points={points} {...linePaint} />
        {el.type === "arrow" && d ? <path d={d} fill="none" {...linePaint} /> : null}
      </g>
    );
  }

  if (el.type === "text") {
    const fontSize = Number.isFinite(el.fontSize) ? el.fontSize : 20;
    const lines = String(el.text ?? "").split("\n");
    const lineHeight = fontSize * 1.25;
    const textAlign = el.textAlign;
    const anchor = textAlign === "center" ? "middle" : textAlign === "right" ? "end" : "start";
    const textX =
      textAlign === "center"
        ? (el.x ?? 0) + (el.width ?? 0) / 2
        : textAlign === "right"
          ? (el.x ?? 0) + (el.width ?? 0)
          : el.x;
    return (
      <text
        key={key}
        x={textX}
        y={el.y}
        fill={stroke === "none" ? "#17131f" : stroke}
        opacity={opacity}
        transform={transform}
        fontSize={fontSize}
        fontFamily="'Onest Variable', Onest, sans-serif"
        fontWeight="500"
        textAnchor={anchor}
        dominantBaseline="hanging"
      >
        {lines.map((line, lineIndex) => (
          <tspan key={lineIndex} x={textX} dy={lineIndex === 0 ? 0 : lineHeight}>
            {line}
          </tspan>
        ))}
      </text>
    );
  }

  return null;
}

function EmptyPreview() {
  return (
    <svg viewBox="0 0 120 90" className="h-full w-full" aria-hidden="true">
      <path
        d="M46 34h28M46 45h28M46 56h28M53 27v36M60 27v36M67 27v36"
        stroke="#17131f"
        strokeOpacity="0.16"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="60" cy="45" r="4.2" fill="#f0562f" fillOpacity="0.65" />
    </svg>
  );
}

export function BoardPreview({ content }) {
  const elements = Array.isArray(content?.elements)
    ? content.elements.filter((el) => el && !el.isDeleted)
    : [];

  if (elements.length === 0) return <EmptyPreview />;

  const bounds = getBounds(elements);
  if (!bounds) return <EmptyPreview />;

  const contentWidth = Math.max(bounds.maxX - bounds.minX, 1);
  const contentHeight = Math.max(bounds.maxY - bounds.minY, 1);
  const pad = Math.max(24, Math.max(contentWidth, contentHeight) * 0.1);
  const width = Math.max(contentWidth + pad * 2, 120);
  const height = Math.max(contentHeight + pad * 2, 120);
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerY = (bounds.minY + bounds.maxY) / 2;
  const viewBox = `${centerX - width / 2} ${centerY - height / 2} ${width} ${height}`;

  return (
    <svg
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid meet"
      className="h-full w-full"
      aria-hidden="true"
    >
      {elements.map(renderElement)}
    </svg>
  );
}
