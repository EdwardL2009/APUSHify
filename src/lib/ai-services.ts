import { Flashcard, Question } from '../types';
import { normalizeCategory, normalizeDifficulty, normalizeUnit } from './utils';

const SchemaType = {
  STRING: 'STRING',
  NUMBER: 'NUMBER',
  OBJECT: 'OBJECT',
  ARRAY: 'ARRAY',
};

function getApiUrl(): string {
  const base = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
  return `${base}/api/ai/generate`;
}

function extractJsonString(text: string): string {
  const jsonBlock = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (jsonBlock?.[1]) return jsonBlock[1].trim();
  return text.trim();
}

function safeParseArray(text: string, hint: 'questions' | 'flashcards'): any[] {
  let parsed: any;
  try {
    parsed = JSON.parse(extractJsonString(text));
  } catch {
    const firstBracket = text.indexOf('[');
    const lastBracket = text.lastIndexOf(']');
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    let slice = '';
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      slice = text.slice(firstBracket, lastBracket + 1);
    } else if (firstBrace !== -1 && lastBrace > firstBrace) {
      slice = text.slice(firstBrace, lastBrace + 1);
    }
    if (!slice) return [];
    try {
      parsed = JSON.parse(slice);
    } catch {
      return [];
    }
  }

  let items: any[] = [];
  if (Array.isArray(parsed)) {
    items = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const arrayProp = [hint, 'cards', 'items', 'data', 'results', 'quiz'].find((k) =>
      Array.isArray(parsed[k])
    );
    if (arrayProp) {
      items = parsed[arrayProp];
    } else {
      const anyArray = Object.values(parsed).find((v) => Array.isArray(v));
      if (Array.isArray(anyArray)) items = anyArray;
    }
  }

  if (hint === 'questions') {
    return items
      .map((item, idx): Question | null => {
        const prompt = String(item.text || item.question || item.prompt || '').trim();
        let rawOpts = item.options || item.choices || [];
        if (!Array.isArray(rawOpts) && typeof rawOpts === 'object' && rawOpts !== null) {
          rawOpts = Object.values(rawOpts);
        }
        const options = Array.isArray(rawOpts)
          ? rawOpts.map((o: unknown) => String(o ?? '').trim()).filter(Boolean).slice(0, 4)
          : [];

        if (!prompt || options.length < 4) return null;

        let correctAnswer = 0;
        const rawCorrect =
          item.correctAnswer ?? item.correct ?? item.correctIndex ?? item.correct_answer ?? 0;
        if (typeof rawCorrect === 'number') {
          correctAnswer = rawCorrect >= 0 && rawCorrect <= 3 ? rawCorrect : rawCorrect >= 1 && rawCorrect <= 4 ? rawCorrect - 1 : 0;
        } else if (typeof rawCorrect === 'string') {
          const code = rawCorrect.trim().toUpperCase().charCodeAt(0);
          if (code >= 65 && code <= 68) correctAnswer = code - 65;
          else {
            const num = Number.parseInt(rawCorrect, 10);
            if (!Number.isNaN(num)) {
              correctAnswer = num >= 1 && num <= 4 ? num - 1 : Math.min(3, Math.max(0, num));
            }
          }
        }

        return {
          id: `q-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          text: prompt,
          options,
          correctAnswer,
          explanation: String(item.explanation || item.reasoning || 'Review the historical context in this unit.').trim(),
          unit: normalizeUnit(item.unit || item.period),
          category: normalizeCategory(item.category || item.theme),
          difficulty: normalizeDifficulty(item.difficulty),
        };
      })
      .filter((q): q is Question => q !== null);
  }

  return items
    .map((item, idx) => {
      const front = String(item.front || item.question || item.term || item.concept || '').trim();
      const back = String(item.back || item.answer || item.definition || '').trim();
      if (!front || !back) return null;
      return {
        id: `fc-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        front,
        back,
        unit: normalizeUnit(item.unit || item.period),
        category: normalizeCategory(item.category || item.theme),
      };
    })
    .filter(Boolean);
}

async function callAIApi(payload: {
  model: string;
  contents: Array<{ role: string; parts: Array<{ text: string }> }>;
  generationConfig?: Record<string, unknown>;
  modelSelection?: string;
}) {
  const response = await fetch(getApiUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const text = await response.text();
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`AI service returned status ${response.status}`);
  }

  if (!response.ok) {
    throw new Error(data?.error || 'AI generation failed');
  }
  return data;
}

