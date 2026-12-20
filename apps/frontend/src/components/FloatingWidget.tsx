"use client";

import {
  ReactNode,
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  Card,
  CardHeader,
  IconButton,
  Stack,
  Box,
  Typography,
} from "@mui/material";
import RemoveRoundedIcon from "@mui/icons-material/RemoveRounded";
import AddRoundedIcon from "@mui/icons-material/AddRounded";

type CornerPosition = "tl" | "tr" | "bl" | "br";

interface FloatingWidgetProps {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
  position?: CornerPosition | "inline";
  headerAction?: ReactNode;
  defaultMinimized?: boolean;
  /** Cap the scrollable body height. When content exceeds this, the body
   *  scrolls without showing a visible scrollbar. */
  bodyMaxHeight?: number | string;
  /** Optional floor so very sparse widgets don't collapse to 0. */
  bodyMinHeight?: number | string;
  /** Override maximum widget width (defaults to compact 248px). */
  maxWidth?: number | string;
}

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

const positionSx: Record<
  CornerPosition,
  { top?: number; right?: number; bottom?: number; left?: number }
> = {
  tl: { top: 16, left: 16 },
  tr: { top: 16, right: 16 },
  bl: { bottom: 16, left: 16 },
  br: { bottom: 16, right: 16 },
};

let highestZIndex = 1000;

export function FloatingWidget({
  title,
  icon,
  children,
  position = "tl",
  headerAction,
  defaultMinimized = false,
  bodyMaxHeight = 220,
  bodyMinHeight = 0,
  maxWidth = 248,
}: FloatingWidgetProps) {
  const [minimized, setMinimized] = useState(defaultMinimized);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [zIndex, setZIndex] = useState(1000);
  const rootRef = useRef<HTMLDivElement>(null);
  const dragState = useRef<DragState | null>(null);
  const bodyId = useId();

  const toggleMinimized = () => setMinimized((m) => !m);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest("button, a, input, select, textarea, [data-no-drag]")) {
      return;
    }
    const el = rootRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const container = el.closest("[data-drag-container]");
    let minX = -Infinity;
    let maxX = Infinity;
    let minY = -Infinity;
    let maxY = Infinity;

    if (container) {
      const bounds = container.getBoundingClientRect();
      minX = bounds.left - rect.left;
      maxX = bounds.right - rect.width - rect.left;
      minY = bounds.top - rect.top;
      maxY = bounds.bottom - rect.height - rect.top;
      if (minX > maxX) {
        minX = 0;
        maxX = 0;
      }
      if (minY > maxY) {
        minY = 0;
        maxY = 0;
      }
    }

    dragState.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
      minX,
      maxX,
      minY,
      maxY,
    };
    highestZIndex += 1;
    setZIndex(highestZIndex);
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = dragState.current;
    if (!state || state.pointerId !== e.pointerId) return;
    const deltaX = Math.min(
      Math.max(e.clientX - state.startX, state.minX),
      state.maxX
    );
    const deltaY = Math.min(
      Math.max(e.clientY - state.startY, state.minY),
      state.maxY
    );
    setOffset({
      x: state.originX + deltaX,
      y: state.originY + deltaY,
    });
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = dragState.current;
    if (!state || state.pointerId !== e.pointerId) return;
    dragState.current = null;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <Box
      ref={rootRef}
      sx={{
        ...(position === "inline"
          ? { position: "relative", width: "100%" }
          : { position: "absolute", ...positionSx[position] }),
        zIndex,
        maxWidth,
        flexShrink: 0,
        pointerEvents: "auto",
        transform:
          offset.x !== 0 || offset.y !== 0
            ? `translate3d(${offset.x}px, ${offset.y}px, 0)`
            : undefined,
      }}
    >
      <Card
        elevation={dragging ? 16 : 6}
        sx={{
          border: 1,
          borderColor: dragging ? "primary.main" : "divider",
          backdropFilter: "blur(14px)",
          bgcolor: (t) =>
            t.palette.mode === "dark"
              ? "rgba(11, 17, 32, 0.78)"
              : "rgba(248, 250, 252, 0.92)",
          borderRadius: 2,
          overflow: "hidden",
          transition: "border-color 150ms",
        }}
      >
        <CardHeader
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          sx={{
            cursor: dragging ? "grabbing" : "grab",
            touchAction: "none",
            userSelect: "none",
            px: 1.25,
            py: minimized ? 0.65 : 0.75,
            "& .MuiCardHeader-action": { m: 0, alignSelf: "center" },
            "& .MuiCardHeader-content": { minWidth: 0 },
            "&:hover .MuiIconButton-root": { color: "primary.main" },
            borderBottom: minimized ? 0 : 1,
            borderColor: "divider",
          }}
          title={
            <Stack direction="row" alignItems="center" gap={0.75}>
              {icon && (
                <Box
                  sx={{
                    color: "primary.main",
                    display: "flex",
                    alignItems: "center",
                    "& svg": { fontSize: 15 },
                  }}
                >
                  {icon}
                </Box>
              )}
              <Typography
                variant="caption"
                sx={{
                  fontWeight: 700,
                  fontSize: "0.74rem",
                  color: "text.primary",
                  lineHeight: 1.2,
                }}
                noWrap
              >
                {title}
              </Typography>
            </Stack>
          }
          action={
            <Stack
              direction="row"
              alignItems="center"
              gap={0.5}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
            >
              {!minimized && headerAction}
              <IconButton
                size="small"
                aria-label={minimized ? `Expand ${title}` : `Minimize ${title}`}
                aria-expanded={!minimized}
                aria-controls={bodyId}
                onClick={toggleMinimized}
                sx={{
                  color: "text.secondary",
                  width: 20,
                  height: 20,
                  border: 1,
                  borderColor: "divider",
                  bgcolor: "action.hover",
                  "&:hover": { borderColor: "primary.main" },
                }}
              >
                {minimized ? (
                  <AddRoundedIcon sx={{ fontSize: 13 }} />
                ) : (
                  <RemoveRoundedIcon sx={{ fontSize: 13 }} />
                )}
              </IconButton>
            </Stack>
          }
        />
        {!minimized && (
          <Box
            id={bodyId}
            sx={{
              p: 1.15,
              maxHeight: bodyMaxHeight,
              minHeight: bodyMinHeight,
              overflowY: "auto",
              overscrollBehavior: "contain",
              scrollbarWidth: "none",
              msOverflowStyle: "none",
              "&::-webkit-scrollbar": { display: "none" },
            }}
          >
            {children}
          </Box>
        )}
      </Card>
    </Box>
  );
}
