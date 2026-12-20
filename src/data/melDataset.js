/**
 * Realistic Aviation & Autonomous Fleet Dataset for DeferralGuard
 * Models FAA/EASA MEL categories (Cat A=24h, B=72h, C=240h, D=2880h),
 * 3 fleet assets with hourly AOG burn, 8 MEL items, 4 compound rules, and 3 demo tickets.
 */

export const CATEGORY_WINDOWS_HOURS = {
  A: 24,
  B: 72,
  C: 240,
  D: 2880
};

export const FLEET_REGISTRY = [
  {
    assetId: 'N402AX',
    model: 'Boeing 737-800F Regional Cargo',
    assetType: 'AIRCRAFT',
    hub: 'BLR-CARGO-1',
    nextDeparture: 'Today +4h',
    aogCostPerHourUsd: 14500
  },
  {
    assetId: 'N718FX',
    model: 'Airbus A320neo Charter',
    assetType: 'AIRCRAFT',
    hub: 'DEL-T3',
    nextDeparture: 'Today +6h',
    aogCostPerHourUsd: 11200
  },
  {
    assetId: 'DRN-904',
    model: 'AeroMed VTOL-X Autonomous Cargo Drone',
    assetType: 'AUTONOMOUS_DRONE',
    hub: 'HYD-MED-HUB',
    nextDeparture: 'Today +2h',
    aogCostPerHourUsd: 1850
  }
];

export const MEL_CATALOG = [
  {
    code: 'MEL-36-11-02',
    title: 'APU Bleed Air Valve',
    category: 'C',
    maxDeferralHours: 240,
    individualOpsNote: 'Permitted with both engine bleed systems operational.',
    regulatoryRef: 'FAR 121.628 / MMEL ATA 36-11'
  },
  {
    code: 'MEL-21-51-01',
    title: 'Air Conditioning Pack #2 Controller',
    category: 'C',
    maxDeferralHours: 240,
    individualOpsNote: 'Permitted with Pack #1 + APU bleed operational; max FL250.',
    regulatoryRef: 'FAR 121.628 / MMEL ATA 21-51'
  },
  {
    code: 'MEL-24-22-01',
    title: 'Standby Static Inverter',
    category: 'B',
    maxDeferralHours: 72,
    individualOpsNote: 'Permitted if primary AC buses 1 & 2 verified normal.',
    regulatoryRef: 'EASA ORO.MLR.105 / ATA 24-22'
  },
  {
    code: 'MEL-34-43-01',
    title: 'Weather Radar Transceiver',
    category: 'C',
    maxDeferralHours: 240,
    individualOpsNote: 'Permitted in Day VFR or forecasted non-convective airspace.',
    regulatoryRef: 'EASA ORO.MLR.105 / ATA 34-43'
  },
  {
    code: 'MEL-32-40-03',
    title: 'Anti-Skid Brake Channel B',
    category: 'B',
    maxDeferralHours: 72,
    individualOpsNote: 'Apply dry-runway landing distance factor 1.15x.',
    regulatoryRef: 'FAR 25.125 / MMEL ATA 32-40'
  },
  {
    code: 'MEL-27-31-01',
    title: 'Secondary Flight Control Spoiler Actuator',
    category: 'C',
    maxDeferralHours: 240,
    individualOpsNote: 'Permitted with symmetric spoiler pair locked out.',
    regulatoryRef: 'FAR 25.125 / MMEL ATA 27-31'
  },
  {
    code: 'MEL-90-12-01',
    title: 'VTOL Redundant LiDAR Pod',
    category: 'B',
    maxDeferralHours: 72,
    individualOpsNote: 'Permitted under VLOS/daylight with optical + radar active.',
    regulatoryRef: 'FAA Part 135 Drone Ops / MEL-90'
  },
  {
    code: 'MEL-90-18-04',
    title: 'VTOL Dual-Band C2 Telemetry Link',
    category: 'A',
    maxDeferralHours: 24,
    individualOpsNote: 'Permitted on primary sat-link within 15 km geofence.',
    regulatoryRef: 'FAA Part 135 Drone Ops / MEL-90'
  }
];

