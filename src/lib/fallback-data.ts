import { Question, Flashcard } from '../types';

export const FALLBACK_QUESTIONS: Question[] = [
  // UNIT 1: 1491-1607
  {
    id: "q-unit1-1",
    text: "Before 1492, which of the following was a general characteristic of indigenous societies in the Great Plains region of North America?",
    options: [
      "They constructed permanent, multi-story masonry towns utilizing sophisticated irrigation.",
      "They lived predominantly mobile lifestyles, relying heavily on hunting bison and wild game.",
      "They had high-density, centralized urban empires governed by highly rigid tribute-systems.",
      "They relied entirely on intensive industrial ship construction and transatlantic commerce."
    ],
    correctAnswer: 1,
    explanation: "Great Plains societies (like the Sioux) relied heavily on nomadic hunting of bison and game due to the arid grasslands, contrasting with the agricultural, sedentary Pueblo groups of the Southwest.",
    unit: "1",
    category: "Other",
    difficulty: "Simple"
  },
  {
    id: "q-unit1-2",
    text: "The Spanish Encomienda system in the sixteenth-century Americas was primarily designed to do which of the following?",
    options: [
      "Create equal cooperative agricultural communes between indigenous peoples and Spanish settlers.",
      "Abolish the institution of chattel slavery throughout the Caribbean.",
      "Extract coerced indigenous labor for agricultural cultivation and precious metal mining.",
      "Grant indigenous peoples complete sovereign autonomy and legal ownership of their ancestral lands."
    ],
    correctAnswer: 2,
    explanation: "The Encomienda system was an early Spanish colonial labor system, granting conquistadors the right to extract forced labor and tribute from local Native Americans, under the guise of Christianizing them.",
    unit: "1",
    category: "Acts",
    difficulty: "Challenging"
  },
  // UNIT 2: 1607-1754
  {
    id: "q-unit2-1",
    text: "Which of the following describes a key policy difference between French and British patterns of colonization in North America?",
    options: [
      "The French focused on dense settlements and permanent cash-crop plantations, while the British focused on the fur trade.",
      "The French integrated into local indigenous communities through fur trade alliances, while the British brought large settler families and displaced local tribes.",
      "The British actively sought to convert all native groups to Catholicism, while the French rejected missionary activities.",
      "The French banned all trade with indigenous populations, reserving all shipping exclusively for Dutch merchants."
    ],
    correctAnswer: 1,
    explanation: "French colonization relied on trade alliances (the coureurs de bois) and strategic intermarriage, while British colonists generally arrived in family units, sought agricultural lands, and pushed indigenous groups westward.",
    unit: "2",
    category: "Foreign Policy",
    difficulty: "Simple"
  },
  {
    id: "q-unit2-2",
    text: "Bacon's Rebellion (1676) in Virginia resulted in which of the following major systemic shifts in the Chesapeake labor market?",
    options: [
      "The immediate and complete abolition of racial segregation throughout colonial Virginia.",
      "A decline in reliance on indentured servitude in favor of racialized African chattel slavery.",
      "The peaceful legal surrender of all English claims on the Piedmont region to native confederacies.",
      "An increase in tax subsidies given exclusively to wealthy tidewater planters."
    ],
    correctAnswer: 1,
    explanation: "After Nathaniel Bacon's armed rebellion of disgruntled former indentured servants, wealthy Tidewater planters sought a less rebellious, more controllable labor force, leading to a massive expansion of enslaved African labor imports.",
    unit: "2",
    category: "Domestic Policy",
    difficulty: "Challenging"
  },
  // UNIT 3: 1754-1800
  {
    id: "q-unit3-1",
    text: "The British policy of Salutary Neglect prior to 1763 had which of the following key domestic effects in the thirteen North American colonies?",
    options: [
      "It severely stunted economic development, making the colonies heavily dependent on British charity.",
      "It fueled massive early insurgencies and widespread physical armed conflicts against the Crown.",
      "It fostered a robust tradition of self-governance and relative legislative autonomy within local colonial assemblies.",
      "It completely eliminated all internal class divisions and wealth disparitites."
    ],
    correctAnswer: 2,
    explanation: "During the period of salutary neglect, British enforcement of trade regulations like the Navigation Acts was highly lax, allowing colonies to develop independent legislative bodies (e.g., House of Burgesses) and trade networks.",
    unit: "3",
    category: "Domestic Policy",
    difficulty: "Simple"
  },
  {
    id: "q-unit3-2",
    text: "Under the Articles of Confederation, the national government lacked which of the following critical constitutional powers, contributing to economic instability?",
    options: [
      "The power to declare war and negotiate foreign alliances.",
      "The power to coin money or establish national standards of weight.",
      "The power to directly levy national taxes and regulate interstate commerce.",
      "The power to pass ordinances governing the settlement of western territories."
    ],
    correctAnswer: 2,
    explanation: "To prevent tyranny, the Articles of Confederation purposely denied the federal government the power to tax directly or regulate interstate commerce, rendering it economically weak and dependent on state voluntary contributions.",
    unit: "3",
    category: "Other",
    difficulty: "Simple"
  },
  // UNIT 4: 1800-1848
  {
    id: "q-unit4-1",
    text: "The 'Market Revolution' of the early nineteenth century is most directly characterized by which of the following economic developments?",
    options: [
      "A total transition to a barter-only economy in northwestern agricultural towns.",
      "The decline of manufacturing and the complete demobilization of urban factories.",
      "The rapid expansion of national transportation networks and transition of household production to commercial markets.",
      "The development of high-speed digital communications across the Great Plains."
    ],
    correctAnswer: 2,
    explanation: "The Market Revolution was characterized by internal improvements (canals, steamboats, railroads), the cotton gin, textile factories, and the transition of families from self-sufficient farming to buying and selling in regional markets.",
    unit: "4",
    category: "Domestic Policy",
    difficulty: "Simple"
  },
  {
    id: "q-unit4-2",
    text: "Which of the following was a primary catalyst for the Nullification Crisis (1832-1833) during Andrew Jackson's presidency?",
    options: [
      "The expansion of federal land subsidies for northern commercial banks.",
      "The passage of highly protective tariffs, which southern agricultural states claimed favored northern industrialists.",
      "The imposition of strict, federal bans on slavery in all newly annexed territories.",
      "The judicial ruling that declared Jackson's Indian Removal Act unconstitutional."
    ],
    correctAnswer: 1,
    explanation: "The Nullification Crisis was triggered by the Tariff of 1828 (Tariff of Abominations) and the Tariff of 1832, which South Carolina (led by John C. Calhoun) declared unconstitutional and null and void inside state boundaries.",
    unit: "4",
    category: "Acts",
    difficulty: "Challenging"
  },
  // UNIT 5: 1844-1877
  {
    id: "q-unit5-1",
    text: "Which of the following best explains how the acquisition of territory from the Mexican-American War (1846-1848) impacted American politics?",
    options: [
      "It fostered an unprecedented era of bipartisan national unity and consensus.",
      "It immediately led to the total dissolution of all national tariffs.",
      "It reopened highly volatile sectional debates regarding the expansion of slavery into newly acquired western territories.",
      "It prompted the United States to relinquish all strategic ties with European powers."
    ],
    correctAnswer: 2,
    explanation: "The Mexican Cession added vast new lands to the US, immediately triggering intense sectional debates (such as the Wilmot Proviso) over whether slavery would be legally permitted in the West.",
    unit: "5",
    category: "Foreign Policy",
    difficulty: "Simple"
  },
  {
    id: "q-unit5-2",
    text: "The Compromise of 1877 was a major turning point in American history because it resulted in which of the following developments?",
    options: [
      "The complete disenfranchisement of all former Confederate military officers.",
      "The legal integration of all public schools throughout the deep South.",
      "The withdrawal of federal troops from the South, effectively ending Reconstruction and permitting the rise of Jim Crow.",
      "The immediate passage of the 14th Amendment."
    ],
    correctAnswer: 2,
    explanation: "In the Compromise of 1877, Democrats agreed to allow Republican Rutherford B. Hayes to claim the contested presidency in exchange for the removal of remaining federal occupation troops from the South, marking the end of Reconstruction.",
    unit: "5",
    category: "Acts",
    difficulty: "Challenging"
  },
  // UNIT 6: 1865-1898
  {
    id: "q-unit6-1",
    text: "Capitalists during the Gilded Age often justified massive monpolistic practices and immense wealth disparities using which of the following philosophies?",
    options: [
      "Utopian Socialism and state-controlled economies.",
      "Anarcho-syndicalism and grassroots laborers' co-ops.",
      "Social Darwinism and the natural laws of free-market capitalism.",
      "The complete restoration of colonial mercantilits customs."
    ],
    correctAnswer: 2,
    explanation: "Capitalists and Robber Barons used Social Darwinism (survival of the fittest applied to society/commerce) and the Gospel of Wealth to justify their wealth, arguing that concentration of capital was natural and beneficial.",
    unit: "6",
    category: "Other",
    difficulty: "Simple"
  },
  {
    id: "q-unit6-2",
    text: "The Populist (People's) Party platform in the 1890s was primarily developed to address the grievances of which of the following groups?",
    options: [
      "Wealthy New England shipping merchants seeking lower corporate tariffs.",
      "Western and Southern farmers suffering from falling agricultural prices and high railroad shipping rates.",
      "Nativist labor groups advocating for complete closure of Ellis Island.",
      "Newly arrived Southern European immigrants seeking textile mill unions."
    ],
    correctAnswer: 1,
    explanation: "The Populist Party emerged to represent the interests of farmers, demanding free and unlimited coinage of silver to inflate currency, government ownership of railroads and telegraphs, and a graduated income tax.",
    unit: "6",
    category: "Domestic Policy",
    difficulty: "Challenging"
  },
  // UNIT 7: 1890-1945
  {
    id: "q-unit7-1",
    text: "Which of the following was a primary domestic goal of the Progressive Era reformers in the early twentieth century?",
    options: [
      "Dismantling all corporate safety inspections and encouraging laissez-faire.",
      "Alleviating social and political problems caused by rapid industrialization, urbanization, and political corruption.",
      "Reversing the ratification of the 14th and 15th Amendments.",
      "Promoting the unrestricted expansion of southern tenant farming."
    ],
    correctAnswer: 1,
    explanation: "Progressive reformers sought to regulate corporate monopolies, clean up political machines, improve living/working conditions in cities, and expand democratic participation (e.g., direct primary, referendum).",
    unit: "7",
    category: "Acts",
    difficulty: "Simple"
  },
  {
    id: "q-unit7-2",
    text: "Franklin D. Roosevelt's New Deal policies represented a major historic shift in American governance because they:",
    options: [
      "Replaced the US capitalist system with a completely state-owned socialist system.",
      "Permanently dismantled the Federal Reserve and returned to a gold-coin standard.",
      "Greatly expanded the federal government's role in the national economy and established public social safety nets.",
      "Forbade the executive branch from interacting with international trade agreements."
    ],
    correctAnswer: 2,
    explanation: "The New Deal marked a structural departure from traditional laissez-faire, establishing that the federal government had a key responsibility to regulate banks, provide relief to the dynamic unemployed, and maintain a economic safety net (e.g., Social Security).",
    unit: "7",
    category: "Domestic Policy",
    difficulty: "Challenging"
  },
  // UNIT 8: 1945-1980
  {
    id: "q-unit8-1",
    text: "The United States policy of Containment during the early years of the Cold War sought primarily to:",
    options: [
      "Invade the Soviet Union directly and depose communist party leadership.",
      "Prevent the territorial expansion of communist influence and Soviet geopolitical power.",
      "Establish active isolationist neutrality and exit all European defense treaties.",
      "Disarm all American naval carriers and deploy international peacekeeping hubs."
    ],
    correctAnswer: 1,
    explanation: "Containment, formulated by George F. Kennan and operationalized in the Truman Doctrine, accepted existing communist borders but aimed to block any further spread of Soviet and communist expansion internationally.",
    unit: "8",
    category: "Foreign Policy",
    difficulty: "Simple"
  },
  {
    id: "q-unit8-2",
    text: "The Civil Rights Act of 1964 achieved which of the following historic legislative milestones?",
    options: [
      "It granted direct agricultural land plots to disenfranchised Southern sharecroppers.",
      "It outlawed racial segregation in public accommodations and prohibited employment discrimination based on race, color, or sex.",
      "It nationalized all municipal transit systems throughout the Western states.",
      "It permanently eliminated the state-level poll tax during national elections."
    ],
    correctAnswer: 1,
    explanation: "Signed into law by Lyndon B. Johnson, the landmark Civil Rights Act of 1964 banned racial discrimination and segregation in schools, workplaces, and public places, utilizing federal authority to enforce equal protection.",
    unit: "8",
    category: "Acts",
    difficulty: "Challenging"
  },
  // UNIT 9: 1980-PRESENT
  {
    id: "q-unit9-1",
    text: "The rise of modern American conservatism in the late 1970s and early 1980s, culminating in the election of Ronald Reagan, is characterized by support for:",
    options: [
      "Significant expansion of federal regulatory agencies and nationalized industrial targets.",
      "Tax reductions, deregulation of industry, and a robust national defense posture.",
      "Dismantling the US military and aligning with Soviet nuclear trade systems.",
      "Instituting strict, national commands over private corporate pricing schedules."
    ],
    correctAnswer: 1,
    explanation: "Modern conservatism, championed by Ronald Reagan, advocated for supply-side economics ('Reaganomics'), cutting tax rates, slashing federal non-defense spending, deregulation of businesses, and a firm anti-Soviet foreign policy.",
    unit: "9",
    category: "Domestic Policy",
    difficulty: "Simple"
  },
  {
    id: "q-unit9-2",
    text: "Which of the following was a primary catalyst for the US foreign policy pivot known as the 'War on Terror' in the early 2000s?",
    options: [
      "The launch of the Sputnik satellite by the Soviet Union.",
      "The systemic collapse of international commercial banking networks.",
      "The September 11 terrorist attacks on the World Trade Center and the Pentagon.",
      "The nationalization of major transatlantic oil refineries."
    ],
    correctAnswer: 2,
    explanation: "The September 11, 2001 terrorist attacks by al-Qaeda prompted the George W. Bush administration to initiate the 'War on Terror', leading to military operations in Afghanistan and Iraq, and the passage of the Patriot Act.",
    unit: "9",
    category: "Foreign Policy",
    difficulty: "Challenging"
  }
];

