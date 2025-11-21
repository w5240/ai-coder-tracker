// function calculateEditDistance(str1: string, str2: string): number {
//     const len1 = str1.length;
//     const len2 = str2.length;

//     if (len1 === 0) return len2 === 0 ? 1 : 0;
//     if (len2 === 0) return 0;

//     const dp: number[][] = Array(len1 + 1)
//         .fill(null)
//         .map(() => Array(len2 + 1).fill(0));

//     for (let i = 0; i <= len1; i++) dp[i][0] = i;
//     for (let j = 0; j <= len2; j++) dp[0][j] = j;

//     for (let i = 1; i <= len1; i++) {
//         for (let j = 1; j <= len2; j++) {
//             if (str1[i - 1] === str2[j - 1]) {
//                 dp[i][j] = dp[i - 1][j - 1];
//             } else {
//                 dp[i][j] = Math.min(
//                     dp[i - 1][j] + 1,
//                     dp[i][j - 1] + 1,
//                     dp[i - 1][j - 1] + 1
//                 );
//             }
//         }
//     }

//     const distance = dp[len1][len2];
//     const maxLen = Math.max(len1, len2);
//     return 1 - distance / maxLen;
// }

/**
 * 编辑距离相似度计算
 */
/**
 * Calculates the similarity between two strings (0 to 1).
 * 1 means identical, 0 means completely different.
 */
export function calculateEditDistance(str1: string, str2: string): number {
    if (str1 === str2) return 1;
    if (str1.length === 0) return str2.length === 0 ? 1 : 0;
    if (str2.length === 0) return 0;

    // 1. Optimization: Trim common prefix and suffix
    // This is extremely effective for code edits where changes are usually localized.
    let start = 0;
    let end1 = str1.length;
    let end2 = str2.length;

    while (start < end1 && start < end2 && str1[start] === str2[start]) {
        start++;
    }

    while (end1 > start && end2 > start && str1[end1 - 1] === str2[end2 - 1]) {
        end1--;
        end2--;
    }

    const len1 = end1 - start;
    const len2 = end2 - start;

    if (len1 === 0 && len2 === 0) return 1; // Strings were identical

    // 2. Fallback: If remaining strings are still too large, use Dice Coefficient
    // O(N*M) is too slow for > 5000 chars.
    // We use a threshold of 2500 because 2500^2 = 6.25M iterations, which is roughly ~10-20ms.
    const MAX_DP_SIZE = 2500;
    if (len1 > MAX_DP_SIZE || len2 > MAX_DP_SIZE) {
        return calculateDiceCoefficient(str1.substring(start, end1), str2.substring(start, end2));
    }

    // 3. Standard Levenshtein Distance with O(min(N,M)) space
    // We only need to pass the trimmed substrings
    return calculateLevenshteinSimilarity(str1, str2, start, end1, end2, len1, len2);
}

function calculateLevenshteinSimilarity(
    fullStr1: string,
    fullStr2: string,
    start: number,
    end1: number,
    end2: number,
    len1: number,
    len2: number
): number {
    // Ensure we use the smaller length for the columns to minimize memory usage
    // We need to map the virtual trimmed string to the original string indices
    // Virtual: 0..len-1  -> Original: start..end-1

    const shortStrLen = len1 < len2 ? len1 : len2;
    const longStrLen = len1 < len2 ? len2 : len1;

    // We need to know which string is which to access characters correctly
    const isStr1Short = len1 < len2;

    let prev = new Float64Array(shortStrLen + 1);
    let curr = new Float64Array(shortStrLen + 1);

    for (let j = 0; j <= shortStrLen; j++) {
        prev[j] = j;
    }

    for (let i = 1; i <= longStrLen; i++) {
        curr[0] = i;
        const charLong = isStr1Short ? fullStr2[start + i - 1] : fullStr1[start + i - 1];

        for (let j = 1; j <= shortStrLen; j++) {
            const charShort = isStr1Short ? fullStr1[start + j - 1] : fullStr2[start + j - 1];

            if (charLong === charShort) {
                curr[j] = prev[j - 1];
            } else {
                curr[j] = Math.min(
                    prev[j] + 1,    // deletion
                    curr[j - 1] + 1,// insertion
                    prev[j - 1] + 1 // substitution
                );
            }
        }
        // Swap arrays
        const temp = prev;
        prev = curr;
        curr = temp;
    }

    const distance = prev[shortStrLen];
    const maxLen = Math.max(fullStr1.length, fullStr2.length); // Similarity is based on original full lengths
    return 1 - distance / maxLen;
}

/**
 * Calculates Sørensen–Dice coefficient for fast approximation of similarity.
 * Complexity: O(N)
 * Used as a fallback for very large strings.
 */
function calculateDiceCoefficient(s1: string, s2: string): number {
    if (s1.length < 2 || s2.length < 2) return 0;

    const bigrams1 = new Set<string>();
    for (let i = 0; i < s1.length - 1; i++) {
        bigrams1.add(s1.substring(i, i + 2));
    }

    let intersection = 0;
    for (let i = 0; i < s2.length - 1; i++) {
        const bigram = s2.substring(i, i + 2);
        if (bigrams1.has(bigram)) {
            intersection++;
        }
    }

    return (2 * intersection) / (s1.length - 1 + s2.length - 1);
}

/**
 * Diff匹配相似度计算
 */
export function calculateDiffSimilarity(str1: string, str2: string): number {
    if (!str1 || !str2) return str1 === str2 ? 1 : 0;

    let matches = 0;
    let total = 0;
    const lines1 = str1.split('\n');
    const lines2 = str2.split('\n');
    const maxLines = Math.max(lines1.length, lines2.length);

    for (let i = 0; i < maxLines; i++) {
        const line1 = lines1[i] || '';
        const line2 = lines2[i] || '';

        if (line1 === line2) {
            matches += line1.length;
        }
        total += Math.max(line1.length, line2.length);
    }

    return total > 0 ? matches / total : 1;
}

/**
 * Jaccard相似度计算
 */
export function calculateJaccardSimilarity(str1: string, str2: string): number {
    if (!str1 || !str2) return str1 === str2 ? 1 : 0;

    const set1 = new Set(str1);
    const set2 = new Set(str2);

    const intersection = new Set([...set1].filter(x => set2.has(x)));
    const union = new Set([...set1, ...set2]);

    return union.size > 0 ? intersection.size / union.size : 1;
}

/**
 * 余弦相似度计算
 */
export function calculateCosineSimilarity(str1: string, str2: string): number {
    if (!str1 || !str2) return str1 === str2 ? 1 : 0;

    const freq1 = new Map<string, number>();
    const freq2 = new Map<string, number>();

    for (const char of str1) {
        freq1.set(char, (freq1.get(char) || 0) + 1);
    }

    for (const char of str2) {
        freq2.set(char, (freq2.get(char) || 0) + 1);
    }

    let dotProduct = 0;
    let norm1 = 0;
    let norm2 = 0;

    const allChars = new Set([...freq1.keys(), ...freq2.keys()]);

    for (const char of allChars) {
        const f1 = freq1.get(char) || 0;
        const f2 = freq2.get(char) || 0;
        dotProduct += f1 * f2;
        norm1 += f1 * f1;
        norm2 += f2 * f2;
    }

    const denominator = Math.sqrt(norm1) * Math.sqrt(norm2);
    return denominator > 0 ? dotProduct / denominator : 1;
}

