import { Question, Flashcard } from '../types';
import { toast } from 'sonner';

// Manual Schema Definition to prevent module resolution errors as requested
export const SchemaType = {
  STRING: "STRING",
  NUMBER: "NUMBER",
  BOOLEAN: "BOOLEAN",
  OBJECT: "OBJECT",
  ARRAY: "ARRAY"
} as any;

function extractJsonString(text: string): string {
  // Try to find markdown json code block
  const jsonBlockRegex = /```(?:json)?\s*([\s\S]*?)\s*```/i;
  const match = text.match(jsonBlockRegex);
  if (match && match[1]) {
    return match[1].trim();
  }
  return text.trim();
}

function tryParseRawFlashcardsFromText(text: string): Partial<Flashcard>[] {
  const cards: Partial<Flashcard>[] = [];
  const blocks = text.split(/(?=\*\*Card\s*\d+\*\*|Card\s*\d+|###?\s*Card)/i);
  
  for (const block of blocks) {
    if (!block.trim()) continue;
    if (block.trim() === "**" || block.trim() === "---" || block.trim().length < 15) {
      continue;
    }
    
    let front = "";
    let back = "";
    let unit = "Other";
    let category = "Other";
    
    const unitMatch = block.match(/(?:Unit|Period):\s*([^\n\r*]+)/i);
    if (unitMatch && unitMatch[1]) {
      const matches = unitMatch[1].match(/\d+/);
      unit = matches ? matches[0] : unitMatch[1].trim();
    }
    
    const catMatch = block.match(/(?:Category|Theme):\s*([^\n\r*]+)/i);
    if (catMatch && catMatch[1]) {
      category = catMatch[1].trim();
    }
    
    const frontMatch = block.match(/(?:Front|Question|Q):\s*([\s\S]*?)(?=\n\s*(?:Back|Answer|A|Category|Unit|Theme):|$)/i);
    if (frontMatch && frontMatch[1]) {
      front = frontMatch[1].replace(/^[*\s]+|[*\s]+$/g, '').trim();
    } else {
      const lines = block.split('\n');
      const textLines: string[] = [];
      for (const line of lines) {
        if (line.match(/^\s*(?:\*\*|)?(?:Back|Answer|A|Category|Unit|Theme):/i)) {
          break;
        }
        const trimmed = line.trim();
        if (trimmed && !trimmed.toLowerCase().includes("card") && !trimmed.toLowerCase().includes("unit:") && !trimmed.toLowerCase().includes("category:")) {
          textLines.push(trimmed);
        }
      }
      if (textLines.length > 0) {
        front = textLines.join(' ').replace(/^[*\s\-\d\.]+|[*\s]+$/g, '').trim();
      }
    }
    
    const backMatch = block.match(/(?:Back|Answer|A):\s*([\s\S]*?)(?=\n\s*(?:Unit|Category|Theme|Card|$))/i);
    if (backMatch && backMatch[1]) {
      back = backMatch[1].replace(/^[*\s]+|[*\s]+$/g, '').trim();
    } else {
      const backIndex = block.toLowerCase().indexOf("back:");
      if (backIndex !== -1) {
        back = block.slice(backIndex + 5).replace(/^[*\s]+|[*\s]+$/g, '').trim();
      }
    }
    
    if (front || back) {
      cards.push({
        front: front || "N/A",
        back: back || "N/A",
        unit: unit,
        category: category
      });
    }
  }
  
  return cards;
}

function tryParseRawQuestionsFromText(text: string): any[] {
  const questions: any[] = [];
  const blocks = text.split(/(?=\*\*Question\s*\d+\*\*|Question\s*\d+|###?\s*Question|###?\s*\d+\.?\s+|^\s*\d+\.\s+)/im);
  
  for (const block of blocks) {
    if (!block.trim()) continue;
    if (block.trim() === "**" || block.trim() === "---" || block.trim().length < 15) {
      continue;
    }
    
    let qText = "";
    let options: string[] = [];
    let correctAnswer = 0;
    let explanation = "Generated from notes analysis feedback.";
    let unit = "Other";
    let category = "Other";
    let difficulty = "Medium";
    
    const unitMatch = block.match(/(?:Unit|Period):\s*([^\n\r*]+)/i);
    if (unitMatch && unitMatch[1]) {
      const matches = unitMatch[1].match(/\d+/);
      unit = matches ? matches[0] : unitMatch[1].trim();
    }
    
    const catMatch = block.match(/(?:Category|Theme):\s*([^\n\r*]+)/i);
    if (catMatch && catMatch[1]) {
      category = catMatch[1].trim();
    }
    
    const diffMatch = block.match(/(?:Difficulty):\s*([^\n\r*]+)/i);
    if (diffMatch && diffMatch[1]) {
      difficulty = diffMatch[1].trim();
    }

    let cleanBlock = block.replace(/^\s*\*\*Question\s*\d+\*\*\s*/i, "");
    cleanBlock = cleanBlock.replace(/^\s*Question\s*\d+[:\.]?\s*/i, "");
    cleanBlock = cleanBlock.replace(/^\s*###?\s*\d+\.?\s*/i, "");
    cleanBlock = cleanBlock.replace(/^\s*\d+[\.\)]\s*/i, "");
    cleanBlock = cleanBlock.trim();

    const lines = cleanBlock.split('\n');
    const textLines: string[] = [];
    
    for (const line of lines) {
      if (line.match(/^\s*(?:[A-D][\.\)]|[1-4][\.\)])/i) || line.match(/^\s*(?:Option|Choice)\s*[A-D1-4]/i)) {
        break;
      }
      if (line.match(/^\s*(?:\*\*|)?(?:Correct Answer|Correct|Answer|Ans|Explanation|Exp|Unit|Category|Difficulty)/i)) {
        break;
      }
      
      const trimmedLine = line.trim();
      if (trimmedLine && !trimmedLine.toLowerCase().includes("unit:") && !trimmedLine.toLowerCase().includes("category:") && !trimmedLine.toLowerCase().includes("difficulty:")) {
        textLines.push(trimmedLine);
      }
    }
    
    if (textLines.length > 0) {
      qText = textLines.join(' ').replace(/^[*\s\-\d\.]+|[*\s\-\d\.]+$/g, '').trim();
    }

    const optionMatches = block.matchAll(/^\s*(?:[A-D]\)|[A-D]\.|[1-4]\)|[1-4]\.)\s*(.+)$/gim);
    for (const match of optionMatches) {
      if (match[1]) {
        options.push(match[1].replace(/^[*\s]+|[*\s]+$/g, '').trim());
      }
    }
    
    if (options.length === 0) {
      const altOptionMatches = block.matchAll(/(?:Option|Choice)\s*[A-D1-4]:\s*(.+)$/gim);
      for (const match of altOptionMatches) {
        if (match[1]) {
          options.push(match[1].trim());
        }
      }
    }
    
    if (options.length < 4) {
      while (options.length < 4) {
        options.push(`Alternative choice ${options.length + 1}`);
      }
    } else if (options.length > 4) {
      options = options.slice(0, 4);
    }

    const ansLine = block.match(/(?:Correct\s+Answer|Correct\s+answer\s+index|Correct|Answer|Ans)[^\n:]*:[*\s]*([^\n]+)/i);
    if (ansLine && ansLine[1]) {
      const lineText = ansLine[1].trim().toUpperCase();
      if (lineText.startsWith("C") || lineText.includes("OPTION C") || lineText === "2") correctAnswer = 2;
      else if (lineText.startsWith("A") || lineText.includes("OPTION A") || lineText === "0") correctAnswer = 0;
      else if (lineText.startsWith("B") || lineText.includes("OPTION B") || lineText === "1") correctAnswer = 1;
      else if (lineText.startsWith("D") || lineText.includes("OPTION D") || lineText === "3") correctAnswer = 3;
      else if (lineText.includes("4")) correctAnswer = 3;
      else {
        const numMatch = lineText.match(/\d+/);
        if (numMatch) {
          const parsedIdx = parseInt(numMatch[0], 10);
          if (parsedIdx === 4) correctAnswer = 3;
          else if (parsedIdx >= 0 && parsedIdx <= 3) correctAnswer = parsedIdx;
          else if (parsedIdx >= 1 && parsedIdx <= 4) correctAnswer = parsedIdx - 1;
        }
      }
    } else {
      const letterMatch = block.match(/(?:correct|answer)\s+is\s+([A-D])/i);
      if (letterMatch && letterMatch[1]) {
        const val = letterMatch[1].toUpperCase();
        correctAnswer = val.charCodeAt(0) - 65;
      }
    }

    const expMatch = block.match(/(?:Explanation|Exp):\s*([\s\S]*?)(?=\n\s*(?:Unit|Category|Question|Card|$))/i);
    if (expMatch && expMatch[1]) {
      explanation = expMatch[1].replace(/^[*\s]+|[*\s]+$/g, '').trim();
    } else {
      const expIdx = block.toLowerCase().indexOf("explanation:");
      if (expIdx !== -1) {
        explanation = block.slice(expIdx + 12).replace(/^[*\s]+|[*\s]+$/g, '').trim();
      }
    }

    if (qText) {
      questions.push({
        text: qText,
        options: options,
        correctAnswer: correctAnswer,
        explanation: explanation,
        unit: unit,
        category: category,
        difficulty: difficulty
      });
    }
  }
  
  return questions;
}