export const FALLBACK_FLASHCARDS: Partial<Flashcard>[] = [
  // UNIT 1: 1491-1607
  {
    id: "fc-unit1-1",
    front: "What was the Columbian Exchange?",
    back: "The global transfer of plants, animals, culture, human populations, technology, and diseases between the Americas, West Africa, and the Old World (Europe) starting in 1492.",
    unit: "1",
    category: "Other"
  },
  {
    id: "fc-unit1-2",
    front: "What was the Spanish Encomienda System?",
    back: "A Spanish labor system where the Crown granted settlers authority over indigenous populations, extracting forced labor for agriculture and mines in exchange for Christianization.",
    unit: "1",
    category: "Acts"
  },
  {
    id: "fc-unit1-3",
    front: "Pueblo Revolt (1680)",
    back: "A successful uprising of Pueblo people led by Popé against Spanish colonizers in modern-day New Mexico, forcing Spanish retreats and leading to greater cultural accommodation upon their return.",
    unit: "1",
    category: "Other"
  },
  // UNIT 2: 1607-1754
  {
    id: "fc-unit2-1",
    front: "What was Mercantilism?",
    back: "An economic policy where empires restricted colonial trade to enrich the mother country. It maximized exports, accumulated gold, and was enforced by the British Navigation Acts.",
    unit: "2",
    category: "Domestic Policy"
  },
  {
    id: "fc-unit2-2",
    front: "First Great Awakening",
    back: "A massive religious revival in the twenties and thirties (led by Jonathan Edwards and George Whitefield) emphasizing individual spiritual salvation and weakening traditional church hierarchies.",
    unit: "2",
    category: "Other"
  },
  {
    id: "fc-unit2-3",
    front: "Bacon's Rebellion (1676)",
    back: "An armed rebellion of Virginian farmers and former indentured servants led by Nathaniel Bacon, triggering a prompt colonial turn from indentured servitude to racialized African chattel slavery.",
    unit: "2",
    category: "Domestic Policy"
  },
  // UNIT 3: 1754-1800
  {
    id: "fc-unit3-1",
    front: "Stamp Act (1765)",
    back: "The first direct tax levied by British Parliament on American colonies, requiring a stamp on legal documents, newspapers, etc. It catalyzed unified colonial protests ('No taxation without representation').",
    unit: "3",
    category: "Acts"
  },
  {
    id: "fc-unit3-2",
    front: "Common Sense by Thomas Paine",
    back: "A radical 1776 pamphlet written in simple language that urged colonists to declare immediate independence from Great Britain, arguing monarchy was inherently corrupt.",
    unit: "3",
    category: "Other"
  },
  {
    id: "fc-unit3-3",
    front: "Great Compromise (1787)",
    back: "An agreement at the Constitutional Convention establishing a bicameral legislature: the House of Representatives (proportional state representation) and the Senate (equal state representation).",
    unit: "3",
    category: "Domestic Policy"
  },
  // UNIT 4: 1800-1848
  {
    id: "fc-unit4-1",
    front: "Seneca Falls Convention (1848)",
    back: "The first national women's rights convention led by Elizabeth Cady Stanton and Lucretia Mott, issuing the Declaration of Sentiments asserting that 'all men and women are created equal.'",
    unit: "4",
    category: "Domestic Policy"
  },
  {
    id: "fc-unit4-2",
    front: "The Monroe Doctrine (1823)",
    back: "A key foreign policy declaring that European powers must no longer intervene in or colonize any nations in the Western Hemisphere, positioning the US as a regional protector.",
    unit: "4",
    category: "Foreign Policy"
  },
  {
    id: "fc-unit4-3",
    front: "Marbury v. Madison (1803)",
    back: "A landmark Supreme Court decision written by Chief Justice John Marshall that established the principle of judicial review—the Court's authority to declare laws unconstitutional.",
    unit: "4",
    category: "Supreme Court Cases"
  },
  // UNIT 5: 1844-1877
  {
    id: "fc-unit5-1",
    front: "Manifest Destiny",
    back: "The widespread 19th-century belief that the United States was divinely ordained to expand westward to the Pacific Ocean, spreading democratic institutions and American culture.",
    unit: "5",
    category: "Foreign Policy"
  },
  {
    id: "fc-unit5-2",
    front: "Dred Scott v. Sandford (1857)",
    back: "A Supreme Court ruling stating that African Americans (free or enslaved) were not citizens and that Congress had no constitutional power to ban slavery in western federal territories.",
    unit: "5",
    category: "Supreme Court Cases"
  },
  {
    id: "fc-unit5-3",
    front: "Reconstruction Amendments",
    back: "The 13th Amendment (abolished slavery), the 14th Amendment (granted equal citizenship and due process), and the 15th Amendment (guaranteed universal black male voting rights).",
    unit: "5",
    category: "Acts"
  },
  // UNIT 6: 1865-1898
  {
    id: "fc-unit6-1",
    front: "Social Darwinism",
    back: "The Gilded Age application of biological evolution theories ('survival of the fittest') to human society, arguing that extreme wealth concentration is natural and beneficial.",
    unit: "6",
    category: "Other"
  },
  {
    id: "fc-unit6-2",
    front: "Sherman Antitrust Act (1890)",
    back: "The first federal law outlawing monopolistic business combinations and trusts that restrained trade, though initially used primarily to break up labor unions instead of monopolies.",
    unit: "6",
    category: "Acts"
  },
  {
    id: "fc-unit6-3",
    front: "Chinese Exclusion Act of 1882",
    back: "The first federal immigration restriction banning an entire ethnic group, reflecting intense nativist backlash against Chinese workers competing in western mining and railroads.",
    unit: "6",
    category: "Acts"
  },
  // UNIT 7: 1890-1945
  {
    id: "fc-unit7-1",
    front: "The Great Migration",
    back: "The massive migration of six million African Americans out of the rural Jim Crow South to industrial cities of the North, Midwest, and West starting during World War I.",
    unit: "7",
    category: "Domestic Policy"
  },
  {
    id: "fc-unit7-2",
    front: "New Deal",
    back: "FDR's series of legislative reforms, public relief works, and regulatory boards (FDIC, SEC, Social Security) aiming to relieve, recover, and reform the US economy during the Great Depression.",
    unit: "7",
    category: "Domestic Policy"
  },
  {
    id: "fc-unit7-3",
    front: "Spanish-American War (1898)",
    back: "A brief conflict resulting in US victory and the acquisition of Puerto Rico, Guam, and the Philippines, marking America's entry as a formal global colonial power.",
    unit: "7",
    category: "Foreign Policy"
  },
  // UNIT 8: 1945-1980
  {
    id: "fc-unit8-1",
    front: "Marshall Plan (1948)",
    back: "A massive US foreign aid initiative granting $13 billion to rebuild war-torn European economies, strengthening stable democratic states and preventing Soviet alignment.",
    unit: "8",
    category: "Foreign Policy"
  },
  {
    id: "fc-unit8-2",
    front: "Brown v. Board of Education (1954)",
    back: "Supreme Court decision ruling that racially segregated public schools violated the 14th Amendment, overturning 'separate but equal' established in Plessy v. Ferguson.",
    unit: "8",
    category: "Supreme Court Cases"
  },
  {
    id: "fc-unit8-3",
    front: "Voting Rights Act of 1965",
    back: "Federal legislation designed to secure voting rights for minorities by outlawing literacy tests and establishing federal oversight over districts with historical disenfranchisement.",
    unit: "8",
    category: "Acts"
  },
  // UNIT 9: 1980-PRESENT
  {
    id: "fc-unit9-1",
    front: "Reaganomics",
    back: "Ronald Reagan's supply-side economic policies characterized by widespread income tax reductions, industrial deregulation, and major decreases in domestic government spending.",
    unit: "9",
    category: "Domestic Policy"
  },
  {
    id: "fc-unit9-2",
    front: "The Patriot Act (2001)",
    back: "Federal legislation passed post-9/11 expanding surveillance capabilities and law enforcement authority to deter terrorism, triggering intense debates over national security and civil liberties.",
    unit: "9",
    category: "Acts"
  },
  {
    id: "fc-unit9-3",
    front: "NAFTA (1994)",
    back: "The North American Free Trade Agreement establishing a tariff-free trading zone between Canada, the United States, and Mexico, accelerating industrial globalization.",
    unit: "9",
    category: "Foreign Policy"
  }
];
