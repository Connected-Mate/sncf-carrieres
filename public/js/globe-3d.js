const SVG_NS = 'http://www.w3.org/2000/svg';
const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

// Exact Lovable globe geometry constants (aligned 1:1 with globe-sphere-Bkz8G22W.svg)
const CANVAS_SIZE = 624.918;
const CX = 311.982;
const CY = 312.606;
const RADIUS = 312.194;
const OVERLAY_OFF_X = -6.834;
const OVERLAY_OFF_Y = 56;
const OX = OVERLAY_OFF_X + CX; // 305.148
const OY = OVERLAY_OFF_Y + CY; // 368.606
const REST_LAT = 30;
const AUSTRALIA_LAT = -18;

// Motion & physics constants (Lovable exact timings + fluid 360° play)
const REST_LON = 4; // France & Western Europe centered
const INTRO_START_LON = -62; // Atlantic / Americas -> sweeps into France
const INTRO_DURATION_MS = 1500;
const IDLE_SWING_DEG = 18;
const LOCKED_SWING_DEG = 5;
const IDLE_PERIOD_MS = 40_000;

const ZONE_PRESETS = {
  europe: {
    lon: REST_LON,
    lat: REST_LAT,
    rippleHubs: ['paris', 'lyon', 'intl-belgique'],
  },
  americas: {
    lon: -74,
    lat: REST_LAT,
    rippleHubs: ['intl-etats-unis', 'intl-canada'],
  },
  australia: {
    lon: 142,
    lat: AUSTRALIA_LAT,
    rippleHubs: ['intl-australie'],
  },
};

const DRAG_SAMPLE_WINDOW_MS = 100;
const DRAG_VELOCITY_TAU_MS = 40;
const MAX_FLING_DEG_PER_SEC = 720;
const INERTIA_TAU_MS = 850;
const INERTIA_STOP_DEG_PER_SEC = 1.5;
const AUTO_RETURN_DELAY_MS = 4000;
const AUTO_RETURN_TAU_MS = 1600;
const RECENTER_TWEEN_MS = 780;

// Entrance choreography timings (Lovable exact)
const ORIGIN_DOT_DELAY_MS = 150;
const ORIGIN_DOT_DURATION_MS = 500;
const ORIGIN_CHIP_DELAY_MS = 200;
const ORIGIN_RIPPLE_DELAY_MS = 320;
const ARC_START_DELAY_MS = 480;
const ARC_STAGGER_MS = 140;
const ARC_DRAW_DURATION_MS = 550;
const RIPPLE_DURATION_MS = 900;
const FLOW_PERIOD_MS = 9000;

const ARC_COLORS = ['#FF6D1B', '#FF0178', '#F564EB', '#4E93FF', '#4B73FF'];

// 13 exact iridescent continent stroke stops from Lovable globePlaces-D-XRAHMW.js
const LAND_STROKE_STOPS = [
  [0.0, '#fd298000'],
  [0.08, '#fa4da800'],
  [0.16, '#f278d000'],
  [0.24, '#e2a5f200'],
  [0.34, '#ceaffb'],
  [0.44, '#b0acfe'],
  [0.54, '#91a0ff'],
  [0.64, '#7491ff'],
  [0.74, '#6289ff'],
  [0.82, '#5885ff'],
  [0.89, '#5185ff'],
  [0.95, '#5087ff'],
  [1.0, '#4f88ff'],
];

// Anchor modes: chip sits cleanly right beside its 3D pin (zero gray leader lines)
const ANCHOR_TRANSFORMS = {
  'top-left': { dx: -10, dy: -10, tx: '-100%', ty: '-100%' },
  'top-right': { dx: 10, dy: -14, tx: '0%', ty: '-100%' },
  'bottom-left': { dx: -10, dy: 8, tx: '-100%', ty: '0%' },
  'bottom-right': { dx: 10, dy: 8, tx: '0%', ty: '0%' },
  right: { dx: 12, dy: 4, tx: '0%', ty: '-50%' },
  left: { dx: -12, dy: 0, tx: '-100%', ty: '-50%' },
};

// Primary & secondary French hubs (3 primary around France + secondary revealed on hover)
const FRANCE_HUBS = [
  {
    id: 'paris',
    label: 'Paris',
    regionSlug: 'ile-de-france',
    lat: 48.8566,
    lon: 2.3522,
    isOrigin: true,
    defaultVisible: true,
    flag: 'fr',
    anchor: 'top-left',
  },
  {
    id: 'lyon',
    label: 'Lyon',
    regionSlug: 'auvergne-rhone-alpes',
    lat: 45.764,
    lon: 4.8357,
    defaultVisible: true,
    flag: 'fr',
    anchor: 'bottom-right',
  },
  {
    id: 'toulouse',
    label: 'Toulouse',
    regionSlug: 'occitanie',
    lat: 43.6047,
    lon: 1.4442,
    defaultVisible: true,
    flag: 'fr',
    anchor: 'bottom-left',
  },
  {
    id: 'lille',
    label: 'Lille',
    regionSlug: 'hauts-de-france',
    lat: 50.6292,
    lon: 3.0573,
    defaultVisible: false,
    flag: 'fr',
    anchor: 'top-left',
  },
  {
    id: 'strasbourg',
    label: 'Strasbourg',
    regionSlug: 'grand-est',
    lat: 48.5734,
    lon: 7.7521,
    defaultVisible: false,
    flag: 'fr',
    anchor: 'right',
  },
  {
    id: 'orleans',
    label: 'Orléans',
    regionSlug: 'centre-val-de-loire',
    lat: 47.9029,
    lon: 1.9093,
    defaultVisible: false,
    flag: 'fr',
    anchor: 'left',
  },
  {
    id: 'bordeaux',
    label: 'Bordeaux',
    regionSlug: 'nouvelle-aquitaine',
    lat: 44.8378,
    lon: -0.5792,
    defaultVisible: false,
    flag: 'fr',
    anchor: 'left',
  },
  {
    id: 'marseille',
    label: 'Marseille',
    regionSlug: 'provence-alpes-cote-d-azur',
    lat: 43.2965,
    lon: 5.3698,
    defaultVisible: false,
    flag: 'fr',
    anchor: 'bottom-right',
  },
  {
    id: 'dijon',
    label: 'Dijon',
    regionSlug: 'bourgogne-franche-comte',
    lat: 47.322,
    lon: 5.0415,
    defaultVisible: false,
    flag: 'fr',
    anchor: 'right',
  },
  {
    id: 'nantes',
    label: 'Nantes',
    regionSlug: 'pays-de-la-loire',
    lat: 47.2184,
    lon: -1.5536,
    defaultVisible: false,
    flag: 'fr',
    anchor: 'left',
  },
  {
    id: 'rennes',
    label: 'Rennes',
    regionSlug: 'bretagne',
    lat: 48.1173,
    lon: -1.6778,
    defaultVisible: false,
    flag: 'fr',
    anchor: 'left',
  },
  {
    id: 'rouen',
    label: 'Rouen',
    regionSlug: 'normandie',
    lat: 49.4432,
    lon: 1.0999,
    defaultVisible: false,
    flag: 'fr',
    anchor: 'top-left',
  },
];

