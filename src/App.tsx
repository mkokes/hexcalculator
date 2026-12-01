import React, { useState, useMemo, useEffect } from 'react';
import {
  Card,
  InputNumber,
  Row,
  Col,
  Statistic,
  Space,
  Typography,
  Segmented,
  Divider,
  Layout,
} from 'antd';
import { DesktopOutlined, MoonOutlined, SunOutlined } from '@ant-design/icons';
import type { ThemePref } from './theme';
import {
  ColumnWidthOutlined,
  AppstoreOutlined,
  BgColorsOutlined,
  DashboardOutlined,
} from '@ant-design/icons';

const { Header, Content } = Layout;

type UnitSystem = 'metric' | 'imperial';

interface HexagonInputs {
  targetWidth: number;
  targetHeight: number;
  edgeSize: number;
  gap: number;
  depth: number;
}

interface Props {
  themePref: ThemePref;
  onThemePrefChange: (pref: ThemePref) => void;
}

const HexagonCalculator: React.FC<Props> = ({ themePref, onThemePrefChange }) => {
  // Load initial state from localStorage or use defaults
  const loadFromLocalStorage = () => {
    try {
      const savedUnitSystem = localStorage.getItem('hexcalc_unitSystem');
      const savedInputs = localStorage.getItem('hexcalc_inputs');

      return {
        unitSystem: (savedUnitSystem as UnitSystem) || 'imperial',
        inputs: savedInputs
          ? JSON.parse(savedInputs)
          : {
              targetWidth: 48,
              targetHeight: 24,
              edgeSize: 2,
              gap: 0.125,
              depth: 0.75,
            },
      };
    } catch (error) {
      console.error('Error loading from localStorage:', error);
      return {
        unitSystem: 'imperial' as UnitSystem,
        inputs: {
          targetWidth: 48,
          targetHeight: 24,
          edgeSize: 2,
          gap: 0.125,
          depth: 0.75,
        },
      };
    }
  };

  const initialState = loadFromLocalStorage();
  const [unitSystem, setUnitSystem] = useState<UnitSystem>(initialState.unitSystem);
  const [inputs, setInputs] = useState<HexagonInputs>(initialState.inputs);

  // Save to localStorage whenever state changes
  useEffect(() => {
    try {
      localStorage.setItem('hexcalc_unitSystem', unitSystem);
      localStorage.setItem('hexcalc_inputs', JSON.stringify(inputs));
    } catch (error) {
      console.error('Error saving to localStorage:', error);
    }
  }, [unitSystem, inputs]);

  const unitLabel = unitSystem === 'metric' ? 'cm' : 'in';
  const volumeLabel = unitSystem === 'metric' ? 'ml' : 'fl oz';
  const volumeLabelLarge = unitSystem === 'metric' ? 'L' : 'gal';

  const calculations = useMemo(() => {
    const { targetWidth, targetHeight, edgeSize, gap, depth } = inputs;
    const s = edgeSize;
    const g = gap;

    // Pointy-top hexagon dimensions
    const hexWidth = Math.sqrt(3) * s;
    const hexHeight = 2 * s;

    // Calculate how many columns we need to fully cover the target width
    // We need to ensure the rightmost hexagons extend to or beyond targetWidth
    // Formula: hexWidth + (cols - 1) * (hexWidth/2 + g) >= targetWidth
    const numColumns = Math.ceil((targetWidth - hexWidth) / (hexWidth / 2 + g)) + 1;

    // Calculate how many rows we need to fully cover the target height
    // We need to account for offset columns which can extend the pattern higher
    // The offset columns shift by (3*s + g)/2
    // We need the pattern to cover from 0 to targetHeight
    // Formula: we need enough rows so that even offset columns cover the full height
    // For even columns: 2*s + (rows - 1) * (3*s + g) >= targetHeight
    // For odd columns (shifted): s + (3*s + g)/2 + (rows - 1) * (3*s + g) >= targetHeight
    // We use the stricter constraint (even columns)
    const numRows = Math.ceil((targetHeight - 2 * s) / (3 * s + g)) + 1;

    // Calculate actual pattern dimensions
    // The pattern needs to account for the offset columns extending lower
    // Odd columns are shifted down by (3*s + g)/2
    const maxYEvenCol = 2 * s + (numRows - 1) * (3 * s + g);
    const maxYOddCol = s + (3 * s + g) / 2 + (numRows - 1) * (3 * s + g);
    const patternWidth = hexWidth + (numColumns - 1) * (hexWidth / 2 + g);
    const patternHeight = Math.max(maxYEvenCol, maxYOddCol);

    const totalHexagons = numColumns * numRows;

    // Epoxy volume calculation (gaps only within the target rectangle area)
    const hexArea = ((3 * Math.sqrt(3)) / 2) * s * s;
    const totalHexArea = totalHexagons * hexArea;
    const patternArea = targetWidth * targetHeight; // Use target area for epoxy calculation
    const gapArea =
      patternArea - (totalHexArea * (targetWidth * targetHeight)) / (patternWidth * patternHeight);
    const epoxyVolume = gapArea * depth;

    // Convert volume to appropriate units
    let volumeSmall: number;
    let volumeLarge: number;

    if (unitSystem === 'metric') {
      volumeSmall = epoxyVolume;
      volumeLarge = epoxyVolume / 1000;
    } else {
      volumeSmall = epoxyVolume * 0.554113;
      volumeLarge = epoxyVolume / 231;
    }

    return {
      numColumns,
      numRows,
      patternWidth,
      patternHeight,
      totalHexagons,
      hexWidth,
      hexHeight,
      epoxyVolumeSmall: volumeSmall,
      epoxyVolumeLarge: volumeLarge,
    };
  }, [inputs, unitSystem]);

  const handleInputChange = (field: keyof HexagonInputs, value: string) => {
    const numValue = parseFloat(value) || 0;
    setInputs((prev) => ({ ...prev, [field]: numValue }));
  };

  // SVG rendering
  const renderDiagram = () => {
    const { edgeSize, gap } = inputs;
    const { numColumns, numRows, patternWidth, patternHeight } = calculations;

    const padding = 80;
    const svgWidth = 800;
    const svgHeight = 600;
    const scale = Math.min(
      (svgWidth - 2 * padding) / patternWidth,
      (svgHeight - 2 * padding) / patternHeight
    );

    const scaledPatternWidth = patternWidth * scale;
    const scaledPatternHeight = patternHeight * scale;
    const offsetX = (svgWidth - scaledPatternWidth) / 2;
    const offsetY = (svgHeight - scaledPatternHeight) / 2;

    const hexagons: React.JSX.Element[] = [];
    const s = edgeSize;
    const g = gap;

    // Calculate the minimum Y to center the pattern
    let minY = s; // Even columns start at y = s
    let maxY = s + (numRows - 1) * (3 * s + g) + s; // Even columns end here

    if (numColumns > 1) {
      // Odd columns are offset
      const oddMinY = s + (3 * s + g) / 2;
      const oddMaxY = oddMinY + (numRows - 1) * (3 * s + g) + s;
      minY = Math.min(minY, oddMinY);
      maxY = Math.max(maxY, oddMaxY);
    }

    const actualPatternHeight = maxY - minY;
    const verticalOffset = (patternHeight - actualPatternHeight) / 2 - minY;

    for (let col = 0; col < numColumns; col++) {
      for (let row = 0; row < numRows; row++) {
        let x = (Math.sqrt(3) / 2) * s + col * ((Math.sqrt(3) / 2) * s + g);
        let y = s + row * (3 * s + g) + verticalOffset;

        if (col % 2 === 1) {
          y += (3 * s + g) / 2;
        }

        const points = generateHexagonPoints(x * scale + offsetX, y * scale + offsetY, s * scale);
        // Alternate between two woodgrain patterns for visual variety
        const patternId = (row + col) % 2 === 0 ? 'woodGrain1' : 'woodGrain2';
        hexagons.push(
          <polygon
            key={`hex-${row}-${col}`}
            points={points}
            fill={`url(#${patternId})`}
            stroke="#8B7355"
            strokeWidth="1.5"
            filter="url(#hexShadow)"
            opacity="0.95"
            className="transition-opacity hover:opacity-100"
          />
        );
      }
    }

    // Target rectangle overlay - centered on the pattern
    const rectScaledWidth = inputs.targetWidth * scale;
    const rectScaledHeight = inputs.targetHeight * scale;
    const rectX = offsetX + (scaledPatternWidth - rectScaledWidth) / 2;
    const rectY = offsetY + (scaledPatternHeight - rectScaledHeight) / 2;

    return (
      <svg width={svgWidth} height={svgHeight} className="diagram">
        {/* Define woodgrain patterns and gradients */}
        <defs>
          {/* Base wood colors */}
          <linearGradient id="woodBase1" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" style={{ stopColor: '#C19A6B', stopOpacity: 1 }} />
            <stop offset="30%" style={{ stopColor: '#D2B48C', stopOpacity: 1 }} />
            <stop offset="60%" style={{ stopColor: '#C19A6B', stopOpacity: 1 }} />
            <stop offset="100%" style={{ stopColor: '#A0826D', stopOpacity: 1 }} />
          </linearGradient>
          <linearGradient id="woodBase2" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" style={{ stopColor: '#D2B48C', stopOpacity: 1 }} />
            <stop offset="30%" style={{ stopColor: '#DEB887', stopOpacity: 1 }} />
            <stop offset="60%" style={{ stopColor: '#D2B48C', stopOpacity: 1 }} />
            <stop offset="100%" style={{ stopColor: '#C19A6B', stopOpacity: 1 }} />
          </linearGradient>

          {/* Woodgrain texture pattern */}
          <pattern
            id="woodGrain1"
            x="0"
            y="0"
            width="100"
            height="100"
            patternUnits="userSpaceOnUse"
          >
            <rect width="100" height="100" fill="url(#woodBase1)" />
            {/* Grain lines */}
            <path
              d="M0,10 Q25,8 50,10 T100,10"
              stroke="#8B7355"
              strokeWidth="0.5"
              fill="none"
              opacity="0.3"
            />
            <path
              d="M0,25 Q25,23 50,25 T100,25"
              stroke="#8B7355"
              strokeWidth="0.8"
              fill="none"
              opacity="0.4"
            />
            <path
              d="M0,35 Q25,37 50,35 T100,35"
              stroke="#6B5D4F"
              strokeWidth="0.6"
              fill="none"
              opacity="0.5"
            />
            <path
              d="M0,50 Q25,48 50,50 T100,50"
              stroke="#8B7355"
              strokeWidth="1"
              fill="none"
              opacity="0.4"
            />
            <path
              d="M0,65 Q25,67 50,65 T100,65"
              stroke="#6B5D4F"
              strokeWidth="0.7"
              fill="none"
              opacity="0.5"
            />
            <path
              d="M0,75 Q25,73 50,75 T100,75"
              stroke="#8B7355"
              strokeWidth="0.5"
              fill="none"
              opacity="0.3"
            />
            <path
              d="M0,90 Q25,92 50,90 T100,90"
              stroke="#8B7355"
              strokeWidth="0.6"
              fill="none"
              opacity="0.4"
            />
          </pattern>

          <pattern
            id="woodGrain2"
            x="0"
            y="0"
            width="100"
            height="100"
            patternUnits="userSpaceOnUse"
          >
            <rect width="100" height="100" fill="url(#woodBase2)" />
            {/* Grain lines with different pattern */}
            <path
              d="M0,15 Q25,13 50,15 T100,15"
              stroke="#A0826D"
              strokeWidth="0.6"
              fill="none"
              opacity="0.3"
            />
            <path
              d="M0,30 Q25,32 50,30 T100,30"
              stroke="#A0826D"
              strokeWidth="0.7"
              fill="none"
              opacity="0.4"
            />
            <path
              d="M0,45 Q25,43 50,45 T100,45"
              stroke="#8B7355"
              strokeWidth="0.9"
              fill="none"
              opacity="0.5"
            />
            <path
              d="M0,55 Q25,57 50,55 T100,55"
              stroke="#A0826D"
              strokeWidth="0.5"
              fill="none"
              opacity="0.3"
            />
            <path
              d="M0,70 Q25,68 50,70 T100,70"
              stroke="#8B7355"
              strokeWidth="0.8"
              fill="none"
              opacity="0.4"
            />
            <path
              d="M0,85 Q25,87 50,85 T100,85"
              stroke="#A0826D"
              strokeWidth="0.6"
              fill="none"
              opacity="0.3"
            />
          </pattern>

          <filter id="hexShadow">
            <feDropShadow dx="0" dy="1" stdDeviation="1" floodOpacity="0.3" />
          </filter>
        </defs>

        {/* Background grid pattern */}
        <defs>
          <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path
              d="M 20 0 L 0 0 0 20"
              fill="none"
              className="diagram-grid"
              strokeWidth="0.5"
              opacity="0.5"
            />
          </pattern>
        </defs>
        <rect width={svgWidth} height={svgHeight} fill="url(#grid)" />

        {/* Target rectangle */}
        <rect
          x={rectX}
          y={rectY}
          width={rectScaledWidth}
          height={rectScaledHeight}
          fill="none"
          className="stroke-danger"
          strokeWidth="3"
          strokeDasharray="8,4"
          opacity="0.8"
        />

        {hexagons}

        {/* Pattern boundary */}
        <rect
          x={offsetX}
          y={offsetY}
          width={scaledPatternWidth}
          height={scaledPatternHeight}
          fill="none"
          className="stroke-info"
          strokeWidth="3"
          opacity="0.8"
        />

        {/* Pattern width label with white outline */}
        <text
          x={offsetX + scaledPatternWidth / 2}
          y={offsetY - 10}
          textAnchor="middle"
          className="diagram-label diagram-halo"
          strokeWidth="4"
          fontSize="14"
          fontWeight="bold"
        >
          {patternWidth.toFixed(2)} {unitLabel}
        </text>
        <text
          x={offsetX + scaledPatternWidth / 2}
          y={offsetY - 10}
          textAnchor="middle"
          className="diagram-label fill-info"
          fontSize="14"
          fontWeight="bold"
        >
          {patternWidth.toFixed(2)} {unitLabel}
        </text>

        {/* Pattern height label with white outline */}
        <text
          x={offsetX - 10}
          y={offsetY + scaledPatternHeight / 2}
          textAnchor="end"
          className="diagram-label diagram-halo"
          strokeWidth="4"
          fontSize="14"
          fontWeight="bold"
          dominantBaseline="middle"
        >
          {patternHeight.toFixed(2)} {unitLabel}
        </text>
        <text
          x={offsetX - 10}
          y={offsetY + scaledPatternHeight / 2}
          textAnchor="end"
          className="diagram-label fill-info"
          fontSize="14"
          fontWeight="bold"
          dominantBaseline="middle"
        >
          {patternHeight.toFixed(2)} {unitLabel}
        </text>

        {/* Target label with white outline */}
        <text
          x={rectX + rectScaledWidth / 2}
          y={rectY - 5}
          textAnchor="middle"
          className="diagram-label diagram-halo"
          strokeWidth="4"
          fontSize="12"
          fontWeight="bold"
        >
          Target: {inputs.targetWidth} × {inputs.targetHeight} {unitLabel}
        </text>
        <text
          x={rectX + rectScaledWidth / 2}
          y={rectY - 5}
          textAnchor="middle"
          className="diagram-label fill-danger"
          fontSize="12"
          fontWeight="bold"
        >
          Target: {inputs.targetWidth} × {inputs.targetHeight} {unitLabel}
        </text>
      </svg>
    );
  };

  const generateHexagonPoints = (cx: number, cy: number, size: number): string => {
    const points: [number, number][] = [];
    for (let i = 0; i < 6; i++) {
      const angle = Math.PI / 6 + (i * Math.PI) / 3;
      const x = cx + size * Math.cos(angle);
      const y = cy + size * Math.sin(angle);
      points.push([x, y]);
    }
    return points.map((p) => p.join(',')).join(' ');
  };

  // Render single hexagon detail view
  const renderSingleHexagon = () => {
    const { edgeSize } = inputs;
    const s = edgeSize;

    // Hexagon dimensions
    const hexWidth = Math.sqrt(3) * s; // point to point
    const hexHeight = 2 * s; // flat to flat

    // SVG dimensions with padding for labels
    const svgWidth = 400;
    const svgHeight = 400;
    const padding = 80; // Padding to prevent label cutoff

    // Calculate scale to fit hexagon with padding
    const maxHexDimension = Math.max(hexWidth, hexHeight);
    const scale = Math.min(
      (svgWidth - 2 * padding) / maxHexDimension,
      (svgHeight - 2 * padding) / maxHexDimension
    );

    const scaledEdge = s * scale;
    const scaledWidth = hexWidth * scale;
    const scaledHeight = hexHeight * scale;

    // Center position
    const cx = svgWidth / 2;
    const cy = svgHeight / 2;

    return (
      <svg width={svgWidth} height={svgHeight} className="diagram">
        {/* Define woodgrain pattern for single hexagon */}
        <defs>
          {/* Base wood color */}
          <linearGradient id="singleWoodBase" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" style={{ stopColor: '#C19A6B', stopOpacity: 1 }} />
            <stop offset="30%" style={{ stopColor: '#D2B48C', stopOpacity: 1 }} />
            <stop offset="60%" style={{ stopColor: '#C19A6B', stopOpacity: 1 }} />
            <stop offset="100%" style={{ stopColor: '#A0826D', stopOpacity: 1 }} />
          </linearGradient>

          {/* Woodgrain texture */}
          <pattern
            id="singleWoodGrain"
            x="0"
            y="0"
            width="100"
            height="100"
            patternUnits="userSpaceOnUse"
          >
            <rect width="100" height="100" fill="url(#singleWoodBase)" />
            {/* Grain lines */}
            <path
              d="M0,10 Q25,8 50,10 T100,10"
              stroke="#8B7355"
              strokeWidth="0.5"
              fill="none"
              opacity="0.3"
            />
            <path
              d="M0,25 Q25,23 50,25 T100,25"
              stroke="#8B7355"
              strokeWidth="0.8"
              fill="none"
              opacity="0.4"
            />
            <path
              d="M0,35 Q25,37 50,35 T100,35"
              stroke="#6B5D4F"
              strokeWidth="0.6"
              fill="none"
              opacity="0.5"
            />
            <path
              d="M0,50 Q25,48 50,50 T100,50"
              stroke="#8B7355"
              strokeWidth="1"
              fill="none"
              opacity="0.4"
            />
            <path
              d="M0,65 Q25,67 50,65 T100,65"
              stroke="#6B5D4F"
              strokeWidth="0.7"
              fill="none"
              opacity="0.5"
            />
            <path
              d="M0,75 Q25,73 50,75 T100,75"
              stroke="#8B7355"
              strokeWidth="0.5"
              fill="none"
              opacity="0.3"
            />
            <path
              d="M0,90 Q25,92 50,90 T100,90"
              stroke="#8B7355"
              strokeWidth="0.6"
              fill="none"
              opacity="0.4"
            />
          </pattern>

          <filter id="singleHexShadow">
            <feDropShadow dx="2" dy="2" stdDeviation="3" floodOpacity="0.3" />
          </filter>
        </defs>

        {/* Draw hexagon */}
        <polygon
          points={generateHexagonPoints(cx, cy, scaledEdge)}
          fill="url(#singleWoodGrain)"
          stroke="#8B7355"
          strokeWidth="2"
          filter="url(#singleHexShadow)"
        />

        {/* Width dimension line (horizontal, point to point) */}
        <line
          x1={cx - scaledWidth / 2}
          y1={cy + scaledHeight / 2 + 30}
          x2={cx + scaledWidth / 2}
          y2={cy + scaledHeight / 2 + 30}
          className="stroke-info"
          strokeWidth="2"
        />
        <line
          x1={cx - scaledWidth / 2}
          y1={cy + scaledHeight / 2 + 25}
          x2={cx - scaledWidth / 2}
          y2={cy + scaledHeight / 2 + 35}
          className="stroke-info"
          strokeWidth="2"
        />
        <line
          x1={cx + scaledWidth / 2}
          y1={cy + scaledHeight / 2 + 25}
          x2={cx + scaledWidth / 2}
          y2={cy + scaledHeight / 2 + 35}
          className="stroke-info"
          strokeWidth="2"
        />

        {/* Width label with white outline */}
        <text
          x={cx}
          y={cy + scaledHeight / 2 + 50}
          textAnchor="middle"
          className="diagram-label diagram-halo"
          strokeWidth="4"
          fontSize="14"
          fontWeight="bold"
        >
          Width: {hexWidth.toFixed(2)} {unitLabel}
        </text>
        <text
          x={cx}
          y={cy + scaledHeight / 2 + 50}
          textAnchor="middle"
          className="diagram-label fill-info"
          fontSize="14"
          fontWeight="bold"
        >
          Width: {hexWidth.toFixed(2)} {unitLabel}
        </text>

        {/* Height dimension line (vertical, flat to flat) - on left side */}
        <line
          x1={cx - scaledWidth / 2 - 30}
          y1={cy - scaledHeight / 2}
          x2={cx - scaledWidth / 2 - 30}
          y2={cy + scaledHeight / 2}
          className="stroke-success"
          strokeWidth="2"
        />
        <line
          x1={cx - scaledWidth / 2 - 35}
          y1={cy - scaledHeight / 2}
          x2={cx - scaledWidth / 2 - 25}
          y2={cy - scaledHeight / 2}
          className="stroke-success"
          strokeWidth="2"
        />
        <line
          x1={cx - scaledWidth / 2 - 35}
          y1={cy + scaledHeight / 2}
          x2={cx - scaledWidth / 2 - 25}
          y2={cy + scaledHeight / 2}
          className="stroke-success"
          strokeWidth="2"
        />

        {/* Height label with white outline - text on right side of line */}
        <text
          x={cx - scaledWidth / 2 - 10}
          y={cy}
          textAnchor="start"
          className="diagram-label diagram-halo"
          strokeWidth="4"
          fontSize="14"
          fontWeight="bold"
          dominantBaseline="middle"
        >
          Height: {hexHeight.toFixed(2)} {unitLabel}
        </text>
        <text
          x={cx - scaledWidth / 2 - 10}
          y={cy}
          textAnchor="start"
          className="diagram-label fill-success"
          fontSize="14"
          fontWeight="bold"
          dominantBaseline="middle"
        >
          Height: {hexHeight.toFixed(2)} {unitLabel}
        </text>

        {/* Edge size dimension line (one side) */}
        <line
          x1={cx}
          y1={cy - scaledEdge}
          x2={cx + (scaledEdge * Math.sqrt(3)) / 2}
          y2={cy - scaledEdge / 2}
          className="stroke-danger"
          strokeWidth="3"
        />

        {/* Edge label with white outline */}
        <text
          x={cx + (scaledEdge * Math.sqrt(3)) / 4}
          y={cy - scaledEdge * 0.75 - 10}
          textAnchor="middle"
          className="diagram-label diagram-halo"
          strokeWidth="4"
          fontSize="14"
          fontWeight="bold"
        >
          Edge: {s.toFixed(2)} {unitLabel}
        </text>
        <text
          x={cx + (scaledEdge * Math.sqrt(3)) / 4}
          y={cy - scaledEdge * 0.75 - 10}
          textAnchor="middle"
          className="diagram-label fill-danger"
          fontSize="14"
          fontWeight="bold"
        >
          Edge: {s.toFixed(2)} {unitLabel}
        </text>
      </svg>
    );
  };

  const { Title, Text } = Typography;

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header className="app-header">
        <div className="brand">
          <span className="brand__title">HexCalc</span>
          <a className="brand__tag" href="https://wouldbymarty.com/">
            Would? By Marty
          </a>
        </div>
        <Segmented<ThemePref>
          aria-label="Color theme"
          value={themePref}
          onChange={onThemePrefChange}
          options={[
            { value: 'light', icon: <SunOutlined />, title: 'Light' },
            { value: 'system', icon: <DesktopOutlined />, title: 'System' },
            { value: 'dark', icon: <MoonOutlined />, title: 'Dark' },
          ]}
        />
      </Header>

      <Content className="app-content">
        <div style={{ maxWidth: 1400, margin: '0 auto' }}>
          <div style={{ marginBottom: 24 }}>
            <Title level={2} style={{ margin: 0 }}>
              <AppstoreOutlined /> Hexagon Tabletop Calculator
            </Title>
            <Text type="secondary">
              Design your perfect hexagonal pattern for woodworking projects
            </Text>
          </div>
          <Row gutter={[24, 24]}>
            {/* Left Column - Inputs */}
            <Col xs={24} lg={8}>
              <Space orientation="vertical" size="large" style={{ width: '100%' }}>
                {/* Settings Card */}
                <Card
                  title={
                    <>
                      <ColumnWidthOutlined /> Settings
                    </>
                  }
                  variant="borderless"
                >
                  <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
                    <div>
                      <Text strong>Unit System</Text>
                      <Segmented
                        options={[
                          { label: 'Imperial (in)', value: 'imperial' },
                          { label: 'Metric (cm)', value: 'metric' },
                        ]}
                        value={unitSystem}
                        onChange={(value) => setUnitSystem(value as UnitSystem)}
                        block
                        style={{ marginTop: 8 }}
                      />
                    </div>
                  </Space>
                </Card>

                {/* Dimensions Card */}
                <Card
                  title={
                    <>
                      <DashboardOutlined /> Dimensions
                    </>
                  }
                  variant="borderless"
                >
                  <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
                    <div>
                      <Text strong>Target Width ({unitLabel})</Text>
                      <InputNumber
                        id="targetWidth"
                        min={1}
                        step={0.1}
                        value={inputs.targetWidth}
                        onChange={(value) => handleInputChange('targetWidth', String(value || 0))}
                        style={{ width: '100%', marginTop: 8 }}
                        size="large"
                      />
                    </div>

                    <div>
                      <Text strong>Target Height ({unitLabel})</Text>
                      <InputNumber
                        id="targetHeight"
                        min={1}
                        step={0.1}
                        value={inputs.targetHeight}
                        onChange={(value) => handleInputChange('targetHeight', String(value || 0))}
                        style={{ width: '100%', marginTop: 8 }}
                        size="large"
                      />
                    </div>

                    <Divider />

                    <div>
                      <Text strong>Hexagon Edge Size ({unitLabel})</Text>
                      <InputNumber
                        id="edgeSize"
                        min={0.1}
                        step={0.1}
                        value={inputs.edgeSize}
                        onChange={(value) => handleInputChange('edgeSize', String(value || 0))}
                        style={{ width: '100%', marginTop: 8 }}
                        size="large"
                      />
                    </div>

                    <div>
                      <Text strong>Gap Between Hexagons ({unitLabel})</Text>
                      <InputNumber
                        id="gap"
                        min={0}
                        step={0.01}
                        value={inputs.gap}
                        onChange={(value) => handleInputChange('gap', String(value || 0))}
                        style={{ width: '100%', marginTop: 8 }}
                        size="large"
                      />
                    </div>

                    <div>
                      <Text strong>Depth ({unitLabel})</Text>
                      <InputNumber
                        id="depth"
                        min={0.1}
                        step={0.1}
                        value={inputs.depth}
                        onChange={(value) => handleInputChange('depth', String(value || 0))}
                        style={{ width: '100%', marginTop: 8 }}
                        size="large"
                      />
                    </div>
                  </Space>
                </Card>

                {/* Hexagon Details Card */}
                <Card
                  title={
                    <>
                      <AppstoreOutlined /> Hexagon Details
                    </>
                  }
                  variant="borderless"
                >
                  <div className="legend">
                    <Space size="middle" wrap>
                      <Space size="small">
                        <div className="legend-swatch swatch-danger" />
                        <Text>Edge Size</Text>
                      </Space>
                      <Space size="small">
                        <div className="legend-swatch swatch-info" />
                        <Text>Width (point to point)</Text>
                      </Space>
                      <Space size="small">
                        <div className="legend-swatch swatch-success" />
                        <Text>Height (flat to flat)</Text>
                      </Space>
                    </Space>
                  </div>
                  {renderSingleHexagon()}
                </Card>
              </Space>
            </Col>

            {/* Right Column - Diagram and Results */}
            <Col xs={24} lg={16}>
              <Space orientation="vertical" size="large" style={{ width: '100%' }}>
                {/* Pattern Preview Card */}
                <Card
                  title={
                    <>
                      <AppstoreOutlined /> Pattern Preview
                    </>
                  }
                  variant="borderless"
                >
                  <div className="legend">
                    <Space size="middle">
                      <Space size="small">
                        <div className="legend-swatch is-dashed" />
                        <Text>Target dimensions</Text>
                      </Space>
                      <Space size="small">
                        <div className="legend-swatch swatch-info" />
                        <Text>Pattern boundary</Text>
                      </Space>
                    </Space>
                  </div>
                  {renderDiagram()}
                </Card>

                {/* Results Card */}
                <Card
                  title={
                    <>
                      <BgColorsOutlined /> Results
                    </>
                  }
                  variant="borderless"
                >
                  <Row gutter={[16, 16]}>
                    <Col xs={12} sm={12}>
                      <Statistic
                        title="Actual Pattern Size"
                        value={`${calculations.patternWidth.toFixed(2)} × ${calculations.patternHeight.toFixed(2)}`}
                        suffix={unitLabel}
                        styles={{ content: { color: 'var(--color-info)' } }}
                      />
                    </Col>
                    <Col xs={12} sm={12}>
                      <Statistic
                        title="Hexagon Layout"
                        value={`${calculations.numColumns} × ${calculations.numRows}`}
                        suffix="cols × rows"
                      />
                    </Col>
                    <Col xs={12} sm={12}>
                      <Statistic
                        title="Total Hexagons"
                        value={calculations.totalHexagons}
                        styles={{ content: { fontSize: 32 } }}
                      />
                    </Col>
                    <Col xs={12} sm={12}>
                      <Statistic
                        title="Epoxy Required"
                        value={calculations.epoxyVolumeSmall.toFixed(2)}
                        suffix={volumeLabel}
                        prefix={<BgColorsOutlined />}
                      />
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        ({calculations.epoxyVolumeLarge.toFixed(3)} {volumeLabelLarge})
                      </Text>
                    </Col>
                  </Row>
                </Card>
              </Space>
            </Col>
          </Row>
        </div>
      </Content>
    </Layout>
  );
};

export default HexagonCalculator;