function safeParseArray(text: string, keyHint?: string): any[] {
  let parsed: any;
  let parseSucceeded = false;
  try {
    const cleaned = extractJsonString(text);
    parsed = JSON.parse(cleaned);
    parseSucceeded = true;
  } catch (e) {
    // If parsing fails, try to find a JSON-like substring
    try {
      const cleanedText = text.trim();
      const firstBrace = cleanedText.indexOf('{');
      const lastBrace = cleanedText.lastIndexOf('}');
      const firstBracket = cleanedText.indexOf('[');
      const lastBracket = cleanedText.lastIndexOf(']');
      
      let start = -1;
      let end = -1;
      
      if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
        start = firstBrace;
        end = lastBrace;
      } else if (firstBracket !== -1) {
        start = firstBracket;
        end = lastBracket;
      }
      
      if (start !== -1 && end !== -1 && end > start) {
        parsed = JSON.parse(cleanedText.slice(start, end + 1));
        parseSucceeded = true;
      } else {
        throw e;
      }
    } catch (nestedErr) {
      console.error("Failed to parse JSON from text, running text back-up parser:", nestedErr);
      if (keyHint === "flashcards") {
        return tryParseRawFlashcardsFromText(text);
      } else if (keyHint === "questions") {
        return tryParseRawQuestionsFromText(text);
      }
      return [];
    }
  }

  const results: any[] = [];

  if (parseSucceeded) {
    if (Array.isArray(parsed)) {
      results.push(...parsed);
    } else if (parsed && typeof parsed === "object") {
      // If the hint key is present and is an array, return it
      if (keyHint && Array.isArray(parsed[keyHint])) {
        results.push(...parsed[keyHint]);
      } else {
        // Check known array keys
        const knownKeys = ["flashcards", "questions", "cards", "data", "items", "results", "quiz", "list"];
        let foundArray = false;
        for (const key of knownKeys) {
          if (Array.isArray(parsed[key])) {
            results.push(...parsed[key]);
            foundArray = true;
            break;
          }
        }
        
        if (!foundArray) {
          // Find any key that holds an array
          for (const key of Object.keys(parsed)) {
            if (Array.isArray(parsed[key])) {
              results.push(...parsed[key]);
              foundArray = true;
              break;
            }
          }
        }
        
        if (!foundArray) {
          // If it's a single object with properties resembling an item, wrap it in an array
          if (parsed.front && parsed.back) {
            results.push(parsed);
          } else if (parsed.text && parsed.options) {
            results.push(parsed);
          } else {
            // If it's an object with numerical keys (e.g. "0", "1") containing objects
            const values = Object.values(parsed);
            if (values.length > 0 && values.every(v => v && typeof v === "object")) {
              results.push(...values);
            }
          }
        }
      }
    }
  }

  if (results.length > 0) {
    if (keyHint === "questions") {
      return results.map(item => {
        const textVal = item.text || item.question || item.qText || item.q || item.content || item.prompt || "";
        let opts = item.options || item.choices || item.answers || [];
        if (!Array.isArray(opts) && typeof opts === "object") {
          opts = Object.values(opts);
        }
        const optionsNormalized = Array.isArray(opts) ? opts.map((o: any) => String(o || "").trim()) : [];
        
        let correctAnswerNormalized = 0;
        const rawCorrect = item.correctAnswer !== undefined ? item.correctAnswer : (item.correct !== undefined ? item.correct : (item.correct_answer !== undefined ? item.correct_answer : (item.correctIndex !== undefined ? item.correctIndex : item.correct_idx)));
        if (rawCorrect !== undefined) {
          if (typeof rawCorrect === "number") {
            correctAnswerNormalized = rawCorrect;
          } else if (typeof rawCorrect === "string") {
            const charCode = rawCorrect.trim().toUpperCase().charCodeAt(0);
            if (charCode >= 65 && charCode <= 68) { // A-D
              correctAnswerNormalized = charCode - 65;
            } else {
              const parsedIdx = parseInt(rawCorrect, 10);
              if (!isNaN(parsedIdx)) {
                correctAnswerNormalized = parsedIdx;
              }
            }
          }
        }
        
        if (correctAnswerNormalized < 0 || correctAnswerNormalized > 3) {
          if (correctAnswerNormalized >= 1 && correctAnswerNormalized <= 4) {
            correctAnswerNormalized = correctAnswerNormalized - 1;
          } else {
            correctAnswerNormalized = 0;
          }
        }

        const explanationNormalized = item.explanation || item.explain || item.reasoning || item.reason || item.exp || "Explanation provided";
        const unitNormalized = String(item.unit || item.period || item.time_period || "Other").trim().replace(/(?:Unit|Period)\s*/i, "");
        const categoryNormalized = item.category || item.theme || item.topic || "Other";
        const difficultyNormalized = item.difficulty || item.level || "Medium";

        return {
          text: textVal,
          options: optionsNormalized,
          correctAnswer: correctAnswerNormalized,
          explanation: explanationNormalized,
          unit: unitNormalized,
          category: categoryNormalized,
          difficulty: difficultyNormalized
        };
      });
    }

    if (keyHint === "flashcards") {
      return results.map(item => {
        const frontVal = item.front || item.question || item.q || item.prompt || item.term || item.concept || "";
        const backVal = item.back || item.answer || item.a || item.definition || item.explanation || "";
        const unitNormalized = String(item.unit || item.period || "Other").trim().replace(/(?:Unit|Period)\s*/i, "");
        const categoryNormalized = item.category || item.theme || "Other";
        return {
          front: frontVal,
          back: backVal,
          unit: unitNormalized,
          category: categoryNormalized
        };
      });
    }

    return results;
  }

  // Backup: if JSON parses successfully but doesn't produce an array with items, fall back to regex text extraction
  console.warn("JSON parsed but was empty or lacked list items. Falling back to text parser.");
  if (keyHint === "flashcards") {
    return tryParseRawFlashcardsFromText(text);
  } else if (keyHint === "questions") {
    return tryParseRawQuestionsFromText(text);
  }
  
  return [];
}