export const OFFLINE_QUESTIONS: Question[] = [
  {
    id: 'off_q1',
    text: 'Which of the following was a primary consequence of the Columbian Exchange on the Americas?',
    options: [
      'The rapid spread of Old World epidemic diseases such as smallpox among indigenous populations.',
      'The immediate conversion of all indigenous nations to Protestantism.',
      'The establishment of democratic self-government across Spanish viceroyalties.',
      'A sudden increase in life expectancy across Native American societies.',
    ],
    correctAnswer: 0,
    explanation:
      'European pathogens including smallpox, measles, and influenza decimated indigenous communities that lacked prior immunity.',
    unit: '1',
    category: 'Other',
    difficulty: 'Simple',
  },
  {
    id: 'off_q2',
    text: 'The Navigation Acts passed by Parliament in the 17th century were primarily intended to enforce which economic policy?',
    options: ['Laissez-faire capitalism', 'Mercantilism', 'Free-trade liberalism', 'Guild socialism'],
    correctAnswer: 1,
    explanation:
      'The Navigation Acts enforced mercantilism by requiring colonial goods to travel on British ships and through British ports.',
    unit: '2',
    category: 'Acts',
    difficulty: 'Simple',
  },
  {
    id: 'off_q3',
    text: "Bacon's Rebellion (1676) in Virginia accelerated a long-term labor transition from:",
    options: [
      'Small family farms to urban factory wage labor.',
      'Indentured servitude to racialized African chattel slavery.',
      'Royal governors to an independent constitutional republic.',
      'Plantation cash crops to subsistence fur trading.',
    ],
    correctAnswer: 1,
    explanation:
      'Virginia planters feared unrest among landless former indentured servants and increasingly turned to enslaved African labor.',
    unit: '2',
    category: 'Domestic Policy',
    difficulty: 'Challenging',
  },
  {
    id: 'off_q4',
    text: "Thomas Paine's pamphlet 'Common Sense' (1776) had a major impact on colonial public opinion because it:",
    options: [
      'Proposed the immediate abolition of slavery throughout North America.',
      'Argued in plain, accessible language for complete independence from Britain.',
      'Advocated creating a hereditary American monarchy under George Washington.',
      'Defended Parliamentary taxation under the theory of virtual representation.',
    ],
    correctAnswer: 1,
    explanation:
      'Paine used clear, persuasive prose to convince ordinary colonists that separation from monarchy and Britain was necessary.',
    unit: '3',
    category: 'Other',
    difficulty: 'Simple',
  },
  {
    id: 'off_q5',
    text: 'What did the Great Compromise (1787) accomplish at the Constitutional Convention?',
    options: [
      'It created a bicameral Congress with population-based representation in the House and equal state representation in the Senate.',
      'It counted enslaved people as three-fifths of a person for federal taxation and apportionment.',
      'It delayed any federal ban on the international slave trade for twenty years.',
      'It granted the Supreme Court authority to veto acts of Congress before passage.',
    ],
    correctAnswer: 0,
    explanation:
      'The Connecticut (Great) Compromise blended the Virginia and New Jersey Plans into a two-chamber legislature.',
    unit: '3',
    category: 'Domestic Policy',
    difficulty: 'Simple',
  },
  {
    id: 'off_q6',
    text: 'The Seneca Falls Convention of 1848 is historically significant because it:',
    options: [
      'Resulted in immediate ratification of the Nineteenth Amendment.',
      'Launched the organized US women’s rights movement with the Declaration of Sentiments.',
      'Enacted nationwide prohibition across northeastern states.',
      'Established federally funded public high schools across the frontier.',
    ],
    correctAnswer: 1,
    explanation:
      'Led by Elizabeth Cady Stanton and Lucretia Mott, delegates issued the Declaration of Sentiments demanding equal rights and suffrage.',
    unit: '4',
    category: 'Domestic Policy',
    difficulty: 'Simple',
  },
  {
    id: 'off_q7',
    text: 'Which crisis directly challenged federal tariff authority during Andrew Jackson’s presidency?',
    options: [
      'The Boston Tea Party',
      'The Nullification Crisis of 1832–1833',
      "Shays' Rebellion",
      'The Whiskey Rebellion',
    ],
    correctAnswer: 1,
    explanation:
      'South Carolina attempted to nullify the Tariffs of 1828 and 1832, prompting Jackson’s Force Bill and a compromise tariff.',
    unit: '4',
    category: 'Domestic Policy',
    difficulty: 'Simple',
  },
  {
    id: 'off_q8',
    text: 'In Dred Scott v. Sandford (1857), the US Supreme Court ruled that:',
    options: [
      'Black Americans were not US citizens and Congress could not prohibit slavery in federal territories.',
      'Slavery was unconstitutional north of the 36°30′ line.',
      'Individual states could unilaterally nullify the Fugitive Slave Act.',
      'Only the president could regulate slavery in newly acquired territories.',
    ],
    correctAnswer: 0,
    explanation:
      'Chief Justice Roger Taney’s opinion invalidated the Missouri Compromise and intensified sectional conflict before the Civil War.',
    unit: '5',
    category: 'Supreme Court Cases',
    difficulty: 'Challenging',
  },
  {
    id: 'off_q9',
    text: 'The Dawes Severalty Act of 1887 sought to assimilate Native Americans by:',
    options: [
      'Guaranteeing permanent tribal sovereignty over all western reservations.',
      'Dividing communal tribal lands into individual family farming allotments.',
      'Funding bilingual tribal colleges throughout the Great Plains.',
      'Granting immediate US citizenship to all Native Americans without conditions.',
    ],
    correctAnswer: 1,
    explanation:
      'The Dawes Act broke up tribal landholdings into private plots, opening "surplus" reservation land to white settlers.',
    unit: '6',
    category: 'Acts',
    difficulty: 'Challenging',
  },
  {
    id: 'off_q10',
    text: "In his essay 'The Gospel of Wealth', Andrew Carnegie argued that industrialists had a moral duty to:",
    options: [
      'Preserve dynastic fortunes exclusively for their heirs.',
      'Replace private capitalism with federal ownership of steel mills.',
      'Use surplus wealth for philanthropy that creates institutions like libraries and universities.',
      'Support high progressive income taxes to redistribute wages directly.',
    ],
    correctAnswer: 2,
    explanation:
      'Carnegie contended that the wealthy should act as trustees of surplus capital, funding institutions of public self-improvement.',
    unit: '6',
    category: 'Other',
    difficulty: 'Simple',
  },
  {
    id: 'off_q11',
    text: "FDR's New Deal represented a major turning point in US history because it:",
    options: [
      'Nationalized all private banks and manufacturing corporations.',
      'Expanded the federal government’s ongoing responsibility for economic stability and social welfare.',
      'Eliminated federal deficit spending throughout the 1930s.',
      'Ended all protective tariffs and federal labor regulations.',
    ],
    correctAnswer: 1,
    explanation:
      'Programs like Social Security, the FDIC, and the SEC permanently enlarged federal regulation and the social safety net.',
    unit: '7',
    category: 'Domestic Policy',
    difficulty: 'Simple',
  },
  {
    id: 'off_q12',
    text: 'The primary US geopolitical strategy toward the Soviet Union during the early Cold War was:',
    options: ['Appeasement', 'Containment', 'Strict Isolationism', 'Mercantilism'],
    correctAnswer: 1,
    explanation:
      'Articulated by George Kennan, containment aimed to prevent the spread of Soviet influence and communism.',
    unit: '8',
    category: 'Foreign Policy',
    difficulty: 'Simple',
  },
  {
    id: 'off_q13',
    text: 'The landmark Civil Rights Act of 1964 accomplished which of the following?',
    options: [
      'Outlawed segregation in public accommodations and barred employment discrimination based on race, color, religion, sex, or national origin.',
      'Established federal funding for Medicare and Medicaid.',
      'Created the first federal minimum wage for agricultural workers.',
      'Replaced the Electoral College with a national popular vote.',
    ],
    correctAnswer: 0,
    explanation:
      'Signed by Lyndon B. Johnson, the Civil Rights Act of 1964 struck a decisive blow against legal Jim Crow segregation.',
    unit: '8',
    category: 'Acts',
    difficulty: 'Simple',
  },
  {
    id: 'off_q14',
    text: 'Supply-side economic policies under Ronald Reagan ("Reaganomics") primarily emphasized:',
    options: [
      'Tax rate reductions, deregulation, and curbing domestic social spending.',
      'Large increases in corporate taxes to fund public works projects.',
      'Nationalizing energy industries to stabilize oil prices.',
      'Replacing the Federal Reserve with a bimetallic silver standard.',
    ],
    correctAnswer: 0,
    explanation:
      'Reaganomics combined tax cuts and deregulation with increased defense spending to stimulate private investment.',
    unit: '9',
    category: 'Domestic Policy',
    difficulty: 'Simple',
  },
  {
    id: 'off_q15',
    text: 'In Marbury v. Madison (1803), Chief Justice John Marshall established which enduring constitutional principle?',
    options: [
      'Executive privilege in foreign treaties',
      'Judicial review of federal laws by the Supreme Court',
      'The supremacy of state legislatures over federal tariffs',
      'The right of Congress to charter a national bank without limits',
    ],
    correctAnswer: 1,
    explanation:
      'Marbury v. Madison affirmed the Supreme Court’s authority to declare acts of Congress unconstitutional.',
    unit: '4',
    category: 'Supreme Court Cases',
    difficulty: 'Simple',
  },
  {
    id: 'off_q16',
    text: 'Brown v. Board of Education (1954) overturned the "separate but equal" doctrine previously upheld in:',
    options: ['Schenck v. United States', 'Plessy v. Ferguson', 'Korematsu v. United States', 'Gibbons v. Ogden'],
    correctAnswer: 1,
    explanation:
      'The unanimous Warren Court ruled in Brown that segregated public schools are inherently unequal under the 14th Amendment.',
    unit: '8',
    category: 'Supreme Court Cases',
    difficulty: 'Simple',
  },
];

