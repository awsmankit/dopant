// Model for the floorplan-annotated figure: the chapter's floorplan arithmetic. Cell area and
// utilisation set the core area; the SKY130 high-density row height and site width then set the
// number of rows and sites. Units: mm² for areas, µm for lengths.
export const SKY130_HD = { rowHeight: 2.72, siteWidth: 0.46 };
export const EXAMPLE = { cellArea: 2.0, utilisation: 0.4, aspect: 1, margin: 10 };

export function floorplan({ cellArea, utilisation, aspect = 1, margin = 10 } = EXAMPLE, lib = SKY130_HD) {
  const coreArea = cellArea / utilisation; // mm²
  // aspect = height / width; width·height = area
  const width = Math.sqrt((coreArea * 1e6) / aspect); // µm
  const height = width * aspect;
  const rows = Math.floor(height / lib.rowHeight);
  const sitesPerRow = Math.floor(width / lib.siteWidth);
  const totalSites = rows * sitesPerRow;
  const siteArea = lib.siteWidth * lib.rowHeight; // µm²
  const offeredArea = (totalSites * siteArea) / 1e6; // mm² of placeable sites
  const usedWidth = sitesPerRow * lib.siteWidth;
  const usedHeight = rows * lib.rowHeight;
  return {
    coreArea,
    width,
    height,
    rows,
    sitesPerRow,
    totalSites,
    siteArea,
    offeredArea,
    fill: cellArea / offeredArea,
    dieWidth: usedWidth + 2 * margin,
    dieHeight: usedHeight + 2 * margin,
  };
}

/** Utilisation that gives a square core of the given side (µm) for the cell area (mm²). */
export function utilisationForSide(side, cellArea = EXAMPLE.cellArea) {
  return cellArea / ((side * side) / 1e6);
}