// International & worldwide Keolis/SNCF destinations catalog
const INTERNATIONAL_HUB_CATALOG = new Map([
  [
    'australie',
    {
      id: 'intl-australie',
      label: 'Australie',
      country: 'Australie',
      lat: -33.8688,
      lon: 151.2093,
      focusLon: 142,
      focusLat: AUSTRALIA_LAT,
      flag: 'au',
      anchor: 'top-left',
      defaultVisible: true,
      distant: true,
    },
  ],
  [
    'etats-unis',
    {
      id: 'intl-etats-unis',
      label: 'États-Unis',
      country: 'États-Unis',
      lat: 42.3601,
      lon: -71.0589,
      focusLon: -74,
      focusLat: REST_LAT,
      flag: 'us',
      anchor: 'bottom-right',
      defaultVisible: true,
      distant: true,
    },
  ],
  [
    'canada',
    {
      id: 'intl-canada',
      label: 'Canada',
      country: 'Canada',
      lat: 45.5017,
      lon: -73.5673,
      focusLon: -74,
      focusLat: REST_LAT,
      flag: 'ca',
      anchor: 'top-left',
      defaultVisible: true,
      distant: true,
    },
  ],
  [
    'belgique',
    {
      id: 'intl-belgique',
      label: 'Bruxelles',
      country: 'Belgique',
      lat: 50.8503,
      lon: 4.3517,
      focusLon: REST_LON,
      focusLat: REST_LAT,
      flag: 'be',
      anchor: 'top-right',
      defaultVisible: true,
      distant: false,
    },
  ],
  [
    'pays-bas',
    {
      id: 'intl-pays-bas',
      label: 'Pays-Bas',
      country: 'Pays-Bas',
      lat: 52.1561,
      lon: 5.3878,
      focusLon: 5,
      focusLat: REST_LAT,
      flag: 'nl',
      anchor: 'top-right',
      defaultVisible: false,
      distant: false,
    },
  ],
  [
    'royaume-uni',
    {
      id: 'intl-royaume-uni',
      label: 'Londres',
      country: 'Royaume-Uni',
      lat: 51.5074,
      lon: -0.1278,
      focusLon: 2,
      focusLat: REST_LAT,
      flag: 'uk',
      anchor: 'top-left',
      defaultVisible: false,
      distant: false,
    },
  ],
  [
    'emirats-arabes-unis',
    {
      id: 'intl-emirats-arabes-unis',
      label: 'Dubaï',
      country: 'Émirats arabes unis',
      lat: 25.2048,
      lon: 55.2708,
      focusLon: 44,
      focusLat: 22,
      flag: 'ae',
      anchor: 'top-right',
      defaultVisible: true,
      distant: true,
    },
  ],
  [
    'allemagne',
    {
      id: 'intl-allemagne',
      label: 'Francfort',
      country: 'Allemagne',
      lat: 50.1109,
      lon: 8.6821,
      focusLon: 6,
      focusLat: REST_LAT,
      flag: 'de',
      anchor: 'right',
      defaultVisible: false,
      distant: false,
    },
  ],
  [
    'suisse',
    {
      id: 'intl-suisse',
      label: 'Suisse',
      country: 'Suisse',
      lat: 47.5596,
      lon: 7.5886,
      focusLon: 6,
      focusLat: REST_LAT,
      flag: 'ch',
      anchor: 'bottom-right',
      defaultVisible: false,
      distant: false,
    },
  ],
  [
    'espagne',
    {
      id: 'intl-espagne',
      label: 'Madrid',
      country: 'Espagne',
      lat: 40.4168,
      lon: -3.7038,
      focusLon: REST_LON,
      focusLat: REST_LAT,
      flag: 'es',
      anchor: 'bottom-left',
      defaultVisible: false,
      distant: false,
    },
  ],
  [
    'italie',
    {
      id: 'intl-italie',
      label: 'Milan',
      country: 'Italie',
      lat: 45.4642,
      lon: 9.19,
      focusLon: 7,
      focusLat: REST_LAT,
      flag: 'it',
      anchor: 'bottom-right',
      defaultVisible: false,
      distant: false,
    },
  ],
  [
    'luxembourg',
    {
      id: 'intl-luxembourg',
      label: 'Luxembourg',
      country: 'Luxembourg',
      lat: 49.6116,
      lon: 6.1319,
      focusLon: REST_LON,
      focusLat: REST_LAT,
      flag: 'lu',
      anchor: 'top-right',
      defaultVisible: false,
      distant: false,
    },
  ],
  [
    'outre-mer',
    {
      id: 'intl-outre-mer',
      label: 'Outre-mer',
      country: 'Outre-mer',
      lat: 16.265,
      lon: -61.551,
      focusLon: -60,
      focusLat: 20,
      flag: 'fr',
      anchor: 'right',
      defaultVisible: false,
      distant: true,
    },
  ],
  [
    'international',
    {
      id: 'intl-europe',
      label: 'International',
      country: 'International',
      lat: 50.6,
      lon: 6.6,
      focusLon: REST_LON,
      focusLat: REST_LAT,
      flag: 'intl',
      anchor: 'top-right',
      defaultVisible: true,
      distant: false,
    },
  ],
]);

// --------------------------------------------------------------------------
// 3D Spherical Math & Lovable Exact Basis / Projection (`ft`, `J`, `pt`, `mt`)
// --------------------------------------------------------------------------

function latLonToUnit(latDeg, lonDeg) {
  const lat = latDeg * DEG;
  const lon = lonDeg * DEG;
  const cosLat = Math.cos(lat);
  return [cosLat * Math.cos(lon), cosLat * Math.sin(lon), Math.sin(lat)];
}

function makeBasis(lonDeg, latDeg = REST_LAT) {
  const lam = lonDeg * DEG;
  const phi = latDeg * DEG;
  const cosL = Math.cos(lam);
  const sinL = Math.sin(lam);
  const cosP = Math.cos(phi);
  const sinP = Math.sin(phi);
  return {
    fx: cosP * cosL,
    fy: cosP * sinL,
    fz: sinP,
    rx: -sinL,
    ry: cosL,
    rz: 0,
    ux: -sinP * cosL,
    uy: -sinP * sinL,
    uz: cosP,
  };
}

function projectUnit(unit, b) {
  const x = unit[0] * b.rx + unit[1] * b.ry;
  const y = unit[0] * b.ux + unit[1] * b.uy + unit[2] * b.uz;
  const z = unit[0] * b.fx + unit[1] * b.fy + unit[2] * b.fz;
  return {
    x: OX + x * RADIUS,
    y: OY - y * RADIUS,
    z,
  };
}

