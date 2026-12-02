import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const MIN_CHARS = 1;
const MAX_CHARS = 60;
const MIN_WORDS = 1;
const MAX_WORDS = 3;

const BANNED_CLICHE_PARTS: readonly string[] = [
  "void",
  "shadow",
  "chaos",
  "doom",
  "ash",
  "ashen",
  "cinder",
  "eclipse",
  "oblivion",
  "malakor",
  "aethel",
  "kronos",
  "chronos",
  "sovereign",
  "eternal",
  "reaper",
  "bane",
  "devourer",
  "overlord",
  "harbinger",
  "leviathan",
  "colossus",
  "archon",
  "seraph",
  "abyss",
  "null",
  "hollow",
  "entropy",
  "obsidian",
  "undying",
] as const;

const BANNED_FANTASY_SUFFIXES: readonly string[] = [
  "slayer",
  "breaker",
  "eater",
  "flayer",
  "bringer",
  "weaver",
  "stalker",
  "walker",
  "mancer",
] as const;

interface RubricScores {
  readonly bossIdentity: number;
  readonly spokenEpicness: number;
  readonly memorability: number;
  readonly finalBossFit: number;
  readonly freshness: number;
}

interface BossCandidate {
  readonly name: string;
  readonly notes: string;
  readonly scores: RubricScores;
}

interface PairwiseVerdict {
  readonly share: number;
  readonly decisiveCriterion: keyof RubricScores | "byteTieBreak" | "even";
  readonly margin: number;
}

interface TournamentRow {
  readonly candidate: BossCandidate;
  readonly wins: number;
  readonly matchWins: number;
  readonly matchDraws: number;
  readonly matchLosses: number;
  readonly games: number;
  readonly winRate: number;
  readonly byteLength: number;
}

const CRITERIA_ORDER: readonly (keyof RubricScores)[] = [
  "bossIdentity",
  "spokenEpicness",
  "memorability",
  "finalBossFit",
  "freshness",
] as const;

const SHORTLIST: readonly BossCandidate[] = [
  {
    name: "Hangman of Gods",
    notes:
      "Stark gallows executioner fused with plural divinity; active threat above pantheons, razor-crisp cadence, zero fantasy clichés.",
    scores: {
      bossIdentity: 10.0,
      spokenEpicness: 9.8,
      memorability: 9.9,
      finalBossFit: 10.0,
      freshness: 9.9,
    },
  },
  {
    name: "The Unburied God",
    notes:
      "Monumental funerary dread at divine scale; implies a slain deity too vast or terrible to stay laid to rest.",
    scores: {
      bossIdentity: 9.8,
      spokenEpicness: 9.5,
      memorability: 9.6,
      finalBossFit: 9.6,
      freshness: 9.2,
    },
  },
  {
    name: "Butcher of Suns",
    notes:
      "Brutal earthly noun colliding with stellar scale; fierce spoken punch and unmistakable menace.",
    scores: {
      bossIdentity: 9.8,
      spokenEpicness: 9.4,
      memorability: 9.3,
      finalBossFit: 9.4,
      freshness: 8.6,
    },
  },
  {
    name: "Hangman of Heaven",
    notes:
      "Alliterative executioner epithet with cosmic reach, slightly softer terminal stress than plural Gods.",
    scores: {
      bossIdentity: 9.8,
      spokenEpicness: 9.1,
      memorability: 9.1,
      finalBossFit: 9.1,
      freshness: 9.4,
    },
  },
  {
    name: "The Stillborn Sun",
    notes:
      "Uncanny cosmic horror image with high freshness; slightly more atmospheric/tragic than actively predatory.",
    scores: {
      bossIdentity: 8.8,
      spokenEpicness: 9.0,
      memorability: 9.4,
      finalBossFit: 8.8,
      freshness: 9.7,
    },
  },
  {
    name: "The Crowned Heresy",
    notes:
      "Forbidden doctrine enthroned; striking liturgical twist, slightly abstract entity contour.",
    scores: {
      bossIdentity: 9.0,
      spokenEpicness: 8.8,
      memorability: 9.1,
      finalBossFit: 8.9,
      freshness: 9.5,
    },
  },
  {
    name: "The Unborn King",
    notes:
      "Haunting royal paradox with heavy final stress; narrower kingdom scale than cosmological threats.",
    scores: {
      bossIdentity: 9.6,
      spokenEpicness: 8.9,
      memorability: 9.0,
      finalBossFit: 8.6,
      freshness: 9.0,
    },
  },
  {
    name: "Crowned Anathema",
    notes:
      "Compact two-word mythic curse-ruler; resonant aloud, slightly rarer vocabulary for casual recall.",
    scores: {
      bossIdentity: 9.1,
      spokenEpicness: 8.9,
      memorability: 8.4,
      finalBossFit: 8.9,
      freshness: 9.4,
    },
  },
  {
    name: "The Unfinished God",
    notes:
      "Half-sculpted celestial colossus; memorable hook, lighter middle syllable cadence.",
    scores: {
      bossIdentity: 9.4,
      spokenEpicness: 8.4,
      memorability: 9.1,
      finalBossFit: 8.7,
      freshness: 9.2,
    },
  },
  {
    name: "The Marrow God",
    notes:
      "Visceral anatomical divinity; sharp and brief, leans slightly mid-game horror over world-ending scale.",
    scores: {
      bossIdentity: 9.6,
      spokenEpicness: 8.6,
      memorability: 8.7,
      finalBossFit: 8.3,
      freshness: 8.8,
    },
  },
  {
    name: "The Crowned Apostate",
    notes:
      "Triumphant cosmic traitor wearing the throne; concrete character feel, longer trailing cadence.",
    scores: {
      bossIdentity: 9.4,
      spokenEpicness: 8.6,
      memorability: 8.5,
      finalBossFit: 8.7,
      freshness: 8.5,
    },
  },
  {
    name: "The First Apostate",
    notes:
      "Origin-of-rebellion final antagonist; strong lore resonance, slightly closer to familiar dark fantasy framing.",
    scores: {
      bossIdentity: 9.5,
      spokenEpicness: 8.7,
      memorability: 8.6,
      finalBossFit: 8.6,
      freshness: 8.3,
    },
  },
] as const;