export const OFFLINE_FLASHCARDS: Array<Omit<Flashcard, 'userId' | 'createdAt'>> = [
  {
    id: 'off_fc1',
    front: 'Columbian Exchange',
    back: 'Post-1492 transfer of crops, livestock, peoples, and diseases across the Atlantic between the Americas, Europe, and Africa.',
    unit: '1',
    category: 'Other',
  },
  {
    id: 'off_fc2',
    front: 'Encomienda System',
    back: 'Spanish colonial labor grant giving conquistadors control over Indigenous labor in exchange for nominal Christianization.',
    unit: '1',
    category: 'Other',
  },
  {
    id: 'off_fc3',
    front: 'Mercantilism & Navigation Acts',
    back: 'Economic system seeking a favorable balance of trade and gold accumulation by restricting colonial commerce to British ships.',
    unit: '2',
    category: 'Acts',
  },
  {
    id: 'off_fc4',
    front: "Bacon's Rebellion (1676)",
    back: 'Armed revolt by Virginia backcountry settlers that pushed planters from indentured servitude toward enslaved African labor.',
    unit: '2',
    category: 'Domestic Policy',
  },
  {
    id: 'off_fc5',
    front: 'Common Sense (1776)',
    back: 'Thomas Paine’s influential pamphlet making a clear, popular case for American independence and republicanism.',
    unit: '3',
    category: 'Other',
  },
  {
    id: 'off_fc6',
    front: 'Great Compromise (1787)',
    back: 'Constitutional agreement pairing a population-based House of Representatives with an equal-representation Senate.',
    unit: '3',
    category: 'Domestic Policy',
  },
  {
    id: 'off_fc7',
    front: 'Market Revolution',
    back: 'Early 19th-century transformation driven by canals, railroads, steam power, and factory production linking regional markets.',
    unit: '4',
    category: 'Domestic Policy',
  },
  {
    id: 'off_fc8',
    front: 'Marbury v. Madison (1803)',
    back: 'Landmark Supreme Court decision establishing judicial review—the Court’s power to strike down unconstitutional laws.',
    unit: '4',
    category: 'Supreme Court Cases',
  },
  {
    id: 'off_fc9',
    front: 'Manifest Destiny',
    back: '19th-century belief that the United States was destined to expand across the North American continent.',
    unit: '5',
    category: 'Foreign Policy',
  },
  {
    id: 'off_fc10',
    front: 'Compromise of 1850',
    back: 'Legislative package admitting California as a free state, imposing a stricter Fugitive Slave Act, and using popular sovereignty in Utah/New Mexico.',
    unit: '5',
    category: 'Acts',
  },
  {
    id: 'off_fc11',
    front: 'Dawes Severalty Act (1887)',
    back: 'Federal law breaking up communal Native American reservations into individual allotments to force assimilation.',
    unit: '6',
    category: 'Acts',
  },
  {
    id: 'off_fc12',
    front: 'Gospel of Wealth',
    back: 'Andrew Carnegie’s argument that wealthy industrialists should donate surplus fortunes to libraries, schools, and public institutions.',
    unit: '6',
    category: 'Other',
  },
  {
    id: 'off_fc13',
    front: 'New Deal (1933–1938)',
    back: 'FDR’s Relief, Recovery, and Reform programs (FDIC, SEC, Social Security) that reshaped federal economic intervention.',
    unit: '7',
    category: 'Domestic Policy',
  },
  {
    id: 'off_fc14',
    front: 'Containment Policy',
    back: 'Post-WWII US foreign policy strategy aimed at blocking the geographic expansion of Soviet communism.',
    unit: '8',
    category: 'Foreign Policy',
  },
  {
    id: 'off_fc15',
    front: 'Civil Rights Act of 1964',
    back: 'Landmark federal law prohibiting segregation in public accommodations and discrimination in employment.',
    unit: '8',
    category: 'Acts',
  },
  {
    id: 'off_fc16',
    front: 'Reaganomics',
    back: '1980s supply-side economic agenda combining tax cuts, business deregulation, and higher defense spending.',
    unit: '9',
    category: 'Domestic Policy',
  },
];

