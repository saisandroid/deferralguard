import { appResolverHandler } from './resolvers/appResolver.js';
import {
  evaluateAssetAirworthiness,
  seedFleetScenario,
  simulateNewDefectImpact,
  triggerAogRecoveryBundle
} from './mcp/mcpActions.js';

export const handler = appResolverHandler;
export {
  evaluateAssetAirworthiness,
  simulateNewDefectImpact,
  triggerAogRecoveryBundle,
  seedFleetScenario
};
