// Registry for the hardware3d folder. Entries are split across three files so the 3D package/board
// scenes and the 2D yield and board-detail figures can be developed independently.
import { figures as scenes } from './registryScenes.js';
import { figures as yieldFigures } from './registryYield.js';
import { figures as boardFigures } from './registryBoard.js';

export const figures = { ...scenes, ...yieldFigures, ...boardFigures };