export const COMPOUND_RULES = [
  {
    ruleId: 'RULE-AOG-01',
    conflictingCodes: ['MEL-36-11-02', 'MEL-21-51-01'],
    verdict: 'GROUNDED_AOG',
    title: 'Dual Bleed & Pressurization Redundancy Loss',
    citation: 'FAR 121.628 / MMEL ATA 21-51 + 36-11',
    explanation:
      'APU Bleed Air Valve and Pack #2 Controller are each deferrable alone (Cat C), but combined they eliminate backup cabin pressurization and bleed redundancy. Dispatch strictly prohibited.'
  },
  {
    ruleId: 'RULE-RST-02',
    conflictingCodes: ['MEL-24-22-01', 'MEL-34-43-01'],
    verdict: 'RESTRICTED_OPS',
    title: 'Night IFR & Convective Airspace Prohibition',
    citation: 'EASA ORO.MLR.105 / ATA 24-22 + 34-43',
    explanation:
      'Standby Inverter + Weather Radar deferrals together restrict operations to Day VFR only; night or IMC flights must be reassigned.'
  },
  {
    ruleId: 'RULE-AOG-03',
    conflictingCodes: ['MEL-32-40-03', 'MEL-27-31-01'],
    verdict: 'GROUNDED_AOG',
    title: 'Combined Braking & Aerodynamic Deceleration Degradation',
    citation: 'FAR 25.125 / MMEL ATA 27-31 + 32-40',
    explanation:
      'Deferring both Anti-Skid Channel B and a Spoiler Actuator compromises rejected-takeoff and wet-runway stopping margins. Aircraft grounded.'
  },
  {
    ruleId: 'RULE-AOG-04',
    conflictingCodes: ['MEL-90-12-01', 'MEL-90-18-04'],
    verdict: 'GROUNDED_AOG',
    title: 'Autonomous BVLOS Sense-and-Avoid Safety Lock',
    citation: 'FAA Part 135 Drone Ops / MEL-90',
    explanation:
      'Simultaneous LiDAR pod and redundant C2 link faults disable autonomous corridor clearance. Vehicle grounded.'
  }
];

export const DEMO_TICKETS = [
  {
    id: 'demo-n402ax-bleed',
    assetId: 'N402AX',
    melCode: 'MEL-36-11-02',
    labels: ['deferralguard-demo', 'asset-N402AX', 'MEL-36-11-02'],
    summary: '[N402AX] MEL-36-11-02 — APU Bleed Air Valve stuck closed during pre-flight',
    description:
      'Line maintenance pre-flight at BLR-CARGO-1 found the APU Bleed Air Valve stuck closed on Boeing 737-800F tail N402AX. Logged under MEL-36-11-02 (Category C, 10-day deferral window). Individually, dispatch is permitted with both engine bleed systems operational.'
  },
  {
    id: 'demo-n402ax-pack2',
    assetId: 'N402AX',
    melCode: 'MEL-21-51-01',
    labels: ['deferralguard-demo', 'asset-N402AX', 'MEL-21-51-01'],
    summary: '[N402AX] MEL-21-51-01 — Air Conditioning Pack #2 Controller intermittent fault',
    description:
      'Turnaround avionics check on N402AX recorded intermittent Pack #2 Controller fault. Mechanic proposed deferring under MEL-21-51-01 (Category C, 10 days) assuming APU bleed backup is available — without realizing another open ticket already deferred MEL-36-11-02 on N402AX.'
  },
  {
    id: 'demo-n718fx-radar',
    assetId: 'N718FX',
    melCode: 'MEL-34-43-01',
    labels: ['deferralguard-demo', 'asset-N718FX', 'MEL-34-43-01'],
    summary: '[N718FX] MEL-34-43-01 — Weather Radar Transceiver gain fault',
    description:
      'Inbound flight crew on Airbus A320neo N718FX (DEL-T3) reported Weather Radar Transceiver gain degradation. Deferred under MEL-34-43-01 (Category C, 10 days). Single active deferral — CLEARED_TO_DISPATCH in Day VFR; ideal for testing the live What-If Simulator with MEL-24-22-01.'
  }
];
