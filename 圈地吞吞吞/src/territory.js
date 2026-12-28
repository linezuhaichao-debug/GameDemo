/**
 * Two-dimensional territory ownership grid.
 *
 * Owner IDs are 0 (neutral) and 1–4 (player/AI). `loopCells` contains the
 * outside trail, in movement order, as row-major integer grid indices. Call
 * applyCapture only after movement logic confirms that the character returned
 * to its own territory. Only the trail and newly enclosed cells are captured.
 */
export function createTerritory(width = 64, height = 64) {
  if (!Number.isInteger(width) || width < 1 || !Number.isInteger(height) || height < 1) {
    throw new RangeError('territory width and height must be positive integers');
  }

  const size = width * height;
  if (!Number.isSafeInteger(size) || size > 0xffffffff) {
    throw new RangeError('territory grid is too large');
  }

  const owner = new Uint8Array(size);
  const obstacle = new Uint8Array(size);
  const trail = new Uint8Array(size);
  const baselineOutside = new Uint8Array(size);
  const outside = new Uint8Array(size);
  const queue = new Uint32Array(size);

  /**
   * Close the supplied trail against the player's existing land, then claim
   * the trail and newly enclosed cells. Border flood fill uses typed arrays.
   *
   * @param {Iterable<number>} loopCells row-major indices, in path order
   * @param {number} playerId owner id in the range 1–4
   * @returns {{newly:number,cells:number[],losses:number[]}}
   */
  function applyCapture(loopCells, playerId) {
    if (!Number.isInteger(playerId) || playerId < 1 || playerId > 4) {
      throw new RangeError('playerId must be an integer from 1 through 4');
    }
    if (loopCells == null || typeof loopCells[Symbol.iterator] !== 'function') {
      throw new TypeError('loopCells must be an iterable of grid indices');
    }

    trail.fill(0);
    const trailCells = [];
    for (const index of loopCells) {
      if (!Number.isInteger(index) || index < 0 || index >= size ||
          obstacle[index] !== 0 || trail[index] !== 0) continue;
      trail[index] = 1;
      trailCells.push(index);
    }

    baselineOutside.fill(0);
    outside.fill(0);

    // First record which cells were already enclosed by this player's land
    // before the new track. This preserves holes later lost to opponents.
    floodOutside(baselineOutside, playerId, false);
    floodOutside(outside, playerId, true);

    const cells = [];
    const losses = [0, 0, 0, 0, 0];
    let newly = 0;

    const claim = (index) => {
      if (obstacle[index] !== 0 || owner[index] === playerId) return;
      const previousOwner = owner[index];
      owner[index] = playerId;
      cells.push(index);
      newly++;
      if (previousOwner >= 1 && previousOwner <= 4) losses[previousOwner]++;
    };

    // Movement logic calls applyCapture only after a safe return. A returned
    // path with no new enclosed area still converts its own trail into land.
    for (let i = 0; i < trailCells.length; i++) claim(trailCells[i]);

    // Take only newly sealed cells. Do not revisit cells that were already
    // unreachable before this trail; these are old territory holes.
    for (let index = 0; index < size; index++) {
      if (baselineOutside[index] !== 0 && outside[index] === 0) claim(index);
    }

    return { newly, cells, losses };
  }

  /** Mark every cell connected to the map edge without crossing a wall. */
  function floodOutside(reached, playerId, withTrail) {
    let head = 0;
    let tail = 0;
    const seed = (index) => {
      if (reached[index] === 0 && owner[index] !== playerId && !(withTrail && trail[index])) {
        reached[index] = 1;
        queue[tail++] = index;
      }
    };

    for (let x = 0; x < width; x++) {
      seed(x);
      if (height > 1) seed((height - 1) * width + x);
    }
    for (let y = 1; y + 1 < height; y++) {
      const row = y * width;
      seed(row);
      if (width > 1) seed(row + width - 1);
    }

    while (head < tail) {
      const index = queue[head++];
      const x = index % width;
      if (x > 0) seed(index - 1);
      if (x + 1 < width) seed(index + 1);
      if (index >= width) seed(index - width);
      if (index + width < size) seed(index + width);
    }
  }

  return { owner, obstacle, applyCapture };
}
