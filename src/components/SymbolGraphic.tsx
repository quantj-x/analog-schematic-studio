import React, { useMemo } from 'react';
import {
  ComponentDefinition,
  ComponentInstance,
  MosfetDisplayMode,
  PmosSymbolStyle,
  SymbolPrimitive,
} from '../model/types';
import { filterPrimitivesForStyle, resolveComponentGeometry } from '../library/symbols';
import {
  DEFAULT_SCHEMATIC_INK,
  RAZAVI_SERIF_FONT,
} from '../library/razaviTypography';
import { layoutLatexPrimitives } from '../latex/latexEngine';
import {
  formatDisplayAnnotation,
  PlacedLabelLayout,
} from '../layout/annotationLayoutEngine';
import { ResolvedColors } from '../styles/colorThemes';
import {
  instanceSvgTransform,
  localToWorld,
} from '../geometry/geometryEngine';

const SUBTLE_INK = '#475569';

interface PrimitiveListProps {
  primitives: SymbolPrimitive[];
  strokeColor: string;
  surfaceFill?: string;
}

export const SymbolPrimitivesSvg: React.FC<PrimitiveListProps> = React.memo(
  ({ primitives, strokeColor, surfaceFill = '#FFFFFF' }) => (
    <>
      {primitives.map((p, idx) => {
        const sw = p.kind !== 'text' ? p.strokeWidth ?? 1.65 : 1.65;
        const resolveFill = (fill?: string) => {
          if (!fill || fill === '#FFFFFF' || fill === '#ffffff') return surfaceFill;
          if (fill === 'currentColor') return strokeColor;
          return fill;
        };

        switch (p.kind) {
          case 'line':
            return (
              <line
                key={idx}
                x1={p.x1}
                y1={p.y1}
                x2={p.x2}
                y2={p.y2}
                stroke={strokeColor}
                strokeWidth={sw}
                strokeLinecap="round"
                strokeDasharray={p.dashed ? '4 3' : undefined}
              />
            );
          case 'polyline':
            return (
              <polyline
                key={idx}
                points={p.points.map((pt) => `${pt.x},${pt.y}`).join(' ')}
                fill={p.fill ? resolveFill(p.fill) : 'none'}
                stroke={strokeColor}
                strokeWidth={sw}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          case 'polygon':
            return (
              <polygon
                key={idx}
                points={p.points.map((pt) => `${pt.x},${pt.y}`).join(' ')}
                fill={resolveFill(p.fill)}
                stroke={strokeColor}
                strokeWidth={sw}
                strokeLinejoin="round"
              />
            );
          case 'rect':
            return (
              <rect
                key={idx}
                x={p.x}
                y={p.y}
                width={p.width}
                height={p.height}
                rx={p.rx}
                fill={resolveFill(p.fill)}
                stroke={strokeColor}
                strokeWidth={sw}
              />
            );
          case 'circle':
            return (
              <circle
                key={idx}
                cx={p.cx}
                cy={p.cy}
                r={p.r}
                fill={resolveFill(p.fill)}
                stroke={strokeColor}
                strokeWidth={sw}
              />
            );
          case 'path':
            return (
              <path
                key={idx}
                d={p.d}
                fill={p.fill ? resolveFill(p.fill) : 'none'}
                stroke={strokeColor}
                strokeWidth={sw}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          case 'text':
            return (
              <text
                key={idx}
                x={p.x}
                y={p.y}
                fill={strokeColor}
                fontSize={p.fontSize ?? 11}
                fontWeight={p.fontWeight ?? 'normal'}
                fontFamily={RAZAVI_SERIF_FONT}
                fontStyle={p.text.length <= 2 ? 'italic' : 'normal'}
                textAnchor={p.textAnchor ?? 'middle'}
              >
                {p.text}
              </text>
            );
        }
      })}
    </>
  ),
);

export interface LatexSvgProps {
  x: number;
  y: number;
  text: string;
  color: string;
  fontSize?: number;
  textAnchor?: 'start' | 'middle' | 'end';
}

/**
 * Pure Vector LaTeX SVG renderer (subscripts, superscripts, Greek letters,
 * overlines, fractions, roman/bold/italic styles, multi-line `\\`).
 * Produces geometry identical to standalone SVG / PDF / high-PPI PNG export.
 */
export const LatexSvg: React.FC<LatexSvgProps> = React.memo(
  ({ x, y, text, color, fontSize = 13.5, textAnchor = 'middle' }) => {
    const layout = useMemo(
      () => layoutLatexPrimitives(text, x, y, fontSize, textAnchor),
      [text, x, y, fontSize, textAnchor],
    );

    if (layout.primitives.length === 0) return null;

    return (
      <g className="sch-text-razavi">
        {layout.primitives.map((p, idx) =>
          p.kind === 'text' ? (
            <text
              key={idx}
              x={Number(p.x.toFixed(2))}
              y={Number(p.y.toFixed(2))}
              fill={color}
              fontSize={p.fontSize}
              fontFamily={RAZAVI_SERIF_FONT}
              fontStyle={p.fontStyle}
              fontWeight={p.fontWeight}
              textAnchor="start"
            >
              {p.text}
            </text>
          ) : (
            <line
              key={idx}
              x1={Number(p.x1.toFixed(2))}
              y1={Number(p.y1.toFixed(2))}
              x2={Number(p.x2.toFixed(2))}
              y2={Number(p.y2.toFixed(2))}
              stroke={color}
              strokeWidth={Number(p.strokeWidth.toFixed(2))}
              strokeLinecap="round"
            />
          ),
        )}
      </g>
    );
  },
);

/** Backward-compatible alias for RazaviText backed by pure vector LatexSvg. */
export const RazaviText = LatexSvg;

interface InstanceGraphicProps {
  instance: ComponentInstance;
  definition: ComponentDefinition;
  selected: boolean;
  ghost?: boolean;
  showPinMarkers?: boolean;
  displayMode?: MosfetDisplayMode;
  pmosStyle?: PmosSymbolStyle;
  colors?: ResolvedColors;
  surfaceFill?: string;
  publicationMode?: boolean;
  placedLabel?: PlacedLabelLayout;
  editingLabel?: boolean;
  connectedPins?: Set<string>;
  highlightedPins?: Set<string>;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  onDoubleClick?: (e: React.MouseEvent<SVGGElement>) => void;
  onLabelPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  onLabelDoubleClick?: (e: React.MouseEvent<SVGGElement>) => void;
}

export const InstanceGraphic: React.FC<InstanceGraphicProps> = React.memo(
  ({
    instance,
    definition,
    selected,
    ghost = false,
    showPinMarkers = true,
    displayMode = 'minimal',
    pmosStyle = 'arrow',
    colors,
    surfaceFill = '#FFFFFF',
    publicationMode = false,
    placedLabel,
    editingLabel = false,
    connectedPins,
    highlightedPins,
    onPointerDown,
    onDoubleClick,
    onLabelPointerDown,
    onLabelDoubleClick,
  }) => {
    const geo = resolveComponentGeometry(definition, instance.parameters);
    const strokeColor = colors?.stroke || instance.color || DEFAULT_SCHEMATIC_INK;
    const labelColor = colors?.label || instance.labelColor || strokeColor;
    const transform = instanceSvgTransform(
      instance.position,
      instance.rotation,
      instance.mirrorX,
      instance.mirrorY,
    );

    const worldLabelAnchor = localToWorld(
      geo.labelAnchor,
      instance.position,
      instance.rotation,
      instance.mirrorX,
      instance.mirrorY,
    );

    const hasSubcircuit = Boolean(definition.subcircuitTemplateId || instance.subcircuitCellId);

    const renderLabels = () => {
      if (editingLabel) return null;

      if (definition.isAnnotation) {
        const text = instance.parameters.text || 'Note';
        const fontSize =
          instance.labelFontSize ?? (Number(instance.parameters.fontSize) || 14);
        const lx = placedLabel ? placedLabel.x : instance.position.x + (instance.labelOffset?.x ?? 0);
        const ly = placedLabel ? placedLabel.y : instance.position.y + (instance.labelOffset?.y ?? 0);
        const anchor =
          placedLabel?.textAnchor ??
          (instance.textAlign === 'left'
            ? 'start'
            : instance.textAlign === 'right'
              ? 'end'
              : 'middle');
        return (
          <g
            onDoubleClick={(e) => {
              e.stopPropagation();
              onLabelDoubleClick?.(e);
            }}
          >
            <LatexSvg
              x={lx}
              y={ly}
              text={text}
              color={labelColor}
              fontSize={fontSize}
              textAnchor={anchor}
            />
          </g>
        );
      }

      if (definition.isSupply) {
        const netName =
          instance.parameters.netName ||
          definition.defaultParameters.netName ||
          definition.shortName;
        if (definition.id === 'gnd' && netName.toUpperCase() === 'GND') {
          return null;
        }
        const lx = placedLabel ? placedLabel.x : worldLabelAnchor.x;
        const ly = placedLabel ? placedLabel.y : worldLabelAnchor.y;
        const anchor = placedLabel?.textAnchor ?? 'middle';
        return (
          <g
            style={{ cursor: ghost ? 'default' : 'grab' }}
            onPointerDown={onLabelPointerDown}
            onDoubleClick={(e) => {
              e.stopPropagation();
              onLabelDoubleClick?.(e);
            }}
          >
            <LatexSvg
              x={lx}
              y={ly}
              text={netName}
              color={labelColor}
              fontSize={instance.labelFontSize ?? 13.5}
              textAnchor={anchor}
            />
          </g>
        );
      }

      if (definition.isPort) {
        const netName = instance.parameters.netName || instance.name;
        const fallbackRight = worldLabelAnchor.x < instance.position.x;
        const lx = placedLabel ? placedLabel.x : worldLabelAnchor.x;
        const ly = placedLabel ? placedLabel.y : worldLabelAnchor.y;
        const anchor = placedLabel?.textAnchor ?? (fallbackRight ? 'end' : 'start');
        return (
          <g
            style={{ cursor: ghost ? 'default' : 'grab' }}
            onPointerDown={onLabelPointerDown}
            onDoubleClick={(e) => {
              e.stopPropagation();
              onLabelDoubleClick?.(e);
            }}
          >
            <LatexSvg
              x={lx}
              y={ly}
              text={netName}
              color={labelColor}
              fontSize={instance.labelFontSize ?? 13.5}
              textAnchor={anchor}
            />
          </g>
        );
      }

      const summary = formatDisplayAnnotation(instance, definition, displayMode);
      const fallbackStart = worldLabelAnchor.x > instance.position.x + 2;
      const fallbackEnd = worldLabelAnchor.x < instance.position.x - 2;
      const anchor =
        placedLabel?.textAnchor ?? (fallbackStart ? 'start' : fallbackEnd ? 'end' : 'middle');
      const lx = placedLabel ? placedLabel.x : worldLabelAnchor.x;
      const ly = placedLabel ? placedLabel.y : summary ? worldLabelAnchor.y - 6 : worldLabelAnchor.y;
      const fontSize = instance.labelFontSize ?? 13.5;

      return (
        <g
          className="instance-label-handle"
          style={{ cursor: ghost ? 'default' : 'grab' }}
          onPointerDown={onLabelPointerDown}
          onDoubleClick={(e) => {
            e.stopPropagation();
            onLabelDoubleClick?.(e);
          }}
        >
          {/* Invisible comfortable hit area for label dragging & double-click editing */}
          {placedLabel && !ghost && !publicationMode && (
            <rect
              x={placedLabel.bounds.x - 2}
              y={placedLabel.bounds.y - 2}
              width={placedLabel.bounds.width + 4}
              height={placedLabel.bounds.height + 4}
              fill="transparent"
              rx={2}
            />
          )}
          <LatexSvg
            x={lx}
            y={ly}
            text={instance.name}
            color={labelColor}
            fontSize={fontSize}
            textAnchor={anchor}
          />
          {summary && (
            <LatexSvg
              x={lx}
              y={ly + 14}
              text={summary}
              color={instance.labelColor || instance.color ? labelColor : SUBTLE_INK}
              fontSize={10.5}
              textAnchor={anchor}
            />
          )}
        </g>
      );
    };

    const effectiveShowSelected = selected && !publicationMode;
    const effectiveShowPins = showPinMarkers && !ghost && !publicationMode;

    return (
      <g
        data-instance-id={instance.id}
        opacity={ghost ? 0.55 : 1}
        pointerEvents={ghost ? 'none' : 'auto'}
        onPointerDown={onPointerDown}
        onDoubleClick={onDoubleClick}
        style={{ cursor: ghost ? 'default' : 'pointer' }}
      >
        {/* Hitbox & refined selection frame in local transformed frame */}
        <g transform={transform}>
          <rect
            x={geo.bounds.x - 5}
            y={geo.bounds.y - 5}
            width={geo.bounds.width + 10}
            height={geo.bounds.height + 10}
            fill={effectiveShowSelected ? 'rgba(37, 99, 235, 0.07)' : 'transparent'}
            stroke={effectiveShowSelected ? '#2563EB' : 'none'}
            strokeWidth={1.15}
            strokeDasharray={effectiveShowSelected ? '4 2.5' : undefined}
            rx={4}
          />
          <SymbolPrimitivesSvg
            primitives={filterPrimitivesForStyle(geo.primitives, pmosStyle)}
            strokeColor={strokeColor}
            surfaceFill={surfaceFill}
          />
          {/* Subtle hierarchical subcircuit corner dot in edit mode */}
          {hasSubcircuit && !ghost && !publicationMode && (
            <rect
              x={geo.bounds.x + geo.bounds.width - 14}
              y={geo.bounds.y + 4}
              width={7}
              height={7}
              rx={1.5}
              fill="#2563EB"
              opacity={0.75}
              pointerEvents="none"
            />
          )}
          {/* Distinct Circular Pin Connectors (editor chrome; hidden in Publication Mode & exports) */}
          {effectiveShowPins &&
            geo.pins.map((pin) => {
              const isConn = connectedPins?.has(`${instance.id}:${pin.name}`);
              const isHighlighted = highlightedPins?.has(`${instance.id}:${pin.name}`);
              if (isHighlighted) {
                return (
                  <circle
                    key={pin.name}
                    cx={pin.position.x}
                    cy={pin.position.y}
                    r={4.3}
                    fill="#059669"
                    stroke="#FFFFFF"
                    strokeWidth={1.3}
                  />
                );
              }
              if (isConn) {
                // Show subtle teal connected-pin ring only when component is selected
                if (!selected) return null;
                return (
                  <circle
                    key={pin.name}
                    cx={pin.position.x}
                    cy={pin.position.y}
                    r={2.9}
                    fill="#0D9488"
                    stroke={surfaceFill}
                    strokeWidth={1.0}
                  />
                );
              }
              // Open unconnected pin endpoint: crisp hollow circle
              return (
                <circle
                  key={pin.name}
                  cx={pin.position.x}
                  cy={pin.position.y}
                  r={3.2}
                  fill={surfaceFill}
                  stroke={selected ? '#2563EB' : '#64748B'}
                  strokeWidth={1.35}
                />
              );
            })}
        </g>
        {renderLabels()}
      </g>
    );
  },
);

/** Compact crisp SVG thumbnail for Left Sidebar & Quick Insert Modal. */
export const SymbolThumbnail: React.FC<{
  definition: ComponentDefinition;
  pmosStyle?: PmosSymbolStyle;
}> = React.memo(
  ({ definition, pmosStyle = 'arrow' }) => {
    if (definition.id === 'math_text') {
      return (
        <svg viewBox="-36 -22 72 44" className="symbol-thumb-svg" aria-hidden="true">
          <LatexSvg x={0} y={6} text="\Delta V_{th}" color={DEFAULT_SCHEMATIC_INK} fontSize={14} />
        </svg>
      );
    }
    if (definition.isAnnotation) {
      return (
        <svg viewBox="-36 -24 72 48" className="symbol-thumb-svg" aria-hidden="true">
          <text
            x="0"
            y="6"
            textAnchor="middle"
            fontSize="17"
            fontWeight="600"
            fontStyle="italic"
            fill={DEFAULT_SCHEMATIC_INK}
            fontFamily={RAZAVI_SERIF_FONT}
          >
            Aa
          </text>
        </svg>
      );
    }
    const pad = 12;
    const vbX = definition.bounds.x - pad;
    const vbY = definition.bounds.y - pad;
    const vbW = definition.bounds.width + pad * 2;
    const vbH = definition.bounds.height + pad * 2;

    return (
      <svg
        viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
        className="symbol-thumb-svg"
        aria-hidden="true"
      >
        <SymbolPrimitivesSvg
          primitives={filterPrimitivesForStyle(definition.primitives, pmosStyle)}
          strokeColor={DEFAULT_SCHEMATIC_INK}
        />
      </svg>
    );
  },
);