function pinPose(proj) {
  const squash = Math.max(proj.z, 0.42);
  const turn = Math.atan2(proj.y - OY, proj.x - OX) / DEG + 90;
  return { squash, turn };
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function horizonFade(z) {
  return smoothstep(0.04, 0.2, z);
}

function easeInOutCubic(t) {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutQuint(t) {
  const inv = 1 - Math.max(0, Math.min(1, t));
  return 1 - inv * inv * inv * inv * inv;
}

function easeOutCubic(t) {
  const inv = 1 - Math.max(0, Math.min(1, t));
  return 1 - inv * inv * inv;
}

function wrapLonDelta(deg) {
  let d = (((deg + 180) % 360) + 360) % 360 - 180;
  if (d < -180) {
    d += 360;
  }
  return d;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function posAngleDelta(fromAngle, toAngle, anticlockwise) {
  const raw = anticlockwise ? fromAngle - toAngle : toAngle - fromAngle;
  return ((raw % TAU) + TAU) % TAU;
}

function sampleGeodesicArc(fromUnit, toUnit, steps = 52) {
  const dot = clamp(
    fromUnit[0] * toUnit[0] + fromUnit[1] * toUnit[1] + fromUnit[2] * toUnit[2],
    -1,
    1,
  );
  const omega = Math.acos(dot);
  const sinOmega = Math.sin(omega);
  const elevation = Math.max(0.14, Math.min(0.36, omega * 0.45));
  const samples = new Array(steps + 1);

  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    let ux;
    let uy;
    let uz;
    if (sinOmega < 1e-4) {
      ux = fromUnit[0] + (toUnit[0] - fromUnit[0]) * t;
      uy = fromUnit[1] + (toUnit[1] - fromUnit[1]) * t;
      uz = fromUnit[2] + (toUnit[2] - fromUnit[2]) * t;
    } else {
      const a = Math.sin((1 - t) * omega) / sinOmega;
      const b = Math.sin(t * omega) / sinOmega;
      ux = a * fromUnit[0] + b * toUnit[0];
      uy = a * fromUnit[1] + b * toUnit[1];
      uz = a * fromUnit[2] + b * toUnit[2];
    }
    const len = Math.hypot(ux, uy, uz) || 1;
    const alt = 1 + elevation * Math.sin(Math.PI * t);
    samples[i] = [(ux / len) * alt, (uy / len) * alt, (uz / len) * alt];
  }
  return samples;
}

// --------------------------------------------------------------------------
// Exact Lovable TopoJSON Decoder (`st`) + Horizon-Clipped Path2D (`rt`, `ht`)
// --------------------------------------------------------------------------

function decodeTopoLand(topo) {
  if (!topo || topo.type !== 'Topology' || !Array.isArray(topo.arcs)) {
    return [];
  }

  const scale = topo.transform?.scale || [1, 1];
  const translate = topo.transform?.translate || [0, 0];

  const decodedArcs = topo.arcs.map((arc) => {
    let qx = 0;
    let qy = 0;
    const pts = new Array(arc.length);
    for (let i = 0; i < arc.length; i += 1) {
      qx += arc[i][0];
      qy += arc[i][1];
      const lon = (qx * scale[0] + translate[0]) * DEG;
      const lat = (qy * scale[1] + translate[1]) * DEG;
      const cosLat = Math.cos(lat);
      pts[i] = [cosLat * Math.cos(lon), cosLat * Math.sin(lon), Math.sin(lat)];
    }
    return pts;
  });

  function buildRingRecord(arcIndices, isHole) {
    const raw = [];
    for (let i = 0; i < arcIndices.length; i += 1) {
      const idx = arcIndices[i];
      const rev = idx < 0;
      const arc = decodedArcs[rev ? ~idx : idx];
      if (!arc || arc.length === 0) {
        continue;
      }
      if (rev) {
        const start = raw.length > 0 ? arc.length - 2 : arc.length - 1;
        for (let j = start; j >= 0; j -= 1) {
          raw.push(arc[j]);
        }
      } else {
        const start = raw.length > 0 ? 1 : 0;
        for (let j = start; j < arc.length; j += 1) {
          raw.push(arc[j]);
        }
      }
    }

    // Remove duplicate closing point if present
    if (raw.length > 1) {
      const first = raw[0];
      const last = raw[raw.length - 1];
      if (
        Math.abs(first[0] - last[0]) < 1e-9 &&
        Math.abs(first[1] - last[1]) < 1e-9 &&
        Math.abs(first[2] - last[2]) < 1e-9
      ) {
        raw.pop();
      }
    }

    const n = raw.length;
    if (n < 3) {
      return null;
    }

    const coords = new Float64Array(n * 3);
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (let i = 0; i < n; i += 1) {
      const p = raw[i];
      coords[i * 3] = p[0];
      coords[i * 3 + 1] = p[1];
      coords[i * 3 + 2] = p[2];
      sx += p[0];
      sy += p[1];
      sz += p[2];
    }

    const cLen = Math.hypot(sx, sy, sz);
    let cx = 0;
    let cy = 0;
    let cz = 1;
    let cullLimit = -1;

    if (cLen > 1e-6) {
      cx = sx / cLen;
      cy = sy / cLen;
      cz = sz / cLen;
      let minDot = 1;
      for (let i = 0; i < n; i += 1) {
        const d = coords[i * 3] * cx + coords[i * 3 + 1] * cy + coords[i * 3 + 2] * cz;
        if (d < minDot) {
          minDot = d;
        }
      }
      // If cap angular radius < 90°, cull whenever dot(fwd, centre) <= -sin(alpha)
      if (minDot > 0) {
        cullLimit = -Math.sqrt(Math.max(0, 1 - minDot * minDot));
      }
    }

    return {
      coords,
      count: n,
      cx,
      cy,
      cz,
      cullLimit,
      isHole: Boolean(isHole),
    };
  }

  const rings = [];

  function collect(geom) {
    if (!geom) {
      return;
    }
    if (geom.type === 'GeometryCollection' && Array.isArray(geom.geometries)) {
      for (const child of geom.geometries) {
        collect(child);
      }
    } else if (geom.type === 'Polygon' && Array.isArray(geom.arcs)) {
      for (let r = 0; r < geom.arcs.length; r += 1) {
        const rec = buildRingRecord(geom.arcs[r], r > 0);
        if (rec) {
          rings.push(rec);
        }
      }
    } else if (geom.type === 'MultiPolygon' && Array.isArray(geom.arcs)) {
      for (const polygon of geom.arcs) {
        for (let r = 0; r < polygon.length; r += 1) {
          const rec = buildRingRecord(polygon[r], r > 0);
          if (rec) {
            rings.push(rec);
          }
        }
      }
    }
  }

  const landObj = topo.objects?.land || Object.values(topo.objects || {})[0];
  collect(landObj);
  return rings;
}

function horizonCrossPoint(ax, ay, az, bx, by, bz) {
  const t = az / (az - bz);
  const ix = ax + (bx - ax) * t;
  const iy = ay + (by - ay) * t;
  const mag = Math.hypot(ix, iy) || 1;
  const hx = ix / mag;
  const hy = iy / mag;
  return {
    sx: CX + hx * RADIUS,
    sy: CY - hy * RADIUS,
    angle: Math.atan2(-hy, hx),
  };
}

function buildLandPath(rings, b) {
  const path = new Path2D();

  for (let r = 0; r < rings.length; r += 1) {
    const ring = rings[r];

    // Fast back-hemisphere cap culling
    if (ring.cullLimit > -1) {
      const centerZ = ring.cx * b.fx + ring.cy * b.fy + ring.cz * b.fz;
      if (centerZ <= ring.cullLimit) {
        continue;
      }
    }

    const coords = ring.coords;
    const n = ring.count;

    // Project vertices into camera space (x, y, z)
    const px = new Float64Array(n);
    const py = new Float64Array(n);
    const pz = new Float64Array(n);
    let frontCount = 0;

    for (let i = 0; i < n; i += 1) {
      const vx = coords[i * 3];
      const vy = coords[i * 3 + 1];
      const vz = coords[i * 3 + 2];
      px[i] = vx * b.rx + vy * b.ry;
      py[i] = vx * b.ux + vy * b.uy + vz * b.uz;
      const z = vx * b.fx + vy * b.fy + vz * b.fz;
      pz[i] = z;
      if (z > 0) {
        frontCount += 1;
      }
    }

    if (frontCount === 0) {
      continue;
    }

    // Entire ring strictly in front hemisphere: direct closed polygon
    if (frontCount === n) {
      path.moveTo(CX + px[0] * RADIUS, CY - py[0] * RADIUS);
      for (let i = 1; i < n; i += 1) {
        path.lineTo(CX + px[i] * RADIUS, CY - py[i] * RADIUS);
      }
      path.closePath();
      continue;
    }

    // Ring crosses the horizon: start at a back vertex so every front segment is complete
    let startBack = 0;
    while (startBack < n && pz[startBack] > 0) {
      startBack += 1;
    }

    const segments = [];
    let currentPts = null;
    let enterAngle = 0;

    for (let step = 0; step < n; step += 1) {
      const i = (startBack + step) % n;
      const j = (i + 1) % n;
      const z0 = pz[i];
      const z1 = pz[j];
      const in0 = z0 > 0;
      const in1 = z1 > 0;

      if (!in0 && in1) {
        // Entering front hemisphere
        const cross = horizonCrossPoint(px[i], py[i], z0, px[j], py[j], z1);
        enterAngle = cross.angle;
        currentPts = [cross.sx, cross.sy, CX + px[j] * RADIUS, CY - py[j] * RADIUS];
      } else if (in0 && in1) {
        // Continuing inside front hemisphere
        if (currentPts) {
          currentPts.push(CX + px[j] * RADIUS, CY - py[j] * RADIUS);
        }
      } else if (in0 && !in1) {
        // Exiting to back hemisphere
        const cross = horizonCrossPoint(px[i], py[i], z0, px[j], py[j], z1);
        if (currentPts) {
          currentPts.push(cross.sx, cross.sy);
          segments.push({
            enterAngle,
            exitAngle: cross.angle,
            pts: currentPts,
            used: false,
          });
          currentPts = null;
        }
      }
    }

    const segCount = segments.length;
    if (segCount === 0) {
      continue;
    }

    const anticlockwise = ring.isHole;

    // Stitch clipped front segments along the exact horizon circle via Weiler-Atherton
    if (segCount === 1) {
      const seg = segments[0];
      const pts = seg.pts;
      path.moveTo(pts[0], pts[1]);
      for (let k = 2; k < pts.length; k += 2) {
        path.lineTo(pts[k], pts[k + 1]);
      }
      const sweep = posAngleDelta(seg.exitAngle, seg.enterAngle, anticlockwise);
      if (sweep > 1e-6) {
        const endAngle = anticlockwise ? seg.exitAngle - sweep : seg.exitAngle + sweep;
        path.arc(CX, CY, RADIUS, seg.exitAngle, endAngle, anticlockwise);
      }
      path.closePath();
    } else {
      for (let s = 0; s < segCount; s += 1) {
        if (segments[s].used) {
          continue;
        }
        let cur = segments[s];
        const firstPts = cur.pts;
        path.moveTo(firstPts[0], firstPts[1]);

        let guard = 0;
        while (cur && !cur.used && guard <= segCount) {
          guard += 1;
          cur.used = true;
          const pts = cur.pts;
          for (let k = 2; k < pts.length; k += 2) {
            path.lineTo(pts[k], pts[k + 1]);
          }

          // Connect exitAngle along horizon to the nearest enterAngle in winding direction
          let bestNext = null;
          let bestDelta = Infinity;
          for (let m = 0; m < segCount; m += 1) {
            const cand = segments[m];
            const d = posAngleDelta(cur.exitAngle, cand.enterAngle, anticlockwise);
            if (d < bestDelta) {
              bestDelta = d;
              bestNext = cand;
            }
          }

          if (bestNext && bestDelta > 1e-6 && bestDelta < TAU - 1e-6) {
            const endAngle = anticlockwise
              ? cur.exitAngle - bestDelta
              : cur.exitAngle + bestDelta;
            path.arc(CX, CY, RADIUS, cur.exitAngle, endAngle, anticlockwise);
          }

          cur = bestNext;
        }
        path.closePath();
      }
    }
  }

  return path;
}

function createLandRenderer(ctx) {
  const strokeGrad = ctx.createLinearGradient(409.257, 490.048, 195.878, -4.05753);
  for (const [stop, color] of LAND_STROKE_STOPS) {
    strokeGrad.addColorStop(stop, color);
  }

  const maskGrad = ctx.createRadialGradient(CX, CY, 0, CX, CY, RADIUS);
  maskGrad.addColorStop(0.0, 'rgba(0, 0, 0, 1)');
  maskGrad.addColorStop(0.88, 'rgba(0, 0, 0, 1)');
  maskGrad.addColorStop(0.955, 'rgba(0, 0, 0, 0.3)');
  maskGrad.addColorStop(0.985, 'rgba(0, 0, 0, 0)');
  maskGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');

  return function render(path, pixelSize) {
    const scale = pixelSize / CANVAS_SIZE;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    if (!path) {
      return;
    }

    // 1. Subtle Lovable warm-ink continent fill
    ctx.fillStyle = 'rgba(27, 27, 27, 0.08)';
    ctx.fill(path);

    // 2. Clipped inner iridescent continent contour (exact Lovable parameters)
    ctx.save();
    ctx.clip(path);
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1.1803;
    ctx.miterLimit = 4;
    ctx.strokeStyle = strokeGrad;
    ctx.stroke(path);
    ctx.restore();

    // 3. Soft radial limb fade (destination-in)
    ctx.save();
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = maskGrad;
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    ctx.restore();
  };
}

// --------------------------------------------------------------------------
// Small DOM / SVG Helpers (strict CSP, DOM APIs only)
// --------------------------------------------------------------------------

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

function clearNode(node) {
  while (node && node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

function formatCount(n) {
  return new Intl.NumberFormat('fr-FR').format(Number(n) || 0);
}

// --------------------------------------------------------------------------
// Public Factory: createSncfGlobe
// --------------------------------------------------------------------------

export function createSncfGlobe({
  rootEl,
  canvasEl,
  svgEl: svgContainer,
  chipsEl,
  dragEl,
  recenterBtn,
  onSelectHub,
  onZoneChange,
}) {
  if (!rootEl || !canvasEl || !svgContainer || !chipsEl) {
    return null;
  }

  const ctx = canvasEl.getContext('2d');
  if (!ctx) {
    return null;
  }

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const drawLand = createLandRenderer(ctx);

  let canvasPixelSize = Math.round(CANVAS_SIZE);
  function resizeCanvas() {
    const rect = canvasEl.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssWidth = rect.width > 10 ? rect.width : CANVAS_SIZE;
    canvasPixelSize = Math.max(1, Math.round(cssWidth * dpr));
    if (canvasEl.width !== canvasPixelSize || canvasEl.height !== canvasPixelSize) {
      canvasEl.width = canvasPixelSize;
      canvasEl.height = canvasPixelSize;
    }
  }
  resizeCanvas();

  let landRings = [];
  let isVisible = false;
  let hasEntered = false;
  let entryStartTime = 0;

  // Dynamic camera (lon, lat): starts at +30° N (Europe/North America) and smoothly tilts to -18° S for Australia
  let lon = reducedMotion ? REST_LON : INTRO_START_LON;
  let lat = REST_LAT;
  let mode = reducedMotion ? 'idle' : 'waiting'; // 'waiting' | 'intro' | 'idle' | 'drag' | 'inertia' | 'settled' | 'returning' | 'tween'
  let idleStartTime = 0;
  let settledTime = 0;
  let userHasInteracted = false;
  let lockedZone = null; // null (default Europe) | 'americas' | 'australia'
  let lastReportedZone = 'europe';

  // Smooth (lon, lat) tween (intro, recenter, continent switcher, or hub focus)
  let tween = null;

  // Exact Lovable drag & velocity regression state
  let activePointerId = null;
  let lastClientX = 0;
  let dragSamples = []; // { t, lon }
  let spinVelocityDegPerSec = 0;

  // Hover highlight & ripple animations
  let highlightedKey = null; // regionSlug, country slug, 'amerique-du-nord', or 'international'
  const activeRipples = new Map(); // hubId -> startTimestamp

  // Active hubs & DOM references
  let hubs = [];
  let hubNodes = new Map();

  let rafId = null;
  let lastFrameTime = 0;

  // --------------------------------------------------------------------------
  // Hub Catalog Builder (4-5 clean default hubs + all regions on hover)
  // --------------------------------------------------------------------------

  function buildHubList(facets) {
    const regionCounts = new Map();
    if (facets && Array.isArray(facets.regions)) {
      for (const r of facets.regions) {
        regionCounts.set(r.slug, r.count);
      }
    }

    const result = [];
    for (const h of FRANCE_HUBS) {
      const count = regionCounts.has(h.regionSlug) ? regionCounts.get(h.regionSlug) : null;
      if (facets && count === 0 && !h.isOrigin) {
        continue;
      }
      result.push({
        ...h,
        isInternational: false,
        count: count ?? 0,
        hasLiveCount: count !== null,
      });
    }

    // Add International destinations dynamically from live facets
    const intlDests = Array.isArray(facets?.internationalDestinations)
      ? facets.internationalDestinations
      : [];
    const addedIds = new Set();
    let europeanDefaultIntlCount = 0;

    for (const dest of intlDests) {
      if (!dest || dest.count <= 0) {
        continue;
      }
      const catalogEntry = INTERNATIONAL_HUB_CATALOG.get(dest.slug);
      if (catalogEntry && !addedIds.has(catalogEntry.id)) {
        addedIds.add(catalogEntry.id);
        let defaultVisible = catalogEntry.defaultVisible;
        if (!catalogEntry.distant && defaultVisible) {
          // Cap nearby European international resting chips at 2 (e.g. Bruxelles + Francfort) so there is zero clutter
          if (europeanDefaultIntlCount >= 2) {
            defaultVisible = false;
          } else {
            europeanDefaultIntlCount += 1;
          }
        }
        result.push({
          ...catalogEntry,
          defaultVisible,
          regionSlug: 'international',
          intlSlug: dest.slug,
          isInternational: true,
          count: dest.count,
          hasLiveCount: true,
        });
      }
    }

    if (addedIds.size === 0 && Number(facets?.internationalCount) > 0) {
      const fallback = INTERNATIONAL_HUB_CATALOG.get('international');
      result.push({
        ...fallback,
        regionSlug: 'international',
        intlSlug: 'international',
        isInternational: true,
        count: facets.internationalCount,
        hasLiveCount: true,
      });
    }

    return result;
  }

  function rebuildOverlayDom() {
    clearNode(svgContainer);
    clearNode(chipsEl);
    hubNodes = new Map();

    const defs = svgEl('defs');
    const arcsLayer = svgEl('g', { class: 'sncf-globe-arcs-layer' });
    const dotsLayer = svgEl('g', { class: 'sncf-globe-dots-layer' });
    svgContainer.append(defs, arcsLayer, dotsLayer);

    const originHub = hubs.find((h) => h.isOrigin) || hubs[0];
    const originUnit = originHub
      ? latLonToUnit(originHub.lat, originHub.lon)
      : latLonToUnit(48.8566, 2.3522);

    let defaultArcIndex = 0;

    for (const hub of hubs) {
      const unit = latLonToUnit(hub.lat, hub.lon);
      let gradEl = null;
      let arcGroupEl = null;
      let arcPathEl = null;
      let arcSamples = null;
      let orderIndex = 0;

      if (!hub.isOrigin) {
        if (hub.defaultVisible) {
          orderIndex = defaultArcIndex;
          defaultArcIndex += 1;
        }
        arcSamples = sampleGeodesicArc(originUnit, unit, 40);

        const gradId = `sncf-arc-grad-${hub.id}`;
        gradEl = svgEl('linearGradient', {
          id: gradId,
          gradientUnits: 'userSpaceOnUse',
          spreadMethod: 'reflect',
        });
        for (let s = 0; s < ARC_COLORS.length; s += 1) {
          gradEl.append(
            svgEl('stop', {
              offset: (s / (ARC_COLORS.length - 1)).toFixed(2),
              'stop-color': ARC_COLORS[s],
            }),
          );
        }
        defs.append(gradEl);

        arcGroupEl = svgEl('g', { class: 'sncf-globe-arc-group' });
        arcPathEl = svgEl('path', {
          stroke: `url(#${gradId})`,
          'stroke-linecap': 'round',
          fill: 'none',
          pathLength: '1',
          'stroke-dasharray': '1 1',
          'stroke-dashoffset': reducedMotion ? '0' : '1',
        });
        arcGroupEl.append(arcPathEl);
        arcsLayer.append(arcGroupEl);
      }

      // Elliptical 3D surface pin + ripple ring (NO gray leader lines!)
      const dotGroupEl = svgEl('g', { class: 'sncf-globe-dot-group' });
      const strokeColor = hub.isOrigin
        ? 'rgb(255 109 27)'
        : hub.isInternational
          ? 'rgb(255 1 120)'
          : 'rgb(75 115 255)';
      const rOuter = hub.isOrigin ? 6.6 : hub.defaultVisible ? 5.0 : 4.2;
      const rRing = hub.isOrigin ? 5.5 : hub.defaultVisible ? 4.0 : 3.3;

      const dotRippleEl = svgEl('circle', {
        r: String(rRing),
        fill: 'none',
        stroke: strokeColor,
        'stroke-width': '1.4',
        opacity: '0',
      });
      const dotBgEl = svgEl('circle', {
        r: String(rOuter),
        fill: '#ffffff',
      });
      const dotCoreEl = svgEl('circle', {
        r: String(rRing),
        fill: 'none',
        stroke: strokeColor,
        'stroke-width': hub.isOrigin ? '1.8' : '1.5',
      });
      dotGroupEl.append(dotRippleEl, dotBgEl, dotCoreEl);
      dotsLayer.append(dotGroupEl);

      // Frosted glass chip anchored directly beside its 3D pin
      const chipWrapEl = document.createElement('div');
      chipWrapEl.className = 'sncf-globe-chip-anchor';

      const chipBtnEl = document.createElement('button');
      chipBtnEl.type = 'button';
      chipBtnEl.className = hub.isInternational
        ? 'sncf-globe-chip sncf-globe-chip-intl'
        : 'sncf-globe-chip';
      chipBtnEl.dataset.globeChip = hub.id;
      chipBtnEl.dataset.anchor = hub.anchor || 'top-right';

      if (hub.isInternational) {
        const badgeIcon = document.createElement('span');
        badgeIcon.className = `sncf-globe-flag sncf-flag-${hub.flag || 'intl'}`;
        badgeIcon.setAttribute('aria-hidden', 'true');
        chipBtnEl.append(badgeIcon);
      } else {
        const dotBadge = document.createElement('span');
        dotBadge.className = hub.isOrigin
          ? 'sncf-globe-dot-badge sncf-globe-dot-origin'
          : 'sncf-globe-dot-badge';
        dotBadge.setAttribute('aria-hidden', 'true');
        chipBtnEl.append(dotBadge);
      }

      const labelSpan = document.createElement('span');
      labelSpan.className = 'sncf-globe-chip-label';
      labelSpan.textContent = hub.label;
      chipBtnEl.append(labelSpan);

      const countEl = document.createElement('span');
      countEl.className = 'sncf-globe-chip-count';
      if (hub.hasLiveCount && hub.count > 0) {
        countEl.textContent = formatCount(hub.count);
      } else {
        countEl.hidden = true;
      }
      chipBtnEl.append(countEl);

      chipBtnEl.setAttribute(
        'aria-label',
        hub.isInternational
          ? `Filtrer les offres internationales (${hub.country || hub.label})`
          : `Filtrer les offres autour de ${hub.label}`,
      );

      chipBtnEl.addEventListener('click', (event) => {
        event.stopPropagation();
        triggerRipple(hub.id);
        if (typeof onSelectHub === 'function') {
          onSelectHub(hub);
        }
      });

      chipBtnEl.addEventListener('pointerenter', () => {
        highlightRegion(
          hub.isInternational ? hub.intlSlug || 'international' : hub.regionSlug,
          { focusGlobe: false },
        );
      });
      chipBtnEl.addEventListener('pointerleave', () => {
        clearHighlight();
      });

      chipWrapEl.append(chipBtnEl);
      chipsEl.append(chipWrapEl);

      hubNodes.set(hub.id, {
        hub,
        unit,
        arcSamples,
        gradEl,
        arcGroupEl,
        arcPathEl,
        dotGroupEl,
        dotCoreEl,
        dotRippleEl,
        chipWrapEl,
        chipBtnEl,
        countEl,
        orderIndex,
      });
    }
  }

  function triggerRipple(hubId) {
    activeRipples.set(hubId, performance.now());
  }

  function reportZoneIfNeeded() {
    if (typeof onZoneChange !== 'function') {
      return;
    }
    let activeZone = 'europe';
    if (lockedZone) {
      activeZone = lockedZone;
    } else if (lat < 0 || Math.abs(wrapLonDelta(lon - 142)) < 55) {
      activeZone = 'australia';
    } else if (Math.abs(wrapLonDelta(lon - -74)) < 52) {
      activeZone = 'americas';
    }
    if (activeZone !== lastReportedZone) {
      lastReportedZone = activeZone;
      onZoneChange(activeZone);
    }
  }

  function updateRecenterVisibility() {
    if (!recenterBtn) {
      return;
    }
    const lonDist = Math.abs(wrapLonDelta(lon - REST_LON));
    const latDist = Math.abs(lat - REST_LAT);
    const shouldShow =
      userHasInteracted &&
      mode !== 'idle' &&
      mode !== 'intro' &&
      !lockedZone &&
      (lonDist > 26 || latDist > 12);
    recenterBtn.hidden = !shouldShow;
  }

  function startTweenTo(targetLon, targetLat, durationMs, nextMode, easingFn = easeOutCubic) {
    const startLon = lon;
    const startLat = lat;
    const deltaLon = wrapLonDelta(targetLon - startLon);
    const deltaLat = targetLat - startLat;
    mode = 'tween';
    tween = {
      startTime: performance.now(),
      duration: reducedMotion ? 1 : durationMs,
      startLon,
      deltaLon,
      startLat,
      deltaLat,
      nextMode,
      easingFn,
    };
  }

  function isHubHighlighted(hub) {
    if (!highlightedKey) {
      return false;
    }
    if (highlightedKey === 'international') {
      return hub.isInternational;
    }
    if (highlightedKey === 'amerique-du-nord' || highlightedKey === 'americas') {
      return hub.intlSlug === 'etats-unis' || hub.intlSlug === 'canada';
    }
    if (highlightedKey === 'australia') {
      return hub.intlSlug === 'australie';
    }
    return hub.regionSlug === highlightedKey || hub.intlSlug === highlightedKey;
  }

  // --------------------------------------------------------------------------
  // SVG Geodesic Arcs + Elliptical 3D Pins + Clean Floating Chips
  // --------------------------------------------------------------------------

  function renderOverlay(now, b) {
    const elapsed = hasEntered ? now - entryStartTime : 0;
    const flowPhase = (now % FLOW_PERIOD_MS) / FLOW_PERIOD_MS;
    const anyHighlighted = Boolean(highlightedKey);

    for (const node of hubNodes.values()) {
      const {
        hub,
        unit,
        arcSamples,
        gradEl,
        arcGroupEl,
        arcPathEl,
        dotGroupEl,
        dotCoreEl,
        dotRippleEl,
        chipWrapEl,
        chipBtnEl,
        orderIndex,
      } = node;

      const proj = projectUnit(unit, b);
      const fade = horizonFade(proj.z);
      const highlighted = isHubHighlighted(hub);
      const isPrimary = hub.isOrigin || hub.defaultVisible;

      // Exact Lovable entrance choreography
      let dotAppear = 1;
      let dotScale = 1;
      let chipAppear = 1;
      let arcDrawProgress = 1;

      if (!reducedMotion) {
        if (!hasEntered) {
          dotAppear = 0;
          dotScale = 0.3;
          chipAppear = 0;
          arcDrawProgress = 0;
        } else if (hub.isOrigin) {
          const dtDot = clamp((elapsed - ORIGIN_DOT_DELAY_MS) / ORIGIN_DOT_DURATION_MS, 0, 1);
          dotAppear = easeOutCubic(dtDot);
          dotScale = 0.3 + 0.7 * easeOutCubic(dtDot);
          chipAppear = easeOutCubic(clamp((elapsed - ORIGIN_CHIP_DELAY_MS) / 360, 0, 1));
        } else if (hub.defaultVisible) {
          const arcStart = ARC_START_DELAY_MS + orderIndex * ARC_STAGGER_MS;
          arcDrawProgress = easeInOutCubic(
            clamp((elapsed - arcStart) / ARC_DRAW_DURATION_MS, 0, 1),
          );
          const pinStart = arcStart + ARC_DRAW_DURATION_MS * 0.72;
          const dtPin = clamp((elapsed - pinStart) / 340, 0, 1);
          dotAppear = easeOutCubic(dtPin);
          dotScale = 0.3 + 0.7 * easeOutCubic(dtPin);
          chipAppear = easeOutCubic(clamp((elapsed - pinStart - 50) / 300, 0, 1));
        } else {
          // Secondary regional hubs appear softly after primary arcs settle, and pop cleanly on hover
          const ready = clamp((elapsed - 950) / 320, 0, 1);
          arcDrawProgress = highlighted ? 1 : ready;
          dotAppear = ready;
          dotScale = 0.5 + 0.5 * ready;
          chipAppear = highlighted ? 1 : 0;
        }
      }

      // 1. Update Geodesic Rainbow Arc
      if (arcSamples && arcPathEl && arcGroupEl && gradEl) {
        const showArc = isPrimary || highlighted;
        if (!showArc) {
          arcGroupEl.style.opacity = '0';
        } else {
          let d = '';
          let firstVis = null;
          let lastVis = null;
          let visibleCount = 0;

          for (let i = 0; i < arcSamples.length; i += 1) {
            const p = projectUnit(arcSamples[i], b);
            if (p.z <= 0.02) {
              continue;
            }
            if (!firstVis) {
              firstVis = { x: p.x, y: p.y };
              d += `M${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
            } else {
              d += `L${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
            }
            lastVis = { x: p.x, y: p.y };
            visibleCount += 1;
          }

          if (visibleCount >= 2 && firstVis && lastVis) {
            arcPathEl.setAttribute('d', d);
            arcPathEl.setAttribute('stroke-dashoffset', (1 - arcDrawProgress).toFixed(4));

            // Continuous iridescent gradient flow (period 9000ms, spreadMethod="reflect")
            const dx = lastVis.x - firstVis.x;
            const dy = lastVis.y - firstVis.y;
            const chordLen = Math.hypot(dx, dy) || 1;
            const cycleSpan = Math.max(120, chordLen * 1.45);
            const shift = flowPhase * cycleSpan * 2;
            const ux = dx / chordLen;
            const uy = dy / chordLen;

            gradEl.setAttribute('x1', (firstVis.x - ux * shift).toFixed(1));
            gradEl.setAttribute('y1', (firstVis.y - uy * shift).toFixed(1));
            gradEl.setAttribute('x2', (firstVis.x - ux * shift + ux * cycleSpan).toFixed(1));
            gradEl.setAttribute('y2', (firstVis.y - uy * shift + uy * cycleSpan).toFixed(1));

            const targetArcOpacity = anyHighlighted
              ? highlighted
                ? 1
                : 0.15
              : 0.94;
            const finalArcOpacity =
              targetArcOpacity * fade * (arcDrawProgress > 0.01 ? 1 : 0);
            arcGroupEl.style.opacity = finalArcOpacity.toFixed(3);
            arcPathEl.style.strokeWidth = highlighted ? '2.6' : '1.65';
          } else {
            arcGroupEl.style.opacity = '0';
          }
        }
      }

      // 2. Update Elliptical 3D Surface Pin & Ripple Ring
      const { squash, turn } = pinPose(proj);
      const baseDotOpacity = isPrimary ? 1 : highlighted ? 1 : 0.34;
      const highlightDim =
        anyHighlighted && !highlighted && !hub.isOrigin ? 0.28 : 1;
      const dotOpacity = dotAppear * fade * baseDotOpacity * highlightDim;

      const sX = (highlighted ? 1.18 : 1) * dotScale;
      const sY = sX * squash;
      dotGroupEl.setAttribute(
        'transform',
        `translate(${proj.x.toFixed(2)} ${proj.y.toFixed(2)}) rotate(${turn.toFixed(2)}) scale(${sX.toFixed(3)} ${sY.toFixed(3)})`,
      );
      dotGroupEl.style.opacity = dotOpacity.toFixed(3);
      dotCoreEl.style.strokeWidth = highlighted ? '2.3' : hub.isOrigin ? '1.8' : '1.5';

      const rippleStart = activeRipples.get(hub.id);
      if (rippleStart !== undefined) {
        const rp = (now - rippleStart) / RIPPLE_DURATION_MS;
        if (rp >= 1) {
          activeRipples.delete(hub.id);
          dotRippleEl.setAttribute('opacity', '0');
          dotRippleEl.setAttribute('transform', 'scale(1)');
        } else {
          const eased = easeOutCubic(rp);
          const rScale = 1 + eased * 1.6; // scale 1 -> 2.6
          dotRippleEl.setAttribute('transform', `scale(${rScale.toFixed(3)})`);
          dotRippleEl.setAttribute('opacity', ((1 - eased) * 0.9 * fade).toFixed(3));
        }
      }

      // 3. Update Floating Chip anchored directly to its pin (ZERO gray leader line)
      const shouldShowChip = isPrimary || highlighted;
      const chipFade = smoothstep(0.14, 0.3, proj.z);
      const chipDim = anyHighlighted
        ? highlighted
          ? 1
          : hub.isOrigin
            ? 0.45
            : 0.16
        : 1;
      const chipOpacity = shouldShowChip ? chipAppear * chipFade * chipDim : 0;

      const anchorCfg = ANCHOR_TRANSFORMS[hub.anchor] || ANCHOR_TRANSFORMS['top-right'];
      const chipX = proj.x + anchorCfg.dx;
      const chipY = proj.y + anchorCfg.dy;

      chipWrapEl.style.transform = `translate(calc(var(--globe-px) * ${chipX.toFixed(2)}), calc(var(--globe-px) * ${chipY.toFixed(2)}))`;
      chipWrapEl.style.opacity = chipOpacity.toFixed(3);
      chipWrapEl.style.zIndex = highlighted
        ? '35'
        : hub.isOrigin
          ? '22'
          : hub.isInternational
            ? '18'
            : '12';
      chipWrapEl.style.pointerEvents = chipOpacity > 0.3 ? 'auto' : 'none';

      const chipScale = highlighted ? 1.08 : 0.92 + chipAppear * 0.08;
      chipBtnEl.style.transform = `translate(${anchorCfg.tx}, ${anchorCfg.ty}) scale(${chipScale.toFixed(3)})`;
      chipBtnEl.classList.toggle('is-highlighted', highlighted);
    }
  }

  // --------------------------------------------------------------------------
  // Animation Loop (Intro -> Idle Swing / Free 360° Inertia -> Smooth Return)
  // --------------------------------------------------------------------------

  function stepFrame(now) {
    rafId = null;
    if (!isVisible || document.hidden) {
      return;
    }

    const dtMs = lastFrameTime > 0 ? Math.min(50, now - lastFrameTime) : 16.67;
    lastFrameTime = now;

    if (mode === 'tween' && tween) {
      const progress = clamp((now - tween.startTime) / tween.duration, 0, 1);
      const eased = tween.easingFn(progress);
      lon = tween.startLon + tween.deltaLon * eased;
      lat = tween.startLat + tween.deltaLat * eased;
      if (progress >= 1) {
        const nextMode = tween.nextMode;
        tween = null;
        mode = nextMode;
        if (nextMode === 'idle') {
          if (!lockedZone) {
            userHasInteracted = false;
          }
          idleStartTime = now;
        } else if (nextMode === 'settled') {
          settledTime = now;
        }
      }
    } else if (mode === 'inertia') {
      // Exponential spin decay (tau = 850ms) around the full 360° globe
      const decay = Math.exp(-dtMs / INERTIA_TAU_MS);
      lon += (spinVelocityDegPerSec * dtMs) / 1000;
      spinVelocityDegPerSec *= decay;
      if (Math.abs(spinVelocityDegPerSec) < INERTIA_STOP_DEG_PER_SEC) {
        spinVelocityDegPerSec = 0;
        mode = 'settled';
        settledTime = now;
      }
    } else if (mode === 'settled') {
      if (!highlightedKey && !lockedZone && now - settledTime >= AUTO_RETURN_DELAY_MS) {
        mode = 'returning';
      }
    } else if (mode === 'returning') {
      if (highlightedKey || lockedZone) {
        mode = 'settled';
        settledTime = now;
      } else {
        const deltaLon = wrapLonDelta(REST_LON - lon);
        const deltaLat = REST_LAT - lat;
        if (Math.abs(deltaLon) < 0.08 && Math.abs(deltaLat) < 0.08) {
          lon = REST_LON;
          lat = REST_LAT;
          userHasInteracted = false;
          idleStartTime = now;
          mode = 'idle';
        } else {
          const factor = 1 - Math.exp(-dtMs / AUTO_RETURN_TAU_MS);
          lon += deltaLon * factor;
          lat += deltaLat * factor;
        }
      }
    } else if (mode === 'idle' && !reducedMotion && hasEntered && !highlightedKey) {
      const idleElapsed = now - idleStartTime;
      const preset = lockedZone ? ZONE_PRESETS[lockedZone] : null;
      const baseLon = preset ? preset.lon : REST_LON;
      const swing = preset ? LOCKED_SWING_DEG : IDLE_SWING_DEG;
      lon = baseLon + Math.sin((idleElapsed / IDLE_PERIOD_MS) * TAU) * swing;
    }

    const basis = makeBasis(lon, lat);
    if (landRings.length > 0) {
      const path = buildLandPath(landRings, basis);
      drawLand(path, canvasPixelSize);
    }
    renderOverlay(now, basis);
    updateRecenterVisibility();
    reportZoneIfNeeded();

    rafId = window.requestAnimationFrame(stepFrame);
  }

  function ensureRunning() {
    if (rafId === null && isVisible && !document.hidden) {
      lastFrameTime = 0;
      rafId = window.requestAnimationFrame(stepFrame);
    }
  }

  function renderSingleFrame() {
    const basis = makeBasis(lon, lat);
    if (landRings.length > 0) {
      const path = buildLandPath(landRings, basis);
      drawLand(path, canvasPixelSize);
    }
    renderOverlay(performance.now(), basis);
  }

  function startEntrance() {
    if (hasEntered) {
      return;
    }
    hasEntered = true;
    entryStartTime = performance.now();
    rootEl.setAttribute('data-entered', '');

    if (reducedMotion) {
      lon = REST_LON;
      lat = REST_LAT;
      mode = 'idle';
      idleStartTime = entryStartTime;
    } else {
      lon = INTRO_START_LON;
      lat = REST_LAT;
      startTweenTo(REST_LON, REST_LAT, INTRO_DURATION_MS, 'idle', easeOutQuint);
      window.setTimeout(() => {
        triggerRipple('paris');
      }, ORIGIN_RIPPLE_DELAY_MS);
    }
    ensureRunning();
  }

  // --------------------------------------------------------------------------
  // Exact Lovable Drag Physics (`Lr`): Latitude-Compensated 1:1 + Coalesced Velocity
  // --------------------------------------------------------------------------

  function computeLatitudeCompensatedDeltaLon(dxPx, clientX, clientY, target) {
    const rect = target.getBoundingClientRect();
    const screenRadius = Math.max(80, rect.width / 2);
    const nx = clamp((clientX - (rect.left + screenRadius)) / screenRadius, -0.95, 0.95);
    const ny = clamp(-((clientY - (rect.top + screenRadius)) / screenRadius), -0.95, 0.95);
    const r2 = nx * nx + ny * ny;
    const nz = Math.sqrt(Math.max(0.04, 1 - Math.min(0.96, r2)));
    const phi = lat * DEG;
    // Exact derivative |d(screenX)/d(lon)| = nz*cos(lat) - ny*sin(lat)
    const gain = Math.max(0.32, nz * Math.cos(phi) - ny * Math.sin(phi));
    return -(dxPx / screenRadius) / gain / DEG;
  }

  function recordDragSample(t, currentLon) {
    dragSamples.push({ t, lon: currentLon });
    const cutoff = t - DRAG_SAMPLE_WINDOW_MS;
    while (dragSamples.length > 2 && dragSamples[0].t < cutoff) {
      dragSamples.shift();
    }
  }

  function computeWeightedFlingVelocity(now) {
    const cutoff = now - DRAG_SAMPLE_WINDOW_MS;
    const samples = dragSamples.filter((s) => s.t >= cutoff);
    if (samples.length < 2) {
      return 0;
    }

    // Exponentially weighted linear regression of lon(t) with tau = 40ms
    let sumW = 0;
    let sumT = 0;
    let sumL = 0;
    for (let i = 0; i < samples.length; i += 1) {
      const dt = (samples[i].t - now) / 1000; // seconds <= 0
      const w = Math.exp((samples[i].t - now) / DRAG_VELOCITY_TAU_MS);
      sumW += w;
      sumT += w * dt;
      sumL += w * samples[i].lon;
    }
    if (sumW <= 1e-6) {
      return 0;
    }

    const meanT = sumT / sumW;
    const meanL = sumL / sumW;
    let num = 0;
    let den = 0;
    for (let i = 0; i < samples.length; i += 1) {
      const dt = (samples[i].t - now) / 1000 - meanT;
      const dl = samples[i].lon - meanL;
      const w = Math.exp((samples[i].t - now) / DRAG_VELOCITY_TAU_MS);
      num += w * dt * dl;
      den += w * dt * dt;
    }
    if (den <= 1e-7) {
      return 0;
    }

    const rawDegPerSec = num / den;
    // Soft saturation cap at ±720°/s via tanh
    return MAX_FLING_DEG_PER_SEC * Math.tanh(rawDegPerSec / MAX_FLING_DEG_PER_SEC);
  }

  function initInteraction() {
    const target = dragEl || rootEl;

    target.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 && event.pointerType === 'mouse') {
        return;
      }
      if (
        event.target.closest('[data-globe-chip]') ||
        event.target.closest('[data-sncf-globe-recenter]')
      ) {
        return;
      }

      if (!hasEntered) {
        hasEntered = true;
        entryStartTime = performance.now() - 2000;
        rootEl.setAttribute('data-entered', '');
      }

      mode = 'drag';
      tween = null;
      lockedZone = null;
      userHasInteracted = true;
      spinVelocityDegPerSec = 0;
      activePointerId = event.pointerId;
      lastClientX = event.clientX;
      dragSamples = [{ t: event.timeStamp || performance.now(), lon }];
      target.setAttribute('data-spinning', 'true');

      try {
        target.setPointerCapture(event.pointerId);
      } catch {
        // Ignore synthetic events without pointer capture
      }
      ensureRunning();
    });

    target.addEventListener('pointermove', (event) => {
      if (mode !== 'drag' || event.pointerId !== activePointerId) {
        return;
      }

      const events =
        typeof event.getCoalescedEvents === 'function' ? event.getCoalescedEvents() : [];
      const list = events.length > 0 ? events : [event];

      for (let i = 0; i < list.length; i += 1) {
        const ev = list[i];
        const dx = ev.clientX - lastClientX;
        lastClientX = ev.clientX;
        if (dx !== 0) {
          lon += computeLatitudeCompensatedDeltaLon(dx, ev.clientX, ev.clientY, target);
        }
        recordDragSample(ev.timeStamp || performance.now(), lon);
      }
    });

    const endDrag = (event) => {
      if (mode !== 'drag' || (activePointerId !== null && event.pointerId !== activePointerId)) {
        return;
      }
      activePointerId = null;
      target.removeAttribute('data-spinning');

      const now = event.timeStamp || performance.now();
      const v = reducedMotion ? 0 : computeWeightedFlingVelocity(now);
      dragSamples = [];

      if (Math.abs(v) > 8) {
        spinVelocityDegPerSec = v;
        mode = 'inertia';
      } else {
        spinVelocityDegPerSec = 0;
        mode = 'settled';
        settledTime = performance.now();
      }
      ensureRunning();
    };

    target.addEventListener('pointerup', endDrag);
    target.addEventListener('pointercancel', endDrag);

    target.addEventListener('dblclick', (event) => {
      if (event.target.closest('[data-globe-chip]')) {
        return;
      }
      recenter();
    });

    if (recenterBtn) {
      recenterBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        recenter();
      });
    }
  }

  function recenter() {
    lockedZone = null;
    spinVelocityDegPerSec = 0;
    startTweenTo(REST_LON, REST_LAT, RECENTER_TWEEN_MS, 'idle', easeOutCubic);
    triggerRipple('paris');
    reportZoneIfNeeded();
    ensureRunning();
  }

  function focusZone(zoneKey) {
    if (!hasEntered) {
      hasEntered = true;
      rootEl.setAttribute('data-entered', '');
    }
    entryStartTime = Math.min(entryStartTime || performance.now(), performance.now() - 2200);

    const key = String(zoneKey || 'europe').toLowerCase();
    spinVelocityDegPerSec = 0;

    if (key === 'europe' || key === 'france') {
      lockedZone = null;
      userHasInteracted = false;
      startTweenTo(REST_LON, REST_LAT, 860, 'idle', easeOutCubic);
      for (const id of ZONE_PRESETS.europe.rippleHubs) {
        if (hubNodes.has(id)) {
          triggerRipple(id);
        }
      }
      reportZoneIfNeeded();
      ensureRunning();
      return;
    }

    if (key === 'americas' || key === 'amerique-du-nord') {
      lockedZone = 'americas';
      userHasInteracted = true;
      startTweenTo(ZONE_PRESETS.americas.lon, ZONE_PRESETS.americas.lat, 920, 'idle', easeOutCubic);
      for (const id of ZONE_PRESETS.americas.rippleHubs) {
        if (hubNodes.has(id)) {
          triggerRipple(id);
        }
      }
      reportZoneIfNeeded();
      ensureRunning();
      return;
    }

    if (key === 'australia' || key === 'australie') {
      lockedZone = 'australia';
      userHasInteracted = true;
      startTweenTo(ZONE_PRESETS.australia.lon, ZONE_PRESETS.australia.lat, 1050, 'idle', easeOutCubic);
      for (const id of ZONE_PRESETS.australia.rippleHubs) {
        if (hubNodes.has(id)) {
          triggerRipple(id);
        }
      }
      reportZoneIfNeeded();
      ensureRunning();
      return;
    }

    // Specific country or French region slug
    let targetHub = null;
    for (const node of hubNodes.values()) {
      if (node.hub.intlSlug === key || node.hub.regionSlug === key || node.hub.id === key) {
        targetHub = node.hub;
        break;
      }
    }
    const catalogFallback = INTERNATIONAL_HUB_CATALOG.get(key);
    const hubRef = targetHub || catalogFallback;
    if (hubRef) {
      const targetLon = hubRef.focusLon ?? hubRef.lon;
      const targetLat = hubRef.focusLat ?? REST_LAT;
      lockedZone = targetLat < 0 ? 'australia' : Math.abs(wrapLonDelta(targetLon - -74)) < 50 ? 'americas' : null;
      userHasInteracted = lockedZone !== null;
      startTweenTo(targetLon, targetLat, 920, 'idle', easeOutCubic);
      if (targetHub) {
        triggerRipple(targetHub.id);
      }
      reportZoneIfNeeded();
      ensureRunning();
    }
  }

  function highlightRegion(slug, { focusGlobe = true } = {}) {
    highlightedKey = slug || null;
    if (!highlightedKey) {
      return;
    }

    let firstMatch = null;
    for (const node of hubNodes.values()) {
      if (isHubHighlighted(node.hub)) {
        triggerRipple(node.hub.id);
        if (!firstMatch) {
          firstMatch = node.hub;
        }
      }
    }

    if (focusGlobe && mode !== 'drag') {
      let targetLon = null;
      let targetLat = null;

      if (highlightedKey === 'australie' || highlightedKey === 'australia') {
        targetLon = ZONE_PRESETS.australia.lon;
        targetLat = ZONE_PRESETS.australia.lat;
      } else if (highlightedKey === 'amerique-du-nord' || highlightedKey === 'americas') {
        targetLon = ZONE_PRESETS.americas.lon;
        targetLat = ZONE_PRESETS.americas.lat;
      } else if (highlightedKey === 'international') {
        // Keep current hemisphere or gently center Europe-Atlantic if far away
        targetLon = REST_LON;
        targetLat = REST_LAT;
      } else if (firstMatch) {
        targetLon = firstMatch.focusLon ?? firstMatch.lon;
        targetLat = firstMatch.focusLat ?? REST_LAT;
      }

      if (targetLon !== null && targetLat !== null) {
        const lonDist = Math.abs(wrapLonDelta(lon - targetLon));
        const latDist = Math.abs(lat - targetLat);
        if (lonDist > 28 || latDist > 10) {
          spinVelocityDegPerSec = 0;
          lockedZone = null;
          startTweenTo(targetLon, targetLat, 780, 'settled', easeOutCubic);
          settledTime = performance.now();
        }
      }
    }
    ensureRunning();
  }

  function clearHighlight() {
    highlightedKey = null;
    if (mode === 'settled') {
      settledTime = performance.now();
    }
    ensureRunning();
  }

  function setData(facets) {
    hubs = buildHubList(facets);
    rebuildOverlayDom();
    if (isVisible) {
      ensureRunning();
    } else {
      renderSingleFrame();
    }
  }

  // --------------------------------------------------------------------------
  // Bootstrap: Load Real Vector World Data (./assets/land-110m.json) & IO Gate
  // --------------------------------------------------------------------------

  if (!reducedMotion) {
    rootEl.removeAttribute('data-entered');
  }

  hubs = buildHubList(null);
  rebuildOverlayDom();
  initInteraction();

  fetch('./assets/land-110m.json', { headers: { Accept: 'application/json' } })
    .then((res) => (res.ok ? res.json() : null))
    .then((topo) => {
      if (topo) {
        landRings = decodeTopoLand(topo);
        renderSingleFrame();
        if (isVisible) {
          ensureRunning();
        }
      }
    })
    .catch(() => {
      // Graceful fallback: sphere, arcs, and chips still render
    });

  // Wait until #offices actually enters the viewport before playing the entrance choreography
  const observeTarget = rootEl.closest('#offices') || rootEl;

  const checkVisibilityOnScroll = () => {
    const rect = observeTarget.getBoundingClientRect();
    const vh = window.innerHeight || 900;
    const nowVisible = rect.top < vh * 0.88 && rect.bottom > 0;
    if (nowVisible) {
      isVisible = true;
      if (!hasEntered) {
        startEntrance();
      } else {
        ensureRunning();
      }
      if (hasEntered) {
        window.removeEventListener('scroll', checkVisibilityOnScroll);
      }
    }
  };

  if (typeof IntersectionObserver !== 'undefined') {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          isVisible = entry.isIntersecting;
          if (entry.isIntersecting) {
            if (!hasEntered) {
              startEntrance();
            } else {
              ensureRunning();
            }
          }
        }
      },
      { threshold: 0, rootMargin: '0px 0px -12% 0px' },
    );
    io.observe(observeTarget);
    window.addEventListener('scroll', checkVisibilityOnScroll, { passive: true });
    checkVisibilityOnScroll();
  } else {
    isVisible = true;
    startEntrance();
  }

  window.addEventListener('resize', () => {
    resizeCanvas();
    if (isVisible) {
      ensureRunning();
    } else {
      renderSingleFrame();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && isVisible) {
      ensureRunning();
    }
  });

  return {
    setData,
    highlightRegion,
    clearHighlight,
    focusZone,
    recenter,
    triggerRipple,
  };
}