function getOfflineQuestions(selectedPeriods: string[], count: number, excludeTexts: string[]): Question[] {
  let pool = OFFLINE_QUESTIONS.filter((q) => !excludeTexts.includes(q.text));
  if (selectedPeriods.length > 0) {
    const unitMatched = pool.filter((q) => selectedPeriods.includes(q.unit));
    if (unitMatched.length > 0) pool = unitMatched;
  }
  if (pool.length === 0) {
    const unitMatched =
      selectedPeriods.length > 0
        ? OFFLINE_QUESTIONS.filter((q) => selectedPeriods.includes(q.unit))
        : OFFLINE_QUESTIONS;
    pool = unitMatched.length > 0 ? unitMatched : OFFLINE_QUESTIONS;
  }
  return [...pool]
    .sort(() => 0.5 - Math.random())
    .slice(0, count)
    .map((q, i) => ({ ...q, id: `${q.id}-${Date.now()}-${i}` }));
}

function getOfflineFlashcards(
  selectedPeriods: string[],
  count: number,
  excludeFronts: string[]
): Array<Omit<Flashcard, 'userId' | 'createdAt'>> {
  let pool = OFFLINE_FLASHCARDS.filter((c) => !excludeFronts.includes(c.front));
  if (selectedPeriods.length > 0) {
    const unitMatched = pool.filter((c) => selectedPeriods.includes(c.unit));
    if (unitMatched.length > 0) pool = unitMatched;
  }
  if (pool.length === 0) {
    const unitMatched =
      selectedPeriods.length > 0
        ? OFFLINE_FLASHCARDS.filter((c) => selectedPeriods.includes(c.unit))
        : OFFLINE_FLASHCARDS;
    pool = unitMatched.length > 0 ? unitMatched : OFFLINE_FLASHCARDS;
  }
  return [...pool]
    .sort(() => 0.5 - Math.random())
    .slice(0, count)
    .map((c, i) => ({ ...c, id: `${c.id}-${Date.now()}-${i}` }));
}

