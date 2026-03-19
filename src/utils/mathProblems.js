// Remember the last generated problem to avoid immediate duplicates
let _lastProblem = null;

/**
 * Generate a math problem based on level config.
 * Retries up to 10 times to avoid producing the same arithmetic expression
 * (same a, b, op) as the previous problem.
 * Returns { display: string, answer: number, a: number, b: number, op: string }
 */
export function generateProblem(levelConfig) {
  const { mathType, minNum, maxNum } = levelConfig;

  for (let attempt = 0; attempt < 10; attempt++) {
    let problem;
    if (mathType === 'addition') {
      const a = randInt(minNum, maxNum);
      const b = randInt(minNum, maxNum);
      problem = { display: `${a} + ${b} = ?`, answer: a + b, a, b, op: '+' };
    } else {
      let a = randInt(minNum, maxNum);
      let b = randInt(minNum, maxNum);
      if (b > a) [a, b] = [b, a];
      problem = { display: `${a} - ${b} = ?`, answer: a - b, a, b, op: '-' };
    }

    // Accept if no previous problem or operands differ
    const prev = _lastProblem;
    if (!prev || problem.a !== prev.a || problem.b !== prev.b || problem.op !== prev.op) {
      _lastProblem = problem;
      return problem;
    }
  }

  // Fallback: return whatever was generated last even if it matches
  return _lastProblem;
}

/**
 * Build the flat array of numbers for the enemy grid (rows × cols).
 *
 * Correct answers are spread across distinct columns so at least one appears
 * in each horizontal third of the grid — guaranteeing the player can always
 * reach a correct tile regardless of aim angle.
 *
 * @param {number} answer              - The correct answer value
 * @param {number} totalEnemies        - rows * cols
 * @param {number} correctAnswerCount  - How many tiles should show the answer
 * @param {number} [cols]              - Number of columns (used for spreading)
 * @returns {number[]}                 - Flat array in row-major order
 */
export function buildEnemyNumbers(answer, totalEnemies, correctAnswerCount, cols) {
  const decoyCount = totalEnemies - correctAnswerCount;
  const decoys = generateDecoys(answer, decoyCount);

  // Build a flat array: place decoys everywhere, then overwrite chosen slots
  // with the correct answer.
  const result = [...decoys];
  // Pad result to totalEnemies if decoys fell short (safety)
  while (result.length < totalEnemies) result.push(answer + 1);
  result.length = totalEnemies;

  // Choose which indices get the correct answer.
  // Strategy: spread them across columns so each horizontal third has ≥ 1.
  const chosenIndices = chooseSpreadIndices(
    totalEnemies,
    correctAnswerCount,
    cols || Math.ceil(Math.sqrt(totalEnemies)),
  );

  for (const idx of chosenIndices) {
    result[idx] = answer;
  }

  // Shuffle only the non-correct slots to avoid clustering decoys
  // while keeping the spread correct answers in place.
  const nonCorrectSlots = [];
  for (let i = 0; i < totalEnemies; i++) {
    if (!chosenIndices.has(i)) nonCorrectSlots.push(i);
  }
  shuffleIndices(result, nonCorrectSlots);

  return result;
}

/**
 * Choose `count` indices spread across columns so that every horizontal
 * third of the grid contains at least one correct answer (when possible).
 */
function chooseSpreadIndices(total, count, cols) {
  const rows = Math.ceil(total / cols);
  const chosen = new Set();

  // Divide columns into thirds and pick one column per third first
  const thirdSize = cols / 3;
  const thirds = [
    [0,                     Math.floor(thirdSize)],
    [Math.floor(thirdSize), Math.floor(thirdSize * 2)],
    [Math.floor(thirdSize * 2), cols],
  ];

  // For each third, pick a random column, then a random row in that column
  for (const [colStart, colEnd] of thirds) {
    if (chosen.size >= count) break;
    const col = randInt(colStart, colEnd - 1);
    const row = randInt(0, rows - 1);
    const idx = row * cols + col;
    if (idx < total) chosen.add(idx);
  }

  // Fill remaining count with random indices not already chosen
  let attempts = 0;
  while (chosen.size < count && attempts < 500) {
    attempts++;
    const idx = randInt(0, total - 1);
    chosen.add(idx);
  }

  return chosen;
}

function generateDecoys(answer, count) {
  const decoys = [];
  const used = new Set([answer]);
  let attempts = 0;

  while (decoys.length < count && attempts < 500) {
    attempts++;
    const offset = randInt(-5, 5);
    if (offset === 0) continue;
    const candidate = Math.max(0, answer + offset);
    if (!used.has(candidate)) {
      used.add(candidate);
      decoys.push(candidate);
    }
  }

  // Fallback: fill sequentially if not enough unique decoys found
  let fill = 0;
  while (decoys.length < count) {
    if (!used.has(fill)) {
      used.add(fill);
      decoys.push(fill);
    }
    fill++;
  }

  return decoys;
}

/** Fisher-Yates shuffle on a subset of indices within arr (in place). */
function shuffleIndices(arr, indices) {
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[indices[i]];
    arr[indices[i]] = arr[indices[j]];
    arr[indices[j]] = tmp;
  }
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