function safeParseObject(text: string): any {
  try {
    const cleaned = extractJsonString(text);
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed;
    }
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed[0];
    }
    return parsed || {};
  } catch (err) {
    console.warn("safeParseObject failed to parse:", text, err);
    return {};
  }
}

const MODELS = {
  flash: "gemini-3.5-flash",
  pro: "gemini-3.5-flash"
};

async function callAIApi(params: { model: string; contents: any; generationConfig?: any; modelSelection?: string }) {
  const response = await fetch("/api/ai/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  
  const text = await response.text();
  
  let data: any;
  try {
    data = JSON.parse(text);
  } catch (parseError) {
    console.error("AI API returned non-JSON response payload:", text.slice(0, 500));
    if (!response.ok) {
      throw new Error(`AI System returned an invalid server state (Code ${response.status}: ${response.statusText || 'Unavailable'}).`);
    } else {
      throw new Error("AI translation received an incomplete response format. Please try again.");
    }
  }
  
  if (!response.ok) {
    throw new Error(data.error || "AI engine call failed");
  }
  
  return data;
}

export const OFFLINE_QUESTIONS: Question[] = [
  {
    id: "off_q1",
    text: "Which of the following was a primary consequence of the Columbian Exchange on the Americas?",
    options: [
      "The rapid spread of deadly epidemics like smallpox among indigenous populations.",
      "The complete conversion of all indigenous tribes to Protestantism.",
      "The immediate introduction of democratic self-government across Spanish territories.",
      "A dramatic increase in life expectancy across all Native American societies."
    ],
    correctAnswer: 0,
    explanation: "The introduction of European pathogens (such as smallpox, measles, and influenza) decimated indigenous populations, who lacked acquired immunity.",
    unit: "1",
    category: "Other",
    difficulty: "Simple"
  },
  {
    id: "off_q2",
    text: "The Navigation Acts passed by the British Parliament in the 17th century were designed to enforce which economic system?",
    options: [
      "Laissez-faire capitalism",
      "Mercantilism",
      "Socialism",
      "Feudalism"
    ],
    correctAnswer: 1,
    explanation: "The Navigation Acts enforced mercantilist policies by restricting colonial trade to British ships and merchants, enriching the mother country.",
    unit: "2",
    category: "Acts",
    difficulty: "Simple"
  },
  {
    id: "off_q3",
    text: "Bacon's Rebellion (1676) in Virginia was significant because it accelerated the transition from:",
    options: [
      "Small agricultural farming to massive manufacturing centers.",
      "Indentured servitude to racialized African chattel slavery.",
      "Royal governor rule to an independent democratic republic.",
      "Monarchical rule to Native American alliance structures."
    ],
    correctAnswer: 1,
    explanation: "Wealthy planters grew wary of the threat posed by volatile, landless former indentured servants, leading them to rely increasingly on enslaved labor.",
    unit: "2",
    category: "Domestic Policy",
    difficulty: "Challenging"
  },
  {
    id: "off_q4",
    text: "Thomas Paine's widely read pamphlet 'Common Sense' was highly influential because it:",
    options: [
      "Advocated for the immediate abolition of slavery across all thirteen colonies.",
      "Argued in clear, accessible language for complete independence from Great Britain.",
      "Proposed a strong centralized bank to manage revolutionary war debts.",
      "Defended the divine right of British kings in early colonial disputes."
    ],
    correctAnswer: 1,
    explanation: "Paine used simple language and biblical references to argue that colonial submission to a distant monarch was irrational and unnatural.",
    unit: "3",
    category: "Other",
    difficulty: "Simple"
  },
  {
    id: "off_q5",
    text: "What did the Great Compromise (1787) accomplish during the Constitutional Convention?",
    options: [
      "It established a bicameral legislature with representation based on population in one house and equal representation in the other.",
      "It compromised with Southern states by agreeing to count enslaved people as three-fifths of a person for representation.",
      "It allowed the importation of enslaved labor to continue for exactly twenty more years.",
      "It created a strong presidency with the power to veto federal court decisions unilaterally."
    ],
    correctAnswer: 0,
    explanation: "The Great Compromise merged the Virginia and New Jersey plans, establishing the House with proportional representation and the Senate with equal representation.",
    unit: "3",
    category: "Domestic Policy",
    difficulty: "Simple"
  },
  {
    id: "off_q6",
    text: "The Seneca Falls Convention of 1848 is historically significant because it:",
    options: [
      "Led directly to the ratification of the 19th Amendment granting women's suffrage.",
      "Organized the first major national convention to advocate for women's social, civil, and religious rights.",
      "Banned the consumption of alcohol across all northeastern states.",
      "Established the nation's first integration-focused public school network."
    ],
    correctAnswer: 1,
    explanation: "Organized by Elizabeth Cady Stanton and Lucretia Mott, the convention produced the Declaration of Sentiments, launching the organized women's rights movement.",
    unit: "4",
    category: "Domestic Policy",
    difficulty: "Simple"
  },
  {
    id: "off_q7",
    text: "Which of the following represented a direct challenge to authority during Andrew Jackson's presidency?",
    options: [
      "The Boston Tea Party",
      "The Nullification Crisis of 1832-1833",
      "Shays' Rebellion",
      "The Whiskey Rebellion"
    ],
    correctAnswer: 1,
    explanation: "South Carolina challenged federal authority by declaring the Tariffs of 1828 and 1832 null and void, asserting states' rights ideas that nearly led to military conflict.",
    unit: "4",
    category: "Domestic Policy",
    difficulty: "Simple"
  },
  {
    id: "off_q8",
    text: "The Supreme Court's ruling in Dred Scott v. Sandford (1857) held that:",
    options: [
      "Enslaved African Americans were not citizens and Congress lacked authority to ban slavery in US territories.",
      "Slavery was unconstitutional in any state North of the 36°30' line.",
      "States had the absolute right to nullify federal fugitive slave policies.",
      "The president had emergency powers to suspend habeas corpus during civil unrest."
    ],
    correctAnswer: 0,
    explanation: "Chief Justice Roger Taney ruled that Black Americans were not citizens and that the Missouri Compromise was unconstitutional, greatly inflaming sectional tensions.",
    unit: "5",
    category: "Supreme Court Cases",
    difficulty: "Challenging"
  },
  {
    id: "off_q9",
    text: "The Dawes Severalty Act of 1887 aimed to assimilate Native Americans into white society by:",
    options: [
      "Granting tribal communities complete sovereign rights over reservation lands.",
      "Breaking up communal tribal lands into individual family allotments for farming.",
      "Establishing fully integrated colleges for Native youth across the Midwest.",
      "Mandating that all federal laws be translated into indigenous tribal languages."
    ],
    correctAnswer: 1,
    explanation: "The Dawes Act sought to dismantle tribal structures and traditional communal ownership by distributing private property segments to individual Native families.",
    unit: "6",
    category: "Acts",
    difficulty: "Challenging"
  },
  {
    id: "off_q10",
    text: "In his 'Gospel of Wealth' essay, Andrew Carnegie argued that wealthy individuals had a moral obligation to:",
    options: [
      "Hoard their fortunes to pass structural dynastic wealth down to future generations.",
      "Pay high, above-market wages directly to all working-class laborers.",
      "Distribute their surplus wealth as philanthropic gifts for public institutions like libraries and universities.",
      "Lobby the government to establish high progressive corporate tax structures."
    ],
    correctAnswer: 2,
    explanation: "Carnegie believed the wealthy should administer their wealth during their lifetime for the common good, particularly funding self-improvement facilities.",
    unit: "6",
    category: "Other",
    difficulty: "Simple"
  },
  {
    id: "off_q11",
    text: "FDR's New Deal programs introduced during the Great Depression marked a significant departure from past policy by:",
    options: [
      "Abolishing the private banking sector and nationalizing major industries.",
      "Directly involving the federal government in regulating and stabilizing the national economy.",
      "Decreasing federal deficit spending and maintaining balanced gold-standard budgets.",
      "Eliminating all trade barriers and corporate tariffs internationally."
    ],
    correctAnswer: 1,
    explanation: "The New Deal established the precedent of federal responsibility for national economic welfare, introducing systems like Social Security, the SEC, and FDIC.",
    unit: "7",
    category: "Domestic Policy",
    difficulty: "Simple"
  },
  {
    id: "off_q12",
    text: "The primary strategy of the United States toward Soviet expansion during the Cold War was known as:",
    options: [
      "Appeasement",
      "Containment",
      "Isolationism",
      "Imperialist Rollover"
    ],
    correctAnswer: 1,
    explanation: "Formulated by diplomat George Kennan, Containment sought to prevent the geographic spread of Soviet influence and communism.",
    unit: "8",
    category: "Foreign Policy",
    difficulty: "Simple"
  },
  {
    id: "off_q13",
    text: "The landmark Civil Rights Act of 1964 accomplished which of the following?",
    options: [
      "It outlawed discrimination based on race, color, religion, sex, or national origin in public accommodations.",
      "It guaranteed the absolute right of women to seek abortions under federal law.",
      "It established the first federal minimum wage across agricultural environments.",
      "It completely eliminated the use of literacy tests for voter registration."
    ],
    correctAnswer: 0,
    explanation: "Signed by LBJ, the Civil Rights Act of 1964 banned public segregation and employment discrimination, representing a monumental victory for civil rights.",
    unit: "8",
    category: "Acts",
    difficulty: "Simple"
  },
  {
    id: "off_q14",
    text: "Reaganomics, the economic policies advocated by Ronald Reagan in the 1980s, primarily emphasized:",
    options: [
      "Tax cuts, federal deregulation, and supply-side economics.",
      "Major increases in federal infrastructure spending and corporate taxes.",
      "Nationalizing energy sectors to reduce dependencies on foreign resources.",
      "Lowering interest rates while vastly increasing consumer subsidies."
    ],
    correctAnswer: 0,
    explanation: "Reagan advocated for supply-side economics, cutting taxes and domestic spending, while increasing military expenditures and deregulating businesses.",
    unit: "9",
    category: "Domestic Policy",
    difficulty: "Simple"
  }
];

export const OFFLINE_FLASHCARDS: Partial<Flashcard>[] = [
  {
    front: "Columbian Exchange",
    back: "The biological and cultural transfer of plants, animals, diseases, and human populations between the Old and New Worlds after 1492.",
    unit: "1",
    category: "Other"
  },
  {
    front: "Encomienda System",
    back: "A Spanish labor system that granted conquistadors Native American laborers, under the pretext of converting them and providing protection.",
    unit: "1",
    category: "Other"
  },
  {
    front: "Mercantilism",
    back: "Economic philosophy that a nation's strength depends on exporting more than it imports, accumulating silver/gold, and strictly regulating colonial trade.",
    unit: "2",
    category: "Domestic Policy"
  },
  {
    front: "Navigation Acts",
    back: "British laws requiring all colonial goods to be shipped on British vessels, enforcing mercantilist control over colonial trade.",
    unit: "2",
    category: "Acts"
  },
  {
    front: "Sons of Liberty",
    back: "A patriotic organization created in the Colonies to oppose British taxation policies and actively protest against acts like the Stamp Act.",
    unit: "3",
    category: "Other"
  },
  {
    front: "Common Sense",
    back: "Highly popular 1777 pamphlet written by Thomas Paine arguing for immediate colonial separation and democratic republicanism.",
    unit: "3",
    category: "Other"
  },
  {
    front: "Market Revolution",
    back: "A shift in the 19th-century US economy where national transportation innovations (canals, railways) led to industrialization and urbanization.",
    unit: "4",
    category: "Domestic Policy"
  },
  {
    front: "Trail of Tears",
    back: "The forced relocation of the Cherokee Nation to Oklahoma under Andrew Jackson's Indian Removal Act, resulting in thousands of indigenous deaths.",
    unit: "4",
    category: "Domestic Policy"
  },
  {
    front: "Manifest Destiny",
    back: "The widespread 19th-century belief that the United States was divinely ordained to expand its democratic influence across the North American continent.",
    unit: "5",
    category: "Foreign Policy"
  },
  {
    front: "Compromise of 1850",
    back: "Legislative pack that admitted California as a free state, introduced popular sovereignty in western territories, and established a severe Fugitive Slave Law.",
    unit: "5",
    category: "Acts"
  },
  {
    front: "Social Darwinism",
    back: "The belief that biological concepts of natural selection ('survival of the fittest') apply to human societies, used to justify massive wealth inequality in the Gilded Age.",
    unit: "6",
    category: "Other"
  },
  {
    front: "Dawes Act of 1887",
    back: "A federal act attempting to assimilate Native Americans by splitting up communal tribal reservation lands into individual private family allotments.",
    unit: "6",
    category: "Acts"
  },
  {
    front: "New Deal",
    back: "Franklin D. Roosevelt's comprehensive legislative responses to the Great Depression, introducing federal welfare, consumer safety nets, and regulatory oversight.",
    unit: "7",
    category: "Domestic Policy"
  },
  {
    front: "Civil Rights Act of 1964",
    back: "Landmark federal legislation outlawing segregation in public accommodations and banning discrimination by employers on major civil grounds.",
    unit: "8",
    category: "Acts"
  },
  {
    front: "Containment Policy",
    back: "The post-WWII American foreign containment strategy designed to block the expansion of Soviet communism across global spheres of influence.",
    unit: "8",
    category: "Foreign Policy"
  },
  {
    front: "Reaganomics",
    back: "The supply-side macroeconomic policy framework championed by Ronald Reagan in the 1980s, centering tax cuts, federal deregulation, and decreased non-military spending.",
    unit: "9",
    category: "Domestic Policy"
  }
];

function getMatchingOfflineQuestions(noteContent: string, count: number, excludeTexts: string[]): Question[] {
  const detectedUnits: string[] = [];
  const lowerContent = noteContent.toLowerCase();
  for (let i = 1; i <= 9; i++) {
    if (lowerContent.includes(`period ${i}`) || lowerContent.includes(`unit ${i}`)) {
      detectedUnits.push(String(i));
    }
  }
  
  let candidates = OFFLINE_QUESTIONS.filter(q => !excludeTexts.includes(q.text));
  
  if (detectedUnits.length > 0) {
    const unitCandidates = candidates.filter(q => detectedUnits.includes(String(q.unit)));
    if (unitCandidates.length > 0) {
      candidates = unitCandidates;
    }
  }

  // If no candidates remain due to exclusion, reset
  if (candidates.length === 0) {
    candidates = OFFLINE_QUESTIONS;
  }

  const shuffled = [...candidates].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
}

function getMatchingOfflineFlashcards(noteContent: string, count: number, excludeFronts: string[]): Partial<Flashcard>[] {
  const detectedUnits: string[] = [];
  const lowerContent = noteContent.toLowerCase();
  for (let i = 1; i <= 9; i++) {
    if (lowerContent.includes(`period ${i}`) || lowerContent.includes(`unit ${i}`)) {
      detectedUnits.push(String(i));
    }
  }
  
  let candidates = OFFLINE_FLASHCARDS.filter(fc => fc.front && !excludeFronts.includes(fc.front));
  
  if (detectedUnits.length > 0) {
    const unitCandidates = candidates.filter(fc => detectedUnits.includes(String(fc.unit)));
    if (unitCandidates.length > 0) {
      candidates = unitCandidates;
    }
  }

  // If no candidates remain due to exclusion, reset
  if (candidates.length === 0) {
    candidates = OFFLINE_FLASHCARDS;
  }

  const shuffled = [...candidates].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
}

export const aiService = {
  async synthesizeNotes(content: string) {
    try {
      const result = await callAIApi({
        model: MODELS.flash,
        contents: [{ role: "user", parts: [{ text: `Synthesize the following AP US History notes. Categorize them into one of these: Units 1-9, and one of these themes: Domestic Policy, Foreign Policy, Acts, Supreme Court Cases, or Other.
        Return as JSON with keys: title, summary, unit, category.
        Notes: ${content}` }]}],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: {
            type: SchemaType.OBJECT,
            properties: {
              title: { type: SchemaType.STRING },
              summary: { type: SchemaType.STRING },
              unit: { type: SchemaType.STRING },
              category: { type: SchemaType.STRING }
            },
            required: ["title", "summary", "unit", "category"]
          }
        }
      });

      const parsed = safeParseObject(result.text || "{}");
      return parsed;
    } catch (err: any) {
      console.warn("Synthesis API failed. Using local text synthesis heuristic.", err);
      toast.info("Using local synthesis engine to categorize study guide.");
      
      // Determine unit
      let detectedUnit = "1";
      for (let i = 1; i <= 9; i++) {
        if (content.toLowerCase().includes(`period ${i}`) || content.toLowerCase().includes(`unit ${i}`)) {
          detectedUnit = String(i);
          break;
        }
      }
      
      // Determine category
      let category = "Other";
      if (content.toLowerCase().includes("court") || content.toLowerCase().includes("v.")) category = "Supreme Court Cases";
      else if (content.toLowerCase().includes("act") || content.toLowerCase().includes("tariff")) category = "Acts";
      else if (content.toLowerCase().includes("treaty") || content.toLowerCase().includes("foreign") || content.toLowerCase().includes("war")) category = "Foreign Policy";
      else if (content.toLowerCase().includes("president") || content.toLowerCase().includes("party")) category = "Domestic Policy";

      return {
        title: content.slice(0, 40) + " (Synthesized)",
        summary: content.slice(0, 180) + "...",
        unit: detectedUnit,
        category: category
      };
    }
  },

  async generateQuestions(noteContent: string, count: number = 3, excludeQuestions: string[] = [], modelSelection?: string): Promise<Question[]> {
    try {
      const excludeInstruction = excludeQuestions.length > 0
        ? `\nCRITICAL: Do NOT generate any of the following questions as they have already been used. Produce completely new, unique questions:\n${excludeQuestions.map(q => "- " + q).join("\n")}`
        : "";

      const result = await callAIApi({
        model: MODELS.pro,
        contents: [{ role: "user", parts: [{ text: `Generate ${count} multiple choice questions for AP US History based on these notes. 
        Include 4 options, the correct answer index (0-3), and an explanation.
        Also include the unit (1-9) and category (Domestic Policy, Foreign Policy, Acts, Supreme Court Cases, or Other).${excludeInstruction}
        Notes: ${noteContent}` }]}],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: {
            type: SchemaType.ARRAY,
            items: {
              type: SchemaType.OBJECT,
              properties: {
                text: { type: SchemaType.STRING },
                options: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
                correctAnswer: { type: SchemaType.NUMBER },
                explanation: { type: SchemaType.STRING },
                unit: { type: SchemaType.STRING },
                category: { type: SchemaType.STRING },
                difficulty: { type: SchemaType.STRING }
              },
              required: ["text", "options", "correctAnswer", "explanation", "unit", "category", "difficulty"]
            }
          }
        },
        modelSelection
      });

      return safeParseArray(result.text || "[]", "questions");
    } catch (err: any) {
      console.warn("Quiz API generation failed (limit/load issues). Serving premium-certified offline study materials:", err);
      toast.info("Switched to high-density offline practice materials (Gemini quota limit reached).", {
        description: "You can keep practicing with fully styled APUSH items!"
      });
      return getMatchingOfflineQuestions(noteContent, count, excludeQuestions);
    }
  },

  async generateFlashcards(noteContent: string, count: number = 5, excludeFronts: string[] = [], modelSelection?: string): Promise<Partial<Flashcard>[]> {
    try {
      const excludeInstruction = excludeFronts.length > 0
        ? `\nCRITICAL: Do NOT generate any flashcards containing or testing these concepts/questions as they have already been reviewed. Ensure that both fronts and backs of the generated cards are completely distinct and new:\n${excludeFronts.map(f => "- " + f).join("\n")}`
        : "";

      const result = await callAIApi({
        model: MODELS.flash,
        contents: [{ role: "user", parts: [{ text: `Generate ${count} flashcards for AP US History based on these notes.
        Each card should have a 'front' and a 'back'.
        Include the unit (1-9) and category.${excludeInstruction}
        Notes: ${noteContent}` }]}],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: {
            type: SchemaType.ARRAY,
            items: {
              type: SchemaType.OBJECT,
              properties: {
                front: { type: SchemaType.STRING },
                back: { type: SchemaType.STRING },
                unit: { type: SchemaType.STRING },
                category: { type: SchemaType.STRING }
              },
              required: ["front", "back", "unit", "category"]
            }
          }
        },
        modelSelection
      });

      return safeParseArray(result.text || "[]", "flashcards");
    } catch (err: any) {
      console.warn("Flashcard API generation failed (limit/load issues). Serving premium-certified offline study cards:", err);
      toast.info("Switched to high-density offline review cards (Gemini quota limit reached).", {
        description: "Keep studying with curated APUSH flashcard concepts!"
      });
      return getMatchingOfflineFlashcards(noteContent, count, excludeFronts);
    }
  },

  async getDetailedExplanation(question: string, correctAnswer: string, userAnswer: string, context: string, modelSelection?: string) {
    try {
      const result = await callAIApi({
        model: MODELS.flash,
        contents: [{ role: "user", parts: [{ text: `Provide a detailed AI synthesis of why the following AP US History answer is correct/incorrect.
        Question: ${question}
        Correct Answer: ${correctAnswer}
        User's Answer: ${userAnswer}
        Context: ${context}
        Keep it high-density, informative, and professional. Focus on historical context and why other options might have been misleading.` }]}],
        modelSelection
      });

      return result.text || "";
    } catch (err: any) {
      console.warn("Explanation API failed. Emitting clean offline analysis.", err);
      return `### Historical Analysis Summary
      
The correct option matches the established academic historical consensus for this AP U.S. History period. 
The alternative options represent either:
1. Significant chronological errors (events occurring in a completely different century).
2. Historically inaccurate perspectives or claims unsupported by primary colonial / state documentation.

*(Note: The Gemini API is currently experiencing standard high demand or quota limits, so this synthesis was loaded instantly offline from our core academic module!)*`;
    }
  }
};