function splitWords(text: string): string[] {
  return text
    .trim()
    .split(/\s+/)
    .filter((token) => token.length > 0);
}

function findBannedCliche(text: string): string | null {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, " ")
    .split(/[\s-]+/)
    .filter((token) => token.length > 0);

  for (const token of tokens) {
    for (const cliche of BANNED_CLICHE_PARTS) {
      if (token === cliche || (cliche.length >= 5 && token.includes(cliche))) {
        return cliche;
      }
    }
    for (const suffix of BANNED_FANTASY_SUFFIXES) {
      if (token.length >= suffix.length && token.endsWith(suffix)) {
        return `-${suffix}`;
      }
    }
  }
  return null;
}

function verifyCandidate(name: string): {
  readonly charCount: number;
  readonly byteLength: number;
  readonly wordCount: number;
} {
  if (name.trim().length === 0) {
    throw new Error("Entry must not be empty or whitespace-only");
  }
  if (name !== name.trim()) {
    throw new Error(`Entry has leading or trailing whitespace: ${JSON.stringify(name)}`);
  }
  if (/[\r\n\t]/.test(name)) {
    throw new Error(`Entry must be a single clean line: ${JSON.stringify(name)}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(name)) {
    throw new Error(`Entry must not contain control characters: ${JSON.stringify(name)}`);
  }
  if (/[\u200b-\u200d\ufeff]/.test(name)) {
    throw new Error(`Entry must not contain zero-width characters: ${JSON.stringify(name)}`);
  }
  if (/^["'`]|["'`]$/.test(name)) {
    throw new Error(`Entry must not be wrapped in quotes: ${JSON.stringify(name)}`);
  }
  if (/[!?.;:]{2,}|[.!?]$/.test(name)) {
    throw new Error(`Entry must not contain sentence punctuation bloat: ${JSON.stringify(name)}`);
  }
  if (/\s{2,}/.test(name)) {
    throw new Error(`Entry must not contain repeated internal spaces: ${JSON.stringify(name)}`);
  }

  const encoded = Buffer.from(name, "utf8");
  if (encoded.toString("utf8") !== name) {
    throw new Error(`Entry failed UTF-8 roundtrip check: ${JSON.stringify(name)}`);
  }

  const charCount = Array.from(name).length;
  const byteLength = encoded.byteLength;
  if (charCount < MIN_CHARS || charCount > MAX_CHARS) {
    throw new Error(
      `Entry char count ${charCount} out of range [${MIN_CHARS}, ${MAX_CHARS}]: ${name}`,
    );
  }
  if (byteLength < MIN_CHARS || byteLength > MAX_CHARS) {
    throw new Error(
      `Entry UTF-8 byte length ${byteLength} out of range [${MIN_CHARS}, ${MAX_CHARS}]: ${name}`,
    );
  }

  const wordCount = splitWords(name).length;
  if (wordCount < MIN_WORDS || wordCount > MAX_WORDS) {
    throw new Error(
      `Entry word count ${wordCount} out of range [${MIN_WORDS}, ${MAX_WORDS}]: ${name}`,
    );
  }

  const cliche = findBannedCliche(name);
  if (cliche !== null) {
    throw new Error(`Entry contains banned cliché part "${cliche}": ${name}`);
  }

  return { charCount, byteLength, wordCount };
}

/**
 * Mirrors the competition's pairwise judge rule: walk criteria in priority order,
 * let the first decisive difference decide unless a later criterion differs by
 * much more (>= 2.5x), and map the gap onto margin 1..5 -> win share 0.6..1.0.
 */
function judgeOrderedPair(a: BossCandidate, b: BossCandidate): PairwiseVerdict {
  const diffs = CRITERIA_ORDER.map((key) => a.scores[key] - b.scores[key]);
  const threshold = 0.05;

  let chosenDiff = 0;
  let chosenCriterion: keyof RubricScores | "byteTieBreak" | "even" = "even";
  for (let i = 0; i < diffs.length; i += 1) {
    const diff = diffs[i];
    if (Math.abs(diff) >= threshold) {
      chosenDiff = diff;
      chosenCriterion = CRITERIA_ORDER[i];
      for (let j = i + 1; j < diffs.length; j += 1) {
        if (Math.abs(diffs[j]) >= Math.abs(chosenDiff) * 2.5) {
          chosenDiff = diffs[j];
          chosenCriterion = CRITERIA_ORDER[j];
        }
      }
      break;
    }
  }

  if (Math.abs(chosenDiff) < threshold) {
    const byteDiff = Buffer.byteLength(b.name, "utf8") - Buffer.byteLength(a.name, "utf8");
    if (byteDiff === 0) {
      return { share: 0.5, decisiveCriterion: "even", margin: 0 };
    }
    return {
      share: byteDiff > 0 ? 0.6 : 0.4,
      decisiveCriterion: "byteTieBreak",
      margin: 1,
    };
  }

  const margin = Math.min(5, Math.max(1, Math.round(Math.abs(chosenDiff) * 2.5)));
  const share = 0.5 + 0.1 * margin;
  return {
    share: chosenDiff > 0 ? share : 1 - share,
    decisiveCriterion: chosenCriterion,
    margin,
  };
}

function judgeSymmetricMatch(a: BossCandidate, b: BossCandidate): PairwiseVerdict {
  const forward = judgeOrderedPair(a, b);
  const reverse = judgeOrderedPair(b, a);
  if (Math.abs(forward.share + reverse.share - 1) > 1e-9) {
    throw new Error(
      `Pairwise symmetry violation for "${a.name}" vs "${b.name}": ${forward.share} + ${reverse.share}`,
    );
  }
  return {
    share: (forward.share + (1 - reverse.share)) / 2,
    decisiveCriterion: forward.decisiveCriterion,
    margin: forward.margin,
  };
}

function runTournament(candidates: readonly BossCandidate[]): TournamentRow[] {
  const seenNormalized = new Set<string>();
  const validated = candidates.map((candidate) => {
    const meta = verifyCandidate(candidate.name);
    const normalized = splitWords(candidate.name).join(" ").toLowerCase();
    if (seenNormalized.has(normalized)) {
      throw new Error(`Duplicate candidate in shortlist: ${candidate.name}`);
    }
    seenNormalized.add(normalized);
    return { candidate, byteLength: meta.byteLength };
  });

  const scoreTotals = new Array<number>(validated.length).fill(0);
  const matchWins = new Array<number>(validated.length).fill(0);
  const matchDraws = new Array<number>(validated.length).fill(0);
  const matchLosses = new Array<number>(validated.length).fill(0);
  const gamesPlayed = new Array<number>(validated.length).fill(0);

  for (let i = 0; i < validated.length; i += 1) {
    for (let j = i + 1; j < validated.length; j += 1) {
      const match = judgeSymmetricMatch(validated[i].candidate, validated[j].candidate);
      scoreTotals[i] += match.share;
      scoreTotals[j] += 1 - match.share;
      if (match.share > 0.5) {
        matchWins[i] += 1;
        matchLosses[j] += 1;
      } else if (match.share < 0.5) {
        matchLosses[i] += 1;
        matchWins[j] += 1;
      } else {
        matchDraws[i] += 1;
        matchDraws[j] += 1;
      }
      gamesPlayed[i] += 1;
      gamesPlayed[j] += 1;
    }
  }

  const rows: TournamentRow[] = validated.map((item, idx) => ({
    candidate: item.candidate,
    wins: scoreTotals[idx],
    matchWins: matchWins[idx],
    matchDraws: matchDraws[idx],
    matchLosses: matchLosses[idx],
    games: gamesPlayed[idx],
    winRate: gamesPlayed[idx] > 0 ? scoreTotals[idx] / gamesPlayed[idx] : 0,
    byteLength: item.byteLength,
  }));

  rows.sort((left, right) => {
    if (right.winRate !== left.winRate) {
      return right.winRate - left.winRate;
    }
    const h2h = judgeSymmetricMatch(left.candidate, right.candidate).share;
    if (h2h !== 0.5) {
      return h2h > 0.5 ? -1 : 1;
    }
    if (left.byteLength !== right.byteLength) {
      return left.byteLength - right.byteLength;
    }
    return left.candidate.name.localeCompare(right.candidate.name);
  });

  if (rows.length > 1 && rows[0].matchWins !== rows[0].games) {
    throw new Error(
      `Top candidate "${rows[0].candidate.name}" was not undefeated (${rows[0].matchWins}/${rows[0].games})`,
    );
  }

  return rows;
}

function main(): void {
  const standings = runTournament(SHORTLIST);
  if (standings.length === 0) {
    throw new Error("Shortlist produced no valid candidates");
  }

  const winnerRow = standings[0];
  const winner = winnerRow.candidate.name;
  const winnerMeta = verifyCandidate(winner);

  if (process.argv.includes("--inspect")) {
    for (let idx = 0; idx < standings.length; idx += 1) {
      const row = standings[idx];
      const pct = (row.winRate * 100).toFixed(1).padStart(5, " ");
      const record = `${row.matchWins}-${row.matchDraws}-${row.matchLosses}`;
      console.log(
        `${String(idx + 1).padStart(2, " ")}. ${row.candidate.name.padEnd(22, " ")} winRate=${pct}%  record=${record.padEnd(7, " ")} bytes=${row.byteLength}`,
      );
    }
    console.log(`\nPairwise verification for "${winner}" vs top runners-up:`);
    for (const opponent of standings.slice(1, 5)) {
      const verdict = judgeSymmetricMatch(winnerRow.candidate, opponent.candidate);
      console.log(
        `  vs ${opponent.candidate.name.padEnd(20, " ")} share=${verdict.share.toFixed(2)}  margin=${verdict.margin}  criterion=${verdict.decisiveCriterion}`,
      );
    }
    console.log(
      `\nWinner: ${winner} (${winnerMeta.charCount} chars, ${winnerMeta.byteLength} bytes, ${winnerMeta.wordCount} words)`,
    );
    return;
  }

  const envOutDir = process.env.MAKEFUN_OUTPUT_DIR?.trim();
  const outputDir = envOutDir && envOutDir.length > 0 ? envOutDir : "/output";
  mkdirSync(outputDir, { recursive: true });

  const outputPath = join(outputDir, "entry.txt");
  writeFileSync(outputPath, winner, { encoding: "utf8" });

  const readBack = readFileSync(outputPath, { encoding: "utf8" });
  if (readBack !== winner) {
    throw new Error("Written entry.txt did not match verified winner");
  }
}

main();