export const aiService = {
  async generateQuestions(
    noteContent: string,
    selectedPeriods: string[],
    count: number = 5,
    excludeQuestions: string[] = [],
    modelSelection?: string
  ): Promise<{ questions: Question[]; isOfflineFallback: boolean }> {
    try {
      const unitHint =
        selectedPeriods.length > 0
          ? `Focus strictly on APUSH Units: ${selectedPeriods.join(', ')}.`
          : 'Cover a balanced mix across APUSH Units 1–9.';
      const excludeInstruction =
        excludeQuestions.length > 0
          ? `\nDo NOT repeat or closely paraphrase any of these already-used questions:\n${excludeQuestions.map((q) => `- ${q}`).join('\n')}`
          : '';

      const prompt = `Generate exactly ${count} AP US History (APUSH) multiple-choice questions based on the study notes below.
${unitHint}
Requirements for every question:
- "text": Clear APUSH-style historical prompt
- "options": Array of exactly 4 plausible answer choices
- "correctAnswer": Integer index 0, 1, 2, or 3
- "explanation": Concise, accurate historical explanation
- "unit": String digit "1" through "9"
- "category": Must be one of "Domestic Policy", "Foreign Policy", "Acts", "Supreme Court Cases", "Other"
- "difficulty": Must be either "Simple" or "Challenging"
${excludeInstruction}

Study Notes:
${noteContent}`;

      const result = await callAIApi({
        model: 'gemini-3.5-flash',
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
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
                difficulty: { type: SchemaType.STRING },
              },
              required: [
                'text',
                'options',
                'correctAnswer',
                'explanation',
                'unit',
                'category',
                'difficulty',
              ],
            },
          },
        },
        modelSelection,
      });

      const parsed = safeParseArray(result.text || '[]', 'questions') as Question[];
      if (parsed.length === 0) {
        throw new Error('AI returned no valid questions.');
      }
      return { questions: parsed, isOfflineFallback: false };
    } catch {
      return {
        questions: getOfflineQuestions(selectedPeriods, count, excludeQuestions),
        isOfflineFallback: true,
      };
    }
  },

  async generateFlashcards(
    noteContent: string,
    selectedPeriods: string[],
    count: number = 5,
    excludeFronts: string[] = [],
    modelSelection?: string
  ): Promise<{ cards: Array<Omit<Flashcard, 'userId' | 'createdAt'>>; isOfflineFallback: boolean }> {
    try {
      const unitHint =
        selectedPeriods.length > 0
          ? `Focus strictly on APUSH Units: ${selectedPeriods.join(', ')}.`
          : 'Cover a balanced mix across APUSH Units 1–9.';
      const excludeInstruction =
        excludeFronts.length > 0
          ? `\nDo NOT repeat any of these concepts already in the deck:\n${excludeFronts.map((f) => `- ${f}`).join('\n')}`
          : '';

      const prompt = `Generate exactly ${count} conceptual AP US History flashcards based on the study notes below.
${unitHint}
Each card must have:
- "front": Key concept, term, event, or analytical prompt
- "back": Clear, exam-ready definition and historical significance
- "unit": String digit "1" through "9"
- "category": Must be one of "Domestic Policy", "Foreign Policy", "Acts", "Supreme Court Cases", "Other"
${excludeInstruction}

Study Notes:
${noteContent}`;

      const result = await callAIApi({
        model: 'gemini-3.5-flash',
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: SchemaType.ARRAY,
            items: {
              type: SchemaType.OBJECT,
              properties: {
                front: { type: SchemaType.STRING },
                back: { type: SchemaType.STRING },
                unit: { type: SchemaType.STRING },
                category: { type: SchemaType.STRING },
              },
              required: ['front', 'back', 'unit', 'category'],
            },
          },
        },
        modelSelection,
      });

      const parsed = safeParseArray(result.text || '[]', 'flashcards');
      if (parsed.length === 0) {
        throw new Error('AI returned no valid flashcards.');
      }
      return { cards: parsed, isOfflineFallback: false };
    } catch {
      return {
        cards: getOfflineFlashcards(selectedPeriods, count, excludeFronts),
        isOfflineFallback: true,
      };
    }
  },

  async getDetailedExplanation(
    question: string,
    correctAnswer: string,
    userAnswer: string,
    context: string,
    modelSelection?: string
  ): Promise<string> {
    try {
      const result = await callAIApi({
        model: 'gemini-3.5-flash',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Provide a concise, high-yield AP US History Deep Dive explaining the historical context and why the correct answer is right (and why the student's chosen answer, if different, is a distractor).
Question: ${question}
Correct Answer: ${correctAnswer}
Student Selected: ${userAnswer}
Brief Explanation: ${context}
Format with clean Markdown headings or bullet points (under 180 words).`,
              },
            ],
          },
        ],
        modelSelection,
      });
      if (!result.text) throw new Error('Empty deep dive response');
      return result.text;
    } catch {
      return `### Historical Deep Dive\n\n**Correct Answer:** ${correctAnswer}\n\n${context}\n\n*Tip for the APUSH Exam:* Pay close attention to periodization and cause-and-effect relationships—distractor choices often shift events into the wrong era or confuse domestic and foreign policy impacts.`;
    }
  },
};
